import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { getApiBaseUrl } from '../config/api';

interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (data: { name?: string; email?: string; phone?: string; address?: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoredAuth();
  }, []);

  const loadStoredAuth = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('auth_token');
      const storedUser = await AsyncStorage.getItem('user');

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('Error loading stored auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const response = await api.post('/login', {
        email,
        password,
      });

      const { data } = response.data;
      const authToken = data.token;
      const userData = data.user;

      // Store token and user
      await AsyncStorage.setItem('auth_token', authToken);
      await AsyncStorage.setItem('user', JSON.stringify(userData));

      setToken(authToken);
      setUser(userData);
    } catch (error: any) {
      console.error('Login error:', error);

      const baseUrl = getApiBaseUrl();
      const isTimeout = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      const isNetwork = error.message === 'Network Error' || error.code === 'ERR_NETWORK';

      if (isTimeout || isNetwork) {
        throw new Error(
          `Cannot reach server at ${baseUrl}\n\n` +
          '• Run Laravel: php artisan serve --host=0.0.0.0\n' +
          '• Update LOCAL_IP in config/api.ts to your PC IP (ipconfig)\n' +
          '• Use same WiFi for device and PC'
        );
      }

      // Handle API response errors
      const errorMessage = error.response?.data?.message || 'Login failed. Please try again.';
      const errors = error.response?.data?.errors;

      if (errors) {
        const firstError = Object.values(errors)[0] as string[];
        throw new Error(firstError[0] || errorMessage);
      }

      throw new Error(errorMessage);
    }
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post('/logout');
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user');
      setToken(null);
      setUser(null);
    }
  };

  const refreshUser = async () => {
    try {
      const response = await api.get('/user');
      const userData = response.data?.data?.user ?? response.data?.user;
      if (userData) {
        setUser(userData);
        await AsyncStorage.setItem('user', JSON.stringify(userData));
      }
    } catch (error) {
      console.error('Refresh user error:', error);
    }
  };

  const updateProfile = async (data: { name?: string; email?: string; phone?: string; address?: string }) => {
    const response = await api.put('/user/profile', data);
    const userData = response.data?.data?.user ?? response.data?.user;
    if (userData) {
      setUser(userData);
      await AsyncStorage.setItem('user', JSON.stringify(userData));
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await api.post('/user/change-password', {
      current_password: currentPassword,
      password: newPassword,
      password_confirmation: newPassword,
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        refreshUser,
        updateProfile,
        changePassword,
        isAuthenticated: !!token && !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

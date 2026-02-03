import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getApiBaseUrl } from '../config/api';

const API_BASE_URL = getApiBaseUrl();

// Log the API URL for debugging
console.log('🚀 API Base URL:', API_BASE_URL);
console.log('📱 Platform:', Platform.OS);
console.log('🔧 Environment:', __DEV__ ? 'Development' : 'Production');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60s - tunnel/slow networks; timeout errors handled with user message below
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

/** User-friendly message for API errors (timeout, network, server message). */
export function getApiErrorMessage(err: unknown): string {
  const e = err as { userMessage?: string; message?: string; code?: string; response?: { data?: { message?: string } } };
  if (e?.userMessage) return e.userMessage;
  if (e?.response?.data?.message) return String(e.response.data.message);
  if (e?.message) return String(e.message);
  if (e?.code === 'ECONNABORTED') return 'Request timed out. Please check your connection and try again.';
  if (e?.code === 'ERR_NETWORK' || e?.message === 'Network Error') return 'Network error. Please check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

/** True if the error is a timeout (ECONNABORTED). */
export function isApiTimeoutError(err: unknown): boolean {
  const e = err as { code?: string; isTimeout?: boolean; message?: string };
  return e?.code === 'ECONNABORTED' || e?.isTimeout === true || (typeof e?.message === 'string' && e.message.toLowerCase().includes('timeout'));
}

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const isTimeout = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
    if (isTimeout) {
      error.isTimeout = true;
      error.userMessage = 'Request timed out. Please check your connection and try again.';
      console.error('Request timed out - ensure API is reachable at:', API_BASE_URL);
      console.error('Platform:', Platform.OS, '| URL:', error.config?.url);
    } else if (error.message === 'Network Error') {
      error.userMessage = 'Network error. Please check your connection and try again.';
      console.error('Network Error - Check if API server is running at:', API_BASE_URL);
      console.error('Platform:', Platform.OS);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        config: {
          url: error.config?.url,
          baseURL: error.config?.baseURL,
          method: error.config?.method,
        },
      });
    } else {
      const status = error.response?.status;
      const msg = error.response?.data?.message ?? '';
      const isVariantRequired = status === 422 && typeof msg === 'string' && /variant is required|variant required/i.test(msg);
      if (isVariantRequired) {
        // Expected when product has variants but none selected – app opens variant picker; no need to log as error
        if (__DEV__) console.info('API: Product variant required – open variant picker');
      } else {
        console.error('API Error:', {
          status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          url: error.config?.url,
        });
      }
    }

    if (error.response?.status === 401) {
      // Token expired or invalid
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

export default api;

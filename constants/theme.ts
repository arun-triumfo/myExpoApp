import { Platform } from 'react-native';

export const Blinkit = {
  // Brand Colors (fresh, grocery-friendly)
  primary: '#F7D104',        // Iconic yellow
  primaryDark: '#0C831F',    // Deep green (CTAs, headers)
  primaryLight: '#E8F5E9',   // Very light green tint
  
  // UI Surfaces
  background: '#F5F7FA',     // Soft off-white
  cardBg: '#FFFFFF',
  surface: '#F0F4F8',       // Inputs, secondary blocks
  
  // Typography
  text: '#1A1D21',
  textMuted: '#64748B',
  textSecondary: '#475569',
  textOnPrimary: '#000000',
  textOnDark: '#FFFFFF',

  // Semantic
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
  border: '#E2E8F0',
  
  // Decorative
  shadowColor: '#000000',
  glow: 'rgba(12, 131, 31, 0.12)',
};

// Design tokens for consistent UI (2025–2026 style)
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const Radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 9999,
};

export const Shadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: { elevation: 4 },
});

export const ShadowSm = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  android: { elevation: 2 },
});

export const Colors = {
  light: {
    text: Blinkit.text,
    background: Blinkit.background,
    tint: Blinkit.primaryDark,
    tabIconDefault: '#94A3B8',
    tabIconSelected: Blinkit.primaryDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    // Blinkit uses a rounded, friendly font for headers
    header: 'Arial Rounded MT Bold', 
  },
  android: {
    sans: 'sans-serif',
    header: 'sans-serif-medium',
  },
});
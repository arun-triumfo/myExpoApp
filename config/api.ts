import { Platform } from 'react-native';

/**
 * API Configuration
 * Remote API: https://api.triumfo.de/public/ (Grocery E-commerce API)
 */

// Use remote API (api.triumfo.de). Set to false to use local Laravel.
const USE_REMOTE_API = true;

const REMOTE_API_BASE = 'https://api.triumfo.de/public/api/v1';

// Local development (when USE_REMOTE_API = false)
const LOCAL_IP = '192.168.0.180';
const USE_127_FOR_IOS = true;

export const API_CONFIG = {
  remote: REMOTE_API_BASE,
  development: {
    android: 'http://10.0.2.2:8000/api/v1',
    ios: USE_127_FOR_IOS ? 'http://127.0.0.1:8000/api/v1' : `http://${LOCAL_IP}:8000/api/v1`,
    web: 'http://localhost:8000/api/v1',
    physical: `http://${LOCAL_IP}:8000/api/v1`,
  },
  production: REMOTE_API_BASE,
};

export const getApiBaseUrl = (): string => {
  if (USE_REMOTE_API) {
    return REMOTE_API_BASE;
  }
  if (__DEV__) {
    if (Platform.OS === 'android') return API_CONFIG.development.android;
    if (Platform.OS === 'ios') return API_CONFIG.development.ios;
    return API_CONFIG.development.web;
  }
  return API_CONFIG.production;
};

/** Base URL for images (API origin without /api/v1). Use for /storage/... paths. */
export const getApiOrigin = (): string => {
  const base = getApiBaseUrl();
  return base.replace(/\/api\/v1\/?$/, '') || base;
};

/**
 * Build a full image URL from API image_url or image_path.
 * Handles: full URLs, relative paths, and Laravel storage paths.
 */
export function buildImageUrl(origin: string, img: { image_url?: string; image_path?: string } | null | undefined): string | undefined {
  if (!img) return undefined;
  const url = (img as { image_url?: string }).image_url;
  const path = (img as { image_path?: string }).image_path;
  if (url) {
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const base = origin.replace(/\/$/, '');
    return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`;
  }
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = origin.replace(/\/$/, '');
  const normalized = path.replace(/^\/+/, '');
  if (normalized.startsWith('storage/')) return `${base}/${normalized}`;
  return `${base}/storage/${normalized}`;
}

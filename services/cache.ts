import AsyncStorage from '@react-native-async-storage/async-storage';

const HOME_CACHE_KEY = 'app_home_cache';
const PRODUCT_CACHE_PREFIX = 'app_product_';
const HOME_TTL_MS = 5 * 60 * 1000;   // 5 min
const PRODUCT_TTL_MS = 10 * 60 * 1000; // 10 min

export interface HomeCache {
  products: any[];
  featuredProducts: any[];
  frequentlyBought: any[];
  categoriesWithProducts: Array<{ category: any; products: any[] }>;
  timestamp: number;
}

function isExpired(timestamp: number, ttlMs: number): boolean {
  return Date.now() - timestamp > ttlMs;
}

export async function getHomeCache(): Promise<HomeCache | null> {
  try {
    const raw = await AsyncStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const data: HomeCache = JSON.parse(raw);
    if (isExpired(data.timestamp, HOME_TTL_MS)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function setHomeCache(data: Omit<HomeCache, 'timestamp'>): Promise<void> {
  try {
    const payload: HomeCache = { ...data, timestamp: Date.now() };
    await AsyncStorage.setItem(HOME_CACHE_KEY, JSON.stringify(payload));
  } catch {}
}

export async function getProductCache(id: string): Promise<any | null> {
  try {
    const raw = await AsyncStorage.getItem(PRODUCT_CACHE_PREFIX + id);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (isExpired(data.timestamp, PRODUCT_TTL_MS)) return null;
    return data.product;
  } catch {
    return null;
  }
}

export async function setProductCache(id: string, product: any): Promise<void> {
  try {
    const payload = { product, timestamp: Date.now() };
    await AsyncStorage.setItem(PRODUCT_CACHE_PREFIX + id, JSON.stringify(payload));
  } catch {}
}

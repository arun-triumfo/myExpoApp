import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Platform,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import api from '../services/api';
import { getApiOrigin, buildImageUrl } from '../config/api';
import { useCart } from '../contexts/CartContext';
import { Blinkit } from '../constants/theme';
import { ProductImage } from '../components/ProductImage';

const { width } = Dimensions.get('window');
const CARD_GAP = 12;
const CARD_WIDTH = (width - 32 - CARD_GAP) / 2;
const PLACEHOLDER = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400';

interface Category {
  id: number;
  name: string;
  slug: string;
}

interface Product {
  id: number;
  name: string;
  slug: string;
  short_description?: string;
  base_price: number;
  discount_price?: number;
  min_price?: number;
  max_price?: number;
  category?: Category;
  images?: Array<{ id: number; image_path: string; image_url?: string; is_primary: boolean }>;
  variants?: Array<{ id: number; name: string; price: number; stock_quantity: number }>;
}

function extractList<T>(res: any): T[] {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  const inner = data?.data ?? data?.data?.data;
  if (Array.isArray(inner)) return inner;
  return [];
}

type SortOption = 'newest' | 'price_asc' | 'price_desc';

export default function AllProductsScreen() {
  const router = useRouter();
  const { addToCart, updateQuantity, removeItem, cart, loading: cartLoading } = useCart();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterCategoryId, setFilterCategoryId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [showSortFilter, setShowSortFilter] = useState(false);

  const loadCategories = async () => {
    try {
      const res = await api.get('/categories');
      setCategories(extractList<Category>(res));
    } catch (e) {
      console.error(e);
    }
  };

  const loadProducts = async () => {
    try {
      let url = '/products?per_page=48';
      if (filterCategoryId != null) url += `&category_id=${filterCategoryId}`;
      if (sortBy === 'price_asc') url += '&sort=price_asc';
      if (sortBy === 'price_desc') url += '&sort=price_desc';
      const res = await api.get(url);
      let list = extractList<Product>(res);
      if (sortBy === 'price_asc') list = [...list].sort((a, b) => getPrice(a) - getPrice(b));
      if (sortBy === 'price_desc') list = [...list].sort((a, b) => getPrice(b) - getPrice(a));
      setProducts(list);
    } catch (e) {
      console.error(e);
    }
  };

  const load = async () => {
    setLoading(true);
    await Promise.all([loadCategories(), loadProducts()]);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    load();
  }, [filterCategoryId, sortBy]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const getPrice = (p: Product) => {
    if (p.min_price != null) return p.min_price;
    if (p.variants?.length) return Math.min(...p.variants.map((v) => v.price));
    return p.discount_price ?? p.base_price;
  };

  const getProductImage = (p: Product) => {
    const origin = getApiOrigin();
    if (!p.images?.length) return undefined;
    const primary = p.images.find((i) => i.is_primary) || p.images[0];
    return buildImageUrl(origin, primary);
  };

  const getCartItem = (product: Product) => {
    if (!cart?.items?.length) return null;
    return cart.items.find((item) => {
      if (item.product_id !== product.id) return false;
      if (product.variants?.length) return product.variants.some((v) => v.id === item.product_variant_id);
      return item.product_variant_id == null;
    }) ?? null;
  };

  const handleAdd = async (product: Product, e: any) => {
    e?.stopPropagation?.();
    if (product.variants?.length) {
      router.push({ pathname: '/product/[id]', params: { id: String(product.id) } });
      return;
    }
    try {
      await addToCart(product.id, 1, product.variants?.[0]?.id);
    } catch (err: any) {
      const msg = String(err?.message ?? err.response?.data?.message ?? '');
      if (err.response?.status === 422 || /variant/i.test(msg)) {
        router.push({ pathname: '/product/[id]', params: { id: String(product.id) } });
        return;
      }
      Alert.alert('Error', msg || 'Could not add to cart.');
    }
  };

  const handleUpdateQty = (product: Product, delta: number) => {
    const item = getCartItem(product);
    if (!item) return;
    const newQty = item.quantity + delta;
    if (newQty < 1) removeItem(item.id);
    else updateQuantity(item.id, newQty);
  };

  const categoryName = filterCategoryId == null ? 'All' : categories.find((c) => c.id === filterCategoryId)?.name ?? 'All';
  const sortLabel = sortBy === 'newest' ? 'Newest' : sortBy === 'price_asc' ? 'Price: Low to High' : 'Price: High to Low';

  if (loading && products.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Blinkit.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Products</Text>
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={styles.filterChip}
          onPress={() => setShowCategoryFilter(!showCategoryFilter)}
        >
          <Text style={styles.filterChipText}>Category: {categoryName}</Text>
          <Text style={styles.filterChipArrow}>{showCategoryFilter ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.filterChip}
          onPress={() => setShowSortFilter(!showSortFilter)}
        >
          <Text style={styles.filterChipText}>{sortLabel}</Text>
          <Text style={styles.filterChipArrow}>{showSortFilter ? '▲' : '▼'}</Text>
        </TouchableOpacity>
      </View>

      {showCategoryFilter && (
        <View style={styles.filterDropdown}>
          <TouchableOpacity
            style={[styles.filterOption, filterCategoryId == null && styles.filterOptionActive]}
            onPress={() => { setFilterCategoryId(null); setShowCategoryFilter(false); }}
          >
            <Text style={styles.filterOptionText}>All categories</Text>
          </TouchableOpacity>
          {categories.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[styles.filterOption, filterCategoryId === c.id && styles.filterOptionActive]}
              onPress={() => { setFilterCategoryId(c.id); setShowCategoryFilter(false); }}
            >
              <Text style={styles.filterOptionText}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {showSortFilter && (
        <View style={styles.filterDropdown}>
          <TouchableOpacity
            style={[styles.filterOption, sortBy === 'newest' && styles.filterOptionActive]}
            onPress={() => { setSortBy('newest'); setShowSortFilter(false); }}
          >
            <Text style={styles.filterOptionText}>Newest</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterOption, sortBy === 'price_asc' && styles.filterOptionActive]}
            onPress={() => { setSortBy('price_asc'); setShowSortFilter(false); }}
          >
            <Text style={styles.filterOptionText}>Price: Low to High</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterOption, sortBy === 'price_desc' && styles.filterOptionActive]}
            onPress={() => { setSortBy('price_desc'); setShowSortFilter(false); }}
          >
            <Text style={styles.filterOptionText}>Price: High to Low</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Blinkit.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {products.map((product, index) => {
            const cartItem = getCartItem(product);
            return (
              <TouchableOpacity
                key={product.id}
                style={[styles.card, index % 2 === 1 && styles.cardRight]}
                onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
                activeOpacity={0.9}
              >
                <View style={styles.cardImageWrap}>
                  <ProductImage
                    uri={getProductImage(product)}
                    placeholder={PLACEHOLDER}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                </View>
                <View style={styles.cardContent}>
                  <Text style={styles.cardName} numberOfLines={2}>{product.name}</Text>
                  <Text style={styles.cardPrice}>₹{getPrice(product).toFixed(0)}</Text>
                  {cartItem ? (
                    <View style={styles.qtyRow}>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, -1); }}
                        disabled={cartLoading}
                      >
                        <Text style={styles.qtyBtnText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.qtyValue}>{cartItem.quantity}</Text>
                      <TouchableOpacity
                        style={styles.qtyBtn}
                        onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, 1); }}
                        disabled={cartLoading}
                      >
                        <Text style={styles.qtyBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.addBtn, cartLoading && styles.addBtnDisabled]}
                      onPress={(e) => handleAdd(product, e)}
                      disabled={cartLoading}
                    >
                      <Text style={styles.addBtnText}>Add</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Blinkit.background,
  },
  loadingText: { marginTop: 12, fontSize: 14, color: Blinkit.textMuted },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: 12,
    paddingHorizontal: 16,
    backgroundColor: Blinkit.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  backBtn: { marginRight: 12 },
  backBtnText: { fontSize: 16, color: Blinkit.primaryDark, fontWeight: '600' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Blinkit.text },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: Blinkit.cardBg,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Blinkit.background,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Blinkit.border,
  },
  filterChipText: { fontSize: 13, fontWeight: '600', color: Blinkit.text },
  filterChipArrow: { fontSize: 10, marginLeft: 4, color: Blinkit.textMuted },
  filterDropdown: {
    backgroundColor: Blinkit.cardBg,
    marginHorizontal: 16,
    marginTop: -4,
    marginBottom: 8,
    borderRadius: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Blinkit.border,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 3 },
    }),
  },
  filterOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  filterOptionActive: { backgroundColor: Blinkit.surface },
  filterOptionText: { fontSize: 14, color: Blinkit.text, fontWeight: '500' },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    width: CARD_WIDTH,
    marginRight: CARD_GAP,
    marginBottom: 16,
    backgroundColor: Blinkit.cardBg,
    borderRadius: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 3 },
    }),
  },
  cardRight: { marginRight: 0 },
  cardImageWrap: { position: 'relative' },
  cardImage: { width: '100%', height: 120, backgroundColor: Blinkit.border },
  cardContent: { padding: 10 },
  cardName: { fontSize: 13, fontWeight: '700', color: Blinkit.text, marginBottom: 6 },
  cardPrice: { fontSize: 15, fontWeight: '800', color: Blinkit.primaryDark, marginBottom: 8 },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Blinkit.border,
    borderRadius: 8,
    paddingVertical: 6,
  },
  qtyBtn: {
    minWidth: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Blinkit.cardBg,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Blinkit.border,
  },
  qtyValue: { fontSize: 14, fontWeight: '700', color: Blinkit.text, minWidth: 24, textAlign: 'center' },
  qtyBtnText: { fontSize: 18, color: Blinkit.primaryDark, fontWeight: '600' },
  addBtn: {
    backgroundColor: Blinkit.primary,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});

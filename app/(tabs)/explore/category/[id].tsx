import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import api from '../../../../services/api';
import { getApiOrigin, buildImageUrl } from '../../../../config/api';
import { useCart } from '../../../../contexts/CartContext';
import { VariantPickerModal } from '../../../../components/VariantPickerModal';
import { AppHeaderWithCategories } from '../../../../components/AppHeaderWithCategories';
import { ProductImage } from '../../../../components/ProductImage';
import { Blinkit, Spacing, Radius, Shadow, ShadowSm } from '../../../../constants/theme';
import { ProductListSkeleton } from '../../../../components/ui/SkeletonLoader';

const { width } = Dimensions.get('window');
const CARD_GAP = Spacing.md;
const CARD_WIDTH = (width - Spacing.lg * 2 - CARD_GAP) / 2;
const PLACEHOLDER_IMAGE = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400';

interface Category {
  id: number;
  name: string;
  slug: string;
  image?: string;
}

interface Product {
  id: number;
  name: string;
  slug: string;
  short_description?: string;
  base_price: number;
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
  if (inner?.data && Array.isArray(inner.data)) return inner.data;
  return [];
}

function extractOne<T>(res: any): T | null {
  const data = res?.data?.data ?? res?.data ?? res;
  return data && typeof data === 'object' ? data : null;
}

type SortKey = 'default' | 'price_asc' | 'price_desc' | 'name';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { addToCart, loading: cartLoading } = useCart();
  const [category, setCategory] = useState<Category | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);

  const load = async () => {
    if (!id) return;
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get(`/categories/${id}`),
        api.get(`/products?category_id=${id}&per_page=24`),
      ]);
      setCategory(extractOne<Category>(catRes));
      setProducts(extractList<Product>(prodRes));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const getProductPrice = (p: Product) => {
    if (p.min_price != null) return p.min_price;
    if (p.variants?.length) return Math.min(...p.variants.map((v) => v.price));
    return p.base_price;
  };

  const getProductImage = (p: Product) => {
    const origin = getApiOrigin();
    if (!p.images?.length) return undefined;
    const primary = p.images.find((i) => i.is_primary) || p.images[0];
    return buildImageUrl(origin, primary);
  };

  const getDiscountPercent = (p: Product) => {
    if (!p.base_price || p.base_price <= 0) return 0;
    const min = getProductPrice(p);
    return Math.round(((p.base_price - min) / p.base_price) * 100);
  };

  const handleAddPress = (product: Product, e: any) => {
    e.stopPropagation();
    setVariantPickerProduct(product);
  };

  const sortedProducts = [...products].sort((a, b) => {
    if (sortBy === 'price_asc') return getProductPrice(a) - getProductPrice(b);
    if (sortBy === 'price_desc') return getProductPrice(b) - getProductPrice(a);
    if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
    return 0;
  });

  if (loading) {
    return (
      <View style={styles.container}>
        <AppHeaderWithCategories />
        <View style={[styles.pageHeader, Shadow]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={Blinkit.text} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>Category</Text>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ProductListSkeleton count={6} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppHeaderWithCategories />
      <View style={[styles.pageHeader, Shadow]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Blinkit.text} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{category?.name ?? 'Category'}</Text>
      </View>

      {/* Filter / Sort bar */}
      <View style={[styles.sortBar, ShadowSm]}>
        <Text style={styles.sortLabel}>{sortedProducts.length} products</Text>
        <TouchableOpacity
          style={styles.sortBtn}
          onPress={() => setShowSortMenu(!showSortMenu)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="swap-vertical" size={20} color={Blinkit.primaryDark} />
          <Text style={styles.sortBtnText}>
            {sortBy === 'default' ? 'Sort' : sortBy === 'price_asc' ? 'Price: Low to High' : sortBy === 'price_desc' ? 'Price: High to Low' : 'Name'}
          </Text>
          <MaterialCommunityIcons name={showSortMenu ? 'chevron-up' : 'chevron-down'} size={20} color={Blinkit.textMuted} />
        </TouchableOpacity>
      </View>
      {showSortMenu && (
        <View style={[styles.sortMenu, ShadowSm]}>
          {(['default', 'price_asc', 'price_desc', 'name'] as SortKey[]).map((key) => (
            <TouchableOpacity
              key={key}
              style={[styles.sortOption, sortBy === key && styles.sortOptionActive]}
              onPress={() => { setSortBy(key); setShowSortMenu(false); }}
              activeOpacity={0.8}
            >
              <Text style={[styles.sortOptionText, sortBy === key && styles.sortOptionTextActive]}>
                {key === 'default' ? 'Default' : key === 'price_asc' ? 'Price: Low to High' : key === 'price_desc' ? 'Price: High to Low' : 'Name A–Z'}
              </Text>
              {sortBy === key && <MaterialCommunityIcons name="check" size={20} color={Blinkit.primaryDark} />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Blinkit.primaryDark} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {sortedProducts.map((product, index) => (
            <TouchableOpacity
              key={product.id}
              style={[styles.card, index % 2 === 1 && styles.cardRight]}
              onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
              activeOpacity={0.9}
            >
              <View style={styles.cardImageWrap}>
                <ProductImage
                  uri={getProductImage(product)}
                  placeholder={PLACEHOLDER_IMAGE}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
                {getDiscountPercent(product) > 0 && (
                  <View style={styles.discountBadge}>
                    <Text style={styles.discountBadgeText}>{getDiscountPercent(product)}% OFF</Text>
                  </View>
                )}
              </View>
              <View style={styles.cardContent}>
                <Text style={styles.cardName} numberOfLines={2}>{product.name}</Text>
                <Text style={styles.cardPrice}>₹{getProductPrice(product).toFixed(0)}</Text>
                <TouchableOpacity
                  style={[styles.addBtn, cartLoading && styles.addBtnDisabled]}
                  onPress={(e) => handleAddPress(product, e)}
                  disabled={cartLoading}
                  activeOpacity={0.8}
                >
                  <Text style={styles.addBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        {products.length === 0 && (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons name="package-variant-closed" size={48} color={Blinkit.textMuted} />
            <Text style={styles.empty}>No products in this category.</Text>
          </View>
        )}
        <View style={{ height: Platform.OS === 'ios' ? 100 : 80 }} />
      </ScrollView>

      <VariantPickerModal
        visible={!!variantPickerProduct}
        productId={variantPickerProduct?.id ?? 0}
        productName={variantPickerProduct?.name}
        initialVariants={variantPickerProduct?.variants}
        onClose={() => setVariantPickerProduct(null)}
        onAdd={async (productId, variantId) => addToCart(productId, 1, variantId)}
        onAddWithoutVariant={async (pid) => addToCart(pid, 1)}
        onViewDetails={() => {
          if (variantPickerProduct) router.push({ pathname: '/product/[id]', params: { id: String(variantPickerProduct.id) } });
          setVariantPickerProduct(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Blinkit.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  backBtn: { padding: 4, marginRight: 8 },
  title: { fontSize: 20, fontWeight: '800', color: Blinkit.text, flex: 1 },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Blinkit.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  sortLabel: { fontSize: 14, color: Blinkit.textMuted },
  sortBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: Radius.md, backgroundColor: Blinkit.surface },
  sortBtnText: { fontSize: 14, fontWeight: '600', color: Blinkit.primaryDark },
  sortMenu: {
    backgroundColor: Blinkit.cardBg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  sortOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: Spacing.lg },
  sortOptionActive: { backgroundColor: Blinkit.primaryLight + '40' },
  sortOptionText: { fontSize: 15, color: Blinkit.text },
  sortOptionTextActive: { fontWeight: '700', color: Blinkit.primaryDark },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.lg, paddingTop: Spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    width: CARD_WIDTH,
    marginRight: CARD_GAP,
    marginBottom: Spacing.lg,
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadow,
  },
  cardRight: { marginRight: 0 },
  cardImageWrap: { position: 'relative' },
  cardImage: { width: '100%', height: 130, backgroundColor: Blinkit.surface },
  discountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Blinkit.error,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
  },
  discountBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  cardContent: { padding: Spacing.md },
  cardName: { fontSize: 14, fontWeight: '700', color: Blinkit.text, marginBottom: 6 },
  cardPrice: { fontSize: 16, fontWeight: '800', color: Blinkit.primaryDark, marginBottom: 10 },
  addBtn: { backgroundColor: Blinkit.primaryDark, paddingVertical: 10, borderRadius: Radius.md, alignItems: 'center' },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  emptyWrap: { alignItems: 'center', paddingVertical: 48 },
  empty: { fontSize: 16, color: Blinkit.textMuted, marginTop: 12 },
});

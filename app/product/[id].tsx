import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  Alert,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Video, ResizeMode } from 'expo-av';
import api from '../../services/api';
import { getProductCache, setProductCache } from '../../services/cache';
import { getApiOrigin, buildImageUrl } from '../../config/api';
import { useCart } from '../../contexts/CartContext';
import { Blinkit, Spacing, Radius, Shadow } from '../../constants/theme';
import { ProductImage } from '../../components/ProductImage';
import { AppLoader } from '../../components/AppLoader';

const { width } = Dimensions.get('window');
const PLACEHOLDER_IMAGE = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400';

interface ProductVariant {
  id: number;
  name: string;
  price: number;
  stock_quantity?: number;
}

interface Product {
  id: number;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  base_price: number;
  category_id?: number;
  min_price?: number;
  max_price?: number;
  images?: Array<{ id: number; image_path: string; image_url?: string; is_primary: boolean; sort_order?: number }>;
  video_url?: string | null;
  video_path?: string | null;
  variants?: ProductVariant[];
}

function extractOne<T>(res: any): T | null {
  const data = res?.data?.data ?? res?.data ?? res;
  return data && typeof data === 'object' ? data : null;
}

function extractList<T>(res: any): T[] {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  const inner = data?.data ?? data?.data?.data;
  if (Array.isArray(inner)) return inner;
  return [];
}

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { addToCart, cart, cartCount, loading: cartLoading } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<number | undefined>(undefined);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const cached = await getProductCache(id);
      if (cached && !cancelled) {
        setProduct(cached);
        if (cached?.variants?.length) setSelectedVariantId(cached.variants[0].id);
        setLoading(false);
      }
      try {
        const res = await api.get(`/products/${id}`);
        if (cancelled) return;
        const p = extractOne<Product>(res);
        setProduct(p);
        if (p?.variants?.length) setSelectedVariantId(p.variants[0].id);
        if (p) await setProductCache(id, p);
      } catch (e) {
        if (!cancelled) setLoading(false);
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (!product?.category_id) return;
    api
      .get(`/products?category_id=${product.category_id}&per_page=8`)
      .then((res) => {
        const list = extractList<Product>(res).filter((p) => p.id !== product.id);
        setSimilarProducts(list.slice(0, 8));
      })
      .catch(() => {});
  }, [product?.id, product?.category_id]);

  const getProductImage = (p: Product) => {
    const origin = getApiOrigin();
    if (!p.images?.length) return undefined;
    const primary = p.images.find((i) => i.is_primary) || p.images[0];
    return buildImageUrl(origin, primary);
  };

  const getProductImageUrls = (p: Product): string[] => {
    const origin = getApiOrigin();
    if (!p.images?.length) return [];
    const sorted = [...p.images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const primaryFirst = sorted.find((i) => i.is_primary);
    const rest = sorted.filter((i) => !i.is_primary);
    const ordered = primaryFirst ? [primaryFirst, ...rest] : sorted;
    return ordered
      .map((img) => buildImageUrl(origin, img))
      .filter((url): url is string => !!url);
  };

  const imageUrls = product ? getProductImageUrls(product) : [];
  const hasVideo = !!(product?.video_url ?? product?.video_path);
  const videoUri = product?.video_url ?? (product?.video_path ? `${getApiOrigin().replace(/\/$/, '')}/storage/${(product.video_path as string).replace(/^\/+/, '')}` : null) ?? null;

  type SliderItem = { type: 'image'; uri: string } | { type: 'video'; uri: string };
  const sliderItems: SliderItem[] = [
    ...imageUrls.map((uri) => ({ type: 'image' as const, uri })),
    ...(hasVideo && videoUri ? [{ type: 'video' as const, uri: videoUri }] : []),
  ];
  const hasSlider = sliderItems.length > 0;

  const getDisplayPrice = (): number => {
    if (!product) return 0;
    if (selectedVariantId && product.variants?.length) {
      const v = product.variants.find((x) => x.id === selectedVariantId);
      const p = v?.price ?? product.base_price;
      return Number(p) || 0;
    }
    const p = product.min_price ?? product.base_price;
    return Number(p) || 0;
  };

  const displayPrice = getDisplayPrice();
  const safePrice = typeof displayPrice === 'number' && !Number.isNaN(displayPrice) ? displayPrice : 0;
  const displayPriceStr = safePrice.toFixed(0);

  const handleAddToCart = async () => {
    if (!product) return;
    if (product.variants?.length && !selectedVariantId) {
      Alert.alert('Select option', 'Please select a variant.');
      return;
    }
    try {
      await addToCart(product.id, quantity, selectedVariantId);
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1500);
    } catch (e: any) {
      const message = e?.message ?? e.response?.data?.message ?? 'Could not add to cart.';
      Alert.alert('Error', message);
    }
  };

  const cartSubtotal = cart?.subtotal ?? 0;
  const showViewCartBar = cartCount > 0;
  const [sliderIndex, setSliderIndex] = useState(0);
  const sliderRef = useRef<FlatList>(null);

  const onSliderScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setSliderIndex(i);
  };

  useEffect(() => {
    if (!hasSlider || sliderItems.length < 2) return;
    const interval = setInterval(() => {
      setSliderIndex((prev) => {
        const next = (prev + 1) % sliderItems.length;
        sliderRef.current?.scrollToOffset({ offset: next * width, animated: true });
        return next;
      });
    }, 6000);
    return () => clearInterval(interval);
  }, [hasSlider, sliderItems.length]);

  if (loading || !product) {
    return <AppLoader message="Loading product..." />;
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroWrap}>
          {hasSlider ? (
            <FlatList
              ref={sliderRef}
              data={sliderItems}
              horizontal
              pagingEnabled
              decelerationRate={0.92}
              snapToInterval={width}
              snapToAlignment="start"
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onSliderScroll}
              keyExtractor={(item, index) => `${item.type}-${index}`}
              renderItem={({ item, index }) =>
                item.type === 'video' ? (
                  <View style={styles.heroImage}>
                    <Video
                      source={{ uri: item.uri }}
                      style={StyleSheet.absoluteFill}
                      resizeMode={ResizeMode.CONTAIN}
                      shouldPlay={sliderIndex === index}
                      isMuted
                      isLooping
                    />
                  </View>
                ) : (
                  <ProductImage uri={item.uri} placeholder={PLACEHOLDER_IMAGE} style={styles.heroImage} resizeMode="cover" />
                )
              }
            />
          ) : (
            <ProductImage uri={getProductImage(product)} placeholder={PLACEHOLDER_IMAGE} style={styles.heroImage} resizeMode="cover" />
          )}
          {sliderItems.length > 1 && (
            <View style={styles.sliderDots}>
              {sliderItems.map((_, i) => (
                <View key={i} style={[styles.sliderDot, i === sliderIndex && styles.sliderDotActive]} />
              ))}
            </View>
          )}
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.9}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.name}>{product.name}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{displayPriceStr}</Text>
            {product.base_price > safePrice && (
              <Text style={styles.originalPrice}>₹{Number(product.base_price).toFixed(0)}</Text>
            )}
          </View>
          {product.short_description ? (
            <Text style={styles.shortDesc}>{product.short_description}</Text>
          ) : null}

          {product.variants && product.variants.length > 0 && (
            <View style={styles.variantSection}>
              <Text style={styles.variantLabel}>Choose option</Text>
              <View style={styles.variantRow}>
                {product.variants.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={[
                      styles.variantChip,
                      selectedVariantId === v.id && styles.variantChipActive,
                    ]}
                    onPress={() => setSelectedVariantId(v.id)}
                  >
                    <Text
                      style={[
                        styles.variantChipText,
                        selectedVariantId === v.id && styles.variantChipTextActive,
                      ]}
                    >
                      {v.name} · ₹{(Number(v.price) || 0).toFixed(0)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.quantityRow}>
            <Text style={styles.quantityLabel}>Quantity</Text>
            <View style={styles.quantityControls}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Text style={styles.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{quantity}</Text>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => setQuantity((q) => q + 1)}
              >
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.addToCartBtn, cartLoading && styles.addToCartBtnDisabled, addedFeedback && styles.addToCartBtnAdded]}
            onPress={handleAddToCart}
            disabled={cartLoading}
          >
            <Text style={styles.addToCartBtnText}>
              {cartLoading ? 'Adding…' : addedFeedback ? 'Added ✓' : `Add to Cart · ₹${(safePrice * quantity).toFixed(0)}`}
            </Text>
          </TouchableOpacity>
        </View>

        {product.description ? (
          <View style={styles.descCard}>
            <Text style={styles.descTitle}>Description</Text>
            <Text style={styles.desc}>{product.description}</Text>
          </View>
        ) : null}

        {similarProducts.length > 0 ? (
          <View style={styles.similarSection}>
            <Text style={styles.similarTitle}>Similar products</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.similarScroll}
            >
              {similarProducts.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.similarCard}
                  onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(p.id) } })}
                  activeOpacity={0.9}
                >
                  <ProductImage
                    uri={getProductImage(p)}
                    placeholder={PLACEHOLDER_IMAGE}
                    style={styles.similarImage}
                    resizeMode="cover"
                  />
                  <Text style={styles.similarName} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.similarPrice}>
                    ₹{(p.min_price ?? p.base_price ?? 0).toFixed(0)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}
        <View style={{ height: showViewCartBar ? 80 : 24 }} />
      </ScrollView>

      {showViewCartBar && (
        <View style={styles.viewCartBar}>
          <View style={styles.viewCartLeft}>
            <Text style={styles.viewCartSummary}>
              {cartCount} Item{cartCount !== 1 ? 's' : ''} | ₹{cartSubtotal.toFixed(0)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.viewCartBtn}
            onPress={() => router.push('/(tabs)/cart')}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons name="cart" size={20} color="#fff" />
            <Text style={styles.viewCartBtnText}>VIEW CART</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { flex: 1 },
  heroWrap: {
    position: 'relative',
    width,
    height: width,
    backgroundColor: '#e2e8f0',
  },
  heroImage: {
    width,
    height: width,
  },
  sliderDots: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  sliderDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  sliderDotActive: {
    backgroundColor: '#fff',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  backBtn: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 54 : 44,
    left: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
  },
  backBtnText: { fontSize: 16, color: Blinkit.primaryDark, fontWeight: '600' },
  card: {
    marginTop: -24,
    marginHorizontal: Spacing.lg,
    padding: Spacing.xxl,
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.xl,
    ...Shadow,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 12 },
  price: { fontSize: 28, fontWeight: '800', color: Blinkit.primaryDark },
  originalPrice: { fontSize: 18, color: '#94a3b8', textDecorationLine: 'line-through' },
  shortDesc: { fontSize: 15, color: '#64748b', lineHeight: 22, marginBottom: 20 },
  variantSection: { marginBottom: 24 },
  variantLabel: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 12 },
  variantRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  variantChip: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  variantChipActive: { backgroundColor: '#0D9488' },
  variantChipText: { fontSize: 14, color: '#475569', fontWeight: '600' },
  variantChipTextActive: { color: '#fff' },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  quantityLabel: { fontSize: 14, fontWeight: '700', color: '#334155' },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: { fontSize: 22, color: Blinkit.primaryDark, fontWeight: '600' },
  qtyValue: { fontSize: 18, fontWeight: '800', color: '#0f172a', minWidth: 28, textAlign: 'center' },
  addToCartBtn: {
    backgroundColor: Blinkit.primaryDark,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
  },
  addToCartBtnDisabled: { opacity: 0.7 },
  addToCartBtnAdded: { backgroundColor: '#059669' },
  addToCartBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  viewCartBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.md,
    backgroundColor: Blinkit.primaryDark,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    ...Shadow,
  },
  viewCartLeft: { flex: 1 },
  viewCartSummary: { color: '#fff', fontSize: 16, fontWeight: '700' },
  viewCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  viewCartBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  descCard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    padding: Spacing.xxl,
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.lg,
    ...Shadow,
  },
  descTitle: { fontSize: 16, fontWeight: '700', color: '#334155', marginBottom: 12 },
  desc: { fontSize: 15, color: '#64748b', lineHeight: 24 },
  similarSection: { marginTop: 24, marginHorizontal: 16 },
  similarTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  similarScroll: { gap: 12, paddingRight: 16 },
  similarCard: { width: 120 },
  similarImage: { width: 120, height: 120, borderRadius: 12, backgroundColor: '#e2e8f0' },
  similarName: { fontSize: 13, fontWeight: '600', color: '#1e293b', marginTop: 6, marginBottom: 2 },
  similarPrice: { fontSize: 14, fontWeight: '700', color: Blinkit.primaryDark },
});

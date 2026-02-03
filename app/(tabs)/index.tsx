import React, { useState, useEffect, useRef } from 'react';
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
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCart } from '../../contexts/CartContext';
import api, { getApiErrorMessage, isApiTimeoutError } from '../../services/api';
import { getHomeCache, setHomeCache } from '../../services/cache';
import { getApiOrigin, buildImageUrl } from '../../config/api';
import { VariantPickerModal } from '../../components/VariantPickerModal';
import { AppHeaderWithCategories } from '../../components/AppHeaderWithCategories';
import { ProductImage } from '../../components/ProductImage';
import { AppLoader } from '../../components/AppLoader';
import { Blinkit, Spacing, Radius, Shadow } from '../../constants/theme';

const { width } = Dimensions.get('window');
const CARD_GAP = 12;
const HORIZONTAL_CARD_WIDTH = 160;
const HORIZONTAL_IMAGE_HEIGHT = 100;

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
  discount_price?: number;
  min_price?: number;
  max_price?: number;
  category?: Category;
  images?: Array<{ id: number; image_path: string; image_url?: string; is_primary: boolean }>;
  variants?: Array<{ id: number; name: string; price: number; stock_quantity: number }>;
}

function extractList<T>(response: any, key?: string): T[] {
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  const inner = key ? data?.[key] : data?.data ?? data?.data?.data;
  if (Array.isArray(inner)) return inner;
  if (inner?.data && Array.isArray(inner.data)) return inner.data;
  return [];
}

const PROMO_SLIDES = [
  { id: '1', title: 'Free delivery on first order', subtitle: 'Use code WELCOME', bg: Blinkit.primary },
  { id: '2', title: 'Up to 30% off', subtitle: 'On selected items', bg: Blinkit.primaryDark },
  { id: '3', title: 'Fresh & fast', subtitle: 'Delivery in 10 mins', bg: '#1e40af' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { addToCart, updateQuantity, removeItem, cart, loading: cartLoading } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [frequentlyBought, setFrequentlyBought] = useState<Product[]>([]);
  const [categoriesWithProducts, setCategoriesWithProducts] = useState<Array<{ category: Category; products: Product[] }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const sliderScrollRef = useRef<ScrollView>(null);
  const sliderIndex = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await getHomeCache();
      if (cached && !cancelled) {
        setProducts(cached.products ?? []);
        setFeaturedProducts(cached.featuredProducts ?? []);
        setFrequentlyBought(cached.frequentlyBought ?? []);
        setCategoriesWithProducts(cached.categoriesWithProducts ?? []);
        setLoading(false);
      }
      await loadData();
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [loading]);

  useEffect(() => {
    const t = setInterval(() => {
      sliderIndex.current = (sliderIndex.current + 1) % PROMO_SLIDES.length;
      sliderScrollRef.current?.scrollTo({
        x: width * sliderIndex.current,
        animated: true,
      });
    }, 4000);
    return () => clearInterval(t);
  }, []);

  const loadCategoriesWithProducts = async (): Promise<Array<{ category: Category; products: Product[] }>> => {
    try {
      const catRes = await api.get('/categories');
      const categoriesList = extractList<Category>(catRes).slice(0, 6);
      const withProducts = await Promise.all(
        categoriesList.map(async (cat) => {
          const prodRes = await api.get(`/products?category_id=${cat.id}&per_page=6`);
          return { category: cat, products: extractList<Product>(prodRes) };
        })
      );
      const filtered = withProducts.filter((x) => x.products.length > 0);
      setCategoriesWithProducts(filtered);
      return filtered;
    } catch (e) {
      console.error('Error loading categories with products:', e);
      return [];
    }
  };

  const loadData = async () => {
    try {
      const [productsRes, featuredRes, frequentlyRes] = await Promise.all([
        api.get('/products?per_page=24'),
        api.get('/products?featured=1&per_page=8'),
        api.get('/products?per_page=6'),
      ]);
      const productsList = extractList<Product>(productsRes);
      const featuredList = extractList<Product>(featuredRes);
      const frequentlyList = extractList<Product>(frequentlyRes);
      setProducts(productsList);
      setFeaturedProducts(featuredList);
      setFrequentlyBought(frequentlyList);
      const categoriesWithProductsList = await loadCategoriesWithProducts();
      await setHomeCache({
        products: productsList,
        featuredProducts: featuredList,
        frequentlyBought: frequentlyList,
        categoriesWithProducts: categoriesWithProductsList,
      });
    } catch (error) {
      console.error('Error loading data:', error);
      if (isApiTimeoutError(error)) {
        Alert.alert('Request timed out', getApiErrorMessage(error), [{ text: 'OK' }]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const getProductPrice = (product: Product) => {
    if (product.min_price !== undefined && product.max_price !== undefined) {
      return product.min_price === product.max_price
        ? product.min_price
        : product.min_price;
    }
    if (product.variants?.length) {
      return Math.min(...product.variants.map((v) => v.price));
    }
    return product.discount_price ?? product.base_price;
  };

  const getProductPriceText = (product: Product) => {
    const price = getProductPrice(product);
    return `₹${Number(price ?? 0).toFixed(0)}`;
  };

  const getDiscountPercent = (product: Product) => {
    if (!product.discount_price || product.base_price <= 0) return 0;
    return Math.round(((product.base_price - product.discount_price) / product.base_price) * 100);
  };

  const getProductImage = (product: Product) => {
    const origin = getApiOrigin();
    if (!product.images?.length) return undefined;
    const primary = product.images.find((img) => img.is_primary) || product.images[0];
    return buildImageUrl(origin, primary);
  };

  const placeholderImage = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400';

  /** Quantity/weight label from first variant (e.g. "300 g") or short description */
  const getQuantityLabel = (product: Product) => {
    if (product.variants?.length && product.variants[0].name) return product.variants[0].name;
    return product.short_description?.replace(/\s*[–-].*$/i, '').trim().slice(0, 20) || null;
  };

  /** Find cart line for this product (match product_id and variant if applicable) */
  const getCartItem = (product: Product) => {
    if (!cart?.items?.length) return null;
    return cart.items.find((item) => {
      if (item.product_id !== product.id) return false;
      if (product.variants?.length) return product.variants.some((v) => v.id === item.product_variant_id);
      return item.product_variant_id == null;
    }) ?? null;
  };

  const handleUpdateQty = async (product: Product, delta: number) => {
    const item = getCartItem(product);
    if (!item) return;
    const newQty = item.quantity + delta;
    if (newQty < 1) {
      await removeItem(item.id);
    } else {
      await updateQuantity(item.id, newQty);
    }
  };

  const searchLower = searchQuery.trim().toLowerCase();
  const filteredProducts = searchLower
    ? products.filter((p) => p.name.toLowerCase().includes(searchLower))
    : products;
  const filteredFeatured = searchLower
    ? featuredProducts.filter((p) => p.name.toLowerCase().includes(searchLower))
    : featuredProducts;
  const filteredFrequently = searchLower
    ? frequentlyBought.filter((p) => p.name.toLowerCase().includes(searchLower))
    : frequentlyBought;
  const homeProductsCount = 6;
  const productsForHome = filteredProducts.slice(0, homeProductsCount);

  const handleAddPress = (product: Product, e: any) => {
    e.stopPropagation();
    // Always open variant modal: user picks variant, or modal fetches product and shows options.
    // Avoids 422 "Product variant is required" when the list didn't include variants.
    setVariantPickerProduct(product);
  };

  if (loading) {
    return <AppLoader message="Loading..." />;
  }

  return (
    <View style={styles.container}>
      <AppHeaderWithCategories
        showSearch
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Blinkit.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Promo banner carousel */}
          <View style={styles.sliderSection}>
            <ScrollView
              ref={sliderScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={width - Spacing.lg}
              snapToAlignment="start"
              contentContainerStyle={styles.sliderContent}
            >
              {PROMO_SLIDES.map((slide) => (
                <View key={slide.id} style={[styles.sliderSlide, { backgroundColor: slide.bg }]}>
                  <Text style={styles.sliderTitle}>{slide.title}</Text>
                  <Text style={styles.sliderSubtitle}>{slide.subtitle}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Frequently Bought */}
          {filteredFrequently.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Frequently Bought</Text>
                <View style={styles.sectionBadge} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.featuredScroll}
              >
                {filteredFrequently.map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.featuredCard}
                    onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.featuredImageWrap}>
                      <ProductImage
                        uri={getProductImage(product)}
                        placeholder={placeholderImage}
                        style={styles.featuredImage}
                        resizeMode="cover"
                      />
                      {getDiscountPercent(product) > 0 && (
                        <View style={[styles.discountBadge, styles.discountBadgeTopRight]}>
                          <Text style={styles.discountBadgeText}>{getDiscountPercent(product)}% OFF</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.featuredContent}>
                      <View style={styles.featuredContentTop}>
                        <Text style={styles.featuredName} numberOfLines={2}>{product.name}</Text>
                        {getQuantityLabel(product) ? (
                          <Text style={styles.featuredQty} numberOfLines={1}>{getQuantityLabel(product)}</Text>
                        ) : null}
                      </View>
                      <View style={styles.featuredActions}>
                        <View style={styles.featuredPriceRow}>
                          <Text style={styles.featuredPrice}>{getProductPriceText(product)}</Text>
                          {product.base_price > (product.discount_price ?? product.base_price) && (
                            <Text style={styles.featuredOriginalPrice}>₹{product.base_price}</Text>
                          )}
                        </View>
                        {getCartItem(product) ? (
                          <View style={styles.qtyRow}>
                            <TouchableOpacity
                              style={styles.qtyBtn}
                              onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, -1); }}
                              disabled={cartLoading}
                            >
                              <Text style={styles.qtyBtnText}>−</Text>
                            </TouchableOpacity>
                            <Text style={styles.qtyValue}>{getCartItem(product)!.quantity}</Text>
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
                            style={[styles.addBtn, styles.addBtnCompact, cartLoading && styles.addBtnDisabled]}
                            onPress={(e) => handleAddPress(product, e)}
                            disabled={cartLoading}
                          >
                            <Text style={[styles.addBtnText, styles.addBtnTextCompact]}>Add</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Featured products */}
          {filteredFeatured.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Featured</Text>
                <View style={styles.sectionBadge} />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.featuredScroll}
              >
                {filteredFeatured.map((product) => (
                <TouchableOpacity
                  key={product.id}
                  style={styles.featuredCard}
                  onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
                  activeOpacity={0.9}
                >
                  <View style={styles.featuredImageWrap}>
                  <ProductImage
                    uri={getProductImage(product)}
                    placeholder={placeholderImage}
                    style={styles.featuredImage}
                    resizeMode="cover"
                  />
                    {getDiscountPercent(product) > 0 && (
                      <View style={[styles.discountBadge, styles.discountBadgeTopRight]}>
                        <Text style={styles.discountBadgeText}>
                          {getDiscountPercent(product)}% OFF
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.featuredContent}>
                    <View style={styles.featuredContentTop}>
                      <Text style={styles.featuredName} numberOfLines={2}>
                        {product.name}
                      </Text>
                      {getQuantityLabel(product) ? (
                        <Text style={styles.featuredQty} numberOfLines={1}>
                          {getQuantityLabel(product)}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.featuredActions}>
                      <View style={styles.featuredPriceRow}>
                        <Text style={styles.featuredPrice}>
                          {getProductPriceText(product)}
                        </Text>
                        {product.base_price > (product.discount_price ?? product.base_price) && (
                          <Text style={styles.featuredOriginalPrice}>₹{product.base_price}</Text>
                        )}
                      </View>
                      {getCartItem(product) ? (
                        <View style={styles.qtyRow}>
                          <TouchableOpacity
                            style={styles.qtyBtn}
                            onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, -1); }}
                            disabled={cartLoading}
                          >
                            <Text style={styles.qtyBtnText}>−</Text>
                          </TouchableOpacity>
                          <Text style={styles.qtyValue}>{getCartItem(product)!.quantity}</Text>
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
                          style={[styles.addBtn, styles.addBtnCompact, cartLoading && styles.addBtnDisabled]}
                          onPress={(e) => handleAddPress(product, e)}
                          disabled={cartLoading}
                        >
                          <Text style={[styles.addBtnText, styles.addBtnTextCompact]}>Add</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          )}

          {/* Products (limited) + View all */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Products</Text>
              <View style={styles.sectionBadge} />
            </View>
            {productsForHome.length === 0 ? (
              <Text style={styles.emptySearch}>
                {searchQuery.trim() ? 'No products match your search.' : 'No products yet.'}
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productsRowScroll}
              >
                {productsForHome.map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.productTile}
                    onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.productTileImageWrap}>
                      <ProductImage
                        uri={getProductImage(product)}
                        placeholder={placeholderImage}
                        style={styles.productTileImage}
                        resizeMode="cover"
                      />
                      {getDiscountPercent(product) > 0 && (
                        <View style={[styles.discountBadge, styles.discountBadgeTopRight]}>
                          <Text style={styles.discountBadgeText}>
                            {getDiscountPercent(product)}% OFF
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.productTileContent}>
                      <View style={styles.productTileTop}>
                        <Text style={styles.productTileName} numberOfLines={2}>
                          {product.name}
                        </Text>
                        {getQuantityLabel(product) ? (
                          <Text style={styles.productTileQty} numberOfLines={1}>
                            {getQuantityLabel(product)}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.productTileActions}>
                        <View style={styles.productTilePriceRow}>
                          <Text style={styles.productTilePrice}>
                            {getProductPriceText(product)}
                          </Text>
                          {product.discount_price && product.base_price > (product.discount_price ?? 0) && (
                            <Text style={styles.productOriginalPrice}>
                              ₹{product.base_price}
                            </Text>
                          )}
                        </View>
                        {getCartItem(product) ? (
                          <View style={styles.qtyRow}>
                            <TouchableOpacity
                              style={styles.qtyBtn}
                              onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, -1); }}
                              disabled={cartLoading}
                            >
                              <Text style={styles.qtyBtnText}>−</Text>
                            </TouchableOpacity>
                            <Text style={styles.qtyValue}>{getCartItem(product)!.quantity}</Text>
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
                            style={[styles.addBtn, styles.addBtnCompact, cartLoading && styles.addBtnDisabled]}
                            onPress={(e) => handleAddPress(product, e)}
                            disabled={cartLoading}
                          >
                            <Text style={[styles.addBtnText, styles.addBtnTextCompact]}>Add</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            <TouchableOpacity
              style={styles.viewAllBtn}
              onPress={() => router.push('/products' as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.viewAllBtnText}>View all products</Text>
            </TouchableOpacity>
          </View>

          {/* Category-wise products */}
          {categoriesWithProducts.map(({ category, products: catProducts }) => (
            <View key={category.id} style={styles.section}>
              <View style={[styles.sectionHeader, styles.sectionHeaderRow]}>
                <Text style={styles.sectionTitle}>{category.name}</Text>
                <TouchableOpacity
                  onPress={() => router.push({ pathname: '/explore/category/[id]', params: { id: String(category.id) } })}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Text style={styles.viewAllLink}>View all</Text>
                </TouchableOpacity>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productsRowScroll}
              >
                {catProducts.map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={styles.productTile}
                    onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })}
                    activeOpacity={0.9}
                  >
                    <View style={styles.productTileImageWrap}>
                      <ProductImage
                        uri={getProductImage(product)}
                        placeholder={placeholderImage}
                        style={styles.productTileImage}
                        resizeMode="cover"
                      />
                      {getDiscountPercent(product) > 0 && (
                        <View style={[styles.discountBadge, styles.discountBadgeTopRight]}>
                          <Text style={styles.discountBadgeText}>{getDiscountPercent(product)}% OFF</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.productTileContent}>
                      <View style={styles.productTileTop}>
                        <Text style={styles.productTileName} numberOfLines={2}>{product.name}</Text>
                        {getQuantityLabel(product) ? (
                          <Text style={styles.productTileQty} numberOfLines={1}>{getQuantityLabel(product)}</Text>
                        ) : null}
                      </View>
                      <View style={styles.productTileActions}>
                        <View style={styles.productTilePriceRow}>
                          <Text style={styles.productTilePrice}>{getProductPriceText(product)}</Text>
                          {product.discount_price && product.base_price > (product.discount_price ?? 0) && (
                            <Text style={styles.productOriginalPrice}>₹{product.base_price}</Text>
                          )}
                        </View>
                        {getCartItem(product) ? (
                          <View style={styles.qtyRow}>
                            <TouchableOpacity
                              style={styles.qtyBtn}
                              onPress={(e) => { e.stopPropagation(); handleUpdateQty(product, -1); }}
                              disabled={cartLoading}
                            >
                              <Text style={styles.qtyBtnText}>−</Text>
                            </TouchableOpacity>
                            <Text style={styles.qtyValue}>{getCartItem(product)!.quantity}</Text>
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
                            style={[styles.addBtn, styles.addBtnCompact, cartLoading && styles.addBtnDisabled]}
                            onPress={(e) => handleAddPress(product, e)}
                            disabled={cartLoading}
                          >
                            <Text style={[styles.addBtnText, styles.addBtnTextCompact]}>Add</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ))}

          <View style={{ height: Platform.OS === 'ios' ? 100 : 80 }} />
        </Animated.View>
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
  container: {
    flex: 1,
    backgroundColor: Blinkit.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Blinkit.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: Blinkit.textMuted,
  },
  scrollView: { flex: 1 },
  scrollContent: { paddingTop: Spacing.md, paddingBottom: Spacing.xxl },
  sliderSection: { marginTop: Spacing.lg, marginBottom: Spacing.lg },
  sliderContent: { paddingHorizontal: Spacing.lg },
  sliderSlide: {
    width: width - Spacing.lg * 2,
    marginRight: Spacing.lg,
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.xl,
    minHeight: 110,
    justifyContent: 'center',
    borderRadius: Radius.lg,
    ...Shadow,
  },
  sliderTitle: { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 6 },
  sliderSubtitle: { fontSize: 15, color: 'rgba(255,255,255,0.95)', fontWeight: '600' },
  section: { marginTop: Spacing.xxl },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionHeaderRow: { justifyContent: 'space-between' },
  viewAllLink: { fontSize: 14, fontWeight: '600', color: Blinkit.primaryDark },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Blinkit.text,
  },
  sectionBadge: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: Blinkit.primary,
  },
  emptySearch: {
    fontSize: 14,
    color: Blinkit.textMuted,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  featuredScroll: {
    paddingHorizontal: 16,
    paddingRight: 24,
    gap: 12,
  },
  featuredCard: {
    width: 152,
    minHeight: 268,
    backgroundColor: Blinkit.cardBg,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: { elevation: 5 },
    }),
  },
  featuredImageWrap: { position: 'relative' },
  featuredImage: {
    width: '100%',
    height: 120,
    backgroundColor: Blinkit.border,
  },
  featuredContent: {
    padding: 12,
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 148,
  },
  featuredContentTop: { marginBottom: 8 },
  featuredName: {
    fontSize: 14,
    fontWeight: '700',
    color: Blinkit.text,
    marginBottom: 2,
  },
  featuredQty: {
    fontSize: 11,
    color: Blinkit.textMuted,
    marginBottom: 4,
  },
  featuredPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  featuredActions: { marginTop: 'auto' },
  featuredPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: Blinkit.primaryDark,
  },
  featuredOriginalPrice: {
    fontSize: 12,
    color: Blinkit.textMuted,
    textDecorationLine: 'line-through',
  },
  productsRowScroll: {
    paddingHorizontal: 16,
    paddingRight: 24,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  productTile: {
    width: HORIZONTAL_CARD_WIDTH,
    minHeight: 248,
    backgroundColor: Blinkit.cardBg,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
    }),
  },
  productTileImageWrap: { position: 'relative' },
  productTileImage: {
    width: '100%',
    height: HORIZONTAL_IMAGE_HEIGHT,
    backgroundColor: Blinkit.border,
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: Blinkit.error,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
  },
  discountBadgeTopRight: { left: undefined, right: 8 },
  discountBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  productTileContent: {
    padding: 10,
    flex: 1,
    justifyContent: 'space-between',
    minHeight: 148,
  },
  productTileTop: { marginBottom: 8 },
  productTileName: {
    fontSize: 13,
    fontWeight: '700',
    color: Blinkit.text,
    marginBottom: 2,
  },
  productTileQty: {
    fontSize: 11,
    color: Blinkit.textMuted,
    marginBottom: 4,
  },
  productTilePriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  productTileActions: { marginTop: 'auto' },
  productTilePrice: {
    fontSize: 15,
    fontWeight: '800',
    color: Blinkit.primaryDark,
  },
  productOriginalPrice: {
    fontSize: 11,
    color: Blinkit.textMuted,
    textDecorationLine: 'line-through',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Blinkit.border,
    borderRadius: 10,
    paddingVertical: 6,
  },
  qtyBtn: {
    minWidth: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Blinkit.cardBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Blinkit.border,
  },
  qtyValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Blinkit.text,
    minWidth: 24,
    textAlign: 'center',
  },
  qtyBtnText: { fontSize: 18, color: Blinkit.primaryDark, fontWeight: '600' },
  addBtn: {
    backgroundColor: Blinkit.primary,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  addBtnCompact: {
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  addBtnTextCompact: { fontSize: 12 },
  viewAllBtn: {
    marginTop: 16,
    marginHorizontal: 16,
    backgroundColor: Blinkit.cardBg,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Blinkit.primary,
  },
  viewAllBtnText: { fontSize: 15, fontWeight: '700', color: Blinkit.primary },
});

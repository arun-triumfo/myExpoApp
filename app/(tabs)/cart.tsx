import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCart } from '../../contexts/CartContext';
import { getApiOrigin, buildImageUrl } from '../../config/api';
import { AppHeaderWithCategories } from '../../components/AppHeaderWithCategories';
import { Blinkit, Spacing, Radius, Shadow } from '../../constants/theme';
import { ProductImage } from '../../components/ProductImage';
import { AppLoader } from '../../components/AppLoader';
import { CartItemSkeleton } from '../../components/ui/SkeletonLoader';

const PLACEHOLDER_IMAGE = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200';

export default function CartScreen() {
  const router = useRouter();
  const { cart, loading, fetchCart, updateQuantity, removeItem } = useCart();
  const [refreshing, setRefreshing] = React.useState(false);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCart();
    setRefreshing(false);
  };

  const getProductImage = (item: {
    product?: {
      images?: Array<{ image_path?: string; image_url?: string; is_primary?: boolean }>;
      image_url?: string;
      image_path?: string;
    };
  }) => {
    const origin = getApiOrigin();
    const product = item.product;
    if (!product) return undefined;
    const images = product.images;
    if (images?.length) {
      const primary = images.find((i) => Boolean(i.is_primary)) || images[0];
      const url = buildImageUrl(origin, primary as { image_url?: string; image_path?: string });
      if (url) return url;
    }
    if (product.image_url || product.image_path) {
      return buildImageUrl(origin, { image_url: product.image_url, image_path: product.image_path });
    }
    return undefined;
  };

  const handleUpdateQty = async (cartItemId: number, newQty: number) => {
    if (newQty < 1) return;
    try {
      await updateQuantity(cartItemId, newQty);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemove = async (cartItemId: number) => {
    try {
      await removeItem(cartItemId);
    } catch (e) {
      console.error(e);
    }
  };

  if (loading && !cart) {
    return (
      <View style={styles.container}>
        <AppHeaderWithCategories />
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Cart</Text>
        </View>
        <View style={styles.skeletonWrap}>
          <CartItemSkeleton />
          <CartItemSkeleton />
          <CartItemSkeleton />
        </View>
      </View>
    );
  }

  const isEmpty = !cart?.items?.length;

  return (
    <View style={styles.container}>
      <AppHeaderWithCategories />
      <View style={[styles.header, Shadow]}>
        <Text style={styles.headerTitle}>My Cart</Text>
        {cart && cart.total_items > 0 && (
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>{cart.total_items} item{cart.total_items !== 1 ? 's' : ''}</Text>
          </View>
        )}
      </View>

      {isEmpty ? (
        <View style={styles.emptyWrap}>
          <View style={[styles.emptyCard, Shadow]}>
            <View style={styles.emptyIconWrap}>
              <MaterialCommunityIcons name="cart-outline" size={64} color={Blinkit.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptySub}>Add groceries from Home or Categories to get started.</Text>
            <TouchableOpacity style={styles.shopBtn} onPress={() => router.push('/(tabs)')} activeOpacity={0.85}>
              <MaterialCommunityIcons name="storefront-outline" size={20} color="#fff" />
              <Text style={styles.shopBtnText}>Shop Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Blinkit.primaryDark} />}
            showsVerticalScrollIndicator={false}
          >
            {cart?.items?.map((item) => (
              <View key={item.id} style={[styles.itemCard, Shadow]}>
                <ProductImage
                  uri={getProductImage(item)}
                  placeholder={PLACEHOLDER_IMAGE}
                  style={styles.itemImage}
                  resizeMode="cover"
                />
                <View style={styles.itemContent}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.product?.name ?? 'Product'}
                  </Text>
                  {item.variant && (
                    <Text style={styles.itemVariant}>{item.variant.name}</Text>
                  )}
                  <View style={styles.itemPriceRow}>
                    <Text style={styles.itemPrice}>₹{(Number(item.price ?? 0) * (item.quantity ?? 0)).toFixed(0)}</Text>
                    <Text style={styles.itemUnit}>₹{Number(item.price ?? 0).toFixed(0)} × {item.quantity ?? 0}</Text>
                  </View>
                  <View style={styles.itemActions}>
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepperBtn}
                        onPress={() => handleUpdateQty(item.id, item.quantity - 1)}
                        activeOpacity={0.8}
                      >
                        <MaterialCommunityIcons name="minus" size={18} color={Blinkit.primaryDark} />
                      </TouchableOpacity>
                      <Text style={styles.stepperValue}>{item.quantity}</Text>
                      <TouchableOpacity
                        style={styles.stepperBtn}
                        onPress={() => handleUpdateQty(item.id, item.quantity + 1)}
                        activeOpacity={0.8}
                      >
                        <MaterialCommunityIcons name="plus" size={18} color={Blinkit.primaryDark} />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => handleRemove(item.id)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color={Blinkit.error} />
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}

            <View style={[styles.summaryCard, Shadow]}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>₹{(cart?.subtotal ?? 0).toFixed(0)}</Text>
              </View>
              <View style={[styles.summaryRow, styles.summaryRowTotal]}>
                <Text style={styles.summaryTotalLabel}>Total</Text>
                <Text style={styles.summaryTotalValue}>₹{(cart?.subtotal ?? 0).toFixed(0)}</Text>
              </View>
            </View>
            <View style={{ height: 140 }} />
          </ScrollView>

          <View style={[styles.footer, Shadow]}>
            <View style={styles.footerLeft}>
              <Text style={styles.footerTotalLabel}>Total</Text>
              <Text style={styles.footerTotalValue}>₹{(cart?.subtotal ?? 0).toFixed(0)}</Text>
            </View>
            <TouchableOpacity
              style={styles.checkoutBtn}
              onPress={() => router.push('/checkout')}
              activeOpacity={0.9}
            >
              <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
              <MaterialCommunityIcons name="arrow-right" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    backgroundColor: Blinkit.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Blinkit.text },
  headerBadge: { backgroundColor: Blinkit.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full },
  headerBadgeText: { fontSize: 13, fontWeight: '700', color: Blinkit.primaryDark },
  skeletonWrap: { padding: Spacing.lg },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xxl },
  emptyCard: {
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.xxl,
    alignItems: 'center',
    maxWidth: 320,
  },
  emptyIconWrap: { width: 100, height: 100, borderRadius: 50, backgroundColor: Blinkit.surface, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.xl },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Blinkit.text, marginBottom: Spacing.sm },
  emptySub: { fontSize: 15, color: Blinkit.textMuted, textAlign: 'center', marginBottom: Spacing.xxl },
  shopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Blinkit.primaryDark,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: Radius.lg,
  },
  shopBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.lg,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  itemImage: { width: 100, height: 100, backgroundColor: Blinkit.surface },
  itemContent: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  itemName: { fontSize: 15, fontWeight: '700', color: Blinkit.text },
  itemVariant: { fontSize: 13, color: Blinkit.textMuted, marginTop: 2 },
  itemPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  itemPrice: { fontSize: 17, fontWeight: '800', color: Blinkit.primaryDark },
  itemUnit: { fontSize: 12, color: Blinkit.textMuted },
  itemActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.md },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Blinkit.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Blinkit.border,
  },
  stepperBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  stepperValue: { fontSize: 15, fontWeight: '700', color: Blinkit.text, minWidth: 28, textAlign: 'center' },
  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 12 },
  removeBtnText: { fontSize: 13, fontWeight: '600', color: Blinkit.error },
  summaryCard: {
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  summaryLabel: { fontSize: 15, color: Blinkit.textMuted },
  summaryValue: { fontSize: 16, fontWeight: '700', color: Blinkit.text },
  summaryRowTotal: { marginTop: 8, paddingTop: Spacing.lg, borderTopWidth: 1, borderTopColor: Blinkit.border },
  summaryTotalLabel: { fontSize: 17, fontWeight: '800', color: Blinkit.text },
  summaryTotalValue: { fontSize: 20, fontWeight: '800', color: Blinkit.primaryDark },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.lg,
    backgroundColor: Blinkit.cardBg,
    borderTopWidth: 1,
    borderTopColor: Blinkit.border,
  },
  footerLeft: {},
  footerTotalLabel: { fontSize: 13, color: Blinkit.textMuted },
  footerTotalValue: { fontSize: 22, fontWeight: '800', color: Blinkit.primaryDark },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Blinkit.primaryDark,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: Radius.lg,
  },
  checkoutBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

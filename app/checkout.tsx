import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { Blinkit } from '../constants/theme';

const PAYMENT_OPTIONS = [
  { value: 'cash', label: 'Cash on Delivery', icon: 'cash' as const },
  { value: 'stripe', label: 'Card (Stripe)', icon: 'credit-card' as const },
  { value: 'bank_transfer', label: 'Bank Transfer', icon: 'bank' as const },
] as const;

interface CouponResult {
  valid: boolean;
  discount_amount?: number;
  coupon?: { id: number; code: string; name: string; type: string; discount_value: number };
}

const CARD_RADIUS = 20;
const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12 },
  android: { elevation: 4 },
});

export default function CheckoutScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, fetchCart } = useCart();
  const [loading, setLoading] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponResult | null>(null);
  const [couponError, setCouponError] = useState('');
  const [form, setForm] = useState({
    shipping_name: '',
    shipping_email: '',
    shipping_phone: '',
    shipping_address: '',
    shipping_city: '',
    shipping_state: '',
    shipping_postal_code: '',
    shipping_country: 'India',
    payment_method: 'cash' as 'cash' | 'stripe' | 'bank_transfer',
    notes: '',
  });

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        shipping_name: user.name ?? f.shipping_name,
        shipping_email: user.email ?? f.shipping_email,
        shipping_phone: user.phone ?? f.shipping_phone,
        shipping_address: user.address ?? f.shipping_address,
      }));
    }
  }, [user]);

  const update = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) {
      setCouponError('Enter a coupon code');
      return;
    }
    setCouponError('');
    setAppliedCoupon(null);
    try {
      const res = await api.post('/cart/validate-coupon', { code });
      const data = res.data as CouponResult & { message?: string };
      if (data.valid && data.discount_amount != null) {
        setAppliedCoupon({ valid: true, discount_amount: data.discount_amount, coupon: data.coupon });
      } else {
        setCouponError(data.message ?? 'Invalid coupon');
      }
    } catch (e: any) {
      setCouponError(e.response?.data?.message ?? e.message ?? 'Could not validate coupon');
    }
  };

  const discountAmount = appliedCoupon?.valid ? (appliedCoupon.discount_amount ?? 0) : 0;
  const orderTotal = Math.max(0, (cart?.subtotal ?? 0) - discountAmount);

  const handlePlaceOrder = async () => {
    const { shipping_name, shipping_email, shipping_address, shipping_city, shipping_postal_code, shipping_country, payment_method } = form;
    if (!shipping_name?.trim()) { Alert.alert('Required', 'Please enter your name.'); return; }
    if (!shipping_email?.trim()) { Alert.alert('Required', 'Please enter your email.'); return; }
    if (!shipping_address?.trim()) { Alert.alert('Required', 'Please enter your address.'); return; }
    if (!shipping_city?.trim()) { Alert.alert('Required', 'Please enter city.'); return; }
    if (!shipping_postal_code?.trim()) { Alert.alert('Required', 'Please enter postal code.'); return; }
    if (!shipping_country?.trim()) { Alert.alert('Required', 'Please enter country.'); return; }
    setLoading(true);
    try {
      const response = await api.post('/orders/checkout', {
        ...form,
        shipping_phone: form.shipping_phone || null,
        shipping_state: form.shipping_state || null,
        notes: form.notes || null,
        coupon_code: appliedCoupon?.valid ? couponCode.trim() || undefined : undefined,
      });
      const order = response.data?.data ?? response.data;
      await fetchCart();
      Alert.alert('Order Placed', `Order #${order?.id ?? '—'} placed successfully. Total: ₹${(order?.total ?? orderTotal).toFixed(0)}`, [{ text: 'OK', onPress: () => router.replace('/(tabs)') }]);
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message ?? e.message ?? 'Could not place order.');
    } finally {
      setLoading(false);
    }
  };

  const isEmpty = !cart?.items?.length;
  if (isEmpty && cart !== null) {
    return (
      <View style={styles.center}>
        <View style={[styles.emptyCard, SHADOW]}>
          <MaterialCommunityIcons name="cart-outline" size={56} color={Blinkit.textMuted} />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>Add items from Home or Categories to checkout.</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => router.back()} activeOpacity={0.8}>
            <Text style={styles.emptyBtnText}>Back to Cart</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Blinkit.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Shipping */}
        <View style={[styles.card, SHADOW]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="truck-delivery-outline" size={22} color={Blinkit.primaryDark} />
            <Text style={styles.cardTitle}>Delivery Address</Text>
          </View>
          <TextInput style={styles.input} placeholder="Full Name *" placeholderTextColor="#94a3b8" value={form.shipping_name} onChangeText={(v) => update('shipping_name', v)} autoCapitalize="words" />
          <TextInput style={styles.input} placeholder="Email *" placeholderTextColor="#94a3b8" value={form.shipping_email} onChangeText={(v) => update('shipping_email', v)} keyboardType="email-address" autoCapitalize="none" />
          <TextInput style={styles.input} placeholder="Phone" placeholderTextColor="#94a3b8" value={form.shipping_phone} onChangeText={(v) => update('shipping_phone', v)} keyboardType="phone-pad" />
          <TextInput style={[styles.input, styles.inputMultiline]} placeholder="Address *" placeholderTextColor="#94a3b8" value={form.shipping_address} onChangeText={(v) => update('shipping_address', v)} multiline numberOfLines={2} />
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.inputHalf]} placeholder="City *" placeholderTextColor="#94a3b8" value={form.shipping_city} onChangeText={(v) => update('shipping_city', v)} />
            <TextInput style={[styles.input, styles.inputHalf]} placeholder="Postal Code *" placeholderTextColor="#94a3b8" value={form.shipping_postal_code} onChangeText={(v) => update('shipping_postal_code', v)} keyboardType="number-pad" />
          </View>
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.inputHalf]} placeholder="State" placeholderTextColor="#94a3b8" value={form.shipping_state} onChangeText={(v) => update('shipping_state', v)} />
            <TextInput style={[styles.input, styles.inputHalf]} placeholder="Country *" placeholderTextColor="#94a3b8" value={form.shipping_country} onChangeText={(v) => update('shipping_country', v)} />
          </View>
        </View>

        {/* Payment */}
        <View style={[styles.card, SHADOW]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="credit-card-outline" size={22} color={Blinkit.primaryDark} />
            <Text style={styles.cardTitle}>Payment Method</Text>
          </View>
          {PAYMENT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.paymentOption, form.payment_method === opt.value && styles.paymentOptionActive]}
              onPress={() => update('payment_method', opt.value)}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name={opt.icon} size={22} color={form.payment_method === opt.value ? Blinkit.primaryDark : Blinkit.textMuted} />
              <Text style={[styles.paymentLabel, form.payment_method === opt.value && styles.paymentLabelActive]}>{opt.label}</Text>
              {form.payment_method === opt.value && <MaterialCommunityIcons name="check-circle" size={22} color={Blinkit.primaryDark} />}
            </TouchableOpacity>
          ))}
        </View>

        {/* Coupon */}
        <View style={[styles.card, SHADOW]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="tag-outline" size={22} color={Blinkit.primaryDark} />
            <Text style={styles.cardTitle}>Coupon Code</Text>
          </View>
          <View style={styles.couponRow}>
            <TextInput
              style={[styles.input, styles.couponInput]}
              placeholder="Enter code"
              placeholderTextColor="#94a3b8"
              value={couponCode}
              onChangeText={(v) => { setCouponCode(v); setCouponError(''); }}
              autoCapitalize="characters"
              editable={!appliedCoupon?.valid}
            />
            <TouchableOpacity
              style={[styles.couponBtn, appliedCoupon?.valid && styles.couponBtnRemove]}
              onPress={appliedCoupon?.valid ? () => { setAppliedCoupon(null); setCouponCode(''); setCouponError(''); } : handleApplyCoupon}
              activeOpacity={0.8}
            >
              <Text style={styles.couponBtnText}>{appliedCoupon?.valid ? 'Remove' : 'Apply'}</Text>
            </TouchableOpacity>
          </View>
          {couponError ? <Text style={styles.couponError}>{couponError}</Text> : null}
          {appliedCoupon?.valid && appliedCoupon.coupon && (
            <View style={styles.couponSuccessRow}>
              <MaterialCommunityIcons name="check-circle" size={18} color={Blinkit.success} />
              <Text style={styles.couponSuccess}>{appliedCoupon.coupon.name || appliedCoupon.coupon.code}: -₹{discountAmount.toFixed(0)} applied</Text>
            </View>
          )}
        </View>

        {/* Order summary */}
        <View style={[styles.card, SHADOW]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="receipt-text-outline" size={22} color={Blinkit.primaryDark} />
            <Text style={styles.cardTitle}>Order Summary</Text>
          </View>
          <TextInput style={[styles.input, styles.inputMultiline]} placeholder="Order notes (optional)" placeholderTextColor="#94a3b8" value={form.notes} onChangeText={(v) => update('notes', v)} multiline numberOfLines={2} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₹{(cart?.subtotal ?? 0).toFixed(0)}</Text>
          </View>
          {discountAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount</Text>
              <Text style={styles.summaryDiscount}>-₹{discountAmount.toFixed(0)}</Text>
            </View>
          )}
          <View style={[styles.summaryRow, styles.summaryTotalRow]}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>₹{orderTotal.toFixed(0)}</Text>
          </View>
        </View>

        <TouchableOpacity style={[styles.placeOrderBtn, loading && styles.placeOrderBtnDisabled]} onPress={handlePlaceOrder} disabled={loading} activeOpacity={0.9}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.placeOrderBtnText}>Place Order · ₹{orderTotal.toFixed(0)}</Text>}
        </TouchableOpacity>
        <View style={{ height: 48 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyCard: { backgroundColor: Blinkit.cardBg, borderRadius: CARD_RADIUS, padding: 32, alignItems: 'center', maxWidth: 320 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Blinkit.text, marginTop: 16 },
  emptySub: { fontSize: 15, color: Blinkit.textMuted, marginTop: 8, textAlign: 'center' },
  emptyBtn: { marginTop: 24, backgroundColor: Blinkit.primaryDark, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14 },
  emptyBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 54 : 44, paddingBottom: 16, backgroundColor: Blinkit.cardBg, borderBottomWidth: 1, borderBottomColor: Blinkit.border },
  headerBack: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Blinkit.text },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 24 },
  card: { backgroundColor: Blinkit.cardBg, borderRadius: CARD_RADIUS, padding: 20, marginBottom: 20 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: Blinkit.text },
  input: { backgroundColor: Blinkit.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: Blinkit.text, marginBottom: 12, borderWidth: 1, borderColor: 'transparent' },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  inputHalf: { flex: 1 },
  paymentOption: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, backgroundColor: Blinkit.surface, marginBottom: 10, borderWidth: 2, borderColor: 'transparent' },
  paymentOptionActive: { borderColor: Blinkit.primaryDark, backgroundColor: Blinkit.primaryDark + '08' },
  paymentLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: Blinkit.textMuted },
  paymentLabelActive: { color: Blinkit.text },
  couponRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  couponInput: { flex: 1, marginBottom: 0 },
  couponBtn: { backgroundColor: Blinkit.primaryDark, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 14 },
  couponBtnRemove: { backgroundColor: Blinkit.textMuted },
  couponBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  couponError: { fontSize: 13, color: Blinkit.error, marginTop: 8 },
  couponSuccessRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  couponSuccess: { fontSize: 14, color: Blinkit.success, fontWeight: '600' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  summaryLabel: { fontSize: 15, color: Blinkit.textMuted },
  summaryValue: { fontSize: 15, fontWeight: '700', color: Blinkit.text },
  summaryDiscount: { fontSize: 15, fontWeight: '700', color: Blinkit.success },
  summaryTotalRow: { marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: Blinkit.border },
  summaryTotalLabel: { fontSize: 18, fontWeight: '800', color: Blinkit.text },
  summaryTotalValue: { fontSize: 22, fontWeight: '800', color: Blinkit.primaryDark },
  placeOrderBtn: { backgroundColor: Blinkit.primaryDark, paddingVertical: 18, borderRadius: 16, alignItems: 'center', marginTop: 8 },
  placeOrderBtnDisabled: { opacity: 0.7 },
  placeOrderBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});

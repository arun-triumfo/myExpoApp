import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import api from '../../services/api';
import { Blinkit } from '../../constants/theme';

interface OrderItem {
  id: number;
  product_name: string;
  variant_name?: string;
  quantity: number;
  price: number;
  subtotal: number;
}

interface Order {
  id: number;
  order_number: string;
  status: string;
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
  currency: string;
  shipping_name?: string;
  shipping_address?: string;
  shipping_phone?: string;
  shipping_city?: string;
  shipping_postal_code?: string;
  shipping_country?: string;
  created_at: string;
  items?: OrderItem[];
}

function extractOne(res: any): Order | null {
  const data = res?.data?.data ?? res?.data ?? res;
  return data && typeof data === 'object' ? data : null;
}

const CARD_RADIUS = 20;
const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12 },
  android: { elevation: 4 },
});

function statusColor(status: string): string {
  const s = status?.toLowerCase();
  if (s === 'delivered' || s === 'completed') return Blinkit.success;
  if (s === 'pending' || s === 'processing' || s === 'shipped') return '#f59e0b';
  if (s === 'cancelled') return Blinkit.error;
  return Blinkit.textMuted;
}

function statusIcon(status: string): keyof typeof MaterialCommunityIcons.glyphMap {
  const s = status?.toLowerCase();
  if (s === 'delivered' || s === 'completed') return 'check-circle';
  if (s === 'shipped') return 'truck-delivery';
  if (s === 'cancelled') return 'close-circle';
  return 'clock-outline';
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api.get(`/orders/${id}`)
      .then((res) => setOrder(extractOne(res)))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  const symbol = order?.currency === 'USD' ? '$' : '₹';

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Blinkit.primaryDark} />
        <Text style={styles.loadingText}>Loading order…</Text>
      </View>
    );
  }
  if (!order) {
    return (
      <View style={styles.center}>
        <View style={[styles.errorCard, SHADOW]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={56} color={Blinkit.textMuted} />
          <Text style={styles.errorTitle}>Order not found</Text>
          <Text style={styles.errorSub}>This order may have been removed or the link is invalid.</Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const statusBg = statusColor(order.status) + '18';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Blinkit.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{order.order_number || order.id}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Status card */}
        <View style={[styles.card, styles.statusCard, SHADOW]}>
          <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
            <MaterialCommunityIcons name={statusIcon(order.status)} size={22} color={statusColor(order.status)} />
            <Text style={[styles.statusText, { color: statusColor(order.status) }]}>{order.status}</Text>
          </View>
          <Text style={styles.dateText}>Placed on {new Date(order.created_at).toLocaleString()}</Text>
        </View>

        {/* Items */}
        {order.items && order.items.length > 0 && (
          <View style={[styles.card, SHADOW]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="package-variant" size={22} color={Blinkit.primaryDark} />
              <Text style={styles.cardTitle}>Order Items</Text>
            </View>
            {order.items.map((item, idx) => (
              <View key={item.id} style={[styles.itemRow, idx < order.items!.length - 1 && styles.itemRowBorder]}>
                <View style={styles.itemLeft}>
                  <Text style={styles.itemName}>{item.product_name}{item.variant_name ? ` (${item.variant_name})` : ''}</Text>
                  <Text style={styles.itemMeta}>Qty: {item.quantity} × {symbol}{Number(item.price).toFixed(0)}</Text>
                </View>
                <Text style={styles.itemPrice}>{symbol}{Number(item.subtotal).toFixed(0)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Summary */}
        <View style={[styles.card, SHADOW]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="receipt-text-outline" size={22} color={Blinkit.primaryDark} />
            <Text style={styles.cardTitle}>Price Summary</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{symbol}{Number(order.subtotal).toFixed(0)}</Text>
          </View>
          {order.shipping > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Shipping</Text>
              <Text style={styles.summaryValue}>{symbol}{Number(order.shipping).toFixed(0)}</Text>
            </View>
          )}
          {order.discount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount</Text>
              <Text style={styles.summaryDiscount}>-{symbol}{Number(order.discount).toFixed(0)}</Text>
            </View>
          )}
          <View style={[styles.summaryRow, styles.summaryTotalRow]}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>{symbol}{Number(order.total).toFixed(0)}</Text>
          </View>
        </View>

        {/* Delivery */}
        {(order.shipping_name || order.shipping_address) && (
          <View style={[styles.card, SHADOW]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="truck-delivery-outline" size={22} color={Blinkit.primaryDark} />
              <Text style={styles.cardTitle}>Delivery Details</Text>
            </View>
            {order.shipping_name && (
              <View style={styles.deliveryRow}>
                <MaterialCommunityIcons name="account-outline" size={20} color={Blinkit.textMuted} />
                <Text style={styles.deliveryText}>{order.shipping_name}</Text>
              </View>
            )}
            {order.shipping_phone && (
              <View style={styles.deliveryRow}>
                <MaterialCommunityIcons name="phone-outline" size={20} color={Blinkit.textMuted} />
                <Text style={styles.deliveryText}>{order.shipping_phone}</Text>
              </View>
            )}
            {order.shipping_address && (
              <View style={styles.deliveryRow}>
                <MaterialCommunityIcons name="map-marker-outline" size={20} color={Blinkit.textMuted} />
                <Text style={styles.deliveryText}>{order.shipping_address}</Text>
              </View>
            )}
            {(order.shipping_city || order.shipping_postal_code || order.shipping_country) && (
              <View style={styles.deliveryRow}>
                <MaterialCommunityIcons name="city-variant-outline" size={20} color={Blinkit.textMuted} />
                <Text style={styles.deliveryText}>
                  {[order.shipping_city, order.shipping_postal_code, order.shipping_country].filter(Boolean).join(', ')}
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={{ height: 48 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Blinkit.background },
  loadingText: { marginTop: 12, fontSize: 15, color: Blinkit.textMuted },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorCard: { backgroundColor: Blinkit.cardBg, borderRadius: CARD_RADIUS, padding: 32, alignItems: 'center', maxWidth: 320 },
  errorTitle: { fontSize: 20, fontWeight: '800', color: Blinkit.text, marginTop: 16 },
  errorSub: { fontSize: 15, color: Blinkit.textMuted, marginTop: 8, textAlign: 'center' },
  backBtn: { marginTop: 24, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 14, backgroundColor: Blinkit.primaryDark },
  backBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: 16,
    backgroundColor: Blinkit.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: Blinkit.border,
  },
  headerBack: { padding: 8 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Blinkit.text },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 24 },
  card: { backgroundColor: Blinkit.cardBg, borderRadius: CARD_RADIUS, padding: 20, marginBottom: 20 },
  statusCard: { alignItems: 'flex-start' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: Blinkit.text },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, marginBottom: 12 },
  statusText: { fontSize: 15, fontWeight: '800' },
  dateText: { fontSize: 14, color: Blinkit.textMuted },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 14 },
  itemRowBorder: { borderBottomWidth: 1, borderBottomColor: Blinkit.border },
  itemLeft: { flex: 1, marginRight: 12 },
  itemName: { fontSize: 15, fontWeight: '600', color: Blinkit.text },
  itemMeta: { fontSize: 13, color: Blinkit.textMuted, marginTop: 4 },
  itemPrice: { fontSize: 16, fontWeight: '800', color: Blinkit.primaryDark },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  summaryLabel: { fontSize: 15, color: Blinkit.textMuted },
  summaryValue: { fontSize: 15, fontWeight: '600', color: Blinkit.text },
  summaryDiscount: { fontSize: 15, fontWeight: '600', color: Blinkit.success },
  summaryTotalRow: { marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: Blinkit.border },
  summaryTotalLabel: { fontSize: 18, fontWeight: '800', color: Blinkit.text },
  summaryTotalValue: { fontSize: 22, fontWeight: '800', color: Blinkit.primaryDark },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  deliveryText: { flex: 1, fontSize: 15, color: Blinkit.text },
});

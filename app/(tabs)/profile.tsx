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
  RefreshControl,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../../contexts/AuthContext';
import { AppHeaderWithCategories } from '../../components/AppHeaderWithCategories';
import api from '../../services/api';
import { Blinkit } from '../../constants/theme';

interface Order {
  id: number;
  order_number: string;
  status: string;
  total: number;
  currency: string;
  created_at: string;
  items?: Array<{ product_name: string; quantity: number; price: number }>;
}

function extractPaginated<T>(res: any): T[] {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  if (data?.data && Array.isArray(data.data)) return data.data;
  return [];
}

const CARD_RADIUS = 20;
const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12 },
  android: { elevation: 4 },
});

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';
}

function statusColor(status: string): string {
  const s = status?.toLowerCase();
  if (s === 'delivered' || s === 'completed') return Blinkit.success;
  if (s === 'pending' || s === 'processing' || s === 'shipped') return '#f59e0b';
  if (s === 'cancelled') return Blinkit.error;
  return Blinkit.textMuted;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, updateProfile, changePassword, refreshUser, logout } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [passwordMode, setPasswordMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setPhone(user?.phone ?? '');
    setAddress(user?.address ?? '');
  }, [user]);

  const loadOrders = async () => {
    try {
      const res = await api.get('/orders?per_page=20');
      setOrders(extractPaginated<Order>(res));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshUser(), loadOrders()]);
    setRefreshing(false);
  };

  const handleSaveProfile = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Name is required.'); return; }
    if (!email.trim()) { Alert.alert('Error', 'Email is required.'); return; }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, address: address.trim() || undefined });
      setEditMode(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message ?? e?.message ?? 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) { Alert.alert('Error', 'Fill all password fields.'); return; }
    if (newPassword.length < 8) { Alert.alert('Error', 'New password must be at least 8 characters.'); return; }
    if (newPassword !== confirmPassword) { Alert.alert('Error', 'New password and confirm do not match.'); return; }
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordMode(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'Password changed successfully.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message ?? e?.response?.data?.errors?.current_password?.[0] ?? e?.message ?? 'Failed to change password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeaderWithCategories />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Blinkit.primaryDark} />}
        showsVerticalScrollIndicator={false}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* Profile header */}
          <View style={[styles.profileHeader, SHADOW]}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitials(user?.name ?? 'User')}</Text>
              </View>
            </View>
            <Text style={styles.profileName}>{user?.name ?? 'Account'}</Text>
            <Text style={styles.profileEmail}>{user?.email ?? ''}</Text>
          </View>

          {/* Profile details card */}
          <View style={[styles.card, SHADOW]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="account-edit-outline" size={22} color={Blinkit.primaryDark} />
              <Text style={styles.cardTitle}>Profile Details</Text>
            </View>
            {!editMode ? (
              <>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="account-outline" size={20} color={Blinkit.textMuted} />
                  <View style={styles.infoText}>
                    <Text style={styles.infoLabel}>Name</Text>
                    <Text style={styles.infoValue}>{user?.name ?? '-'}</Text>
                  </View>
                </View>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="email-outline" size={20} color={Blinkit.textMuted} />
                  <View style={styles.infoText}>
                    <Text style={styles.infoLabel}>Email</Text>
                    <Text style={styles.infoValue}>{user?.email ?? '-'}</Text>
                  </View>
                </View>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="phone-outline" size={20} color={Blinkit.textMuted} />
                  <View style={styles.infoText}>
                    <Text style={styles.infoLabel}>Phone</Text>
                    <Text style={styles.infoValue}>{user?.phone || '-'}</Text>
                  </View>
                </View>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="map-marker-outline" size={20} color={Blinkit.textMuted} />
                  <View style={styles.infoText}>
                    <Text style={styles.infoLabel}>Address</Text>
                    <Text style={styles.infoValue}>{user?.address || '-'}</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setEditMode(true)} activeOpacity={0.8}>
                  <MaterialCommunityIcons name="pencil" size={20} color="#fff" />
                  <Text style={styles.primaryBtnText}>Edit Profile</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TextInput style={styles.input} placeholder="Name" value={name} onChangeText={setName} placeholderTextColor={Blinkit.textMuted} />
                <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor={Blinkit.textMuted} />
                <TextInput style={styles.input} placeholder="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholderTextColor={Blinkit.textMuted} />
                <TextInput style={[styles.input, styles.inputArea]} placeholder="Address" value={address} onChangeText={setAddress} placeholderTextColor={Blinkit.textMuted} multiline />
                <View style={styles.rowBtns}>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => setEditMode(false)} disabled={saving} activeOpacity={0.8}>
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.primaryBtn, saving && styles.btnDisabled]} onPress={handleSaveProfile} disabled={saving} activeOpacity={0.8}>
                    <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>

          {/* Change password */}
          <View style={[styles.card, SHADOW]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="lock-outline" size={22} color={Blinkit.primaryDark} />
              <Text style={styles.cardTitle}>Change Password</Text>
            </View>
            {!passwordMode ? (
              <TouchableOpacity style={styles.secondaryBtnFull} onPress={() => setPasswordMode(true)} activeOpacity={0.8}>
                <MaterialCommunityIcons name="key-variant" size={20} color={Blinkit.primaryDark} />
                <Text style={styles.secondaryBtnFullText}>Change Password</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TextInput style={styles.input} placeholder="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry placeholderTextColor={Blinkit.textMuted} />
                <TextInput style={styles.input} placeholder="New password (min 8)" value={newPassword} onChangeText={setNewPassword} secureTextEntry placeholderTextColor={Blinkit.textMuted} />
                <TextInput style={styles.input} placeholder="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry placeholderTextColor={Blinkit.textMuted} />
                <View style={styles.rowBtns}>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setPasswordMode(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); }} disabled={saving} activeOpacity={0.8}>
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.primaryBtn, saving && styles.btnDisabled]} onPress={handleChangePassword} disabled={saving} activeOpacity={0.8}>
                    <Text style={styles.primaryBtnText}>{saving ? 'Updating…' : 'Update'}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>

          {/* My orders */}
          <View style={[styles.card, SHADOW]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons name="package-variant" size={22} color={Blinkit.primaryDark} />
              <Text style={styles.cardTitle}>My Orders</Text>
            </View>
            {loadingOrders ? (
              <ActivityIndicator size="small" color={Blinkit.primaryDark} style={{ marginVertical: 24 }} />
            ) : orders.length === 0 ? (
              <View style={styles.emptyOrders}>
                <MaterialCommunityIcons name="cart-outline" size={40} color={Blinkit.textMuted} />
                <Text style={styles.emptyText}>No orders yet</Text>
                <Text style={styles.emptySub}>Your order history will appear here.</Text>
              </View>
            ) : (
              orders.map((order) => (
                <TouchableOpacity
                  key={order.id}
                  style={styles.orderCard}
                  onPress={() => router.push({ pathname: '/order/[id]', params: { id: String(order.id) } } as any)}
                  activeOpacity={0.8}
                >
                  <View style={styles.orderCardTop}>
                    <Text style={styles.orderNumber}>#{order.order_number || order.id}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusColor(order.status) + '18' }]}>
                      <Text style={[styles.statusText, { color: statusColor(order.status) }]}>{order.status}</Text>
                    </View>
                  </View>
                  <View style={styles.orderCardBottom}>
                    <Text style={styles.orderTotal}>₹{Number(order.total).toFixed(0)}</Text>
                    <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleDateString()}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color={Blinkit.textMuted} style={styles.orderChevron} />
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Logout */}
          <TouchableOpacity style={[styles.logoutBtn, SHADOW]} onPress={() => logout()} activeOpacity={0.8}>
            <MaterialCommunityIcons name="logout" size={22} color={Blinkit.error} />
            <Text style={styles.logoutBtnText}>Log Out</Text>
          </TouchableOpacity>

          <View style={{ height: Platform.OS === 'ios' ? 100 : 80 }} />
        </KeyboardAvoidingView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Blinkit.background },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingTop: 20 },
  profileHeader: {
    backgroundColor: Blinkit.cardBg,
    borderRadius: CARD_RADIUS,
    paddingVertical: 28,
    paddingHorizontal: 24,
    marginBottom: 20,
    alignItems: 'center',
  },
  avatarWrap: { marginBottom: 14 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Blinkit.primaryDark, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 28, fontWeight: '800', color: '#fff' },
  profileName: { fontSize: 22, fontWeight: '800', color: Blinkit.text, marginBottom: 4 },
  profileEmail: { fontSize: 15, color: Blinkit.textMuted },
  card: { backgroundColor: Blinkit.cardBg, borderRadius: CARD_RADIUS, padding: 20, marginBottom: 20 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: Blinkit.text },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Blinkit.border },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 12, color: Blinkit.textMuted, marginBottom: 2 },
  infoValue: { fontSize: 15, fontWeight: '600', color: Blinkit.text },
  input: { borderWidth: 1, borderColor: Blinkit.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: Blinkit.text, marginBottom: 12 },
  inputArea: { minHeight: 80, textAlignVertical: 'top' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Blinkit.primaryDark, paddingVertical: 14, borderRadius: 14, marginTop: 12 },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginRight: 10, borderWidth: 1, borderColor: Blinkit.border },
  secondaryBtnText: { color: Blinkit.text, fontSize: 15, fontWeight: '600' },
  secondaryBtnFull: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: Blinkit.primaryDark },
  secondaryBtnFullText: { color: Blinkit.primaryDark, fontSize: 15, fontWeight: '700' },
  rowBtns: { flexDirection: 'row', marginTop: 8 },
  btnDisabled: { opacity: 0.6 },
  emptyOrders: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { fontSize: 16, fontWeight: '600', color: Blinkit.textMuted, marginTop: 8 },
  emptySub: { fontSize: 14, color: Blinkit.textMuted, marginTop: 4 },
  orderCard: {
    backgroundColor: Blinkit.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Blinkit.border,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  orderCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 8 },
  orderNumber: { fontSize: 16, fontWeight: '800', color: Blinkit.text },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '700' },
  orderCardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  orderTotal: { fontSize: 17, fontWeight: '800', color: Blinkit.primaryDark },
  orderDate: { fontSize: 13, color: Blinkit.textMuted },
  orderChevron: { position: 'absolute', right: 12, top: '50%', marginTop: -11 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Blinkit.cardBg,
    paddingVertical: 16,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    borderColor: Blinkit.error + '40',
  },
  logoutBtnText: { color: Blinkit.error, fontSize: 16, fontWeight: '700' },
});

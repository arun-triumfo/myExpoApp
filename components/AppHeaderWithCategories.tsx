import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  StatusBar,
  ScrollView,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import api from '../services/api';
import { getApiOrigin, buildImageUrl } from '../config/api';
import { Blinkit } from '../constants/theme';

interface Category {
  id: number;
  name: string;
  slug: string;
  image?: string;
  image_url?: string;
}

function getCategoryIcon(cat: Category): keyof typeof MaterialCommunityIcons.glyphMap {
  const s = (cat.slug || cat.name || '').toLowerCase();
  const n = (cat.name || '').toLowerCase();
  const combined = `${s} ${n}`;
  if (/\bfruit|apple|mango|banana|orange|grape\b/i.test(combined)) return 'fruit-cherries';
  if (/\bvegetable|veg|tomato|potato|onion|carrot\b/i.test(combined)) return 'carrot';
  if (/\bdairy|milk|cheese|curd|butter\b/i.test(combined)) return 'cheese';
  if (/\bbakery|bread|biscuit|cake\b/i.test(combined)) return 'bread-slice';
  if (/\bdrink|beverage|juice|tea|coffee\b/i.test(combined)) return 'cup';
  if (/\bsnack|chips|biscuit\b/i.test(combined)) return 'cookie';
  if (/\bmeat|chicken|fish|egg\b/i.test(combined)) return 'food-drumstick';
  if (/\bpersonal|care|beauty|cosmetic\b/i.test(combined)) return 'spa';
  if (/\bhousehold|clean|home\b/i.test(combined)) return 'broom';
  if (/\bpet\b/i.test(combined)) return 'paw';
  if (/\bbaby\b/i.test(combined)) return 'baby-face-outline';
  return 'shopping';
}

function extractList<T>(res: any): T[] {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  const inner = data?.data ?? data?.data?.data;
  if (Array.isArray(inner)) return inner;
  return [];
}

interface AppHeaderWithCategoriesProps {
  showSearch?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
}

export function AppHeaderWithCategories({
  showSearch = false,
  searchValue = '',
  onSearchChange,
}: AppHeaderWithCategoriesProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { cartCount } = useCart();
  const [categories, setCategories] = useState<Category[]>([]);
  const categoriesLoadedRef = useRef(false);

  useEffect(() => {
    if (categoriesLoadedRef.current) return;
    categoriesLoadedRef.current = true;
    let cancelled = false;
    api.get('/categories').then((res) => {
      if (!cancelled) setCategories(extractList<Category>(res));
    }).catch(() => {}).finally(() => {
      if (cancelled) categoriesLoadedRef.current = false;
    });
    return () => { cancelled = true; };
  }, []);

  const getCategoryImage = (cat: Category) => {
    const origin = getApiOrigin();
    return buildImageUrl(origin, { image_url: cat.image_url, image_path: cat.image });
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={Blinkit.primaryDark} />
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerLocation} numberOfLines={1}>
              {user?.name || 'Account'}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.cartIconBtn}
              onPress={() => router.push('/(tabs)/cart' as any)}
            >
              <MaterialCommunityIcons name="cart-outline" size={26} color="#fff" />
              {cartCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.profileIconBtn}
              onPress={() => router.push('/(tabs)/profile' as any)}
            >
              <MaterialCommunityIcons name="account-circle" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
        {/* Home + All categories */}
        <View style={styles.navRow}>
          <TouchableOpacity
            style={styles.homeBtn}
            onPress={() => router.push('/(tabs)' as any)}
          >
            <MaterialCommunityIcons name="home" size={20} color="#fff" />
            <Text style={styles.homeBtnText}>Home</Text>
          </TouchableOpacity>
          {categories.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesScroll}
              style={styles.categoriesScrollView}
            >
              {categories.map((cat) => {
                const iconName = getCategoryIcon(cat);
                const imgUri = getCategoryImage(cat);
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={styles.categoryChip}
                    onPress={() => router.push({ pathname: '/explore/category/[id]', params: { id: String(cat.id) } })}
                    activeOpacity={0.8}
                  >
                    <View style={styles.categoryChipIcon}>
                      {imgUri ? (
                        <Image source={{ uri: imgUri }} style={styles.categoryChipImage} resizeMode="cover" />
                      ) : (
                        <MaterialCommunityIcons name={iconName} size={20} color={Blinkit.primaryDark} />
                      )}
                    </View>
                    <Text style={styles.categoryChipLabel} numberOfLines={1}>{cat.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
        {showSearch && (
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search for products..."
              placeholderTextColor="#94a3b8"
              value={searchValue}
              onChangeText={onSearchChange}
              returnKeyType="search"
            />
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: Blinkit.primaryDark,
    paddingTop: Platform.OS === 'ios' ? 54 : 44,
    paddingBottom: 14,
    paddingHorizontal: 16,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLocation: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '700',
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cartIconBtn: {
    position: 'relative',
    padding: 6,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Blinkit.error,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  profileIconBtn: {
    padding: 6,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
  },
  homeBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  categoriesScrollView: { flex: 1, marginLeft: 0 },
  categoriesScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 16,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
  },
  categoryChipIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  categoryChipImage: { width: '100%', height: '100%' },
  categoryChipLabel: { color: '#fff', fontSize: 12, fontWeight: '600', maxWidth: 80 },
  searchRow: { marginTop: 14 },
  searchInput: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: Blinkit.text,
  },
});

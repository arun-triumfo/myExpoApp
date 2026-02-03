import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppHeaderWithCategories } from '../../../components/AppHeaderWithCategories';
import api from '../../../services/api';
import { getApiOrigin, buildImageUrl } from '../../../config/api';
import { Blinkit, Spacing, Radius, Shadow } from '../../../constants/theme';
import { AppLoader } from '../../../components/AppLoader';
import { CategoryGridSkeleton } from '../../../components/ui/SkeletonLoader';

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

export default function CategoriesScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(extractList<Category>(res))).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const getCategoryImage = (cat: Category) => {
    const origin = getApiOrigin();
    return buildImageUrl(origin, { image_url: cat.image_url, image_path: cat.image });
  };

  if (loading) {
    return (
      <View style={styles.wrapper}>
        <AppHeaderWithCategories />
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Categories</Text>
          <CategoryGridSkeleton count={8} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <AppHeaderWithCategories />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Shop by Category</Text>
        <View style={styles.grid}>
          {categories.map((cat) => {
            const iconName = getCategoryIcon(cat);
            const imgUri = getCategoryImage(cat);
            return (
              <TouchableOpacity
                key={cat.id}
                style={styles.card}
                onPress={() => router.push({ pathname: '/explore/category/[id]', params: { id: String(cat.id) } })}
                activeOpacity={0.85}
              >
                <View style={[styles.iconWrap, Shadow]}>
                  {imgUri ? (
                    <Image source={{ uri: imgUri }} style={styles.iconImage} resizeMode="cover" />
                  ) : (
                    <MaterialCommunityIcons name={iconName} size={40} color={Blinkit.primaryDark} />
                  )}
                </View>
                <Text style={styles.cardLabel} numberOfLines={2}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ height: Platform.OS === 'ios' ? 100 : 80 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: Blinkit.background },
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.lg, paddingTop: Spacing.md },
  title: { fontSize: 22, fontWeight: '800', color: Blinkit.text, marginBottom: Spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.sm },
  card: {
    width: '50%',
    padding: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  iconWrap: {
    backgroundColor: Blinkit.cardBg,
    borderRadius: Radius.lg,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  iconImage: { width: '100%', height: '100%' },
  cardLabel: { fontSize: 14, fontWeight: '700', color: Blinkit.text, marginTop: Spacing.md, textAlign: 'center', paddingHorizontal: 4 },
});

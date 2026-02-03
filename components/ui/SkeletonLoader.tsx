import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions, Platform } from 'react-native';
import { Blinkit } from '../../constants/theme';

const { width } = Dimensions.get('window');

function SkeletonBox({ style }: { style?: object }) {
  const opacity = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.6, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.3, duration: 600, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[styles.skeletonBox, { opacity }, style]} />;
}

export function ProductCardSkeleton() {
  const cardW = (width - 32 - 12) / 2;
  return (
    <View style={[styles.card, { width: cardW }]}>
      <SkeletonBox style={styles.cardImage} />
      <View style={styles.cardContent}>
        <SkeletonBox style={styles.line1} />
        <SkeletonBox style={styles.line2} />
        <SkeletonBox style={styles.priceLine} />
        <SkeletonBox style={styles.button} />
      </View>
    </View>
  );
}

export function ProductListSkeleton({ count = 6 }: { count?: number }) {
  const cardW = (width - 32 - 12) / 2;
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.card, { width: cardW }, i % 2 === 1 && { marginLeft: 12 }]}>
          <SkeletonBox style={styles.cardImage} />
          <View style={styles.cardContent}>
            <SkeletonBox style={styles.line1} />
            <SkeletonBox style={styles.line2} />
            <SkeletonBox style={styles.priceLine} />
            <SkeletonBox style={styles.button} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function CategoryGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <View style={styles.categoryGrid}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={styles.categoryCard}>
          <SkeletonBox style={styles.categoryIcon} />
          <SkeletonBox style={styles.categoryLabel} />
        </View>
      ))}
    </View>
  );
}

export function CartItemSkeleton() {
  return (
    <View style={styles.cartItem}>
      <SkeletonBox style={styles.cartImage} />
      <View style={styles.cartContent}>
        <SkeletonBox style={styles.cartLine1} />
        <SkeletonBox style={styles.cartLine2} />
        <SkeletonBox style={styles.cartPrice} />
        <View style={styles.cartActions}>
          <SkeletonBox style={styles.qtyBtn} />
          <SkeletonBox style={styles.qtyBtn} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonBox: { backgroundColor: Blinkit.border, borderRadius: 10 },
  card: {
    marginBottom: 16,
    backgroundColor: Blinkit.cardBg,
    borderRadius: 18,
    overflow: 'hidden',
    ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 }, android: { elevation: 2 } }),
  },
  cardImage: { width: '100%', height: 120 },
  cardContent: { padding: 12 },
  line1: { height: 14, width: '90%', marginBottom: 8 },
  line2: { height: 12, width: '60%', marginBottom: 12 },
  priceLine: { height: 16, width: 50, marginBottom: 8 },
  button: { height: 32, width: '100%', borderRadius: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 },
  categoryCard: { width: '25%', padding: 8, alignItems: 'center' },
  categoryIcon: { width: 56, height: 56, borderRadius: 28, marginBottom: 8 },
  categoryLabel: { height: 12, width: 48, borderRadius: 4 },
  cartItem: { flexDirection: 'row', backgroundColor: Blinkit.cardBg, borderRadius: 18, marginBottom: 12, overflow: 'hidden', padding: 12 },
  cartImage: { width: 88, height: 88, borderRadius: 14 },
  cartContent: { flex: 1, marginLeft: 12, justifyContent: 'space-between' },
  cartLine1: { height: 14, width: '80%' },
  cartLine2: { height: 12, width: '50%', marginTop: 8 },
  cartPrice: { height: 16, width: 60, marginTop: 8 },
  cartActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  qtyBtn: { width: 36, height: 36, borderRadius: 10 },
});

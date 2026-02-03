import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  TouchableWithoutFeedback,
  Platform,
  Animated,
  Dimensions,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import api from '../services/api';
import { Blinkit } from '../constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface ProductVariant {
  id: number;
  name: string;
  price: number;
  stock_quantity?: number;
}

function extractOne<T>(res: any): T | null {
  const data = res?.data?.data ?? res?.data ?? res;
  return data && typeof data === 'object' ? data : null;
}

interface VariantPickerModalProps {
  visible: boolean;
  productId: number;
  productName?: string;
  initialVariants?: ProductVariant[];
  onClose: () => void;
  onAdd: (productId: number, variantId: number) => Promise<void>;
  onAdded?: () => void;
  onViewDetails?: () => void;
  onAddWithoutVariant?: (productId: number) => Promise<void>;
}

export function VariantPickerModal({
  visible,
  productId,
  productName,
  initialVariants,
  onClose,
  onAdd,
  onAdded,
  onViewDetails,
  onAddWithoutVariant,
}: VariantPickerModalProps) {
  const [variants, setVariants] = useState<ProductVariant[]>(initialVariants ?? []);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flying, setFlying] = useState(false);
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const flyX = useRef(new Animated.Value(0)).current;
  const flyY = useRef(new Animated.Value(0)).current;
  const flyOpacity = useRef(new Animated.Value(1)).current;
  const flyScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) return;
    if (initialVariants?.length) {
      setVariants(initialVariants);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get(`/products/${productId}`)
      .then((res) => {
        if (cancelled) return;
        const p = extractOne<{ variants?: ProductVariant[] }>(res);
        const list = p?.variants ?? [];
        setVariants(list);
        if (list.length === 0) setError('No options available.');
      })
      .catch(() => {
        if (!cancelled) setError('Could not load options.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, productId, initialVariants]);

  useEffect(() => {
    if (visible) {
      setFlying(false);
      overlayOpacity.setValue(0);
      scale.setValue(0.92);
      flyX.setValue(0);
      flyY.setValue(0);
      flyOpacity.setValue(1);
      flyScale.setValue(1);
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 12,
          tension: 100,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      overlayOpacity.setValue(0);
      scale.setValue(0.92);
    }
  }, [visible]);

  const runFlyToCart = (onDone: () => void) => {
    setFlying(true);
    const moveX = SCREEN_WIDTH * 0.35;
    const moveY = -SCREEN_HEIGHT * 0.35;
    Animated.parallel([
      Animated.timing(flyX, {
        toValue: moveX,
        duration: 550,
        useNativeDriver: true,
      }),
      Animated.timing(flyY, {
        toValue: moveY,
        duration: 550,
        useNativeDriver: true,
      }),
      Animated.timing(flyOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(flyScale, {
        toValue: 0.4,
        duration: 550,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDone();
    });
  };

  const handleSelect = async (variantId: number) => {
    setAdding(true);
    setError(null);
    try {
      await onAdd(productId, variantId);
      runFlyToCart(() => {
        onAdded?.();
        onClose();
      });
    } catch (e: any) {
      setError(e?.message ?? e.response?.data?.message ?? 'Could not add to cart.');
    } finally {
      setAdding(false);
    }
  };

  const handleAddWithoutVariantPress = async () => {
    if (!onAddWithoutVariant) return;
    setAdding(true);
    setError(null);
    try {
      await onAddWithoutVariant(productId);
      runFlyToCart(() => {
        onAdded?.();
        onClose();
      });
    } catch (e: any) {
      setError(e?.message ?? e.response?.data?.message ?? 'Could not add to cart.');
    } finally {
      setAdding(false);
    }
  };

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.92,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(onClose);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <Animated.View
              style={[
                styles.box,
                {
                  transform: [{ scale }],
                },
              ]}
            >
              <View style={styles.header}>
                <View style={styles.headerAccent} />
                <Text style={styles.title} numberOfLines={1}>
                  {productName || 'Choose option'}
                </Text>
                <Text style={styles.subtitle}>Pick one & add to cart</Text>
              </View>

              {loading ? (
                <View style={styles.loaderWrap}>
                  <ActivityIndicator size="small" color={Blinkit.primaryDark} />
                </View>
              ) : variants.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={styles.empty}>{error ?? 'No options available.'}</Text>
                  {onAddWithoutVariant && (
                    <TouchableOpacity
                      style={[styles.addAnyBtn, adding && styles.addAnyBtnDisabled]}
                      onPress={handleAddWithoutVariantPress}
                      disabled={adding}
                    >
                      <Text style={styles.addAnyBtnText}>{adding ? 'Adding…' : 'Add to cart'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <View style={styles.optionsWrap}>
                  {variants.map((v) => (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.option, adding && styles.optionDisabled]}
                      onPress={() => handleSelect(v.id)}
                      disabled={adding}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.optionName} numberOfLines={1}>{v.name}</Text>
                      <Text style={styles.optionPrice}>₹{(Number(v.price) || 0).toFixed(0)}</Text>
                    </TouchableOpacity>
                  ))}
                  {error ? <Text style={styles.errText}>{error}</Text> : null}
                </View>
              )}

              {onViewDetails && (
                <TouchableOpacity style={styles.viewDetailsBtn} onPress={onViewDetails} activeOpacity={0.8}>
                  <Text style={styles.viewDetailsBtnText}>View details</Text>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={Blinkit.primaryDark} />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.cancelBtn} onPress={handleClose} activeOpacity={0.8}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </Animated.View>
          </TouchableWithoutFeedback>

          {flying && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.flyWrap,
                {
                  opacity: flyOpacity,
                  transform: [
                    { translateX: flyX },
                    { translateY: flyY },
                    { scale: flyScale },
                  ],
                },
              ]}
            >
              <MaterialCommunityIcons name="moped" size={32} color={Blinkit.primaryDark} />
            </Animated.View>
          )}
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  box: {
    width: '100%',
    maxWidth: Math.min(SCREEN_WIDTH - 40, 320),
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 18,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
      },
      android: { elevation: 10 },
    }),
  },
  header: {
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 12,
    width: 4,
    backgroundColor: Blinkit.primaryDark,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginLeft: 8,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 8,
    fontWeight: '500',
  },
  loaderWrap: { paddingVertical: 20, alignItems: 'center' },
  emptyWrap: { paddingVertical: 12 },
  empty: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 12 },
  addAnyBtn: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: Blinkit.primaryDark,
    borderRadius: 10,
  },
  addAnyBtnDisabled: { opacity: 0.6 },
  addAnyBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  optionsWrap: { gap: 8 },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  optionDisabled: { opacity: 0.6 },
  optionName: { fontSize: 15, fontWeight: '600', color: '#1e293b', flex: 1 },
  optionPrice: { fontSize: 16, fontWeight: '800', color: Blinkit.primaryDark, marginLeft: 8 },
  errText: { fontSize: 12, color: '#dc2626', marginTop: 8, textAlign: 'center' },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  viewDetailsBtnText: { fontSize: 14, color: Blinkit.primaryDark, fontWeight: '600' },
  cancelBtn: {
    marginTop: 6,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  flyWrap: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 22,
    top: SCREEN_HEIGHT / 2 - 22,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 22,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 8 },
      android: { elevation: 8 },
    }),
  },
});

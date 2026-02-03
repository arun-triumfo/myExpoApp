import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Alert } from 'react-native';
import api, { getApiErrorMessage, isApiTimeoutError } from '../services/api';

export interface CartItemProduct {
  id: number;
  name: string;
  slug?: string;
  base_price?: number;
  min_price?: number;
  max_price?: number;
  images?: Array<{ id: number; image_path?: string; image_url?: string; is_primary?: boolean }>;
}

export interface CartItem {
  id: number;
  product_id: number;
  product_variant_id: number | null;
  quantity: number;
  price: number;
  subtotal: number;
  product?: CartItemProduct;
  variant?: { id: number; name: string; price: number };
}

export interface Cart {
  id: number;
  subtotal: number;
  total_items: number;
  items: CartItem[];
}

function extractCart(response: any): Cart | null {
  const data = response?.data?.data ?? response?.data ?? response;
  if (!data || typeof data !== 'object') return null;
  return {
    id: data.id,
    subtotal: parseFloat(data.subtotal) || 0,
    total_items: parseInt(data.total_items, 10) || 0,
    items: Array.isArray(data.items) ? data.items : [],
  };
}

interface CartContextType {
  cart: Cart | null;
  cartCount: number;
  loading: boolean;
  fetchCart: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, productVariantId?: number) => Promise<void>;
  updateQuantity: (cartItemId: number, quantity: number) => Promise<void>;
  removeItem: (cartItemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    try {
      const response = await api.get('/cart');
      setCart(extractCart(response));
    } catch (e) {
      setCart(null);
      if (isApiTimeoutError(e)) {
        Alert.alert('Request timed out', getApiErrorMessage(e), [{ text: 'OK' }]);
      }
    }
  }, []);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1, productVariantId?: number) => {
      try {
        const payload: { product_id: number; quantity: number; product_variant_id?: number } = {
          product_id: productId,
          quantity,
        };
        if (productVariantId != null) payload.product_variant_id = productVariantId;
        const response = await api.post('/cart/add', payload);
        setCart(extractCart(response));
      } catch (e: any) {
        const msg = e.response?.data?.message ?? e.message;
        if (e.response?.status === 422 && typeof msg === 'string' && msg.toLowerCase().includes('variant')) {
          throw new Error('This product has options. Please open the product page and select one, then add to cart.');
        }
        throw e;
      }
    },
    []
  );

  const updateQuantity = useCallback(async (cartItemId: number, quantity: number) => {
    let revert: Cart | null = null;
    setCart((prev) => {
      if (!prev?.items) return prev;
      revert = prev;
      const nextItems = prev.items.map((it) =>
        it.id === cartItemId ? { ...it, quantity, subtotal: it.price * quantity } : it
      );
      const subtotal = nextItems.reduce((sum, it) => sum + it.subtotal, 0);
      return { ...prev, items: nextItems, subtotal, total_items: nextItems.reduce((s, it) => s + it.quantity, 0) };
    });
    try {
      const response = await api.put(`/cart/items/${cartItemId}`, { quantity });
      setCart(extractCart(response));
    } catch (e) {
      if (revert) setCart(revert);
    }
  }, []);

  const removeItem = useCallback(async (cartItemId: number) => {
    let revert: Cart | null = null;
    setCart((prev) => {
      if (!prev?.items) return prev;
      revert = prev;
      const nextItems = prev.items.filter((it) => it.id !== cartItemId);
      const subtotal = nextItems.reduce((sum, it) => sum + it.subtotal, 0);
      return { ...prev, items: nextItems, subtotal, total_items: nextItems.reduce((s, it) => s + it.quantity, 0) };
    });
    try {
      const response = await api.delete(`/cart/items/${cartItemId}`);
      setCart(extractCart(response));
    } catch (e) {
      if (revert) setCart(revert);
    }
  }, []);

  const clearCart = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.delete('/cart/clear');
      setCart(extractCart(response));
    } finally {
      setLoading(false);
    }
  }, []);

  const cartCount = cart?.total_items ?? 0;

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        loading,
        fetchCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (ctx === undefined) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

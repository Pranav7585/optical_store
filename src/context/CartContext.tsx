import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CartItem } from '../../shared/types';

const STORAGE_KEY = 'khatter_optical_cart_v1';

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotalPaise: number;
  addItem: (item: CartItem) => void;
  updateQty: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotalPaise = items.reduce((sum, i) => sum + i.quantity * i.unitPricePaise, 0);

    return {
      items,
      count,
      subtotalPaise,
      addItem(newItem) {
        setItems((prev) => {
          const existing = prev.find((i) => i.variantId === newItem.variantId);
          if (existing) {
            return prev.map((i) =>
              i.variantId === newItem.variantId
                ? { ...i, quantity: Math.min(50, i.quantity + newItem.quantity) }
                : i,
            );
          }
          return [...prev, { ...newItem, quantity: Math.max(1, Math.min(50, newItem.quantity)) }];
        });
      },
      updateQty(variantId, quantity) {
        if (quantity <= 0) {
          setItems((prev) => prev.filter((i) => i.variantId !== variantId));
          return;
        }
        setItems((prev) =>
          prev.map((i) =>
            i.variantId === variantId ? { ...i, quantity: Math.min(50, quantity) } : i,
          ),
        );
      },
      removeItem(variantId) {
        setItems((prev) => prev.filter((i) => i.variantId !== variantId));
      },
      clearCart() {
        setItems([]);
      },
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

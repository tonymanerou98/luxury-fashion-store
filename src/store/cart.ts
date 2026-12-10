"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  /** Price in whole NOK at the time it was added. Recomputed on the server at checkout. */
  price: number;
  size: string;
  color: string;
  quantity: number;
}

export const MAX_QUANTITY = 10;

export function lineKey(item: Pick<CartItem, "productId" | "size" | "color">) {
  return `${item.productId}__${item.size}__${item.color}`;
}

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      addItem: (item, quantity = 1) =>
        set((state) => {
          const key = lineKey(item);
          const existing = state.items.find((i) => lineKey(i) === key);
          const items = existing
            ? state.items.map((i) =>
                lineKey(i) === key ? { ...i, quantity: Math.min(MAX_QUANTITY, i.quantity + quantity) } : i,
              )
            : [...state.items, { ...item, quantity: Math.min(MAX_QUANTITY, quantity) }];
          return { items, isOpen: true };
        }),
      updateQuantity: (key, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => lineKey(i) !== key)
              : state.items.map((i) =>
                  lineKey(i) === key ? { ...i, quantity: Math.min(MAX_QUANTITY, quantity) } : i,
                ),
        })),
      removeItem: (key) => set((state) => ({ items: state.items.filter((i) => lineKey(i) !== key) })),
      clear: () => set({ items: [] }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
    }),
    {
      name: "luxury-fashion-cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function cartCount(items: CartItem[]) {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function cartSubtotal(items: CartItem[]) {
  return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
}

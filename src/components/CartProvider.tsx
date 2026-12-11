"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface SharedCartItem {
  skuId: string;
  itemType: "CATALOG" | "DAILY_LUNCH";
  lunchMenuItemId?: string;
  productName: string;
  skuName: string;
  unitPriceGhs: number;
  quantity: number;
  customNotes?: string;
  maxStock?: number | null;
}

interface CartContextValue {
  items: SharedCartItem[];
  totalCount: number;
  totalGhs: number;
  lastAddedNote: string;
  addItem: (item: Omit<SharedCartItem, "quantity"> & { quantity?: number }) => void;
  updateQty: (idx: number, delta: number) => void;
  removeItem: (idx: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "bebettes_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<SharedCartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [lastAddedNote, setLastAddedNote] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore storage read error
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage write error
    }
  }, [items, hydrated]);

  function addItem(incoming: Omit<SharedCartItem, "quantity"> & { quantity?: number }) {
    const qtyToAdd = Math.max(1, incoming.quantity ?? 1);
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.skuId === incoming.skuId && (i.customNotes || "") === (incoming.customNotes || "")
      );
      if (existingIdx >= 0) {
        return prev.map((item, idx) => {
          if (idx !== existingIdx) return item;
          const nextQty = item.quantity + qtyToAdd;
          if (item.maxStock !== null && item.maxStock !== undefined && nextQty > item.maxStock) {
            return { ...item, quantity: item.maxStock };
          }
          return { ...item, quantity: nextQty };
        });
      }
      return [...prev, { ...incoming, quantity: qtyToAdd }];
    });
    setLastAddedNote(`Added ${incoming.productName} to cart.`);
  }

  function updateQty(idx: number, delta: number) {
    setItems((prev) =>
      prev
        .map((item, i) => {
          if (i !== idx) return item;
          const next = item.quantity + delta;
          if (item.maxStock !== null && item.maxStock !== undefined && next > item.maxStock) {
            return { ...item, quantity: item.maxStock };
          }
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function clearCart() {
    setItems([]);
  }

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalGhs = items.reduce((sum, i) => sum + i.unitPriceGhs * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        totalGhs,
        lastAddedNote,
        addItem,
        updateQty,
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
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}

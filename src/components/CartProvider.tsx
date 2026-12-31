"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  computeCartAddition,
  getEffectiveSkuMaxStock,
  getSkuCartQuantity,
  type AddCartResult,
} from "@/lib/cartStock";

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
  addItem: (item: Omit<SharedCartItem, "quantity"> & { quantity?: number }) => AddCartResult;
  updateQty: (idx: number, delta: number) => void;
  removeItem: (idx: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "bebettes_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<SharedCartItem[]>([]);
  const itemsRef = useRef<SharedCartItem[]>(items);
  itemsRef.current = items;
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

  function addItem(incoming: Omit<SharedCartItem, "quantity"> & { quantity?: number }): AddCartResult {
    const { nextItems, result } = computeCartAddition(itemsRef.current, incoming);
    itemsRef.current = nextItems;
    setItems(nextItems);
    setLastAddedNote(result.message);
    return result;
  }

  function updateQty(idx: number, delta: number) {
    const current = itemsRef.current;
    const target = current[idx];
    if (!target) return;

    let hitLimitMessage = "";
    const nextItems = current
      .map((item, i) => {
        if (i !== idx) return item;
        const next = item.quantity + delta;
        if (delta > 0) {
          const effectiveMax = getEffectiveSkuMaxStock(current, item.skuId, item.maxStock);
          if (effectiveMax !== null) {
            const otherLinesQty = getSkuCartQuantity(current, item.skuId) - item.quantity;
            const maxForThisLine = Math.max(0, effectiveMax - otherLinesQty);
            if (next > maxForThisLine) {
              hitLimitMessage = `Maximum available stock (${effectiveMax}) for ${item.productName} reached.`;
              return { ...item, quantity: maxForThisLine };
            }
          }
        }
        return { ...item, quantity: next };
      })
      .filter((item) => item.quantity > 0);

    itemsRef.current = nextItems;
    setItems(nextItems);
    if (hitLimitMessage) {
      setLastAddedNote(hitLimitMessage);
    }
  }

  function removeItem(idx: number) {
    const nextItems = itemsRef.current.filter((_, i) => i !== idx);
    itemsRef.current = nextItems;
    setItems(nextItems);
  }

  function clearCart() {
    itemsRef.current = [];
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

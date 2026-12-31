export interface CartStockItem {
  skuId: string;
  quantity: number;
  customNotes?: string;
  maxStock?: number | null;
}

export interface AddCartResult {
  addedQty: number;
  requestedQty: number;
  totalSkuQty: number;
  capped: boolean;
  remainingAfter: number | null;
  message: string;
}

export function getSkuCartQuantity(items: CartStockItem[], skuId: string): number {
  return items.reduce((sum, item) => (item.skuId === skuId ? sum + item.quantity : sum), 0);
}

export function getEffectiveSkuMaxStock(
  items: CartStockItem[],
  skuId: string,
  incomingMaxStock?: number | null
): number | null {
  if (incomingMaxStock !== null && incomingMaxStock !== undefined) {
    return Math.max(0, Math.floor(incomingMaxStock));
  }
  const existing = items.find(
    (item) => item.skuId === skuId && item.maxStock !== null && item.maxStock !== undefined
  );
  if (existing && existing.maxStock !== null && existing.maxStock !== undefined) {
    return Math.max(0, Math.floor(existing.maxStock));
  }
  return null;
}

export function getRemainingSkuStock(
  items: CartStockItem[],
  skuId: string,
  maxStock?: number | null
): number | null {
  const effectiveMax = getEffectiveSkuMaxStock(items, skuId, maxStock);
  if (effectiveMax === null) return null;
  return Math.max(0, effectiveMax - getSkuCartQuantity(items, skuId));
}

export function computeCartAddition<
  T extends CartStockItem & { productName: string }
>(
  items: T[],
  incoming: Omit<T, "quantity"> & { quantity?: number }
): { nextItems: T[]; result: AddCartResult } {
  const requestedQty = Math.max(1, Math.floor(incoming.quantity ?? 1));
  const existingSkuQty = getSkuCartQuantity(items, incoming.skuId);
  const effectiveMax = getEffectiveSkuMaxStock(items, incoming.skuId, incoming.maxStock);

  let addedQty = requestedQty;
  let capped = false;
  let remainingAfter: number | null = null;

  if (effectiveMax !== null) {
    const availableToAdd = Math.max(0, effectiveMax - existingSkuQty);
    addedQty = Math.min(requestedQty, availableToAdd);
    capped = addedQty < requestedQty;
    remainingAfter = Math.max(0, availableToAdd - addedQty);
  }

  const totalSkuQty = existingSkuQty + addedQty;

  if (addedQty <= 0) {
    return {
      nextItems: items,
      result: {
        addedQty: 0,
        requestedQty,
        totalSkuQty,
        capped: true,
        remainingAfter: 0,
        message:
          effectiveMax !== null
            ? `Maximum available stock (${effectiveMax}) for ${incoming.productName} is already in your cart.`
            : `Unable to add ${incoming.productName} to cart.`,
      },
    };
  }

  const incomingNotes = incoming.customNotes || "";
  const existingIdx = items.findIndex(
    (i) => i.skuId === incoming.skuId && (i.customNotes || "") === incomingNotes
  );

  const nextItems =
    existingIdx >= 0
      ? items.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: item.quantity + addedQty,
                maxStock: effectiveMax ?? item.maxStock,
              }
            : item
        )
      : [...items, { ...incoming, quantity: addedQty, maxStock: effectiveMax ?? incoming.maxStock } as T];

  const message = capped
    ? `Only ${addedQty}× ${incoming.productName} added (maximum available stock of ${effectiveMax} reached).`
    : `Added ${addedQty}× ${incoming.productName} to cart.`;

  return {
    nextItems,
    result: {
      addedQty,
      requestedQty,
      totalSkuQty,
      capped,
      remainingAfter,
      message,
    },
  };
}

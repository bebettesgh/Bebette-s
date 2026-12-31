export interface LoyaltyOrderInput {
  status: string;
  totalGhs: number;
  paymentConfirmedAt: Date | string | null;
  refundedAmountGhs?: number | null;
}

/**
 * Approved loyalty eligibility rule:
 * Only orders that are COMPLETED and have confirmed payment qualify.
 * CANCELLED, EXPIRED, and ambiguous historical COMPLETED orders (no paymentConfirmedAt) earn 0.
 */
export function isOrderLoyaltyEligible(order: LoyaltyOrderInput): boolean {
  return order.status === "COMPLETED" && order.paymentConfirmedAt !== null;
}

/**
 * Net eligible spend for an order after administrative refunds.
 */
export function getEligibleOrderSpendGhs(order: LoyaltyOrderInput): number {
  if (!isOrderLoyaltyEligible(order)) return 0;
  const refunded = Math.max(0, Math.min(order.totalGhs, order.refundedAmountGhs ?? 0));
  return Math.max(0, order.totalGhs - refunded);
}

/**
 * Approved loyalty rate: 1 point per GHS 10 of net eligible spend.
 */
export function calculateLoyaltyPoints(netEligibleSpendGhs: number): number {
  return Math.floor(Math.max(0, netEligibleSpendGhs) / 10);
}

export function summarizeLoyaltyOrders(orders: LoyaltyOrderInput[]): {
  eligibleOrderCount: number;
  eligibleSpendGhs: number;
  points: number;
} {
  let eligibleOrderCount = 0;
  let eligibleSpendGhs = 0;
  for (const order of orders) {
    if (isOrderLoyaltyEligible(order)) {
      eligibleOrderCount += 1;
      eligibleSpendGhs += getEligibleOrderSpendGhs(order);
    }
  }
  return {
    eligibleOrderCount,
    eligibleSpendGhs,
    points: calculateLoyaltyPoints(eligibleSpendGhs),
  };
}

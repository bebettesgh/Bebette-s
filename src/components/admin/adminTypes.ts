export type AdminTab =
  | "overview"
  | "orders"
  | "supervisors"
  | "menu"
  | "inventory"
  | "daily-lunch"
  | "payments"
  | "customers"
  | "fulfilment"
  | "promotions"
  | "reports"
  | "audit"
  | "staff";

export interface AdminOrderItem {
  id: string;
  itemType?: string;
  skuId?: string | null;
  lunchMenuItemId?: string | null;
  productName: string;
  skuName: string;
  quantity: number;
  unitPriceGhs: number;
  customNotes?: string | null;
}

export interface AdminOrderAmendmentItem {
  id: string;
  action: string;
  originalProductName: string;
  originalSkuName: string;
  originalQuantity: number;
  originalUnitPriceGhs?: number;
  replacementProductName?: string | null;
  replacementSkuName?: string | null;
  replacementQuantity?: number | null;
  replacementUnitPriceGhs?: number | null;
}

export interface AdminOrderAmendment {
  id: string;
  revisionNumber: number;
  status: string;
  proposedByRole: string;
  proposedByLabel?: string | null;
  previousTotalGhs?: number;
  proposedTotalGhs?: number;
  supervisorNote?: string | null;
  customerNote?: string | null;
  createdAt: string;
  respondedAt?: string | null;
  items: AdminOrderAmendmentItem[];
}

export interface AdminOrderRefund {
  id: string;
  idempotencyKey: string;
  amountGhs: number;
  reason: string;
  actorRole: string;
  actorLabel?: string | null;
  createdAt: string;
}

export interface AdminTrackingEvent {
  id: string;
  status: string;
  note: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: string;
  deliveryAddress?: string | null;
  notes?: string | null;
  status: string;
  totalGhs: number;
  originalTotalGhs?: number | null;
  paymentMethod: string | null;
  paymentProofUrl: string | null;
  hasPaymentScreenshot?: boolean;
  paymentDeadline?: string | null;
  paymentConfirmedAt?: string | null;
  refundedAmountGhs?: number;
  refunds?: AdminOrderRefund[];
  availabilityReviewDeadline?: string | null;
  availabilityConfirmedAt?: string | null;
  availabilityEscalatedAt?: string | null;
  amendmentDeadline?: string | null;
  finalConfirmDeadline?: string | null;
  finalConfirmEscalatedAt?: string | null;
  whatsappAcknowledgedAt?: string | null;
  inventoryStatus?: string;
  cancellationReason?: string | null;
  orderType?: string;
  lunchMenuDate?: string | null;
  createdAt: string;
  items: AdminOrderItem[];
  amendments?: AdminOrderAmendment[];
  trackingEvents?: AdminTrackingEvent[];
}

export interface AuditEntry {
  id: string;
  actorId?: string | null;
  actorRole: string;
  actorLabel?: string | null;
  action: string;
  entityType: string;
  entityName: string | null;
  previousValue: string | null;
  newValue: string | null;
  reason: string | null;
  approvalStatus: string;
  createdAt: string;
}

export interface StaffAccountEntry {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  role: "admin" | "supervisor" | "staff";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OperationalReportEntry {
  id: string;
  reportType: string;
  authorRole: string;
  targetName: string | null;
  message: string;
  status: string;
  createdAt: string;
}

export interface AnalyticsPayload {
  overview: {
    totalOrders: number;
    statusCounts: Record<string, number>;
    todayOrders: number;
    weeklyOrders: number;
    monthlyOrders: number;
    todaySalesGhs: number;
    weeklySalesGhs: number;
    monthlySalesGhs: number;
    totalConfirmedRevenueGhs: number;
    pendingPaymentGhs: number;
    paymentSubmittedGhs: number;
    lowStockSkuCount: number;
    unavailableProductCount: number;
    lowStockLunchCount: number;
  };
  lowStockSkus: Array<{
    id: string;
    name: string;
    stockQuantity: number | null;
    reservedQuantity: number;
    lowStockThreshold: number | null;
    product: { name: string };
  }>;
  unavailableProducts: Array<{
    id: string;
    name: string;
    category: { name: string };
  }>;
  lowStockLunchItems: Array<{
    id: string;
    name: string;
    stock: number | null;
    isAvailable: boolean;
    menuDay: { date: string };
  }>;
  upcomingBulkOrders: Array<{
    id: string;
    reference: string;
    customerName: string;
    status: string;
    totalGhs: number;
    fulfillmentType: string;
    createdAt: string;
  }>;
  bestSellingProducts: Array<{ name: string; units: number; revenueGhs: number }>;
  categoryPerformance: Array<{ name: string; units: number; revenueGhs: number }>;
  customerRetention: {
    totalCustomers: number;
    repeatCustomers: number;
    repeatRatePct: number;
  };
  movementCounts: Record<string, number>;
}

export interface CustomerProfile {
  customerPhone: string;
  customerName: string;
  customerEmail: string | null;
  totalOrders: number;
  confirmedOrders: number;
  cancelledOrExpiredOrders: number;
  totalSpendGhs: number;
  loyaltyPoints: number;
  isRepeatCustomer: boolean;
  lastOrderAt: string | null;
  lastOrderReference: string | null;
  orders: Array<{
    id: string;
    reference: string;
    status: string;
    totalGhs: number;
    fulfillmentType: string;
    createdAt: string;
  }>;
  reservations: Array<{
    id: string;
    ticketRef: string;
    eventTitle: string;
    seats: number;
    totalGhs: number;
    status: string;
    createdAt: string;
  }>;
}

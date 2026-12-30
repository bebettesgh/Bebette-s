"use client";

import type { AdminTab, AnalyticsPayload } from "@/components/admin/adminTypes";

interface AdminOverviewPanelProps {
  analytics: AnalyticsPayload | null;
  onNavigate: (tab: AdminTab) => void;
  onOpenOrderRef?: (ref: string) => void;
}

export default function AdminOverviewPanel({
  analytics,
  onNavigate,
  onOpenOrderRef,
}: AdminOverviewPanelProps) {
  if (!analytics) {
    return <div className="boxp note">Loading overview metrics from database...</div>;
  }

  const { overview, lowStockSkus, unavailableProducts, lowStockLunchItems, upcomingBulkOrders } =
    analytics;
  const sc = overview.statusCounts;

  const awaitingReview =
    (sc.AWAITING_AVAILABILITY ?? 0) +
    (sc.AMENDMENT_PENDING_CUSTOMER ?? 0) +
    (sc.AMENDMENT_ACCEPTED ?? 0);
  const preparingCount = sc.PREPARING ?? 0;
  const readyOrTransitCount =
    (sc.READY_FOR_PICKUP ?? 0) + (sc.READY_FOR_DISPATCH ?? 0) + (sc.OUT_FOR_DELIVERY ?? 0);
  const completedCount = sc.COMPLETED ?? 0;
  const cancelledExpiredCount = (sc.CANCELLED ?? 0) + (sc.EXPIRED ?? 0);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Orders</span>
          <span className="admin-kpi-value">{overview.totalOrders}</span>
          <span className="note">{overview.todayOrders} today · {overview.monthlyOrders} (30d)</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Awaiting Availability</span>
          <span className="admin-kpi-value">{sc.AWAITING_AVAILABILITY ?? 0}</span>
          <button type="button" className="chip" onClick={() => onNavigate("supervisors")}>
            Review ({awaitingReview} total)
          </button>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Awaiting Payment</span>
          <span className="admin-kpi-value">{sc.PENDING_PAYMENT ?? 0}</span>
          <span className="note">GHS {overview.pendingPaymentGhs} pending</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Payments To Verify</span>
          <span className="admin-kpi-value">{sc.PAYMENT_SUBMITTED ?? 0}</span>
          <button type="button" className="chip" onClick={() => onNavigate("payments")}>
            Verify (GHS {overview.paymentSubmittedGhs})
          </button>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Confirmed / Preparing</span>
          <span className="admin-kpi-value">{(sc.CONFIRMED ?? 0) + preparingCount}</span>
          <span className="note">{preparingCount} in kitchen</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Ready / Out for Delivery</span>
          <span className="admin-kpi-value">{readyOrTransitCount}</span>
          <button type="button" className="chip" onClick={() => onNavigate("fulfilment")}>
            Open Fulfilment
          </button>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Completed</span>
          <span className="admin-kpi-value">{completedCount}</span>
          <span className="note">{cancelledExpiredCount} cancelled/expired</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Daily / Monthly Sales</span>
          <span className="admin-kpi-value">GHS {overview.todaySalesGhs}</span>
          <span className="note">30d: GHS {overview.monthlySalesGhs} · All: GHS {overview.totalConfirmedRevenueGhs}</span>
        </div>
      </div>

      <div className="g2">
        <div className="boxp" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3>Low-Stock &amp; Unavailable Alerts</h3>
            <button type="button" className="chip" onClick={() => onNavigate("inventory")}>
              Manage Inventory
            </button>
          </div>
          {lowStockSkus.length === 0 && unavailableProducts.length === 0 && lowStockLunchItems.length === 0 ? (
            <p className="note">All tracked SKUs, catalogue items, and Daily Lunch items are healthy.</p>
          ) : (
            <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
              {lowStockSkus.map((sku) => (
                <div key={sku.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{sku.product.name} ({sku.name})</span>
                  <span className="bd hot">
                    {sku.stockQuantity ?? 0} left ({sku.reservedQuantity} res.)
                  </span>
                </div>
              ))}
              {lowStockLunchItems.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>Lunch ({item.menuDay.date}): {item.name}</span>
                  <span className="bd warn">
                    {item.isAvailable ? `${item.stock ?? 0} left` : "Unavailable"}
                  </span>
                </div>
              ))}
              {unavailableProducts.map((p) => (
                <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{p.name} ({p.category.name})</span>
                  <span className="bd">Unavailable</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="boxp" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h3>Upcoming Bulk-Meal &amp; Catering Pre-Orders</h3>
            <button type="button" className="chip" onClick={() => onNavigate("orders")}>
              All Orders
            </button>
          </div>
          {upcomingBulkOrders.length === 0 ? (
            <p className="note">No active bulk-meal or lead-time pre-orders in the pipeline.</p>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {upcomingBulkOrders.map((ord) => (
                <div
                  key={ord.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    paddingBottom: 6,
                    borderBottom: "1px solid var(--color-border)",
                  }}
                >
                  <div>
                    <strong>{ord.reference}</strong> · {ord.customerName}
                    <div className="note">
                      {ord.fulfillmentType} · GHS {ord.totalGhs} ·{" "}
                      {new Date(ord.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span className="bd">{ord.status}</span>
                    {onOpenOrderRef && (
                      <button
                        type="button"
                        className="chip"
                        onClick={() => onOpenOrderRef(ord.reference)}
                      >
                        View
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { CatalogProductEntry } from "@/components/AdminCatalogPanel";
import OrderAmendmentEditor, { type EditorLunchItem } from "@/components/OrderAmendmentEditor";
import AdminRefundPanel from "@/components/admin/AdminRefundPanel";
import type { AdminOrder } from "@/components/admin/adminTypes";

interface AdminOrdersPanelProps {
  orders: AdminOrder[];
  products: CatalogProductEntry[];
  lunchItems: EditorLunchItem[];
  initialSearch?: string;
  onUpdateStatus: (orderId: string, status: string, note?: string) => Promise<void>;
  onExpireOverdue: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const ALL_STATUSES = [
  "ALL",
  "AWAITING_AVAILABILITY",
  "AMENDMENT_PENDING_CUSTOMER",
  "AMENDMENT_ACCEPTED",
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
];

export default function AdminOrdersPanel({
  orders,
  products,
  lunchItems,
  initialSearch = "",
  onUpdateStatus,
  onExpireOverdue,
  onRefresh,
}: AdminOrdersPanelProps) {
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fulfilmentFilter, setFulfilmentFilter] = useState<"ALL" | "COLLECTION" | "DELIVERY">("ALL");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "7D" | "30D">("ALL");
  const [sortBy, setSortBy] = useState<"NEWEST" | "OLDEST" | "HIGHEST">("NEWEST");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const nowMs = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const q = search.trim().toLowerCase();
  const filtered = orders
    .filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (fulfilmentFilter !== "ALL" && o.fulfillmentType !== fulfilmentFilter) return false;
      if (dateFilter === "TODAY" && new Date(o.createdAt) < startOfToday) return false;
      if (dateFilter === "7D" && nowMs - new Date(o.createdAt).getTime() > 7 * 86400_000) return false;
      if (dateFilter === "30D" && nowMs - new Date(o.createdAt).getTime() > 30 * 86400_000) return false;
      if (!q) return true;
      return (
        o.reference.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === "OLDEST") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === "HIGHEST") return b.totalGhs - a.totalGhs;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  async function handleCancel(orderId: string) {
    const reason = (cancelReasons[orderId] || "").trim();
    if (!reason) {
      setLocalError("A cancellation reason is mandatory when cancelling an order.");
      return;
    }
    setLocalError("");
    await onUpdateStatus(orderId, "CANCELLED", reason);
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="search"
          placeholder="Search order reference, customer name, or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: "1 1 240px", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        >
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st === "ALL" ? `All Statuses (${orders.length})` : st}
            </option>
          ))}
        </select>
        <select
          value={fulfilmentFilter}
          onChange={(e) => setFulfilmentFilter(e.target.value as "ALL" | "COLLECTION" | "DELIVERY")}
          style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        >
          <option value="ALL">All Fulfilment</option>
          <option value="COLLECTION">Collection</option>
          <option value="DELIVERY">Delivery</option>
        </select>
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as "ALL" | "TODAY" | "7D" | "30D")}
          style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        >
          <option value="ALL">All Dates</option>
          <option value="TODAY">Today</option>
          <option value="7D">Last 7 Days</option>
          <option value="30D">Last 30 Days</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "NEWEST" | "OLDEST" | "HIGHEST")}
          style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        >
          <option value="NEWEST">Newest First</option>
          <option value="OLDEST">Oldest First</option>
          <option value="HIGHEST">Highest Value</option>
        </select>
        <button type="button" className="chip" onClick={() => void onExpireOverdue()}>
          Expire Overdue Orders
        </button>
      </div>

      {localError && <p className="bd hot">{localError}</p>}

      {previewOrderId && (
        <div className="boxp hl" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Private Payment Screenshot</strong>
            <button type="button" className="chip" onClick={() => setPreviewOrderId(null)}>
              Close
            </button>
          </div>
          <img
            src={`/api/admin/orders/${previewOrderId}/screenshot`}
            alt="Payment screenshot"
            style={{ maxWidth: 420, width: "100%", borderRadius: 10 }}
          />
        </div>
      )}

      <p className="note">Showing {filtered.length} of {orders.length} orders.</p>

      {filtered.length === 0 ? (
        <div className="boxp note">No orders match your current filters.</div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((order) => {
            const isExpanded = expandedId === order.id;
            const canCancel = [
              "AWAITING_AVAILABILITY",
              "AMENDMENT_PENDING_CUSTOMER",
              "AMENDMENT_ACCEPTED",
              "PENDING_PAYMENT",
              "PAYMENT_SUBMITTED",
              "CONFIRMED",
            ].includes(order.status);

            return (
              <div key={order.id} className="boxp" style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <strong>{order.reference}</strong> · {order.customerName} ({order.customerPhone})
                    <div className="note">
                      {order.fulfillmentType} · <strong>GHS {order.totalGhs}</strong>
                      {order.originalTotalGhs && order.originalTotalGhs !== order.totalGhs
                        ? ` (orig. GHS ${order.originalTotalGhs})`
                        : ""}
                      {" · "}
                      {new Date(order.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="bd">{order.status}</span>
                    {order.whatsappAcknowledgedAt && (
                      <span className="bd ok">WHATSAPP REPORTED</span>
                    )}
                    <button
                      type="button"
                      className="chip"
                      onClick={() => setExpandedId(isExpanded ? null : order.id)}
                    >
                      {isExpanded ? "Hide Details" : "Inspect"}
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: 14 }}>
                  {order.items.map((it) => (
                    <div key={it.id}>
                      {it.quantity}× {it.productName} ({it.skuName}) — GHS {it.unitPriceGhs * it.quantity}
                      {it.customNotes ? <span className="note"> · {it.customNotes}</span> : null}
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {order.status === "AWAITING_AVAILABILITY" && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void onUpdateStatus(order.id, "PENDING_PAYMENT")}
                    >
                      Confirm Availability (30m Payment)
                    </button>
                  )}
                  {order.status === "AMENDMENT_ACCEPTED" && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void onUpdateStatus(order.id, "PENDING_PAYMENT")}
                    >
                      Confirm Final Order (30m Payment)
                    </button>
                  )}
                  {order.status === "PAYMENT_SUBMITTED" && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => void onUpdateStatus(order.id, "CONFIRMED")}
                    >
                      Verify Payment &amp; Confirm
                    </button>
                  )}
                  {order.hasPaymentScreenshot && (
                    <button
                      type="button"
                      className="chip"
                      onClick={() => setPreviewOrderId(order.id)}
                    >
                      View Screenshot
                    </button>
                  )}
                  {canCancel && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      <input
                        type="text"
                        placeholder="Mandatory cancellation reason..."
                        value={cancelReasons[order.id] ?? ""}
                        onChange={(e) =>
                          setCancelReasons((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        style={{ minWidth: 200, padding: "6px 10px", borderRadius: 8, border: "1px solid var(--color-border)" }}
                      />
                      <button
                        type="button"
                        className="chip"
                        onClick={() => void handleCancel(order.id)}
                      >
                        Cancel Order
                      </button>
                    </div>
                  )}
                </div>

                {(order.status === "AWAITING_AVAILABILITY" ||
                  order.status === "AMENDMENT_PENDING_CUSTOMER") && (
                  <OrderAmendmentEditor
                    orderId={order.id}
                    orderReference={order.reference}
                    items={order.items.map((it) => ({
                      id: it.id,
                      itemType: it.itemType || "CATALOG",
                      productName: it.productName,
                      skuName: it.skuName,
                      unitPriceGhs: it.unitPriceGhs,
                      quantity: it.quantity,
                      customNotes: it.customNotes ?? null,
                    }))}
                    products={products}
                    lunchItems={lunchItems}
                    onProposed={async () => {
                      await onRefresh();
                    }}
                  />
                )}

                {isExpanded && (
                  <div className="boxp hl" style={{ display: "grid", gap: 10, fontSize: 14 }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <strong>Order Metadata</strong>
                      <div>Inventory Status: {order.inventoryStatus || "—"}</div>
                      {order.deliveryAddress && <div>Delivery Address: {order.deliveryAddress}</div>}
                      {order.notes && <div>Customer Notes: {order.notes}</div>}
                      {order.paymentMethod && <div>Payment Method: {order.paymentMethod}</div>}
                      {order.paymentProofUrl && <div>Payment Reference: {order.paymentProofUrl}</div>}
                      {order.paymentDeadline && (
                        <div>Payment Deadline: {new Date(order.paymentDeadline).toLocaleString()}</div>
                      )}
                      {order.cancellationReason && (
                        <div>Cancellation Reason: {order.cancellationReason}</div>
                      )}
                    </div>

                    {order.amendments && order.amendments.length > 0 && (
                      <div style={{ display: "grid", gap: 6 }}>
                        <strong>Amendment History ({order.amendments.length})</strong>
                        {order.amendments.map((am) => (
                          <div key={am.id} style={{ padding: 8, borderRadius: 8, background: "var(--color-surface-light)", border: "1px solid var(--color-border)" }}>
                            <div>
                              <strong>Rev {am.revisionNumber}</strong> · <span className="bd">{am.status}</span>
                              {am.proposedTotalGhs !== undefined ? ` · Proposed GHS ${am.proposedTotalGhs}` : ""}
                              {" · "}by {am.proposedByLabel || am.proposedByRole}
                            </div>
                            {am.supervisorNote && <div className="note">Supervisor note: {am.supervisorNote}</div>}
                            {am.customerNote && <div className="note">Customer note: {am.customerNote}</div>}
                            {am.items.map((ai) => (
                              <div key={ai.id} className="note">
                                • {ai.action}: {ai.originalQuantity}× {ai.originalProductName} ({ai.originalSkuName})
                                {ai.action === "SUBSTITUTE" && ai.replacementProductName
                                  ? ` → ${ai.replacementQuantity ?? 1}× ${ai.replacementProductName} (${ai.replacementSkuName})`
                                  : ""}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {order.trackingEvents && order.trackingEvents.length > 0 && (
                      <div style={{ display: "grid", gap: 4 }}>
                        <strong>Activity History</strong>
                        {order.trackingEvents.map((ev) => (
                          <div key={ev.id} className="note">
                            {new Date(ev.createdAt).toLocaleString()} · <strong>{ev.status}</strong>
                            {ev.note ? ` — ${ev.note}` : ""}
                          </div>
                        ))}
                      </div>
                    )}

                    <AdminRefundPanel order={order} onRecorded={onRefresh} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

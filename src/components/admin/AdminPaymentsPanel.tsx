"use client";

import { useState } from "react";
import AdminRefundPanel from "@/components/admin/AdminRefundPanel";
import type { AdminOrder } from "@/components/admin/adminTypes";

interface AdminPaymentsPanelProps {
  orders: AdminOrder[];
  onUpdateStatus: (orderId: string, status: string, note?: string) => Promise<void>;
  onExpireOverdue: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

type PaymentFilter = "ALL" | "PAYMENT_SUBMITTED" | "PENDING_PAYMENT" | "VERIFIED" | "TERMINATED";

const VERIFIED_STATUSES = new Set([
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
]);

export default function AdminPaymentsPanel({
  orders,
  onUpdateStatus,
  onExpireOverdue,
  onRefresh,
}: AdminPaymentsPanelProps) {
  const [filter, setFilter] = useState<PaymentFilter>("PAYMENT_SUBMITTED");
  const [cancelNotes, setCancelNotes] = useState<Record<string, string>>({});
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");

  const awaitingPayment = orders.filter((o) => o.status === "PENDING_PAYMENT");
  const submitted = orders.filter((o) => o.status === "PAYMENT_SUBMITTED");
  const verified = orders.filter((o) => VERIFIED_STATUSES.has(o.status));
  const terminated = orders.filter((o) => o.status === "EXPIRED" || o.status === "CANCELLED");

  const filtered = orders.filter((o) => {
    if (filter === "PAYMENT_SUBMITTED") return o.status === "PAYMENT_SUBMITTED";
    if (filter === "PENDING_PAYMENT") return o.status === "PENDING_PAYMENT";
    if (filter === "VERIFIED") return VERIFIED_STATUSES.has(o.status);
    if (filter === "TERMINATED") return o.status === "EXPIRED" || o.status === "CANCELLED";
    return (
      o.status === "PENDING_PAYMENT" ||
      o.status === "PAYMENT_SUBMITTED" ||
      VERIFIED_STATUSES.has(o.status) ||
      o.status === "EXPIRED" ||
      o.status === "CANCELLED"
    );
  });

  async function handleCancel(orderId: string) {
    const reason = (cancelNotes[orderId] || "").trim();
    if (!reason) {
      setLocalError("Please enter a cancellation reason before cancelling an order.");
      return;
    }
    setLocalError("");
    await onUpdateStatus(orderId, "CANCELLED", reason);
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Submitted (Awaiting Review)</span>
          <span className="admin-kpi-value">{submitted.length}</span>
          <span className="note">GHS {submitted.reduce((s, o) => s + o.totalGhs, 0)}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Outstanding (Awaiting Payment)</span>
          <span className="admin-kpi-value">{awaitingPayment.length}</span>
          <span className="note">GHS {awaitingPayment.reduce((s, o) => s + o.totalGhs, 0)}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Verified Payments</span>
          <span className="admin-kpi-value">{verified.length}</span>
          <span className="note">GHS {verified.reduce((s, o) => s + o.totalGhs, 0)}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Expired / Cancelled</span>
          <span className="admin-kpi-value">{terminated.length}</span>
          <span className="note">GHS {terminated.reduce((s, o) => s + o.totalGhs, 0)}</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={filter === "PAYMENT_SUBMITTED"} onClick={() => setFilter("PAYMENT_SUBMITTED")}>
            Submitted ({submitted.length})
          </button>
          <button type="button" className="chip" aria-pressed={filter === "PENDING_PAYMENT"} onClick={() => setFilter("PENDING_PAYMENT")}>
            Outstanding ({awaitingPayment.length})
          </button>
          <button type="button" className="chip" aria-pressed={filter === "VERIFIED"} onClick={() => setFilter("VERIFIED")}>
            Verified ({verified.length})
          </button>
          <button type="button" className="chip" aria-pressed={filter === "TERMINATED"} onClick={() => setFilter("TERMINATED")}>
            Expired / Cancelled ({terminated.length})
          </button>
          <button type="button" className="chip" aria-pressed={filter === "ALL"} onClick={() => setFilter("ALL")}>
            All Payment Records
          </button>
        </div>
        <button type="button" className="chip" onClick={() => void onExpireOverdue()}>
          Expire Overdue Orders
        </button>
      </div>

      {localError && <p className="bd hot">{localError}</p>}

      {previewOrderId && (
        <div className="boxp hl" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Private Payment Screenshot Preview</strong>
            <button type="button" className="chip" onClick={() => setPreviewOrderId(null)}>
              Close Preview
            </button>
          </div>
          <img
            src={`/api/admin/orders/${previewOrderId}/screenshot`}
            alt="Customer payment proof screenshot"
            style={{ maxWidth: 420, width: "100%", borderRadius: 10, border: "1px solid var(--color-border)" }}
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="boxp note">No orders in this payment state.</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Payment State</th>
                <th>Method / Reference</th>
                <th>Deadline</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => {
                const isSubmitted = order.status === "PAYMENT_SUBMITTED";
                const isVerified = VERIFIED_STATUSES.has(order.status);
                const isOutstanding = order.status === "PENDING_PAYMENT";
                const stateBadge = isVerified
                  ? { label: "VERIFIED", cls: "bd ok" }
                  : isSubmitted
                    ? { label: "SUBMITTED", cls: "bd warn" }
                    : isOutstanding
                      ? { label: "OUTSTANDING", cls: "bd" }
                      : { label: order.status, cls: "bd hot" };

                return (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.reference}</strong>
                      <div className="note">{new Date(order.createdAt).toLocaleString()}</div>
                    </td>
                    <td>
                      <div>{order.customerName}</div>
                      <div className="note">{order.customerPhone}</div>
                    </td>
                    <td><strong>GHS {order.totalGhs}</strong></td>
                    <td>
                      <span className={stateBadge.cls}>{stateBadge.label}</span>
                      <div className="note">{order.status}</div>
                    </td>
                    <td>
                      <div>{order.paymentMethod || "—"}</div>
                      <div className="note">{order.paymentProofUrl || "No reference submitted"}</div>
                      {order.hasPaymentScreenshot && (
                        <button
                          type="button"
                          className="chip"
                          style={{ marginTop: 4 }}
                          onClick={() => setPreviewOrderId(order.id)}
                        >
                          View Screenshot
                        </button>
                      )}
                    </td>
                    <td>
                      {order.paymentDeadline ? (
                        <span className="note">{new Date(order.paymentDeadline).toLocaleString()}</span>
                      ) : (
                        <span className="note">—</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "grid", gap: 6 }}>
                        {isSubmitted && (
                          <button
                            type="button"
                            className="btn"
                            onClick={() => void onUpdateStatus(order.id, "CONFIRMED")}
                          >
                            Verify &amp; Confirm
                          </button>
                        )}
                        <AdminRefundPanel order={order} onRecorded={onRefresh} />
                        {(isSubmitted || isOutstanding) && (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <input
                              type="text"
                              placeholder="Cancellation reason"
                              value={cancelNotes[order.id] ?? ""}
                              onChange={(e) =>
                                setCancelNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                              }
                              style={{ minWidth: 140, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--color-border)" }}
                            />
                            <button
                              type="button"
                              className="chip"
                              onClick={() => void handleCancel(order.id)}
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

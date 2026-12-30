"use client";

import { useState } from "react";
import type { CatalogProductEntry } from "@/components/AdminCatalogPanel";
import OrderAmendmentEditor, { type EditorLunchItem } from "@/components/OrderAmendmentEditor";
import type { AdminOrder, AuditEntry, StaffAccountEntry } from "@/components/admin/adminTypes";

interface AdminSupervisorsPanelProps {
  orders: AdminOrder[];
  products: CatalogProductEntry[];
  lunchItems: EditorLunchItem[];
  staffAccounts: StaffAccountEntry[];
  auditLogs: AuditEntry[];
  onUpdateStatus: (orderId: string, status: string, note?: string) => Promise<void>;
  onUpdateStaffRole: (
    accountId: string,
    updates: { isActive?: boolean; role?: "admin" | "supervisor" | "staff" }
  ) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const REVIEW_STATUSES = [
  "AWAITING_AVAILABILITY",
  "AMENDMENT_PENDING_CUSTOMER",
  "AMENDMENT_ACCEPTED",
];

export default function AdminSupervisorsPanel({
  orders,
  products,
  lunchItems,
  staffAccounts,
  auditLogs,
  onUpdateStatus,
  onUpdateStaffRole,
  onRefresh,
}: AdminSupervisorsPanelProps) {

  const supervisors = staffAccounts.filter((a) => a.role === "supervisor");
  const reviewQueue = orders.filter((o) => REVIEW_STATUSES.includes(o.status));
  const supervisorLogs = auditLogs
    .filter((l) => l.actorRole === "supervisor" || l.action.includes("AMENDMENT") || l.action.includes("AVAILABILITY"))
    .slice(0, 25);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Active Supervisors</span>
          <span className="admin-kpi-value">{supervisors.filter((s) => s.isActive).length}</span>
          <span className="note">{supervisors.length} total accounts</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Awaiting Availability</span>
          <span className="admin-kpi-value">
            {orders.filter((o) => o.status === "AWAITING_AVAILABILITY").length}
          </span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Awaiting Customer Amendment</span>
          <span className="admin-kpi-value">
            {orders.filter((o) => o.status === "AMENDMENT_PENDING_CUSTOMER").length}
          </span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Awaiting Final Confirmation</span>
          <span className="admin-kpi-value">
            {orders.filter((o) => o.status === "AMENDMENT_ACCEPTED").length}
          </span>
        </div>
      </div>

      <div className="boxp" style={{ display: "grid", gap: 10 }}>
        <h3>Supervisor Accounts &amp; Role Assignments</h3>
        {supervisors.length === 0 ? (
          <p className="note">No dedicated supervisor accounts yet. Create or promote one in Staff Accounts.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {supervisors.map((sup) => (
                  <tr key={sup.id}>
                    <td><strong>{sup.fullName}</strong></td>
                    <td>{sup.username}</td>
                    <td>{sup.email || "—"}</td>
                    <td>
                      <span className={sup.isActive ? "bd ok" : "bd hot"}>
                        {sup.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="chip"
                        onClick={() => void onUpdateStaffRole(sup.id, { isActive: !sup.isActive })}
                      >
                        {sup.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                      <button
                        type="button"
                        className="chip"
                        onClick={() => void onUpdateStaffRole(sup.id, { role: "staff" })}
                      >
                        Move to Staff
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <h3>Availability &amp; Amendment Review Queue ({reviewQueue.length})</h3>
        {reviewQueue.length === 0 ? (
          <div className="boxp note">No orders currently awaiting availability review or amendment confirmation.</div>
        ) : (
          reviewQueue.map((order) => (
            <div key={order.id} className="boxp" style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                  <strong>{order.reference}</strong> · {order.customerName} · {order.fulfillmentType}
                  <div className="note">
                    {order.whatsappAcknowledgedAt
                      ? `WHATSAPP REPORTED (${new Date(order.whatsappAcknowledgedAt).toLocaleTimeString()})`
                      : "WHATSAPP NOT ACKNOWLEDGED"}
                  </div>
                </div>
                <span className="bd">{order.status}</span>
              </div>

              <div style={{ fontSize: 14 }}>
                {order.items.map((it) => (
                  <div key={it.id}>
                    {it.quantity}× {it.productName} ({it.skuName})
                  </div>
                ))}
              </div>

              {order.amendments && order.amendments.length > 0 && (
                <div className="note">
                  Latest revision: Rev {order.amendments[0].revisionNumber} ({order.amendments[0].status})
                </div>
              )}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {order.status === "AWAITING_AVAILABILITY" && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void onUpdateStatus(order.id, "PENDING_PAYMENT")}
                  >
                    Confirm Availability
                  </button>
                )}
                {order.status === "AMENDMENT_ACCEPTED" && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void onUpdateStatus(order.id, "PENDING_PAYMENT")}
                  >
                    Final Confirmation (30m Payment)
                  </button>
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
            </div>
          ))
        )}
      </div>

      <div className="boxp" style={{ display: "grid", gap: 8 }}>
        <h3>Recent Supervisor &amp; Availability Activity</h3>
        {supervisorLogs.length === 0 ? (
          <p className="note">No supervisor activity recorded yet.</p>
        ) : (
          supervisorLogs.map((log) => (
            <div key={log.id} style={{ fontSize: 13, borderBottom: "1px solid var(--color-border)", paddingBottom: 6 }}>
              <strong>{log.action}</strong> · {log.entityName || log.entityType} ·{" "}
              <span className="note">
                by {log.actorLabel || log.actorRole} · {new Date(log.createdAt).toLocaleString()}
              </span>
              {log.newValue && <div className="note">{log.newValue}</div>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

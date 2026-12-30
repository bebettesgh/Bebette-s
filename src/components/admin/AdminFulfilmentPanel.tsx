"use client";

import { useState } from "react";
import type { AdminOrder } from "@/components/admin/adminTypes";

interface AdminFulfilmentPanelProps {
  orders: AdminOrder[];
  onUpdateStatus: (orderId: string, status: string, note?: string) => Promise<void>;
}

const ACTIVE_FULFILMENT_STATUSES = [
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

function getNextFulfilmentAction(order: AdminOrder): { status: string; label: string } | null {
  const isCollection = order.fulfillmentType === "COLLECTION";
  switch (order.status) {
    case "CONFIRMED":
      return { status: "PREPARING", label: "Start Preparing" };
    case "PREPARING":
      return isCollection
        ? { status: "READY_FOR_PICKUP", label: "Mark Ready for Collection" }
        : { status: "READY_FOR_DISPATCH", label: "Mark Ready for Dispatch" };
    case "READY_FOR_PICKUP":
      return isCollection ? { status: "COMPLETED", label: "Mark Collected" } : null;
    case "READY_FOR_DISPATCH":
      return !isCollection ? { status: "OUT_FOR_DELIVERY", label: "Mark Out for Delivery" } : null;
    case "OUT_FOR_DELIVERY":
      return { status: "COMPLETED", label: "Mark Delivered" };
    default:
      return null;
  }
}

export default function AdminFulfilmentPanel({
  orders,
  onUpdateStatus,
}: AdminFulfilmentPanelProps) {
  const [mode, setMode] = useState<"ALL" | "COLLECTION" | "DELIVERY">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");

  const fulfilmentOrders = orders.filter((o) => ACTIVE_FULFILMENT_STATUSES.includes(o.status));
  const filtered = fulfilmentOrders.filter((o) => {
    if (mode !== "ALL" && o.fulfillmentType !== mode) return false;
    if (statusFilter === "ACTIVE") return o.status !== "COMPLETED";
    if (statusFilter === "ALL") return true;
    return o.status === statusFilter;
  });

  const collectionCount = fulfilmentOrders.filter((o) => o.fulfillmentType === "COLLECTION" && o.status !== "COMPLETED").length;
  const deliveryCount = fulfilmentOrders.filter((o) => o.fulfillmentType === "DELIVERY" && o.status !== "COMPLETED").length;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Active Collection Orders</span>
          <span className="admin-kpi-value">{collectionCount}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Active Delivery Orders</span>
          <span className="admin-kpi-value">{deliveryCount}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Ready for Pickup / Dispatch</span>
          <span className="admin-kpi-value">
            {fulfilmentOrders.filter((o) => o.status === "READY_FOR_PICKUP" || o.status === "READY_FOR_DISPATCH").length}
          </span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Completed</span>
          <span className="admin-kpi-value">
            {fulfilmentOrders.filter((o) => o.status === "COMPLETED").length}
          </span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={mode === "ALL"} onClick={() => setMode("ALL")}>
            All Fulfilment
          </button>
          <button type="button" className="chip" aria-pressed={mode === "COLLECTION"} onClick={() => setMode("COLLECTION")}>
            Collection ({collectionCount})
          </button>
          <button type="button" className="chip" aria-pressed={mode === "DELIVERY"} onClick={() => setMode("DELIVERY")}>
            Delivery ({deliveryCount})
          </button>
        </div>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={statusFilter === "ACTIVE"} onClick={() => setStatusFilter("ACTIVE")}>
            In Progress
          </button>
          <button type="button" className="chip" aria-pressed={statusFilter === "PREPARING"} onClick={() => setStatusFilter("PREPARING")}>
            Preparing
          </button>
          <button type="button" className="chip" aria-pressed={statusFilter === "COMPLETED"} onClick={() => setStatusFilter("COMPLETED")}>
            Completed
          </button>
          <button type="button" className="chip" aria-pressed={statusFilter === "ALL"} onClick={() => setStatusFilter("ALL")}>
            All
          </button>
        </div>
      </div>

      <p className="note">
        Delivery dispatch is managed manually by staff (no automated Bolt/Uber/Yango live courier integration is connected).
      </p>

      {filtered.length === 0 ? (
        <div className="boxp note">No orders match this fulfilment filter.</div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtered.map((order) => {
            const nextAction = getNextFulfilmentAction(order);
            return (
              <div key={order.id} className="boxp" style={{ display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <strong>{order.reference}</strong> · {order.customerName} ({order.customerPhone})
                    <div className="note">
                      {order.fulfillmentType}
                      {order.deliveryAddress ? ` · Address: ${order.deliveryAddress}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className="bd ok">{order.status}</span>
                    {nextAction && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void onUpdateStatus(order.id, nextAction.status)}
                      >
                        {nextAction.label}
                      </button>
                    )}
                  </div>
                </div>
                <div className="note">
                  Items: {order.items.map((it) => `${it.quantity}× ${it.productName} (${it.skuName})`).join(", ")}
                </div>
                {order.notes && <div className="note">Customer note: {order.notes}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

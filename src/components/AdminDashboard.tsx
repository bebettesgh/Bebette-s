"use client";

import { useEffect, useState } from "react";
import DailyLunchAdminPanel from "@/components/DailyLunchAdminPanel";

interface AdminOrder {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  fulfillmentType: string;
  status: string;
  totalGhs: number;
  paymentMethod: string | null;
  paymentProofUrl: string | null;
  items: { id: string; productName: string; skuName: string; quantity: number; unitPriceGhs: number }[];
}

interface AdminProduct {
  id: string;
  name: string;
  isAvailable: boolean;
  category: { name: string };
  skus: { id: string; name: string; priceGhs: number }[];
}

const STATUS_OPTIONS = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

export default function AdminDashboard() {
  const [tab, setTab] = useState<"orders" | "menu" | "daily-lunch">("orders");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    const [oRes, pRes] = await Promise.all([
      fetch("/api/admin/orders"),
      fetch("/api/admin/products"),
    ]);
    if (oRes.ok) {
      const oData = await oRes.json();
      setOrders(oData.orders || []);
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      setProducts(pData.products || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updateOrderStatus(orderId: string, status: string) {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      const { order } = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === orderId ? order : o)));
    }
  }

  async function toggleAvailability(productId: string, current: boolean) {
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, isAvailable: !current }),
    });
    if (res.ok) {
      const { product } = await res.json();
      setProducts((prev) => prev.map((p) => (p.id === productId ? product : p)));
    }
  }

  return (
    <div className="band">
      <div className="wrap">
        <div className="sh">
          <div>
            <a href="/" className="note">← Back to Customer Site</a>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 6, flexWrap: "wrap" }}>
              <img
                src="/logo.png"
                alt="Bebette's — the essence of taste"
                style={{
                  height: 68,
                  width: "auto",
                  background: "#fff",
                  padding: "6px 12px",
                  borderRadius: 12,
                  display: "block",
                }}
              />
              <h1>Bebette&apos;s Back Office</h1>
            </div>
          </div>
          <div className="chips">
            <button
              type="button"
              className="chip"
              aria-pressed={tab === "orders"}
              onClick={() => setTab("orders")}
            >
              Orders &amp; Payments ({orders.length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={tab === "menu"}
              onClick={() => setTab("menu")}
            >
              Menu &amp; Availability ({products.length})
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={tab === "daily-lunch"}
              onClick={() => setTab("daily-lunch")}
            >
              Daily Lunch Menu
            </button>
          </div>
        </div>

        {loading && <p className="note">Loading back office...</p>}

        {!loading && tab === "orders" && (
          <div style={{ display: "grid", gap: 14 }}>
            {orders.length === 0 && (
              <div className="boxp">No orders yet. Place one on the customer site to see it here.</div>
            )}
            {orders.map((order) => (
              <div key={order.id} className="boxp">
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>{order.reference} — {order.customerName} ({order.customerPhone})</strong>
                  <span className="bd">{order.status}</span>
                </div>
                <p className="note">
                  {order.fulfillmentType} • Total: <strong>GHS {order.totalGhs}</strong>
                  {order.paymentMethod ? ` • Paid via ${order.paymentMethod} (${order.paymentProofUrl || "proof"})` : ""}
                </p>
                <ul style={{ paddingLeft: 18, margin: "8px 0" }}>
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}× {item.productName} ({item.skuName}) — GHS {item.unitPriceGhs * item.quantity}
                    </li>
                  ))}
                </ul>
                <div className="chips">
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="chip"
                      aria-pressed={order.status === st}
                      onClick={() => updateOrderStatus(order.id, st)}
                    >
                      {st.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && tab === "menu" && (
          <div className="grid">
            {products.map((product) => (
              <div key={product.id} className="card">
                <div className="cb">
                  <span className="bd">{product.category.name}</span>
                  <h3>{product.name}</h3>
                  <ul style={{ paddingLeft: 18, margin: "6px 0" }}>
                    {product.skus.map((sku) => (
                      <li key={sku.id}>
                        {sku.name}: <strong>GHS {sku.priceGhs}</strong>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={product.isAvailable ? "btn" : "btn alt"}
                    onClick={() => toggleAvailability(product.id, product.isAvailable)}
                  >
                    {product.isAvailable ? "Available (Click to Pause)" : "Paused (Click to Enable)"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "daily-lunch" && <DailyLunchAdminPanel />}
      </div>
    </div>
  );
}

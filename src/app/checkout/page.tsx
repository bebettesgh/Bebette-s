"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

interface OrderSnapshotItem {
  productName: string;
  skuName: string;
  quantity: number;
  unitPriceGhs: number;
  customNotes?: string;
}

interface OrderRecord {
  reference: string;
  status: string;
  totalGhs: number;
  paymentDeadline?: string;
  customerName?: string;
  customerPhone?: string;
  fulfillmentType?: string;
  deliveryAddress?: string | null;
  notes?: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  items?: OrderSnapshotItem[];
}

function buildWhatsAppOrderHref(order: OrderRecord) {
  const itemLines = (order.items || [])
    .map(
      (i) =>
        `- ${i.quantity}x ${i.productName} (${i.skuName})${i.customNotes ? ` [${i.customNotes}]` : ""} - GHS ${i.unitPriceGhs * i.quantity}`
    )
    .join("\n");

  const lines = [
    `Hello Bebette's! I just placed an order:`,
    `Order Ref: ${order.reference}`,
    order.customerName ? `Name: ${order.customerName} (${order.customerPhone || ""})` : "",
    order.fulfillmentType
      ? `Fulfillment: ${order.fulfillmentType}${order.deliveryAddress ? ` — ${order.deliveryAddress}` : ""}`
      : "",
    itemLines ? `Items:\n${itemLines}` : "",
    `Total: GHS ${order.totalGhs}`,
    order.paymentMethod
      ? `Payment: ${order.paymentMethod}${order.paymentProofUrl ? ` (${order.paymentProofUrl})` : ""}`
      : `Status: ${order.status}`,
    order.notes ? `Notes: ${order.notes}` : "",
  ].filter(Boolean);

  return `https://wa.me/233553446635?text=${encodeURIComponent(lines.join("\n"))}`;
}

export default function CheckoutPage() {
  const { items, totalCount, totalGhs, updateQty, removeItem, clearCart } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState<"DELIVERY" | "COLLECTION">("DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [notes, setNotes] = useState("");

  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("MTN Mobile Money");
  const [paymentProof, setPaymentProof] = useState("");
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setErrorMsg("");

    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        customerPhone,
        fulfillmentType,
        deliveryAddress,
        scheduledFor: scheduledFor || undefined,
        notes,
        items,
        totalGhs,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not place order.");
      return;
    }

    setActiveOrder({
      ...data.order,
      customerName: data.order.customerName ?? customerName,
      customerPhone: data.order.customerPhone ?? customerPhone,
      fulfillmentType: data.order.fulfillmentType ?? fulfillmentType,
      deliveryAddress: data.order.deliveryAddress ?? deliveryAddress,
      notes: data.order.notes ?? notes,
      items: data.order.items ?? items,
    });
    clearCart();
    setMessage(`Order ${data.order.reference} placed! Complete payment within 30 minutes or send directly to WhatsApp.`);
  }

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrder) return;
    const res = await fetch(`/api/orders/${activeOrder.reference}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentMethod,
        paymentProofUrl: paymentProof || "uploaded-proof",
      }),
    });
    const data = await res.json();
    if (res.ok && data.order) {
      setActiveOrder((prev) => ({
        ...(prev || {}),
        ...data.order,
        items: data.order.items ?? prev?.items,
        customerName: data.order.customerName ?? prev?.customerName,
        customerPhone: data.order.customerPhone ?? prev?.customerPhone,
        fulfillmentType: data.order.fulfillmentType ?? prev?.fulfillmentType,
        deliveryAddress: data.order.deliveryAddress ?? prev?.deliveryAddress,
        notes: data.order.notes ?? prev?.notes,
      }));
      setMessage("Payment proof submitted! You can also send your order summary directly to WhatsApp.");
    }
  }

  return (
    <>
      <SiteHeader />

      <main className="band">
        <div className="wrap">
          <Link href="/#categories" className="note">← Continue Shopping</Link>
          <h1 style={{ marginTop: 8 }}>Your Cart &amp; Checkout</h1>
          <p className="note">Orders receive a unique BEB-XXXX reference and a 30-minute payment window.</p>

          {items.length === 0 && !activeOrder && (
            <div className="boxp">
              Your cart is empty. <Link href="/#categories">Browse the menu</Link> to add dishes.
            </div>
          )}

          {items.length > 0 && (
            <form onSubmit={placeOrder} className="boxp">
              <h3>Cart ({totalCount} items) — GHS {totalGhs}</h3>

              <div style={{ display: "grid", gap: 10, margin: "14px 0" }}>
                {items.map((item, idx) => (
                  <div
                    key={`${item.skuId}-${idx}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                      paddingBottom: 10,
                      borderBottom: "1px dashed var(--line)",
                    }}
                  >
                    <div>
                      <strong>{item.productName}</strong>
                      <div className="note">
                        {item.skuName}
                        {item.customNotes ? ` • ${item.customNotes}` : ""}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button type="button" className="chip" onClick={() => updateQty(idx, -1)}>−</button>
                      <strong>{item.quantity}</strong>
                      <button type="button" className="chip" onClick={() => updateQty(idx, 1)}>+</button>
                      <span style={{ minWidth: 74, textAlign: "right", fontWeight: 700 }}>
                        GHS {item.unitPriceGhs * item.quantity}
                      </span>
                      <button type="button" className="chip" onClick={() => removeItem(idx)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="f">
                <label htmlFor="co-name">Full Name</label>
                <input
                  id="co-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ama Mensah"
                />
              </div>
              <div className="f">
                <label htmlFor="co-phone">Phone / WhatsApp Number</label>
                <input
                  id="co-phone"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 024 123 4567"
                />
              </div>
              <div className="f">
                <label htmlFor="co-fulfill">Fulfillment</label>
                <select
                  id="co-fulfill"
                  value={fulfillmentType}
                  onChange={(e) => setFulfillmentType(e.target.value as "DELIVERY" | "COLLECTION")}
                >
                  <option value="DELIVERY">Delivery (Accra)</option>
                  <option value="COLLECTION">Kitchen Collection (East Legon)</option>
                </select>
              </div>
              {fulfillmentType === "DELIVERY" && (
                <div className="f">
                  <label htmlFor="co-addr">Delivery Address</label>
                  <input
                    id="co-addr"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Area, street, landmark"
                  />
                </div>
              )}
              <div className="f">
                <label htmlFor="co-scheduled">
                  Requested Delivery / Pickup Date &amp; Time (required for 72h advance-order items)
                </label>
                <input
                  id="co-scheduled"
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
              <div className="f">
                <label htmlFor="co-notes">Order Notes (optional)</label>
                <textarea
                  id="co-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Allergies, gate instructions, or delivery timing"
                />
              </div>

              <button type="submit" className="btn">
                Place Order (GHS {totalGhs})
              </button>
            </form>
          )}

          {errorMsg && <p className="bd hot">{errorMsg}</p>}

          {activeOrder && (
            <form onSubmit={submitProof} className="boxp hl">
              <h3>Payment for Order {activeOrder.reference}</h3>
              <p>
                Total: <strong>GHS {activeOrder.totalGhs}</strong> • Status:{" "}
                <span className="bd ok">{activeOrder.status}</span>
              </p>
              <div className="f">
                <label htmlFor="pay-method">Payment Method</label>
                <select
                  id="pay-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option>MTN Mobile Money</option>
                  <option>Telecel Cash</option>
                  <option>Bank Transfer</option>
                </select>
              </div>
              <div className="f">
                <label htmlFor="pay-proof">Transaction ID / Payment Reference</label>
                <input
                  id="pay-proof"
                  required
                  value={paymentProof}
                  onChange={(e) => setPaymentProof(e.target.value)}
                  placeholder="Paste MoMo transaction ID or reference"
                />
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" className="btn">
                  Submit Payment Proof
                </button>
                <a
                  href={buildWhatsAppOrderHref(activeOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn champagne"
                >
                  Send Order to Bebette’s WhatsApp
                </a>
                <Link href={`/track?ref=${encodeURIComponent(activeOrder.reference)}`} className="btn alt">
                  Track Order {activeOrder.reference} →
                </Link>
              </div>
            </form>
          )}

          {message && <p className="bd ok">{message}</p>}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

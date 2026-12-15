"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CustomerAmendmentPanel, { type AmendmentRecord } from "@/components/CustomerAmendmentPanel";
import { useCart } from "@/components/CartProvider";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import {
  buildWhatsAppPaymentNotifyHref,
  validateClientScreenshotFile,
} from "@/lib/whatsappNotify";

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
  amendmentDeadline?: string | null;
  whatsappAcknowledgedAt?: string | null;
  amendments?: AmendmentRecord[];
  customerName?: string;
  customerPhone?: string;
  fulfillmentType?: string;
  deliveryAddress?: string | null;
  notes?: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  hasPaymentScreenshot?: boolean;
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
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [ackLoading, setAckLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refreshOrderStatus = useCallback(async (ref: string) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(ref)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.order) {
      setActiveOrder((prev) => (prev ? { ...prev, ...data.order } : data.order));
    }
  }, []);

  useEffect(() => {
    if (
      !activeOrder ||
      !["AWAITING_AVAILABILITY", "AMENDMENT_PENDING_CUSTOMER", "AMENDMENT_ACCEPTED"].includes(
        activeOrder.status
      )
    ) {
      return;
    }
    const poll = setInterval(() => {
      refreshOrderStatus(activeOrder.reference);
    }, 8000);
    return () => clearInterval(poll);
  }, [activeOrder, refreshOrderStatus]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== "PENDING_PAYMENT" || !activeOrder.paymentDeadline) return;
    setNowMs(Date.now());
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [activeOrder]);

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
    setMessage(
      `Order ${data.order.reference} placed! Send your order to Bebette's WhatsApp so our team can review and confirm availability before opening your 30-minute payment window.`
    );
  }

  async function acknowledgeWhatsapp() {
    if (!activeOrder || activeOrder.whatsappAcknowledgedAt) return;
    setAckLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrder.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ACKNOWLEDGE_WHATSAPP" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not record WhatsApp acknowledgement.");
        return;
      }
      if (data.order) {
        setActiveOrder((prev) => (prev ? { ...prev, ...data.order } : data.order));
      }
      setMessage("WhatsApp send reported. Our team will confirm availability shortly.");
    } catch {
      setErrorMsg("Could not record WhatsApp acknowledgement.");
    } finally {
      setAckLoading(false);
    }
  }

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrder) return;
    setErrorMsg("");
    setMessage("");

    const fileError = validateClientScreenshotFile(screenshotFile);
    if (fileError) {
      setErrorMsg(fileError);
      return;
    }

    setSubmittingProof(true);
    try {
      const formData = new FormData();
      formData.append("paymentMethod", paymentMethod);
      formData.append("paymentProofUrl", paymentProof.trim());
      if (screenshotFile) {
        formData.append("screenshot", screenshotFile);
      }

      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrder.reference)}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit payment proof.");
        await refreshOrderStatus(activeOrder.reference);
        return;
      }
      if (data.order) {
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
      }
      setScreenshotFile(null);
      setMessage("Payment proof submitted! Awaiting administrator verification.");
    } catch {
      setErrorMsg("Could not submit payment proof.");
    } finally {
      setSubmittingProof(false);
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

          {activeOrder && activeOrder.status === "AWAITING_AVAILABILITY" && (
            <div className="boxp hl">
              <h3>Order {activeOrder.reference} Placed</h3>
              <p>
                Total: <strong>GHS {activeOrder.totalGhs}</strong>
              </p>
              <div className="boxp" style={{ marginTop: 10, marginBottom: 12 }}>
                <p style={{ marginTop: 0, marginBottom: 10, fontWeight: 600 }}>
                  Step 1: Send your order to Bebette&apos;s WhatsApp so our team can review and confirm availability.
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <a
                    href={buildWhatsAppOrderHref(activeOrder)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                  >
                    Send Order to Bebette&apos;s WhatsApp
                  </a>
                  {!activeOrder.whatsappAcknowledgedAt ? (
                    <button
                      type="button"
                      className="btn champagne"
                      disabled={ackLoading}
                      onClick={acknowledgeWhatsapp}
                    >
                      {ackLoading ? "Recording..." : "I've sent my WhatsApp order."}
                    </button>
                  ) : (
                    <span className="bd ok">
                      WHATSAPP REPORTED · {new Date(activeOrder.whatsappAcknowledgedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
              <p>
                Status: <span className="bd">AWAITING AVAILABILITY</span>
              </p>
              <p className="note">
                Our kitchen team is confirming item availability. Payment instructions and your 30-minute payment countdown will appear automatically as soon as availability is confirmed.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
                <button
                  type="button"
                  className="btn alt"
                  onClick={() => refreshOrderStatus(activeOrder.reference)}
                >
                  Check Availability Status
                </button>
                <Link href={`/track?ref=${encodeURIComponent(activeOrder.reference)}`} className="btn alt">
                  Track Order {activeOrder.reference} →
                </Link>
              </div>
            </div>
          )}

          {activeOrder &&
            (activeOrder.status === "AMENDMENT_PENDING_CUSTOMER" ||
              activeOrder.status === "AMENDMENT_ACCEPTED") && (
              <div className="boxp hl">
                <h3>Order {activeOrder.reference}</h3>
                <p>
                  Status:{" "}
                  <span className="bd">
                    {activeOrder.status.replaceAll("_", " ")}
                  </span>
                </p>
                <CustomerAmendmentPanel
                  orderReference={activeOrder.reference}
                  orderStatus={activeOrder.status}
                  amendmentDeadline={activeOrder.amendmentDeadline}
                  amendments={activeOrder.amendments}
                  onOrderUpdated={(updated) =>
                    setActiveOrder((prev) => ({ ...(prev || {}), ...(updated as Partial<OrderRecord>) } as OrderRecord))
                  }
                />
              </div>
            )}

          {activeOrder &&
            !["AWAITING_AVAILABILITY", "AMENDMENT_PENDING_CUSTOMER", "AMENDMENT_ACCEPTED"].includes(
              activeOrder.status
            ) &&
            (() => {
            const deadlineMs = activeOrder.paymentDeadline
              ? new Date(activeOrder.paymentDeadline).getTime()
              : null;
            const remainingMs = deadlineMs !== null ? Math.max(0, deadlineMs - nowMs) : null;
            const mins = remainingMs !== null ? Math.floor(remainingMs / 60000) : 0;
            const secs = remainingMs !== null ? Math.floor((remainingMs % 60000) / 1000) : 0;
            const isExpired =
              activeOrder.status === "EXPIRED" ||
              (activeOrder.status === "PENDING_PAYMENT" && remainingMs !== null && remainingMs <= 0);
            const canSubmitProof = activeOrder.status === "PENDING_PAYMENT" && !isExpired;

            return (
            <form onSubmit={submitProof} className="boxp hl">
              <h3>Payment for Order {activeOrder.reference}</h3>
              <p>
                Total: <strong>GHS {activeOrder.totalGhs}</strong> • Status:{" "}
                <span className={isExpired ? "bd hot" : "bd ok"}>{activeOrder.status}</span>
              </p>
              {activeOrder.status === "PENDING_PAYMENT" && deadlineMs !== null && (
                <div className="boxp" style={{ marginBottom: 14 }}>
                  {isExpired ? (
                    <strong style={{ color: "var(--redk)" }}>
                      Payment window expired. Please place a new order if you wish to continue.
                    </strong>
                  ) : (
                    <>
                      <strong>
                        Payment window closes at {new Date(deadlineMs).toLocaleTimeString()} —{" "}
                        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")} remaining
                      </strong>
                      <p className="note" style={{ marginTop: 4, marginBottom: 0 }}>
                        Use reference <strong>{activeOrder.reference}</strong> when sending Mobile Money or bank transfer, then submit your transaction ID below.
                      </p>
                    </>
                  )}
                </div>
              )}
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
                  disabled={!canSubmitProof || submittingProof}
                />
              </div>
              <div className="f">
                <label htmlFor="pay-screenshot">Payment Screenshot (Optional — JPEG, PNG, or WebP, max 500 KB)</label>
                <input
                  id="pay-screenshot"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={!canSubmitProof || submittingProof}
                  onChange={(e) => {
                    const selected = e.target.files?.[0] ?? null;
                    const err = validateClientScreenshotFile(selected);
                    if (err) {
                      setErrorMsg(err);
                      setScreenshotFile(null);
                      e.target.value = "";
                      return;
                    }
                    setErrorMsg("");
                    setScreenshotFile(selected);
                  }}
                />
                {screenshotFile && (
                  <p className="note" style={{ marginTop: 4, marginBottom: 0 }}>
                    Selected: {screenshotFile.name} ({Math.ceil(screenshotFile.size / 1024)} KB)
                  </p>
                )}
              </div>
              {activeOrder.status === "PAYMENT_SUBMITTED" && (
                <div className="boxp" style={{ marginBottom: 14 }}>
                  <strong>Payment proof submitted — awaiting administrator verification</strong>
                  <p className="note" style={{ marginTop: 4, marginBottom: 8 }}>
                    Method: {activeOrder.paymentMethod || "Mobile Money"} • Transaction ID:{" "}
                    <strong>{activeOrder.paymentProofUrl || "Recorded"}</strong>
                    {activeOrder.hasPaymentScreenshot ? " • Payment screenshot attached" : ""}
                  </p>
                  <a
                    href={buildWhatsAppPaymentNotifyHref(activeOrder)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn champagne"
                  >
                    Notify Bebette&apos;s on WhatsApp
                  </a>
                </div>
              )}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" className="btn" disabled={!canSubmitProof || submittingProof}>
                  {submittingProof ? "Submitting..." : "Submit Payment Proof"}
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
            );
          })()}

          {message && <p className="bd ok">{message}</p>}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

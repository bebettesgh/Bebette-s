"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import CustomerAmendmentPanel, { type AmendmentRecord } from "@/components/CustomerAmendmentPanel";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import {
  buildWhatsAppPaymentNotifyHref,
  validateClientScreenshotFile,
} from "@/lib/whatsappNotify";

interface TrackedOrderItem {
  id: string;
  productName: string;
  skuName: string;
  quantity: number;
  unitPriceGhs: number;
  customNotes?: string | null;
}

interface TrackedOrder {
  reference: string;
  status: string;
  totalGhs: number;
  fulfillmentType: string;
  paymentDeadline?: string | null;
  amendmentDeadline?: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  hasPaymentScreenshot?: boolean;
  items?: TrackedOrderItem[];
  amendments?: AmendmentRecord[];
  trackingEvents?: { status: string; note: string; createdAt?: string }[];
}

function getOrderSteps(fulfillmentType: string) {
  if (fulfillmentType === "COLLECTION") {
    return [
      { key: "AWAITING_AVAILABILITY", label: "Availability Check" },
      { key: "PENDING_PAYMENT", label: "Payment Window" },
      { key: "PAYMENT_SUBMITTED", label: "Payment Sent" },
      { key: "CONFIRMED", label: "Authorised" },
      { key: "PREPARING", label: "Preparing" },
      { key: "READY_FOR_PICKUP", label: "Ready for Pickup" },
      { key: "COMPLETED", label: "Collected" },
    ];
  }
  return [
    { key: "AWAITING_AVAILABILITY", label: "Availability Check" },
    { key: "PENDING_PAYMENT", label: "Payment Window" },
    { key: "PAYMENT_SUBMITTED", label: "Payment Sent" },
    { key: "CONFIRMED", label: "Authorised" },
    { key: "PREPARING", label: "Preparing" },
    { key: "READY_FOR_DISPATCH", label: "Ready for Dispatch" },
    { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
    { key: "COMPLETED", label: "Delivered" },
  ];
}

function TrackLookupContent() {
  const params = useSearchParams();
  const initialRef = params.get("ref") || "";
  const [ref, setRef] = useState(initialRef);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [paymentMethod, setPaymentMethod] = useState("MTN Mobile Money");
  const [paymentProof, setPaymentProof] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofMessage, setProofMessage] = useState("");
  const [proofError, setProofError] = useState("");

  useEffect(() => {
    if (!order || order.status !== "PENDING_PAYMENT" || !order.paymentDeadline) return;
    setNowMs(Date.now());
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [order]);

  const refreshOrderStatus = useCallback(async (targetRef: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(targetRef.trim())}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.order) {
        setOrder(data.order);
      }
    } catch {
      // Ignore transient poll errors; manual Track Order remains available.
    }
  }, []);

  useEffect(() => {
    if (
      !order ||
      !["AWAITING_AVAILABILITY", "AMENDMENT_PENDING_CUSTOMER", "AMENDMENT_ACCEPTED"].includes(
        order.status
      )
    ) {
      return;
    }
    const poll = setInterval(() => {
      refreshOrderStatus(order.reference);
    }, 8000);
    return () => clearInterval(poll);
  }, [order, refreshOrderStatus]);

  async function runLookup(targetRef: string) {
    if (!targetRef.trim()) return;
    setLoading(true);
    setErrorMsg("");
    setProofMessage("");
    setProofError("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(targetRef.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setErrorMsg(data.error || "Order not found.");
      } else {
        setOrder(data.order);
      }
    } catch {
      setErrorMsg("Could not look up order.");
    } finally {
      setLoading(false);
    }
  }

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setProofMessage("");
    setProofError("");

    const fileError = validateClientScreenshotFile(screenshotFile);
    if (fileError) {
      setProofError(fileError);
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

      const res = await fetch(`/api/orders/${encodeURIComponent(order.reference)}`, {
        method: "PATCH",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setProofError(data.error || "Could not submit payment proof.");
        await refreshOrderStatus(order.reference);
        return;
      }
      if (data.order) {
        setOrder(data.order);
      } else {
        await refreshOrderStatus(order.reference);
      }
      setPaymentProof("");
      setScreenshotFile(null);
      setProofMessage("Payment proof submitted! Awaiting admin verification.");
    } catch {
      setProofError("Could not submit payment proof.");
    } finally {
      setSubmittingProof(false);
    }
  }

  useEffect(() => {
    if (initialRef) {
      runLookup(initialRef);
    }
  }, [initialRef]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runLookup(ref);
  }

  return (
    <main className="band">
      <div className="wrap">
        <h1>Track My Order</h1>
        <p className="note">Enter your Bebette’s order reference (e.g. BEB-4724) to see live preparation and delivery updates.</p>

        <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
          <input
            className="srch"
            style={{ marginLeft: 0 }}
            aria-label="Order reference"
            placeholder="Enter order reference (e.g. BEB-1234)"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
          />
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Checking..." : "Track Order"}
          </button>
        </form>

        {errorMsg && <p className="bd hot" style={{ marginTop: 12 }}>{errorMsg}</p>}

        {order && (() => {
          const isTerminated = order.status === "CANCELLED" || order.status === "EXPIRED";
          const steps = getOrderSteps(order.fulfillmentType);
          const currentIdx = steps.findIndex((s) => s.key === order.status);
          return (
            <div className="boxp hl" style={{ marginTop: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <h3>Order {order.reference}</h3>
                <span className={isTerminated ? "bd hot" : "bd ok"}>
                  {order.status.replaceAll("_", " ")}
                </span>
              </div>
              <p className="note">
                {order.fulfillmentType} • Total: <strong>GHS {order.totalGhs}</strong>
              </p>

              {order.items && order.items.length > 0 && (
                <div className="boxp" style={{ marginTop: 10 }}>
                  <strong style={{ display: "block", marginBottom: 6 }}>Order Items</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {order.items.map((item) => (
                      <li key={item.id} style={{ marginBottom: 4 }}>
                        <strong>{item.quantity}×</strong> {item.productName}
                        {item.skuName ? ` (${item.skuName})` : ""} — GHS {item.unitPriceGhs * item.quantity}
                        {item.customNotes && (
                          <span className="note" style={{ display: "block", fontSize: 12 }}>
                            {item.customNotes}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {order.status === "AWAITING_AVAILABILITY" && (
                <div className="boxp" style={{ marginTop: 10 }}>
                  <strong>Awaiting Availability Confirmation</strong>
                  <p className="note" style={{ marginTop: 4, marginBottom: 0 }}>
                    Bebette’s is confirming item availability before issuing payment instructions and starting your 30-minute payment window.
                  </p>
                </div>
              )}

              {(order.status === "AMENDMENT_PENDING_CUSTOMER" ||
                order.status === "AMENDMENT_ACCEPTED") && (
                <CustomerAmendmentPanel
                  orderReference={order.reference}
                  orderStatus={order.status}
                  amendmentDeadline={order.amendmentDeadline}
                  amendments={order.amendments}
                  onOrderUpdated={(updated) => setOrder(updated as unknown as TrackedOrder)}
                />
              )}

              {order.status === "PENDING_PAYMENT" && (() => {
                const deadlineMs = order.paymentDeadline
                  ? new Date(order.paymentDeadline).getTime()
                  : null;
                const remainingMs = deadlineMs !== null ? Math.max(0, deadlineMs - nowMs) : null;
                const mins = remainingMs !== null ? Math.floor(remainingMs / 60000) : 0;
                const secs = remainingMs !== null ? Math.floor((remainingMs % 60000) / 1000) : 0;
                const isExpired = deadlineMs !== null && remainingMs !== null && remainingMs <= 0;
                const canSubmitProof = order.status === "PENDING_PAYMENT" && !isExpired;
                return (
                  <form onSubmit={submitProof} className="boxp" style={{ marginTop: 10 }}>
                    <h4 style={{ marginTop: 0, marginBottom: 6 }}>
                      Payment for Order {order.reference} • Total Payable: GHS {order.totalGhs}
                    </h4>
                    {deadlineMs !== null && (
                      <div style={{ marginBottom: 10 }}>
                        {isExpired ? (
                          <strong style={{ color: "var(--redk)" }}>
                            Payment deadline reached ({new Date(deadlineMs).toLocaleTimeString()}). Refresh to check final status.
                          </strong>
                        ) : (
                          <>
                            <strong>
                              Payment window closes at {new Date(deadlineMs).toLocaleTimeString()} —{" "}
                              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")} remaining
                            </strong>
                            <p className="note" style={{ marginTop: 4, marginBottom: 0 }}>
                              Use reference <strong>{order.reference}</strong> when sending Mobile Money or bank transfer, then submit your transaction ID below.
                            </p>
                          </>
                        )}
                      </div>
                    )}
                    <div className="f">
                      <label htmlFor="track-pay-method">Payment Method</label>
                      <select
                        id="track-pay-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        disabled={!canSubmitProof || submittingProof}
                      >
                        <option>MTN Mobile Money</option>
                        <option>Telecel Cash</option>
                        <option>Bank Transfer</option>
                      </select>
                    </div>
                    <div className="f">
                      <label htmlFor="track-pay-proof">Transaction ID / Payment Reference</label>
                      <input
                        id="track-pay-proof"
                        required
                        value={paymentProof}
                        onChange={(e) => setPaymentProof(e.target.value)}
                        placeholder="Paste MoMo transaction ID or reference"
                        disabled={!canSubmitProof || submittingProof}
                      />
                    </div>
                    <div className="f">
                      <label htmlFor="track-pay-screenshot">
                        Payment Screenshot (Optional — JPEG, PNG, or WebP, max 500 KB)
                      </label>
                      <input
                        id="track-pay-screenshot"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={!canSubmitProof || submittingProof}
                        onChange={(e) => {
                          const selected = e.target.files?.[0] ?? null;
                          const err = validateClientScreenshotFile(selected);
                          if (err) {
                            setProofError(err);
                            setScreenshotFile(null);
                            e.target.value = "";
                            return;
                          }
                          setProofError("");
                          setScreenshotFile(selected);
                        }}
                      />
                      {screenshotFile && (
                        <p className="note" style={{ marginTop: 4, marginBottom: 0 }}>
                          Selected: {screenshotFile.name} ({Math.ceil(screenshotFile.size / 1024)} KB)
                        </p>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="btn"
                      disabled={!canSubmitProof || submittingProof}
                    >
                      {submittingProof ? "Submitting..." : "Submit Payment Proof"}
                    </button>
                    {proofError && <p className="bd hot" style={{ marginTop: 10, marginBottom: 0 }}>{proofError}</p>}
                  </form>
                );
              })()}

              {order.status === "PAYMENT_SUBMITTED" && (
                <div className="boxp" style={{ marginTop: 10 }}>
                  <strong>Payment Proof Submitted — Awaiting Administrator Verification</strong>
                  <p className="note" style={{ marginTop: 4, marginBottom: 8 }}>
                    Method: {order.paymentMethod || "Mobile Money"} • Transaction ID:{" "}
                    <strong>{order.paymentProofUrl || "Recorded"}</strong>
                    {order.hasPaymentScreenshot ? " • Payment screenshot attached" : ""}
                  </p>
                  <a
                    href={buildWhatsAppPaymentNotifyHref(order)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn champagne"
                  >
                    Notify Bebette&apos;s on WhatsApp
                  </a>
                </div>
              )}

              {proofMessage && <p className="bd ok" style={{ marginTop: 10 }}>{proofMessage}</p>}

              {isTerminated ? (
                <div className="boxp" style={{ marginTop: 12, marginBottom: 0 }}>
                  <strong>
                    {order.status === "EXPIRED"
                      ? "Payment window expired — order cancelled and items released."
                      : "Order cancelled"}
                  </strong>
                  <p className="note" style={{ marginTop: 6 }}>
                    {order.status === "EXPIRED"
                      ? "Your 30-minute payment window ended before payment was verified. Please place a new order if you wish to continue."
                      : "This order has been cancelled. Please place a new order or contact us on WhatsApp if you need assistance."}
                  </p>
                  <Link href="/#categories" className="btn" style={{ marginTop: 8 }}>
                    Browse Menu to Place New Order
                  </Link>
                </div>
              ) : (
                <>
                  <div className="steps" style={{ "--n": steps.length } as React.CSSProperties}>
                    {steps.map((step, i) => (
                      <i key={step.key} className={i <= Math.max(0, currentIdx) ? "on" : ""} />
                    ))}
                  </div>
                  <div className="stlab" style={{ "--n": steps.length } as React.CSSProperties}>
                    {steps.map((step) => (
                      <span key={step.key}>{step.label}</span>
                    ))}
                  </div>
                </>
              )}

              {order.trackingEvents && order.trackingEvents.length > 0 && (
                <ul style={{ marginTop: 16, paddingLeft: 18 }}>
                  {order.trackingEvents.map((ev, idx) => (
                    <li key={idx} style={{ marginBottom: 6 }}>
                      <strong>{ev.status.replaceAll("_", " ")}</strong>: {ev.note}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })()}
      </div>
    </main>
  );
}

export default function TrackPage() {
  return (
    <>
      <SiteHeader />
      <Suspense fallback={<main className="band"><div className="wrap">Loading order tracker...</div></main>}>
        <TrackLookupContent />
      </Suspense>
      <SiteFooter />
    </>
  );
}

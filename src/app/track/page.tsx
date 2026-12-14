"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

interface TrackedOrder {
  reference: string;
  status: string;
  totalGhs: number;
  fulfillmentType: string;
  trackingEvents?: { status: string; note: string; createdAt?: string }[];
}

function getOrderSteps(fulfillmentType: string) {
  if (fulfillmentType === "COLLECTION") {
    return [
      { key: "PENDING_PAYMENT", label: "Order Placed" },
      { key: "PAYMENT_SUBMITTED", label: "Payment Sent" },
      { key: "CONFIRMED", label: "Authorised" },
      { key: "PREPARING", label: "Preparing" },
      { key: "READY_FOR_PICKUP", label: "Ready for Pickup" },
      { key: "COMPLETED", label: "Collected" },
    ];
  }
  return [
    { key: "PENDING_PAYMENT", label: "Order Placed" },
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

  async function runLookup(targetRef: string) {
    if (!targetRef.trim()) return;
    setLoading(true);
    setErrorMsg("");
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

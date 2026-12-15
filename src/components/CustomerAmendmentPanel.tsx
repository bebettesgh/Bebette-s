"use client";

import { useState } from "react";

export interface AmendmentItemRecord {
  id: string;
  originalOrderItemId?: string | null;
  action: "KEEP" | "REMOVE" | "SUBSTITUTE";
  originalItemType: string;
  originalProductName: string;
  originalSkuName: string;
  originalUnitPriceGhs?: number;
  originalQuantity: number;
  originalCustomNotes?: string | null;
  replacementItemType?: string | null;
  replacementProductName?: string | null;
  replacementSkuName?: string | null;
  replacementUnitPriceGhs?: number | null;
  replacementQuantity?: number | null;
  replacementCustomNotes?: string | null;
}

export interface AmendmentRecord {
  id: string;
  revisionNumber: number;
  status: string;
  proposedByRole?: string;
  proposedByLabel?: string | null;
  previousTotalGhs?: number;
  proposedTotalGhs?: number;
  supervisorNote?: string | null;
  customerNote?: string | null;
  createdAt: string;
  respondedAt?: string | null;
  items: AmendmentItemRecord[];
}

export function buildWhatsAppAmendmentResponseHref(params: {
  reference: string;
  revisionNumber: number;
  decisionLabel: string;
  proposedTotalGhs?: number;
}): string {
  const lines = [
    `Hello Bebette's! Regarding Order ${params.reference} (Revision ${params.revisionNumber}):`,
    `Response: ${params.decisionLabel}`,
    typeof params.proposedTotalGhs === "number" ? `Revised Total: GHS ${params.proposedTotalGhs}` : "",
  ].filter(Boolean);

  return `https://wa.me/233553446635?text=${encodeURIComponent(lines.join("\n"))}`;
}

export default function CustomerAmendmentPanel({
  orderReference,
  orderStatus,
  amendmentDeadline,
  amendments,
  onOrderUpdated,
}: {
  orderReference: string;
  orderStatus: string;
  amendmentDeadline?: string | null;
  amendments?: AmendmentRecord[];
  onOrderUpdated: (updatedOrder: Record<string, unknown>) => void;
}) {
  const [customerNote, setCustomerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastWhatsappHref, setLastWhatsappHref] = useState<string | null>(null);

  const activeAmendment =
    amendments?.find((a) => a.status === "PENDING_CUSTOMER") ?? amendments?.[0] ?? null;

  if (orderStatus === "AMENDMENT_ACCEPTED") {
    return (
      <div className="boxp" style={{ marginTop: 10 }}>
        <strong>Revised Order Accepted — Awaiting Final Confirmation</strong>
        <p className="note" style={{ marginTop: 4, marginBottom: 8 }}>
          Thank you! Our team is completing final confirmation before opening your 30-minute payment window.
        </p>
        {lastWhatsappHref && (
          <a href={lastWhatsappHref} target="_blank" rel="noreferrer" className="btn champagne">
            Send Response to Bebette&apos;s on WhatsApp (Press Send in WhatsApp)
          </a>
        )}
      </div>
    );
  }

  if (orderStatus !== "AMENDMENT_PENDING_CUSTOMER" || !activeAmendment) {
    return null;
  }

  const prevTotal = activeAmendment.previousTotalGhs ?? 0;
  const nextTotal = activeAmendment.proposedTotalGhs ?? 0;
  const delta = nextTotal - prevTotal;

  async function submitDecision(decision: "ACCEPT" | "REQUEST_RE_AMENDMENT" | "CANCEL") {
    if (!activeAmendment) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderReference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESPOND_AMENDMENT",
          amendmentId: activeAmendment.id,
          revisionNumber: activeAmendment.revisionNumber,
          decision,
          customerNote: customerNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit your response.");
        return;
      }
      const decisionLabel =
        decision === "ACCEPT"
          ? "Accepted revised order"
          : decision === "REQUEST_RE_AMENDMENT"
            ? "Requested another amendment"
            : "Cancelled order";
      setLastWhatsappHref(
        buildWhatsAppAmendmentResponseHref({
          reference: orderReference,
          revisionNumber: activeAmendment.revisionNumber,
          decisionLabel,
          proposedTotalGhs: decision === "ACCEPT" ? nextTotal : undefined,
        })
      );
      if (data.order) {
        onOrderUpdated(data.order);
      }
    } catch {
      setErrorMsg("Could not submit your response.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="boxp" style={{ marginTop: 12 }}>
      <h4 style={{ marginTop: 0, marginBottom: 6 }}>
        Order Amendment Proposed (Revision {activeAmendment.revisionNumber})
      </h4>
      {activeAmendment.supervisorNote && (
        <p className="note" style={{ marginTop: 0 }}>
          Kitchen note: <strong>{activeAmendment.supervisorNote}</strong>
        </p>
      )}
      {amendmentDeadline && (
        <p className="note" style={{ marginTop: 0 }}>
          Please respond before <strong>{new Date(amendmentDeadline).toLocaleTimeString()}</strong>.
        </p>
      )}

      <ul style={{ paddingLeft: 18, margin: "8px 0 12px" }}>
        {activeAmendment.items.map((item) => (
          <li key={item.id} style={{ marginBottom: 6 }}>
            {item.action === "KEEP" && (
              <span>
                <span className="bd ok">AVAILABLE</span> {item.originalQuantity}× {item.originalProductName} ({item.originalSkuName})
                {item.originalCustomNotes ? ` [${item.originalCustomNotes}]` : ""} —{" "}
                <strong>GHS {(item.originalUnitPriceGhs ?? 0) * item.originalQuantity}</strong>
              </span>
            )}
            {item.action === "REMOVE" && (
              <span>
                <span className="bd hot">REMOVED (UNAVAILABLE)</span>{" "}
                <span style={{ textDecoration: "line-through" }}>
                  {item.originalQuantity}× {item.originalProductName} ({item.originalSkuName})
                </span>
              </span>
            )}
            {item.action === "SUBSTITUTE" && (
              <span>
                <span className="bd">SUBSTITUTED</span>{" "}
                <span style={{ textDecoration: "line-through" }}>
                  {item.originalQuantity}× {item.originalProductName} ({item.originalSkuName})
                </span>{" "}
                →{" "}
                <strong>
                  {item.replacementQuantity}× {item.replacementProductName} ({item.replacementSkuName}) — GHS{" "}
                  {(item.replacementUnitPriceGhs ?? 0) * (item.replacementQuantity ?? 1)}
                </strong>
              </span>
            )}
          </li>
        ))}
      </ul>

      <p style={{ marginBottom: 10 }}>
        Previous Total: <strong>GHS {prevTotal}</strong> → Revised Total:{" "}
        <strong>GHS {nextTotal}</strong>{" "}
        {delta !== 0 && (
          <span className="note">
            ({delta > 0 ? `+GHS ${delta}` : `-GHS ${Math.abs(delta)}`})
          </span>
        )}
      </p>

      <div className="f" style={{ marginBottom: 10 }}>
        <label htmlFor={`amend-note-${orderReference}`}>Note for Bebette&apos;s (Optional)</label>
        <input
          id={`amend-note-${orderReference}`}
          value={customerNote}
          onChange={(e) => setCustomerNote(e.target.value)}
          placeholder="Optional instructions or substitution preference"
          disabled={submitting}
        />
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          className="btn"
          disabled={submitting}
          onClick={() => submitDecision("ACCEPT")}
        >
          Accept Revised Order (GHS {nextTotal})
        </button>
        <button
          type="button"
          className="btn alt"
          disabled={submitting}
          onClick={() => submitDecision("REQUEST_RE_AMENDMENT")}
        >
          Request Another Amendment
        </button>
        <button
          type="button"
          className="chip"
          disabled={submitting}
          onClick={() => submitDecision("CANCEL")}
        >
          Cancel Order
        </button>
      </div>
      {errorMsg && <p className="bd hot" style={{ marginTop: 8, marginBottom: 0 }}>{errorMsg}</p>}
    </div>
  );
}

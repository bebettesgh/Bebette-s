"use client";

import { useState } from "react";
import type { AdminOrder } from "@/components/admin/adminTypes";

interface AdminRefundPanelProps {
  order: AdminOrder;
  onRecorded: () => Promise<void>;
}

export default function AdminRefundPanel({ order, onRecorded }: AdminRefundPanelProps) {
  const [amountInput, setAmountInput] = useState("");
  const [reasonInput, setReasonInput] = useState("");
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (order.status !== "COMPLETED" || !order.paymentConfirmedAt) {
    return null;
  }

  const refundedTotal = order.refundedAmountGhs ?? 0;
  const remainingGhs = Math.max(0, order.totalGhs - refundedTotal);
  const refunds = order.refunds ?? [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const amountGhs = Number(amountInput);
    const reason = reasonInput.trim();

    if (!Number.isInteger(amountGhs) || amountGhs <= 0) {
      setErrorMsg("Enter a positive whole-number GHS refund amount.");
      return;
    }
    if (amountGhs > remainingGhs) {
      setErrorMsg(`Amount exceeds remaining refundable balance (GHS ${remainingGhs}).`);
      return;
    }
    if (!reason) {
      setErrorMsg("Please enter a mandatory refund reason.");
      return;
    }

    const idempotencyKey = pendingKey ?? crypto.randomUUID();
    if (!pendingKey) setPendingKey(idempotencyKey);

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RECORD_REFUND",
          orderId: order.id,
          idempotencyKey,
          amountGhs,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not record administrative refund.");
        return;
      }
      setAmountInput("");
      setReasonInput("");
      setPendingKey(null);
      setSuccessMsg(`Administrative refund recorded (GHS ${amountGhs}).`);
      await onRecorded();
    } catch {
      setErrorMsg("Network error while recording refund.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 8, padding: 10, borderRadius: 10, background: "var(--color-surface-light)", border: "1px solid var(--color-border)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <strong>Administrative Refunds</strong>
        <span className="note">
          Refunded: GHS {refundedTotal} / GHS {order.totalGhs} (Remaining: GHS {remainingGhs})
        </span>
      </div>
      <p className="note">
        Administrative record only — does not initiate bank or Mobile Money transfers. Recording a refund reverses corresponding loyalty points.
      </p>

      {refunds.length > 0 && (
        <div style={{ display: "grid", gap: 4 }}>
          {refunds.map((rf) => (
            <div key={rf.id} className="note">
              • <strong>GHS {rf.amountGhs}</strong> — {rf.reason} (by {rf.actorLabel || rf.actorRole} ·{" "}
              {new Date(rf.createdAt).toLocaleString()})
            </div>
          ))}
        </div>
      )}

      {remainingGhs > 0 && (
        <form onSubmit={handleSubmit} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <input
            type="number"
            min={1}
            max={remainingGhs}
            step={1}
            placeholder={`Amount (max ${remainingGhs})`}
            value={amountInput}
            onChange={(e) => {
              setAmountInput(e.target.value);
              setPendingKey(null);
            }}
            style={{ width: 150, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--color-border)" }}
          />
          <input
            type="text"
            placeholder="Mandatory refund reason..."
            value={reasonInput}
            onChange={(e) => {
              setReasonInput(e.target.value);
              setPendingKey(null);
            }}
            style={{ flex: "1 1 200px", padding: "6px 8px", borderRadius: 8, border: "1px solid var(--color-border)" }}
          />
          <button type="submit" className="chip" disabled={submitting}>
            {submitting ? "Recording..." : "Record Administrative Refund"}
          </button>
        </form>
      )}

      {errorMsg && <p className="bd hot">{errorMsg}</p>}
      {successMsg && <p className="bd ok">{successMsg}</p>}
    </div>
  );
}

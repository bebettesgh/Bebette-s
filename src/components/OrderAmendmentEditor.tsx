"use client";

import { useState } from "react";

export interface EditorOrderItem {
  id: string;
  itemType?: string;
  productName: string;
  skuName: string;
  quantity: number;
  customNotes?: string | null;
}

export interface EditorCatalogProduct {
  id: string;
  name: string;
  isAvailable: boolean;
  isCustomBuilder?: boolean;
  category: { name: string };
  skus?: { id: string; name: string; isAvailable?: boolean }[];
}

export interface EditorLunchItem {
  id: string;
  name: string;
  category: string;
  isAvailable: boolean;
}

export default function OrderAmendmentEditor({
  orderId,
  orderReference,
  items,
  products,
  lunchItems,
  onProposed,
}: {
  orderId: string;
  orderReference: string;
  items: EditorOrderItem[];
  products: EditorCatalogProduct[];
  lunchItems: EditorLunchItem[];
  onProposed: (updatedOrder: Record<string, unknown>, msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [actions, setActions] = useState<Record<string, "KEEP" | "REMOVE" | "SUBSTITUTE">>({});
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const [repQtys, setRepQtys] = useState<Record<string, number>>({});
  const [supervisorNote, setSupervisorNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const availableSkuChoices = products
    .filter((p) => p.isAvailable && !p.isCustomBuilder)
    .flatMap((p) =>
      (p.skus || [])
        .filter((s) => s.isAvailable !== false)
        .map((s) => ({
          value: `CATALOG:${s.id}`,
          label: `${p.name} (${s.name}) — ${p.category.name}`,
        }))
    );

  const availableLunchChoices = lunchItems
    .filter((l) => l.isAvailable)
    .map((l) => ({
      value: `DAILY_LUNCH:${l.id}`,
      label: `Today's Lunch: ${l.name} (${l.category})`,
    }));

  const allChoices = [...availableSkuChoices, ...availableLunchChoices];

  async function submitAmendment() {
    setErrorMsg("");
    setSubmitting(true);
    try {
      const payloadItems = items.map((item) => {
        const act = actions[item.id] ?? "KEEP";
        if (act !== "SUBSTITUTE") {
          return { orderItemId: item.id, action: act };
        }
        const rawChoice = replacements[item.id] || "";
        const [repType, repId] = rawChoice.split(":");
        return {
          orderItemId: item.id,
          action: "SUBSTITUTE",
          replacementItemType: repType === "DAILY_LUNCH" ? "DAILY_LUNCH" : "CATALOG",
          ...(repType === "DAILY_LUNCH"
            ? { replacementLunchMenuItemId: repId }
            : { replacementSkuId: repId }),
          replacementQuantity: repQtys[item.id] ?? item.quantity,
        };
      });

      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PROPOSE_AMENDMENT",
          orderId,
          supervisorNote: supervisorNote.trim() || undefined,
          items: payloadItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not propose amendment.");
        return;
      }
      setOpen(false);
      onProposed(data.order, `Amendment proposed for Order ${orderReference}.`);
    } catch {
      setErrorMsg("Could not propose amendment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ marginTop: 8, marginBottom: 8 }}>
      <button type="button" className="chip" onClick={() => setOpen((v) => !v)}>
        {open ? "Close Partial Availability / Substitution" : "Partial Availability / Substitute Items"}
      </button>

      {open && (
        <div className="boxp" style={{ marginTop: 8 }}>
          <strong>Item-Level Availability &amp; Substitutions ({orderReference})</strong>
          <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
            {items.map((item) => {
              const act = actions[item.id] ?? "KEEP";
              return (
                <div key={item.id} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
                  <div>
                    <strong>
                      {item.quantity}× {item.productName} ({item.skuName})
                    </strong>
                    {item.customNotes ? <span className="note"> [{item.customNotes}]</span> : null}
                  </div>
                  <div
                    className="chips"
                    role="group"
                    aria-label={`Availability decision for ${item.productName} (${item.skuName})`}
                    style={{ marginTop: 6 }}
                  >
                    {(["KEEP", "REMOVE", "SUBSTITUTE"] as const).map((choice) => {
                      const isSelected = act === choice;
                      const label =
                        choice === "KEEP"
                          ? "Available"
                          : choice === "REMOVE"
                            ? "Unavailable (Remove)"
                            : "Substitute";
                      const selectedStyle: React.CSSProperties | undefined = isSelected
                        ? choice === "REMOVE"
                          ? {
                              backgroundColor: "#8b1e1e",
                              borderColor: "#8b1e1e",
                              color: "#ffffff",
                              fontWeight: 700,
                              outlineOffset: "2px",
                            }
                          : {
                              fontWeight: 700,
                              outlineOffset: "2px",
                            }
                        : undefined;

                      return (
                        <button
                          key={choice}
                          type="button"
                          className={isSelected ? "chip on" : "chip"}
                          aria-pressed={isSelected}
                          style={selectedStyle}
                          onClick={() => setActions((p) => ({ ...p, [item.id]: choice }))}
                        >
                          {isSelected ? (choice === "REMOVE" ? "✕ " : "✓ ") : ""}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {act === "SUBSTITUTE" && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                      <select
                        value={replacements[item.id] ?? ""}
                        onChange={(e) => setReplacements((p) => ({ ...p, [item.id]: e.target.value }))}
                        style={{ minWidth: 240 }}
                      >
                        <option value="">Select replacement SKU / Lunch item...</option>
                        {allChoices.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={repQtys[item.id] ?? item.quantity}
                        onChange={(e) =>
                          setRepQtys((p) => ({ ...p, [item.id]: Math.max(1, Number(e.target.value) || 1) }))
                        }
                        style={{ width: 84 }}
                        aria-label="Replacement quantity"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="f" style={{ marginTop: 10 }}>
            <label htmlFor={`sup-amend-note-${orderId}`}>Customer Explanation Note (Optional)</label>
            <input
              id={`sup-amend-note-${orderId}`}
              value={supervisorNote}
              onChange={(e) => setSupervisorNote(e.target.value)}
              placeholder="e.g. Sobolo 500ml is out; offered 1L bottle instead."
            />
          </div>
          <button type="button" className="btn" disabled={submitting} onClick={submitAmendment}>
            {submitting ? "Sending Proposal..." : "Send Amendment to Customer"}
          </button>
          {errorMsg && <p className="bd hot" style={{ marginTop: 8, marginBottom: 0 }}>{errorMsg}</p>}
        </div>
      )}
    </div>
  );
}

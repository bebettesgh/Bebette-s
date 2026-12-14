"use client";

import { useState } from "react";

export interface InventorySkuEntry {
  id: string;
  name: string;
  priceGhs: number;
  isAvailable: boolean;
  trackInventory: boolean;
  stockQuantity: number | null;
  lowStockThreshold: number | null;
  product: {
    id: string;
    name: string;
    slug: string;
    isAvailable: boolean;
    category: { id: string; name: string; slug: string };
  };
}

export interface InventoryMovementEntry {
  id: string;
  skuId: string | null;
  skuName: string | null;
  actorRole: string;
  actorLabel: string | null;
  changeType: string;
  quantityDelta: number;
  previousStock: number | null;
  newStock: number | null;
  reason: string | null;
  referenceId: string | null;
  createdAt: string;
}

export default function AdminInventoryPanel({
  skus,
  lowStockSkus,
  movements,
  onReload,
}: {
  skus: InventorySkuEntry[];
  lowStockSkus: InventorySkuEntry[];
  movements: InventoryMovementEntry[];
  onReload: () => Promise<void>;
}) {
  const [selectedSkuId, setSelectedSkuId] = useState(skus[0]?.id ?? "");
  const [changeType, setChangeType] = useState<"RESTOCK" | "WASTAGE" | "MANUAL_ADJUSTMENT" | "INITIAL_STOCK">("RESTOCK");
  const [quantityDelta, setQuantityDelta] = useState("10");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submitAdjustment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skuId: selectedSkuId || skus[0]?.id,
        changeType,
        quantityDelta: Number(quantityDelta),
        reason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not record stock adjustment.");
      return;
    }
    setReason("");
    setNotice(`Recorded ${changeType} (${data.movement.quantityDelta > 0 ? `+${data.movement.quantityDelta}` : data.movement.quantityDelta}) for ${data.movement.skuName}.`);
    await onReload();
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {error && <p className="bd hot">{error}</p>}
      {notice && <p className="bd ok">{notice}</p>}

      {lowStockSkus.length > 0 && (
        <div className="boxp hl" style={{ margin: 0 }}>
          <h3>Low-Stock Alerts ({lowStockSkus.length})</h3>
          <ul style={{ paddingLeft: 18, margin: "8px 0 0" }}>
            {lowStockSkus.map((s) => (
              <li key={s.id}>
                <strong>{s.product.name} ({s.name})</strong>: {s.stockQuantity ?? 0} remaining (threshold: {s.lowStockThreshold ?? 5})
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={submitAdjustment} className="boxp hl" style={{ margin: 0 }}>
        <h3>Record Stock Receipt / Wastage / Adjustment (Admin Only)</h3>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="inv-sku">SKU</label>
            <select
              id="inv-sku"
              value={selectedSkuId || skus[0]?.id || ""}
              onChange={(e) => setSelectedSkuId(e.target.value)}
            >
              {skus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.product.name} — {s.name} ({s.trackInventory ? `Stock: ${s.stockQuantity ?? 0}` : "Untracked"})
                </option>
              ))}
            </select>
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="inv-type">Adjustment Type</label>
            <select
              id="inv-type"
              value={changeType}
              onChange={(e) => setChangeType(e.target.value as "RESTOCK" | "WASTAGE" | "MANUAL_ADJUSTMENT" | "INITIAL_STOCK")}
            >
              <option value="RESTOCK">Stock Receipt (Restock)</option>
              <option value="WASTAGE">Wastage Deduction</option>
              <option value="MANUAL_ADJUSTMENT">Manual Adjustment (+/-)</option>
              <option value="INITIAL_STOCK">Initial Stock</option>
            </select>
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="inv-qty">Quantity</label>
            <input
              id="inv-qty"
              type="number"
              required
              value={quantityDelta}
              onChange={(e) => setQuantityDelta(e.target.value)}
            />
          </div>
          <div className="f" style={{ margin: 0 }}>
            <label htmlFor="inv-reason">Reason (required)</label>
            <input
              id="inv-reason"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Morning restock batch"
            />
          </div>
        </div>
        <button type="submit" className="btn" style={{ marginTop: 12 }}>
          Record Inventory Movement
        </button>
      </form>

      <div>
        <h3>Inventory Movement History</h3>
        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          {movements.length === 0 && <div className="boxp">No inventory movements recorded yet.</div>}
          {movements.map((m) => (
            <div key={m.id} className="boxp" style={{ margin: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <strong>
                  {m.skuName || m.skuId || "Archived SKU"} • {m.changeType} ({m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta})
                </strong>
                <span className="bd">
                  {m.actorLabel ? `${m.actorLabel} (${m.actorRole})` : m.actorRole}
                </span>
              </div>
              <p className="note" style={{ marginTop: 4 }}>
                Stock: {m.previousStock ?? "—"} → {m.newStock ?? "—"}
                {m.reason ? ` • Reason: ${m.reason}` : ""}
                {m.referenceId ? ` • Ref: ${m.referenceId}` : ""} • {new Date(m.createdAt).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

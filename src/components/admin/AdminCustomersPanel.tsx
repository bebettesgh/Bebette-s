"use client";

import { useState } from "react";
import type { CustomerProfile } from "@/components/admin/adminTypes";

interface AdminCustomersPanelProps {
  customers: CustomerProfile[];
  onOpenOrderRef?: (ref: string) => void;
}

export default function AdminCustomersPanel({
  customers,
  onOpenOrderRef,
}: AdminCustomersPanelProps) {
  const [search, setSearch] = useState("");
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const filtered = customers.filter((c) => {
    if (repeatOnly && !c.isRepeatCustomer) return false;
    if (!q) return true;
    return (
      c.customerName.toLowerCase().includes(q) ||
      c.customerPhone.toLowerCase().includes(q) ||
      (c.customerEmail || "").toLowerCase().includes(q)
    );
  });

  const selected = filtered.find((c) => c.customerPhone === selectedPhone) ?? null;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Total Customers</span>
          <span className="admin-kpi-value">{customers.length}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Repeat Customers</span>
          <span className="admin-kpi-value">{customers.filter((c) => c.isRepeatCustomer).length}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Taste Atlas Guests</span>
          <span className="admin-kpi-value">{customers.filter((c) => c.reservations.length > 0).length}</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="search"
          placeholder="Search customer name, phone, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: "1 1 260px", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--color-border)" }}
        />
        <button
          type="button"
          className="chip"
          aria-pressed={repeatOnly}
          onClick={() => setRepeatOnly((v) => !v)}
        >
          Repeat Customers Only
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="boxp note">No customer profiles match your filter.</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Contact</th>
                <th>Orders</th>
                <th>Confirmed Spend</th>
                <th>Loyalty Points</th>
                <th>Last Order</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.customerPhone}>
                  <td>
                    <strong>{c.customerName}</strong>
                    {c.isRepeatCustomer && (
                      <span className="bd ok" style={{ marginLeft: 6 }}>Repeat</span>
                    )}
                  </td>
                  <td>
                    <div>{c.customerPhone}</div>
                    {c.customerEmail && <div className="note">{c.customerEmail}</div>}
                  </td>
                  <td>
                    {c.totalOrders} total ({c.confirmedOrders} paid)
                  </td>
                  <td><strong>GHS {c.totalSpendGhs}</strong></td>
                  <td>{c.loyaltyPoints} pts</td>
                  <td>
                    {c.lastOrderAt ? (
                      <span className="note">
                        {c.lastOrderReference} · {new Date(c.lastOrderAt).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="note">Taste Atlas only</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="chip"
                      onClick={() =>
                        setSelectedPhone((prev) => (prev === c.customerPhone ? null : c.customerPhone))
                      }
                    >
                      {selectedPhone === c.customerPhone ? "Hide" : "History"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="boxp hl" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>{selected.customerName} — Purchase &amp; Reservation History</h3>
            <button type="button" className="chip" onClick={() => setSelectedPhone(null)}>
              Close
            </button>
          </div>
          {selected.orders.length > 0 && (
            <div style={{ display: "grid", gap: 6 }}>
              <strong>Orders ({selected.orders.length})</strong>
              {selected.orders.map((ord) => (
                <div key={ord.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                  <span>
                    <strong>{ord.reference}</strong> · {ord.fulfillmentType} · GHS {ord.totalGhs} ·{" "}
                    {new Date(ord.createdAt).toLocaleString()}
                  </span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span className="bd">{ord.status}</span>
                    {onOpenOrderRef && (
                      <button type="button" className="chip" onClick={() => onOpenOrderRef(ord.reference)}>
                        Open Order
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {selected.reservations.length > 0 && (
            <div style={{ display: "grid", gap: 6 }}>
              <strong>Taste Atlas Reservations ({selected.reservations.length})</strong>
              {selected.reservations.map((res) => (
                <div key={res.id} style={{ fontSize: 14 }}>
                  <strong>{res.ticketRef}</strong> · {res.eventTitle} · {res.seats} seat(s) · GHS {res.totalGhs} ·{" "}
                  <span className="bd">{res.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

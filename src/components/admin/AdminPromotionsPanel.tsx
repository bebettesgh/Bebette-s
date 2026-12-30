"use client";

import { useCallback, useEffect, useState } from "react";
import type { CatalogProductEntry } from "@/components/AdminCatalogPanel";

interface TasteAtlasEventEntry {
  id: string;
  slug: string;
  title: string;
  theme: string;
  eventDate: string;
  totalSeats: number;
  bookedSeats: number;
  priceGhs: number;
  description: string;
}

interface TasteAtlasReservationEntry {
  id: string;
  ticketRef: string;
  customerName: string;
  customerPhone: string;
  seats: number;
  totalGhs: number;
  status: string;
  event: { title: string; eventDate: string };
}

interface AdminPromotionsPanelProps {
  products: CatalogProductEntry[];
  onRefreshCatalog: () => Promise<void>;
  onOpenCatalog: () => void;
}

export default function AdminPromotionsPanel({
  products,
  onRefreshCatalog,
  onOpenCatalog,
}: AdminPromotionsPanelProps) {
  const [events, setEvents] = useState<TasteAtlasEventEntry[]>([]);
  const [reservations, setReservations] = useState<TasteAtlasReservationEntry[]>([]);
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [totalSeats, setTotalSeats] = useState("12");
  const [priceGhs, setPriceGhs] = useState("250");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadTasteAtlas = useCallback(async () => {
    const res = await fetch("/api/admin/taste-atlas");
    if (res.ok) {
      const data = await res.json();
      setEvents(data.events ?? []);
      setReservations(data.reservations ?? []);
    }
  }, []);

  useEffect(() => {
    void loadTasteAtlas();
  }, [loadTasteAtlas]);

  const promoProducts = products.filter(
    (p) =>
      Boolean(p.promoBadge) ||
      p.isHighlight ||
      p.isBestSeller ||
      p.category.slug === "promos-specials"
  );
  const cateringProducts = products.filter((p) => p.category.slug === "catering");
  const storeProducts = products.filter((p) => p.category.slug === "our-store");

  async function toggleHighlight(p: CatalogProductEntry) {
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: p.id, isHighlight: !p.isHighlight }),
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || "Could not update featured status.");
      return;
    }
    setNotice(`Updated featured status for ${p.name}.`);
    await onRefreshCatalog();
  }

  async function createEvent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/taste-atlas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        theme,
        eventDate,
        totalSeats: Number(totalSeats),
        priceGhs: Number(priceGhs),
        description,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create Taste Atlas event.");
      return;
    }
    setTitle("");
    setTheme("");
    setEventDate("");
    setDescription("");
    setNotice(`Created Taste Atlas event: ${data.event.title}`);
    await loadTasteAtlas();
  }

  async function updateReservationStatus(reservationId: string, status: "CONFIRMED" | "CANCELLED") {
    const res = await fetch("/api/admin/taste-atlas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reservationId, status }),
    });
    if (res.ok) {
      await loadTasteAtlas();
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Promos &amp; Featured</span>
          <span className="admin-kpi-value">{promoProducts.length}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Catering Packages</span>
          <span className="admin-kpi-value">{cateringProducts.length}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Our Store Products</span>
          <span className="admin-kpi-value">{storeProducts.length}</span>
        </div>
        <div className="admin-kpi-card">
          <span className="admin-kpi-label">Taste Atlas Events</span>
          <span className="admin-kpi-value">{events.length}</span>
        </div>
      </div>

      {error && <p className="bd hot">{error}</p>}
      {notice && <p className="bd ok">{notice}</p>}

      <div className="boxp" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h3>Featured Products, Flash Deals &amp; Promos</h3>
          <button type="button" className="chip" onClick={onOpenCatalog}>
            Edit Promo Badges &amp; Pricing in Catalogue
          </button>
        </div>
        {promoProducts.length === 0 ? (
          <p className="note">No featured or promotional products configured yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {promoProducts.map((p) => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", borderBottom: "1px solid var(--color-border)", paddingBottom: 6 }}>
                <div>
                  <strong>{p.name}</strong> ({p.category.name})
                  <div className="note">
                    {p.promoBadge ? `Badge: ${p.promoBadge} · ` : ""}
                    {p.isHighlight ? "Featured · " : ""}
                    {p.isBestSeller ? "Best Seller · " : ""}
                    {p.isAvailable ? "Visible" : "Hidden"}
                  </div>
                </div>
                <button type="button" className="chip" onClick={() => void toggleHighlight(p)}>
                  {p.isHighlight ? "Unfeature" : "Feature on Homepage"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="g2">
        <form onSubmit={createEvent} className="boxp" style={{ display: "grid", gap: 10 }}>
          <h3>Create Taste Atlas Event</h3>
          <input
            type="text"
            placeholder="Event Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Culinary Theme (e.g. Northern Ghana)"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            required
          />
          <input
            type="datetime-local"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            required
          />
          <div style={{ display: "flex", gap: 8 }}>
            <input
              type="number"
              min={1}
              placeholder="Seats"
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              required
            />
            <input
              type="number"
              min={0}
              placeholder="Price (GHS)"
              value={priceGhs}
              onChange={(e) => setPriceGhs(e.target.value)}
              required
            />
          </div>
          <textarea
            rows={2}
            placeholder="Event description..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <button type="submit" className="btn">Create Event</button>
        </form>

        <div className="boxp" style={{ display: "grid", gap: 10 }}>
          <h3>Taste Atlas Events &amp; Reservations</h3>
          {events.length === 0 ? (
            <p className="note">No Taste Atlas events in database.</p>
          ) : (
            events.map((ev) => (
              <div key={ev.id} style={{ borderBottom: "1px solid var(--color-border)", paddingBottom: 6 }}>
                <strong>{ev.title}</strong> ({ev.theme})
                <div className="note">
                  {new Date(ev.eventDate).toLocaleString()} · {ev.bookedSeats}/{ev.totalSeats} seats · GHS {ev.priceGhs}
                </div>
              </div>
            ))
          )}
          {reservations.length > 0 && (
            <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
              <strong>Recent Reservations ({reservations.length})</strong>
              {reservations.slice(0, 8).map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
                  <span>
                    <strong>{r.ticketRef}</strong> · {r.customerName} ({r.seats} seats, GHS {r.totalGhs})
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="bd">{r.status}</span>
                    {r.status !== "CANCELLED" && (
                      <button
                        type="button"
                        className="chip"
                        onClick={() => void updateReservationStatus(r.id, "CANCELLED")}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

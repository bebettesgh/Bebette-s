"use client";

import { useState } from "react";
import { DishArt } from "@/components/DishArt";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import type { TasteAtlasEventItem } from "@/lib/catalog";

export default function TasteAtlasPageClient({
  initialEvents,
}: {
  initialEvents: TasteAtlasEventItem[];
}) {
  const [events, setEvents] = useState<TasteAtlasEventItem[]>(initialEvents);
  const [selectedEventId, setSelectedEventId] = useState(initialEvents[0]?.id ?? "");
  const [taName, setTaName] = useState("");
  const [taPhone, setTaPhone] = useState("");
  const [taEmail, setTaEmail] = useState("");
  const [taSeats, setTaSeats] = useState(2);
  const [taNotes, setTaNotes] = useState("");
  const [taTicket, setTaTicket] = useState<string | null>(null);
  const [taError, setTaError] = useState("");

  async function bookTasteAtlas(e: React.FormEvent) {
    e.preventDefault();
    setTaError("");
    setTaTicket(null);

    const res = await fetch("/api/taste-atlas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: selectedEventId,
        customerName: taName,
        customerPhone: taPhone,
        customerEmail: taEmail,
        seats: taSeats,
        dietaryNotes: taNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTaError(data.error || "Could not complete reservation.");
      return;
    }

    setTaTicket(data.reservation.ticketRef);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === selectedEventId ? { ...ev, bookedSeats: ev.bookedSeats + taSeats } : ev
      )
    );
  }

  return (
    <>
      <SiteHeader />

      <main className="band atl">
        <div className="wrap">
          <span className="bd">Curated Supper Club</span>
          <h1 style={{ marginTop: 10 }}>Taste Atlas powered by Bebette’s</h1>
          <p className="note" style={{ fontSize: 16 }}>
            Intimate 8–12 seat multi-course culinary pop-up dinners exploring Ghana and global food routes.
          </p>

          <div id="experience-categories" className="evg">
            {events.map((ev) => {
              const seatsLeft = Math.max(0, ev.totalSeats - ev.bookedSeats);
              return (
                <article key={ev.id} className="evc">
                  <DishArt
                    kind="atlas"
                    hue={205}
                    imageUrl="/images/stock/taste-atlas.jpg"
                    alt={ev.title}
                  />
                  <span className="bd">{ev.theme}</span>
                  <h3>{ev.title}</h3>
                  <p className="note">{ev.description}</p>
                  <div className="seats" aria-label={`${seatsLeft} seats left`}>
                    {Array.from({ length: ev.totalSeats }).map((_, idx) => (
                      <i key={idx} className={idx < ev.bookedSeats ? "f" : ""} />
                    ))}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>GHS {ev.priceGhs} / seat</strong>
                    <span className="note">{seatsLeft} seats left</span>
                  </div>
                  <button
                    type="button"
                    className="btn champagne"
                    onClick={() => setSelectedEventId(ev.id)}
                  >
                    Select Experience
                  </button>
                </article>
              );
            })}
          </div>

          <form id="upcoming-events" onSubmit={bookTasteAtlas} className="bkbox" style={{ marginTop: 28 }}>
            <h2>Reserve Your Taste Atlas Seat</h2>
            <div className="f">
              <label htmlFor="ta-exp">Experience</label>
              <select
                id="ta-exp"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} — GHS {ev.priceGhs}/seat
                  </option>
                ))}
              </select>
            </div>
            <div className="f">
              <label htmlFor="ta-name">Full Name</label>
              <input id="ta-name" required value={taName} onChange={(e) => setTaName(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="ta-phone">Phone / WhatsApp Number</label>
              <input id="ta-phone" required value={taPhone} onChange={(e) => setTaPhone(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="ta-email">Email (optional)</label>
              <input id="ta-email" type="email" value={taEmail} onChange={(e) => setTaEmail(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="ta-seats">Number of Seats</label>
              <input
                id="ta-seats"
                type="number"
                min={1}
                max={6}
                value={taSeats}
                onChange={(e) => setTaSeats(Number(e.target.value))}
              />
            </div>
            <div className="f">
              <label htmlFor="ta-notes">Dietary / Group Requests</label>
              <textarea
                id="ta-notes"
                rows={2}
                value={taNotes}
                onChange={(e) => setTaNotes(e.target.value)}
                placeholder="Allergies, celebrations, or custom menu requests"
              />
            </div>
            <button type="submit" className="btn">
              Confirm Reservation
            </button>

            {taError && <p className="bd hot" style={{ marginTop: 10 }}>{taError}</p>}
            {taTicket && (
              <p className="bd ok" style={{ marginTop: 10 }}>
                Reservation confirmed! Ticket reference: {taTicket}
              </p>
            )}
          </form>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

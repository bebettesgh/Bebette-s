"use client";

import { useState } from "react";
import { DishArt } from "@/components/DishArt";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { CATERING_PACKAGES } from "@/lib/marketplace";

export default function CateringPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [eventType, setEventType] = useState("Corporate Luncheon");
  const [eventDate, setEventDate] = useState("");
  const [guests, setGuests] = useState("40");
  const [notes, setNotes] = useState("");
  const [quoteRef, setQuoteRef] = useState<string | null>(null);

  function submitQuote(e: React.FormEvent) {
    e.preventDefault();
    const ref = `CAT-${Math.floor(1000 + Math.random() * 9000)}`;
    setQuoteRef(ref);
  }

  const waHref = `https://wa.me/233553446635?text=${encodeURIComponent(
    `Hello Bebette's! I would like a catering quote for ${eventType} (${guests} guests${eventDate ? ` on ${eventDate}` : ""}).`
  )}`;

  return (
    <>
      <SiteHeader />

      <main className="band">
        <div className="wrap">
          <span className="bd">Events &amp; Bespoke Menus</span>
          <h1 style={{ marginTop: 10 }}>Bebette’s Catering</h1>
          <p className="note" style={{ fontSize: 16 }}>
            From corporate boardroom lunches to full-service weddings and drop-off party platters across Accra.
          </p>

          <div id="packages" className="grid" style={{ marginTop: 18 }}>
            {CATERING_PACKAGES.map((pkg) => (
              <article key={pkg.id} className="card">
                <DishArt kind="catering" hue={30} imageUrl={pkg.imageUrl} alt={pkg.title} />
                <div className="cb">
                  <span className="bd">{pkg.subtitle}</span>
                  <h3>{pkg.title}</h3>
                  <p className="cd">{pkg.description}</p>
                  <strong style={{ marginTop: 6 }}>{pkg.startingNote}</strong>
                </div>
              </article>
            ))}
          </div>

          <form id="quote" onSubmit={submitQuote} className="boxp hl" style={{ marginTop: 28 }}>
            <h2>Request a Catering Quote</h2>
            <p className="note">Tell us about your event and our team will prepare a tailored quotation.</p>

            <div className="f">
              <label htmlFor="cat-name">Your Name</label>
              <input id="cat-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="cat-phone">Phone / WhatsApp Number</label>
              <input id="cat-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="cat-type">Event Type</label>
              <select id="cat-type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                <option>Corporate Luncheon</option>
                <option>Wedding / Traditional Marriage</option>
                <option>Birthday / Private Celebration</option>
                <option>Drop-Off Party Trays</option>
              </select>
            </div>
            <div className="f">
              <label htmlFor="cat-date">Event Date</label>
              <input id="cat-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="cat-guests">Estimated Guests</label>
              <input id="cat-guests" type="number" min={10} required value={guests} onChange={(e) => setGuests(e.target.value)} />
            </div>
            <div className="f">
              <label htmlFor="cat-notes">Menu Preferences &amp; Dietary Notes</label>
              <textarea
                id="cat-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred dishes, service style, or venue area"
              />
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="submit" className="btn">
                Submit Quote Request
              </button>
              <a href={waHref} target="_blank" rel="noreferrer" className="btn alt">
                Send via WhatsApp
              </a>
            </div>

            {quoteRef && (
              <p className="bd ok" style={{ marginTop: 12 }}>
                Quote request {quoteRef} received! You can also share it directly on WhatsApp (+233553446635).
              </p>
            )}
          </form>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

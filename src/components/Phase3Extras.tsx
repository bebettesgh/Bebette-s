"use client";

import { useState } from "react";

const FAQS = [
  {
    q: "How does the 30-minute payment window work?",
    a: "Once you place an order, your items are reserved for 30 minutes. Send your Mobile Money or bank transfer and submit your transaction reference on the Checkout section.",
  },
  {
    q: "How far in advance should I order Bulk Meals?",
    a: "Bulk party trays require a 72-hour pre-order so our kitchen can source and prepare everything fresh.",
  },
  {
    q: "What is Taste Atlas powered by Bebette's?",
    a: "An intimate 8–12 seat pop-up supper club featuring curated multi-course regional Ghanaian menus.",
  },
  {
    q: "How do I earn Bebette's Loyalty Points?",
    a: "You earn 1 point for every GHS 10 spent. Enter your phone number below to check your balance.",
  },
];

export default function Phase3Extras() {
  const [phone, setPhone] = useState("");
  const [loyalty, setLoyalty] = useState<{
    orderCount: number;
    totalSpentGhs: number;
    points: number;
  } | null>(null);

  async function checkLoyalty(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) return;
    const res = await fetch(`/api/loyalty?phone=${encodeURIComponent(phone.trim())}`);
    if (res.ok) {
      setLoyalty(await res.json());
    }
  }

  return (
    <section id="loyalty-faq" className="band" style={{ background: "var(--color-muted-beige)" }}>
      <div className="wrap">
        <div className="two" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 24 }}>
          <div className="boxp" style={{ margin: 0 }}>
            <h2>Loyalty &amp; WhatsApp</h2>
            <p className="note">Check your points (1 pt per GHS 10) or message us on WhatsApp.</p>
            <form onSubmit={checkLoyalty} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <input
                className="srch"
                style={{ marginLeft: 0 }}
                placeholder="Your phone number (e.g. 024 123 4567)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <button type="submit" className="btn">
                Check Points
              </button>
            </form>
            {loyalty && (
              <p className="bd ok" style={{ marginTop: 12 }}>
                {loyalty.points} pts ({loyalty.orderCount} orders • GHS {loyalty.totalSpentGhs} spent)
              </p>
            )}
            <div style={{ marginTop: 16 }}>
              <a
                href="https://wa.me/233553446635?text=Hello%20Bebette's!%20I%20would%20like%20to%20make%20an%20enquiry."
                target="_blank"
                rel="noreferrer"
                className="btn alt"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>

          <div className="boxp" style={{ margin: 0 }}>
            <h2>Frequently Asked Questions</h2>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              {FAQS.map((item) => (
                <details key={item.q} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8 }}>
                  <summary style={{ fontWeight: 600, cursor: "pointer" }}>{item.q}</summary>
                  <p className="note" style={{ marginTop: 6 }}>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

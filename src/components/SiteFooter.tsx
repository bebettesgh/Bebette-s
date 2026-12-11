import Link from "next/link";
import { MARKETPLACE_CATEGORIES } from "@/lib/marketplace";

export default function SiteFooter() {
  return (
    <>
      <footer id="contact" className="band site-footer">
        <div
          className="wrap"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
            gap: 24,
          }}
        >
          <div>
            <img
              src="/logo.png"
              alt="Bebette's — the essence of taste"
              style={{
                height: 86,
                width: "auto",
                background: "#fff",
                padding: "8px 16px",
                borderRadius: 14,
                marginBottom: 12,
                display: "block",
              }}
            />
            <strong>About Us</strong>
            <p className="note">
              Bebette’s is Accra’s contemporary food kitchen, bakery, retail pantry, catering partner and home of Taste Atlas pop-up dining.
            </p>
          </div>

          <div>
            <strong>Explore Categories</strong>
            <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 6 }}>
              {MARKETPLACE_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link href={cat.href}>{cat.name}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <strong>Experiences &amp; Support</strong>
            <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 6 }}>
              <li><Link href="/catering">Catering &amp; Quotes</Link></li>
              <li><Link href="/taste-atlas">Taste Atlas powered by Bebette’s</Link></li>
              <li><Link href="/track">Track My Order</Link></li>
              <li><Link href="/#faq">Frequently Asked Questions</Link></li>
              <li><Link href="/terms">Terms &amp; Conditions</Link></li>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/admin">Admin Back Office</Link></li>
            </ul>
          </div>

          <div>
            <strong>Contact Us</strong>
            <p className="note" style={{ marginTop: 8 }}>
              WhatsApp:{" "}
              <a href="https://wa.me/233553446635" target="_blank" rel="noreferrer">
                +233553446635
              </a>
              <br />
              Email: bebettesgh@gmail.com
              <br />
              Kitchen Pickup: East Legon, Accra
            </p>
            <strong style={{ marginTop: 14, display: "block" }}>Social</strong>
            <p className="note">
              <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a> ·{" "}
              <a href="https://facebook.com" target="_blank" rel="noreferrer">Facebook</a> ·{" "}
              <a href="https://wa.me/233553446635" target="_blank" rel="noreferrer">WhatsApp</a>
            </p>
          </div>
        </div>
      </footer>

      <a
        href="https://wa.me/233553446635?text=Hello%20Bebette's!%20I%20would%20like%20to%20make%20an%20enquiry."
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp Bebette's"
        style={{
          position: "fixed",
          right: 16,
          bottom: 76,
          zIndex: 35,
          minHeight: 46,
          padding: "10px 18px",
          borderRadius: 999,
          background: "var(--color-rich-chocolate)",
          color: "#FFFFFF",
          border: "1px solid var(--color-soft-champagne)",
          fontWeight: 700,
          textDecoration: "none",
          boxShadow: "0 8px 20px rgba(41, 35, 31, 0.25)",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        WhatsApp Us
      </a>
    </>
  );
}

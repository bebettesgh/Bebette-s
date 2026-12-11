"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";

export default function SiteHeader({
  search,
  onSearchChange,
}: {
  search?: string;
  onSearchChange?: (val: string) => void;
}) {
  const { totalCount, totalGhs } = useCart();

  return (
    <>
      <div className="top">
        <span>Accra Kitchen • Delivery &amp; Collection • 30-min payment window</span>
        <span>WhatsApp: +233553446635</span>
      </div>

      <header className="hd">
        <div className="wrap">
          <Link
            href="/"
            className="logo"
            aria-label="Bebette's — the essence of taste"
            style={{
              display: "inline-flex",
              alignItems: "center",
              background: "#fff",
              padding: "6px 14px",
              borderRadius: 14,
              flex: "none",
            }}
          >
            <img
              src="/logo.png"
              alt="Bebette's — the essence of taste"
              className="brand-logo-img"
            />
          </Link>

          <nav className="nav" aria-label="Main navigation">
            <Link href="/">Home</Link>
            <Link href="/#categories">Categories</Link>
            <Link href="/catering">Catering</Link>
            <Link href="/taste-atlas">Taste Atlas</Link>
            <Link href="/track">Track Order</Link>
            <Link href="/#faq">Support</Link>
            <Link href="/admin">Admin</Link>
          </nav>

          {onSearchChange ? (
            <input
              className="srch"
              type="search"
              aria-label="Search Bebette's menu"
              placeholder="Search meals, bakery, shito..."
              value={search ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          ) : (
            <Link href="/#categories" className="srch" style={{ display: "flex", alignItems: "center", textDecoration: "none", color: "var(--color-muted-beige)" }}>
              Search menu...
            </Link>
          )}

          <div className="tools" style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
            <a
              href="https://wa.me/233553446635?text=Hello%20Bebette's!%20I%20would%20like%20assistance."
              target="_blank"
              rel="noreferrer"
              className="ib"
              aria-label="WhatsApp contact"
            >
              WhatsApp
            </a>
            <Link href="/checkout" className="ib" aria-label={`Shopping cart (${totalCount} items)`}>
              Cart <span className="ct">{totalCount}</span>
            </Link>
          </div>
        </div>
      </header>

      {totalCount > 0 && (
        <div className="cartbar" role="region" aria-label="Cart summary">
          <Link href="/checkout">
            <span>
              View Cart ({totalCount} {totalCount === 1 ? "item" : "items"})
            </span>
            <span>GHS {totalGhs} →</span>
          </Link>
        </div>
      )}
    </>
  );
}

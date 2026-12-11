"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { MARKETPLACE_CATEGORIES } from "@/lib/marketplace";

type DropdownKey = "home" | "categories" | "catering" | "taste-atlas" | "support";

export default function SiteHeader({
  search,
  onSearchChange,
}: {
  search?: string;
  onSearchChange?: (val: string) => void;
}) {
  const { totalCount, totalGhs } = useCart();
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<DropdownKey | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenu(null);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function toggleMenu(key: DropdownKey) {
    setOpenMenu((prev) => (prev === key ? null : key));
  }

  function closeMenu() {
    setOpenMenu(null);
  }

  function handleCategoryClick(e: React.MouseEvent<HTMLAnchorElement>, anchorId: string) {
    closeMenu();
    if (pathname === "/") {
      const target = document.getElementById(anchorId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        if (window.location.hash !== `#${anchorId}`) {
          window.history.pushState(null, "", `#${anchorId}`);
        }
      }
    }
  }

  return (
    <>
      <div className="top">
        <span>Accra Kitchen • Delivery &amp; Collection • 30-min payment window</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <span>WhatsApp: +233553446635</span>
          <Link
            href="/admin"
            style={{
              color: "var(--color-soft-champagne)",
              fontWeight: 700,
              textDecoration: "underline",
            }}
          >
            Admin Back Office →
          </Link>
        </span>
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

          <nav ref={navRef} className="nav" aria-label="Main navigation">
            {/* 1. Home */}
            <div className={`nav-item ${openMenu === "home" ? "is-open" : ""}`}>
              <button
                type="button"
                className="nav-trigger"
                aria-expanded={openMenu === "home"}
                aria-haspopup="true"
                onClick={() => toggleMenu("home")}
              >
                Home <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              {openMenu === "home" && (
                <div className="nav-dropdown" role="menu" aria-label="Home menu">
                  <Link href="/" role="menuitem" onClick={closeMenu}>
                    <span>Homepage</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/#contact" role="menuitem" onClick={closeMenu}>
                    <span>About Us</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/#categories" role="menuitem" onClick={closeMenu}>
                    <span>Our Services</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/behind-the-taste" role="menuitem" onClick={closeMenu}>
                    <span>
                      Behind the Taste
                      <span className="nav-dropdown-sub">Bebette’s culinary blog</span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
            </div>

            {/* 2. Categories (Single vertical column of all 11 categories) */}
            <div className={`nav-item ${openMenu === "categories" ? "is-open" : ""}`}>
              <button
                type="button"
                className="nav-trigger"
                aria-expanded={openMenu === "categories"}
                aria-haspopup="true"
                onClick={() => toggleMenu("categories")}
              >
                Categories <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              {openMenu === "categories" && (
                <div className="nav-dropdown wide" role="menu" aria-label="Categories menu">
                  <div className="nav-dropdown-heading">Categories</div>
                  {MARKETPLACE_CATEGORIES.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/#${cat.anchorId}`}
                      role="menuitem"
                      onClick={(e) => handleCategoryClick(e, cat.anchorId)}
                    >
                      <span>{cat.name}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Catering */}
            <div className={`nav-item ${openMenu === "catering" ? "is-open" : ""}`}>
              <button
                type="button"
                className="nav-trigger"
                aria-expanded={openMenu === "catering"}
                aria-haspopup="true"
                onClick={() => toggleMenu("catering")}
              >
                Catering <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              {openMenu === "catering" && (
                <div className="nav-dropdown wide" role="menu" aria-label="Catering menu">
                  <Link href="/catering#packages" role="menuitem" onClick={closeMenu}>
                    <span>
                      <strong>Set Packages</strong>
                      <span className="nav-dropdown-sub">
                        Corporate boxes, weddings &amp; drop-off party trays
                      </span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/catering#quote" role="menuitem" onClick={closeMenu}>
                    <span>
                      <strong>Custom Orders</strong>
                      <span className="nav-dropdown-sub">
                        Submit event requirements for a tailored quote
                      </span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
            </div>

            {/* 4. Taste Atlas */}
            <div className={`nav-item ${openMenu === "taste-atlas" ? "is-open" : ""}`}>
              <button
                type="button"
                className="nav-trigger"
                aria-expanded={openMenu === "taste-atlas"}
                aria-haspopup="true"
                onClick={() => toggleMenu("taste-atlas")}
              >
                Taste Atlas <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              {openMenu === "taste-atlas" && (
                <div className="nav-dropdown wide" role="menu" aria-label="Taste Atlas menu">
                  <div className="nav-dropdown-heading">Taste Atlas powered by Bebette’s</div>
                  <Link href="/taste-atlas#experience-categories" role="menuitem" onClick={closeMenu}>
                    <span>
                      <strong>Experience Categories</strong>
                      <span className="nav-dropdown-sub">
                        Regional &amp; thematic multi-course dining themes
                      </span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/taste-atlas#upcoming-events" role="menuitem" onClick={closeMenu}>
                    <span>
                      <strong>Upcoming Events</strong>
                      <span className="nav-dropdown-sub">
                        Reserve seats at upcoming 8–12 seat pop-up dinners
                      </span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
            </div>

            {/* 5. Track Order (Direct link, no dropdown) */}
            <Link href="/track" onClick={closeMenu}>
              Track Order
            </Link>

            {/* 6. Support */}
            <div className={`nav-item ${openMenu === "support" ? "is-open" : ""}`}>
              <button
                type="button"
                className="nav-trigger"
                aria-expanded={openMenu === "support"}
                aria-haspopup="true"
                onClick={() => toggleMenu("support")}
              >
                Support <span className="nav-caret" aria-hidden="true">▾</span>
              </button>
              {openMenu === "support" && (
                <div className="nav-dropdown" role="menu" aria-label="Support menu">
                  <Link href="/#faq" role="menuitem" onClick={closeMenu}>
                    <span>FAQs</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <Link href="/#contact" role="menuitem" onClick={closeMenu}>
                    <span>Contact Us</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                  <a
                    href="https://wa.me/233553446635?text=Hello%20Bebette's!%20I%20would%20like%20support."
                    target="_blank"
                    rel="noreferrer"
                    role="menuitem"
                    onClick={closeMenu}
                  >
                    <span>WhatsApp Support</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              )}
            </div>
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
            <Link
              href="/#categories"
              className="srch"
              style={{
                display: "flex",
                alignItems: "center",
                textDecoration: "none",
                color: "var(--color-muted-beige)",
              }}
            >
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

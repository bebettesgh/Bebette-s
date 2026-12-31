"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import EyebrowBadge from "@/components/EyebrowBadge";
import HorizontalCarousel from "@/components/HorizontalCarousel";
import ProductCard from "@/components/ProductCard";
import QuantityStepper from "@/components/QuantityStepper";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { getRemainingSkuStock, getSkuCartQuantity } from "@/lib/cartStock";
import type { TasteAtlasEventItem } from "@/lib/catalog";
import {
  type DailyLunchDayData,
  getDailyLunchFallbackImage,
  getLunchItemStatus,
  isPastOrderCutoff,
} from "@/lib/dailyLunch";
import {
  CATERING_PACKAGES,
  type MarketplaceCategoryMeta,
  type MarketplaceCategorySlug,
  type MarketplaceProduct,
} from "@/lib/marketplace";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function LandingMarketplace({
  initialCategories,
  initialProducts,
  catalogUnavailable = false,
  initialEvents,
  initialLunchDay,
  children,
}: {
  initialCategories: MarketplaceCategoryMeta[];
  initialProducts: MarketplaceProduct[];
  catalogUnavailable?: boolean;
  initialEvents: TasteAtlasEventItem[];
  initialLunchDay: DailyLunchDayData | null;
  children?: React.ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [featuredTab, setFeaturedTab] = useState<"highlights" | "bestsellers">("highlights");
  const [lunchQtys, setLunchQtys] = useState<Record<string, number>>({});
  const { items: cartItems, addItem } = useCart();

  const weekdayName = WEEKDAY_NAMES[new Date().getDay()];
  const lunchPastCutoff = initialLunchDay
    ? isPastOrderCutoff(initialLunchDay.date, initialLunchDay.orderCutoff)
    : false;
  const isLunchPublished = Boolean(
    initialLunchDay && initialLunchDay.status === "PUBLISHED" && initialLunchDay.items.length > 0
  );

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return initialProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q)
    );
  }, [search, initialProducts]);

  const featuredProducts = useMemo(() => {
    if (featuredTab === "bestsellers") {
      return initialProducts.filter((p) => p.isBestSeller);
    }
    return initialProducts.filter((p) => p.isHighlight);
  }, [featuredTab, initialProducts]);

  function renderStandardCategoryCarousel(slug: MarketplaceCategorySlug, title: string) {
    const products = initialProducts.filter((p) => p.categorySlug === slug);
    return (
      <HorizontalCarousel label={title}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </HorizontalCarousel>
    );
  }

  return (
    <>
      <SiteHeader search={search} onSearchChange={setSearch} />

      <main id="top">
        {/* Hero Section */}
        <section className="band hero">
          <div className="wrap hg">
            <div>
              <EyebrowBadge>THE BEBETTE’S EXPERIENCE</EyebrowBadge>
              <h1 style={{ marginTop: 14 }}>Something delicious for every occasion.</h1>
              <p>
                From everyday meals and freshly baked treats to catering and extraordinary culinary experiences, discover what we have prepared for you.
              </p>
              <div className="acts">
                <a href="#categories" className="btn">
                  Explore Our Menu
                </a>
                <a href="#contact" className="btn ghost">
                  Contact Us
                </a>
              </div>
            </div>
            <div style={{ borderRadius: 20, overflow: "hidden", border: "2px solid var(--color-soft-champagne)", boxShadow: "0 12px 28px rgba(41, 35, 31, 0.14)" }}>
              <img
                src="/images/stock/waakye.jpg"
                alt="Bebette's culinary feast featuring waakye, salads, kelewele, shito and grilled platters"
                style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }}
              />
            </div>
          </div>

          {/* Quick Customer Actions */}
          <div className="wrap qa" aria-label="Quick actions">
            <a href="#categories">Order Now</a>
            <Link href="/track">Track My Order</Link>
            <a
              href="https://wa.me/233553446635?text=Hello%20Bebette's!%20I%20would%20like%20to%20place%20an%20order."
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp Us
            </a>
            <a href="#faq">View FAQs</a>
          </div>
        </section>

        {/* Live Search Results strip when searching */}
        {search.trim().length > 0 && (
          <section className="band" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="wrap">
              <div className="sh">
                <h2>Search Results for “{search.trim()}”</h2>
                <button type="button" className="chip" onClick={() => setSearch("")}>
                  Clear search
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="boxp">No items matched “{search.trim()}”. Browse the categories below.</div>
              ) : (
                <HorizontalCarousel label="Search results">
                  {searchResults.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </HorizontalCarousel>
              )}
            </div>
          </section>
        )}

        {/* Featured Area (Deep Espresso + Soft Champagne) */}
        <section className="band dark-band">
          <div className="wrap">
            <div className="sh">
              <div>
                <EyebrowBadge>Curated Selection</EyebrowBadge>
                <h2 style={{ marginTop: 8 }}>
                  {featuredTab === "highlights" ? "Today’s Highlights" : "Best Sellers"}
                </h2>
              </div>
              <div className="chips" role="tablist" aria-label="Featured items">
                <button
                  type="button"
                  role="tab"
                  aria-selected={featuredTab === "highlights"}
                  className="chip"
                  aria-pressed={featuredTab === "highlights"}
                  onClick={() => setFeaturedTab("highlights")}
                >
                  Today’s Highlights
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={featuredTab === "bestsellers"}
                  className="chip"
                  aria-pressed={featuredTab === "bestsellers"}
                  onClick={() => setFeaturedTab("bestsellers")}
                >
                  Best Sellers
                </button>
              </div>
            </div>

            <HorizontalCarousel label="Featured">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </HorizontalCarousel>
          </div>
        </section>

        {/* 11 Vertical Category Showcase Sections in Exact Order (Unnumbered) */}
        <div id="categories">
          {catalogUnavailable && (
            <section className="band">
              <div className="wrap">
                <div className="boxp hl">
                  <h2>Live Menu Temporarily Unavailable</h2>
                  <p className="note">
                    We are reconnecting to our live kitchen catalogue so prices and availability stay accurate. Please refresh shortly or reach us on WhatsApp.
                  </p>
                </div>
              </div>
            </section>
          )}
          {initialCategories.map((cat) => {
            if (cat.slug === "todays-lunch-menu") {
              return (
                <section
                  key={cat.slug}
                  id={cat.anchorId}
                  className="band category-section"
                  style={{
                    background: "var(--color-muted-beige)",
                    borderTop: "1px solid var(--color-muted-beige)",
                    borderBottom: "1px solid var(--color-muted-beige)",
                  }}
                >
                  <div className="wrap">
                    <div className="sh">
                      <div>
                        <span className="bd hot">{weekdayName} Service</span>
                        <h2 style={{ marginTop: 6 }}>{cat.name}</h2>
                        <p className="note" style={{ margin: "4px 0 0" }}>
                          {isLunchPublished && initialLunchDay
                            ? `${cat.tagline} • Order cutoff: ${initialLunchDay.orderCutoff}`
                            : "No lunch menu published today."}
                        </p>
                      </div>
                      <Link href={cat.href} className="btn alt">
                        View All →
                      </Link>
                    </div>

                    {!isLunchPublished || !initialLunchDay ? (
                      <div className="boxp">
                        <strong>No lunch menu published today.</strong>
                        <p className="note" style={{ margin: "4px 0 0" }}>
                          Visit Today’s Lunch Menu or check back before weekday service.
                        </p>
                      </div>
                    ) : (
                      <HorizontalCarousel label={cat.name}>
                        {initialLunchDay.items.map((item) => {
                          const status = getLunchItemStatus(item);
                          const disabled = status === "sold-out" || lunchPastCutoff;
                          const skuId = `lunch-${item.id}`;
                          const inCartQty = getSkuCartQuantity(cartItems, skuId);
                          const remainingStock = getRemainingSkuStock(cartItems, skuId, item.stock) ?? 0;
                          const selectedQty =
                            remainingStock > 0
                              ? Math.min(lunchQtys[item.id] ?? 1, remainingStock)
                              : 1;
                          const atLimit = !disabled && remainingStock <= 0;
                          return (
                            <article
                              key={item.id}
                              className="card"
                              style={{
                                scrollSnapAlign: "start",
                                borderColor: item.isSpecial ? "var(--gold)" : undefined,
                                borderWidth: item.isSpecial ? 2 : undefined,
                              }}
                            >
                              <Link href="/categories/todays-lunch-menu" style={{ display: "block" }}>
                                <DishArt
                                  kind="bowl"
                                  hue={item.isSpecial ? 18 : 30}
                                  imageUrl={getDailyLunchFallbackImage(item)}
                                  alt={item.name}
                                />
                              </Link>
                              <div className="cb" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  <span className="bd">{item.category}</span>
                                  {item.isSpecial && <span className="bd hot">Special of the day</span>}
                                  <span className={status === "sold-out" ? "bd hot" : "bd ok"}>
                                    {status === "sold-out"
                                      ? "Sold out"
                                      : status === "low-stock"
                                        ? `Low stock (${item.stock})`
                                        : "Available"}
                                  </span>
                                </div>
                                <h3>{item.name}</h3>
                                <p className="cd" style={{ margin: 0 }}>{item.description}</p>
                                <div className="cp" style={{ marginTop: "auto", paddingTop: 8, justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                                  <div>
                                    <span>GHS {item.priceGhs}</span>
                                    {inCartQty > 0 && (
                                      <span className="note" style={{ display: "block", fontSize: 12 }}>
                                        {inCartQty} in cart
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    {!disabled && remainingStock > 0 && (
                                      <QuantityStepper
                                        qty={selectedQty}
                                        min={1}
                                        max={remainingStock}
                                        label={item.name}
                                        onChange={(nextQty) =>
                                          setLunchQtys((prev) => ({ ...prev, [item.id]: nextQty }))
                                        }
                                      />
                                    )}
                                    <button
                                      type="button"
                                      className="btn"
                                      disabled={disabled || atLimit}
                                      style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
                                      onClick={() => {
                                        addItem({
                                          skuId,
                                          itemType: "DAILY_LUNCH",
                                          lunchMenuItemId: item.id,
                                          productName: item.name,
                                          skuName: `Today's Lunch • ${item.category}`,
                                          unitPriceGhs: item.priceGhs,
                                          quantity: selectedQty,
                                          maxStock: item.stock,
                                        });
                                        setLunchQtys((prev) => ({ ...prev, [item.id]: 1 }));
                                      }}
                                    >
                                      {status === "sold-out"
                                        ? "Sold out"
                                        : lunchPastCutoff
                                          ? "Closed"
                                          : atLimit
                                            ? "Max in cart"
                                            : "Add"}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </HorizontalCarousel>
                    )}
                  </div>
                </section>
              );
            }

            if (cat.slug === "taste-atlas-powered-by-bebettes") {
              return (
                <section key={cat.slug} id={cat.anchorId} className="band atl category-section">
                  <div className="wrap">
                    <div className="sh">
                      <div>
                        <EyebrowBadge>Curated Culinary Experiences</EyebrowBadge>
                        <h2 style={{ marginTop: 8 }}>{cat.name}</h2>
                        <p className="note" style={{ margin: "4px 0 0" }}>
                          {cat.tagline}
                        </p>
                      </div>
                      <Link href="/taste-atlas" className="btn champagne">
                        Explore Upcoming Experiences →
                      </Link>
                    </div>

                    <HorizontalCarousel label={cat.name}>
                      {initialEvents.map((ev) => {
                        const seatsLeft = Math.max(0, ev.totalSeats - ev.bookedSeats);
                        return (
                          <article key={ev.id} className="card" style={{ scrollSnapAlign: "start" }}>
                            <Link href="/taste-atlas" style={{ display: "block" }}>
                              <DishArt
                                kind="atlas"
                                hue={205}
                                imageUrl="/images/stock/taste-atlas.jpg"
                                alt={ev.title}
                              />
                            </Link>
                            <div className="cb" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                              <span className="bd">{ev.theme}</span>
                              <h3>{ev.title}</h3>
                              <p className="cd" style={{ margin: 0 }}>{ev.description}</p>
                              <div className="seats" aria-label={`${seatsLeft} seats left`}>
                                {Array.from({ length: ev.totalSeats }).map((_, sIdx) => (
                                  <i key={sIdx} className={sIdx < ev.bookedSeats ? "f" : ""} />
                                ))}
                              </div>
                              <div className="cp" style={{ marginTop: "auto", paddingTop: 8, justifyContent: "space-between" }}>
                                <span>GHS {ev.priceGhs} / seat</span>
                                <Link
                                  href="/taste-atlas"
                                  className="btn alt"
                                  style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
                                >
                                  View Event
                                </Link>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </HorizontalCarousel>
                  </div>
                </section>
              );
            }

            if (cat.slug === "catering") {
              return (
                <section
                  key={cat.slug}
                  id={cat.anchorId}
                  className="band dark-band category-section"
                  style={{ background: "var(--color-rich-chocolate)" }}
                >
                  <div className="wrap">
                    <div className="sh">
                      <div>
                        <EyebrowBadge>Events &amp; Corporate Service</EyebrowBadge>
                        <h2 style={{ marginTop: 8 }}>{cat.name}</h2>
                        <p className="note" style={{ margin: "4px 0 0" }}>
                          {cat.tagline}
                        </p>
                      </div>
                      <Link href="/catering" className="btn champagne">
                        Request a Catering Quote →
                      </Link>
                    </div>

                    <HorizontalCarousel label={cat.name}>
                      {CATERING_PACKAGES.map((pkg) => (
                        <article key={pkg.id} className="card" style={{ scrollSnapAlign: "start" }}>
                          <Link href="/catering" style={{ display: "block" }}>
                            <DishArt
                              kind="catering"
                              hue={30}
                              imageUrl={pkg.imageUrl}
                              alt={pkg.title}
                            />
                          </Link>
                          <div className="cb" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                            <span className="bd">{pkg.subtitle}</span>
                            <h3>{pkg.title}</h3>
                            <p className="cd" style={{ margin: 0 }}>{pkg.description}</p>
                            <div className="cp" style={{ marginTop: "auto", paddingTop: 8, justifyContent: "space-between" }}>
                              <span className="note">{pkg.startingNote}</span>
                              <Link
                                href="/catering"
                                className="btn"
                                style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
                              >
                                Explore Catering
                              </Link>
                            </div>
                          </div>
                        </article>
                      ))}
                    </HorizontalCarousel>
                  </div>
                </section>
              );
            }

            if (cat.slug === "promos-and-specials") {
              return (
                <section
                  key={cat.slug}
                  id={cat.anchorId}
                  className="band dark-band category-section"
                  style={{ background: "var(--color-rich-chocolate)" }}
                >
                  <div className="wrap">
                    <div className="sh">
                      <div>
                        <EyebrowBadge>Limited-Time Offers</EyebrowBadge>
                        <h2 style={{ marginTop: 8 }}>{cat.name}</h2>
                        <p className="note" style={{ margin: "4px 0 0" }}>
                          {cat.tagline}
                        </p>
                      </div>
                      <Link href={cat.href} className="btn champagne">
                        View All →
                      </Link>
                    </div>

                    {renderStandardCategoryCarousel(cat.slug, cat.name)}
                  </div>
                </section>
              );
            }

            return (
              <section
                key={cat.slug}
                id={cat.anchorId}
                className="band category-section"
                style={{
                  background: "var(--color-warm-cream)",
                  borderBottom: "1px solid var(--color-muted-beige)",
                }}
              >
                <div className="wrap">
                  <div className="sh">
                    <div>
                      <h2>{cat.name}</h2>
                      <p className="note" style={{ margin: "4px 0 0" }}>
                        {cat.tagline}
                      </p>
                    </div>
                    <Link href={cat.href} className="btn alt">
                      View All →
                    </Link>
                  </div>

                  {cat.slug === "bulk-meals" && (
                    <div className="boxp hl" style={{ margin: "0 0 14px" }}>
                      <strong>72-Hour Advance Order Notice:</strong> All Bulk Meals (3L, 5L, 5,000g &amp; 10,000g) require at least 72 hours advance notice for fresh preparation.
                    </div>
                  )}

                  {renderStandardCategoryCarousel(cat.slug, cat.name)}
                </div>
              </section>
            );
          })}
        </div>

        {/* Supporting FAQ & Loyalty Section */}
        <div id="faq">{children}</div>
      </main>

      <SiteFooter />
    </>
  );
}

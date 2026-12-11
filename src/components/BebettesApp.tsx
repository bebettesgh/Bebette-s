"use client";

import { useMemo, useState } from "react";
import DailyLunchCustomerView from "@/components/DailyLunchCustomerView";
import type { CatalogProduct, TasteAtlasEventItem } from "@/lib/catalog";
import type { DailyLunchDayData, DailyLunchItemData } from "@/lib/dailyLunch";

interface CartItem {
  skuId: string;
  itemType?: "CATALOG" | "DAILY_LUNCH";
  lunchMenuItemId?: string;
  productName: string;
  skuName: string;
  unitPriceGhs: number;
  quantity: number;
  customNotes?: string;
}

interface OrderRecord {
  reference: string;
  status: string;
  totalGhs: number;
  paymentDeadline?: string;
  trackingEvents?: { status: string; note: string; createdAt?: string }[];
}

const CUSTOM_EXTRAS = [
  { id: "extra-egg", label: "Fried / Boiled Egg", price: 10 },
  { id: "extra-kelewele", label: "Kelewele Side", price: 15 },
  { id: "extra-avocado", label: "Sliced Avocado", price: 15 },
  { id: "extra-sausage", label: "Grilled Sausage", price: 20 },
];

const ORDER_STEPS = [
  { key: "PENDING_PAYMENT", label: "Order Placed" },
  { key: "PAYMENT_SUBMITTED", label: "Payment Sent" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PREPARING", label: "Preparing" },
  { key: "COMPLETED", label: "Delivered" },
];

export default function BebettesApp({
  products,
  initialEvents,
  initialLunchDay,
}: {
  products: CatalogProduct[];
  initialEvents: TasteAtlasEventItem[];
  initialLunchDay: DailyLunchDayData | null;
}) {
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [lunchDay, setLunchDay] = useState<DailyLunchDayData | null>(initialLunchDay);
  const [selectedSkus, setSelectedSkus] = useState<Record<string, string>>({});
  const [customExtras, setCustomExtras] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);

  // Checkout & Payment state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState<"DELIVERY" | "COLLECTION">("DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("MTN Mobile Money");
  const [paymentProof, setPaymentProof] = useState("");
  const [orderMessage, setOrderMessage] = useState("");

  // Tracking state
  const [trackRef, setTrackRef] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [trackError, setTrackError] = useState("");

  // Taste Atlas state
  const [events, setEvents] = useState<TasteAtlasEventItem[]>(initialEvents);
  const [selectedEventId, setSelectedEventId] = useState(initialEvents[0]?.id ?? "");
  const [taName, setTaName] = useState("");
  const [taPhone, setTaPhone] = useState("");
  const [taSeats, setTaSeats] = useState(2);
  const [taNotes, setTaNotes] = useState("");
  const [taTicket, setTaTicket] = useState<string | null>(null);
  const [taError, setTaError] = useState("");

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => map.set(p.categorySlug, p.categoryName));
    return [
      { slug: "all", name: "All Menu" },
      { slug: "daily-lunch-menu", name: "Daily Lunch Menu" },
      ...Array.from(map, ([slug, name]) => ({ slug, name })),
    ];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = activeCat === "all" || p.categorySlug === activeCat;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, activeCat, search]);

  const cartTotal = cart.reduce((sum, item) => sum + item.unitPriceGhs * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  function addToCart(product: CatalogProduct) {
    const chosenSkuId =
      selectedSkus[product.id] || (product.skus.length === 1 ? product.skus[0].id : "");
    const sku = product.skus.find((s) => s.id === chosenSkuId);
    if (!sku) return;

    let unitPrice = sku.priceGhs;
    let customNotes: string | undefined;

    if (product.isCustomBuilder) {
      const extras = CUSTOM_EXTRAS.filter((e) => customExtras.includes(e.id));
      unitPrice += extras.reduce((s, e) => s + e.price, 0);
      customNotes = extras.length > 0 ? extras.map((e) => e.label).join(", ") : "Standard base";
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.skuId === sku.id && i.customNotes === customNotes);
      if (existing) {
        return prev.map((i) =>
          i.skuId === sku.id && i.customNotes === customNotes
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          skuId: sku.id,
          itemType: "CATALOG",
          productName: product.name,
          skuName: sku.name,
          unitPriceGhs: unitPrice,
          quantity: 1,
          customNotes,
        },
      ];
    });
  }

  function addLunchToCart(item: DailyLunchItemData) {
    setCart((prev) => {
      const existing = prev.find((i) => i.lunchMenuItemId === item.id);
      if (existing) {
        if (item.stock !== null && existing.quantity >= item.stock) {
          return prev;
        }
        return prev.map((i) =>
          i.lunchMenuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          skuId: `lunch-${item.id}`,
          itemType: "DAILY_LUNCH",
          lunchMenuItemId: item.id,
          productName: item.name,
          skuName: `Daily Lunch • ${item.category}`,
          unitPriceGhs: item.priceGhs,
          quantity: 1,
        },
      ];
    });
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setOrderMessage("");
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        customerPhone,
        fulfillmentType,
        deliveryAddress,
        items: cart,
        totalGhs: cartTotal,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOrderMessage(data.error || "Could not place order.");
      return;
    }
    setActiveOrder(data.order);
    setTrackedOrder(data.order);
    setTrackRef(data.order.reference);
    setCart([]);
    setOrderMessage(`Order ${data.order.reference} created! Complete payment within 30 minutes.`);

    try {
      const lunchRes = await fetch("/api/daily-lunch");
      if (lunchRes.ok) {
        const lunchData = await lunchRes.json();
        setLunchDay(lunchData.day ?? null);
      }
    } catch {
      // ignore background refresh error
    }
  }

  async function submitPaymentProof(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrder) return;
    const res = await fetch(`/api/orders/${activeOrder.reference}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentMethod,
        paymentProofUrl: paymentProof || "screenshot-reference",
      }),
    });
    const data = await res.json();
    if (res.ok && data.order) {
      setActiveOrder(data.order);
      setTrackedOrder(data.order);
      setOrderMessage("Payment proof submitted! Our kitchen team will verify shortly.");
    }
  }

  async function lookupOrder(e: React.FormEvent) {
    e.preventDefault();
    setTrackError("");
    if (!trackRef.trim()) return;
    const res = await fetch(`/api/orders/${encodeURIComponent(trackRef.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      setTrackError(data.error || "Order not found.");
      setTrackedOrder(null);
      return;
    }
    setTrackedOrder(data.order);
  }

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
        seats: taSeats,
        dietaryNotes: taNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTaError(data.error || "Could not complete booking.");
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
      <div className="top">
        <span>Accra Kitchen • Delivery &amp; Collection • 30-min payment window</span>
        <span>WhatsApp Concierge: +233553446635</span>
      </div>

      <header className="hd">
        <div className="wrap">
          <a
            href="#top"
            className="logo"
            aria-label="Bebette's — the essence of taste"
            style={{
              display: "inline-flex",
              alignItems: "center",
              background: "#fff",
              padding: "4px 10px",
              borderRadius: 12,
            }}
          >
            <img
              src="/logo.png"
              alt="Bebette's — the essence of taste"
              style={{ height: 48, width: "auto", display: "block" }}
            />
          </a>
          <nav className="nav">
            <a href="#menu">Menu</a>
            <a href="#menu" onClick={() => setActiveCat("daily-lunch-menu")}>Daily Lunch Menu</a>
            <a href="#checkout">Checkout</a>
            <a href="#track">Track Order</a>
            <a href="#taste-atlas">Taste Atlas</a>
            <a href="/admin">Admin</a>
          </nav>
          <input
            className="srch"
            type="search"
            placeholder="Search waakye, jollof, shito..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <a href="#checkout" className="ib">
            Cart <span className="ct">{cartCount}</span>
          </a>
        </div>
      </header>

      <main id="top">
        <section className="band hero">
          <div className="wrap hg">
            <div>
              <span className="bd">Accra&apos;s Warm Kitchen &amp; Supper Club</span>
              <h1 style={{ marginTop: 12 }}>
                Fresh Ghanaian meals, bulk trays &amp; Taste Atlas dinners.
              </h1>
              <p>
                Order daily breakfast and lunch, build your own breakfast box, pre-order 72-hour
                party trays, or reserve a seat at our 12-seat Taste Atlas supper club.
              </p>
              <div className="acts">
                <a href="#menu" className="btn alt">
                  Browse Menu
                </a>
                <a href="#taste-atlas" className="btn ghost">
                  Taste Atlas Dinners
                </a>
              </div>
            </div>
            <div className="boxp hl" style={{ margin: 0 }}>
              <h3>Today&apos;s Kitchen Highlights</h3>
              <p className="note">
                • Waakye Special &amp; Build-Your-Own Breakfast
                <br />• Smoky Accra Party Jollof (Chicken or Whole Tilapia)
                <br />• 72-Hour Bulk Party Trays
                <br />• Coastal Ghana Supper Club — 12 seats only
              </p>
            </div>
          </div>

          <div className="wrap qa">
            <a href="#menu" onClick={() => setActiveCat("daily-lunch-menu")}>Daily Lunch Menu</a>
            <a href="#checkout">Pay &amp; Upload Proof</a>
            <a href="#track">Track My Order</a>
            <a href="#taste-atlas">Taste Atlas</a>
          </div>
        </section>

        <section id="menu" className="band">
          <div className="wrap">
            <div className="sh">
              <div>
                <h2>The Menu</h2>
                <p className="note">
                  Select a variant/SKU to see its price and add it to your cart.
                </p>
              </div>
              <div className="chips">
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    className="chip"
                    aria-pressed={activeCat === cat.slug}
                    onClick={() => setActiveCat(cat.slug)}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {activeCat === "daily-lunch-menu" ? (
              <DailyLunchCustomerView
                day={lunchDay}
                globalSearch={search}
                onAddLunchItem={addLunchToCart}
              />
            ) : (
              <>
                {activeCat === "all" && (
                  <div className="boxp hl" style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                    <div>
                      <span className="bd hot">Today&apos;s Category</span>
                      <h3 style={{ marginTop: 4 }}>Daily Lunch Menu</h3>
                      <p className="note" style={{ margin: "2px 0 0" }}>
                        {lunchDay && lunchDay.status === "PUBLISHED" && lunchDay.items.length > 0
                          ? `${lunchDay.items.length} dishes available today (cutoff ${lunchDay.orderCutoff}).`
                          : "No lunch menu published today."}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn alt"
                      onClick={() => setActiveCat("daily-lunch-menu")}
                    >
                      Open Daily Lunch Menu
                    </button>
                  </div>
                )}

                <div className="grid">
                  {filteredProducts.map((product) => {
                    const chosenSkuId =
                      selectedSkus[product.id] ||
                      (product.skus.length === 1 ? product.skus[0].id : "");
                    const chosenSku = product.skus.find((s) => s.id === chosenSkuId);
                    const extrasTotal = product.isCustomBuilder
                      ? CUSTOM_EXTRAS.filter((e) => customExtras.includes(e.id)).reduce(
                          (s, e) => s + e.price,
                          0
                        )
                      : 0;

                    return (
                      <article key={product.id} className="card">
                        <div className="cb">
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            <span className="bd">{product.categoryName}</span>
                            {product.leadTimeHours > 0 && (
                              <span className="bd hot">{product.leadTimeHours}h pre-order</span>
                            )}
                          </div>
                          <h3>{product.name}</h3>
                          <p className="cd">{product.description}</p>

                          {product.skus.length > 1 && (
                            <div className="chips" style={{ marginTop: 6 }}>
                              {product.skus.map((sku) => (
                                <button
                                  key={sku.id}
                                  type="button"
                                  className="chip"
                                  aria-pressed={chosenSkuId === sku.id}
                                  onClick={() =>
                                    setSelectedSkus((prev) => ({ ...prev, [product.id]: sku.id }))
                                  }
                                >
                                  {sku.name}
                                </button>
                              ))}
                            </div>
                          )}

                          {product.isCustomBuilder && (
                            <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
                              <span className="note">Add-ons:</span>
                              {CUSTOM_EXTRAS.map((extra) => (
                                <label key={extra.id} style={{ fontSize: 13, display: "flex", gap: 6 }}>
                                  <input
                                    type="checkbox"
                                    checked={customExtras.includes(extra.id)}
                                    onChange={(e) =>
                                      setCustomExtras((prev) =>
                                        e.target.checked
                                          ? [...prev, extra.id]
                                          : prev.filter((id) => id !== extra.id)
                                      )
                                    }
                                  />
                                  {extra.label} (+GHS {extra.price})
                                </label>
                              ))}
                            </div>
                          )}

                          <div className="cp" style={{ marginTop: 10, justifyContent: "space-between" }}>
                            <span>
                              {chosenSku
                                ? `GHS ${chosenSku.priceGhs + extrasTotal}`
                                : "Select option to see price"}
                            </span>
                            <button
                              type="button"
                              className="btn"
                              disabled={!chosenSku || !product.isAvailable}
                              onClick={() => addToCart(product)}
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>

        <section id="checkout" className="band" style={{ background: "var(--card)" }}>
          <div className="wrap">
            <h2>Your Order &amp; Payment</h2>
            <p className="note">
              Orders get a unique reference and a 30-minute payment window.
            </p>

            {cart.length === 0 && !activeOrder && (
              <div className="boxp">Your cart is empty. Add items from the menu above.</div>
            )}

            {cart.length > 0 && (
              <form onSubmit={placeOrder} className="boxp">
                <h3>Cart ({cartCount} items) — GHS {cartTotal}</h3>
                <ul style={{ paddingLeft: 18 }}>
                  {cart.map((item, idx) => (
                    <li key={`${item.skuId}-${idx}`}>
                      {item.quantity}× {item.productName} ({item.skuName})
                      {item.customNotes ? ` [${item.customNotes}]` : ""} — GHS{" "}
                      {item.unitPriceGhs * item.quantity}
                    </li>
                  ))}
                </ul>

                <div className="f">
                  <label>Full Name</label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ama Mensah"
                  />
                </div>
                <div className="f">
                  <label>Phone / WhatsApp Number</label>
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 024 123 4567"
                  />
                </div>
                <div className="f">
                  <label>Fulfillment</label>
                  <select
                    value={fulfillmentType}
                    onChange={(e) =>
                      setFulfillmentType(e.target.value as "DELIVERY" | "COLLECTION")
                    }
                  >
                    <option value="DELIVERY">Delivery (Accra)</option>
                    <option value="COLLECTION">Kitchen Collection</option>
                  </select>
                </div>
                {fulfillmentType === "DELIVERY" && (
                  <div className="f">
                    <label>Delivery Address</label>
                    <input
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Area, street, landmark"
                    />
                  </div>
                )}
                <button type="submit" className="btn">
                  Place Order (GHS {cartTotal})
                </button>
              </form>
            )}

            {activeOrder && (
              <form onSubmit={submitPaymentProof} className="boxp hl">
                <h3>Payment for Order {activeOrder.reference}</h3>
                <p>
                  Total: <strong>GHS {activeOrder.totalGhs}</strong> • Status:{" "}
                  <span className="bd ok">{activeOrder.status}</span>
                </p>
                <div className="f">
                  <label>Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option>MTN Mobile Money</option>
                    <option>Telecel Cash</option>
                    <option>Bank Transfer</option>
                  </select>
                </div>
                <div className="f">
                  <label>Transaction ID / Payment Screenshot Note</label>
                  <input
                    required
                    value={paymentProof}
                    onChange={(e) => setPaymentProof(e.target.value)}
                    placeholder="Paste MoMo transaction ID or reference"
                  />
                </div>
                <button type="submit" className="btn alt">
                  Submit Payment Proof
                </button>
              </form>
            )}

            {orderMessage && <p className="bd ok">{orderMessage}</p>}
          </div>
        </section>

        <section id="track" className="band">
          <div className="wrap">
            <h2>Track Your Order</h2>
            <form onSubmit={lookupOrder} style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
              <input
                className="srch"
                style={{ marginLeft: 0 }}
                placeholder="Enter order reference (e.g. BEB-1234)"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
              />
              <button type="submit" className="btn">
                Track
              </button>
            </form>
            {trackError && <p className="bd hot" style={{ marginTop: 10 }}>{trackError}</p>}

            {trackedOrder && (
              <div className="boxp" style={{ marginTop: 16 }}>
                <h3>Order {trackedOrder.reference}</h3>
                <div className="steps" style={{ "--n": ORDER_STEPS.length } as React.CSSProperties}>
                  {ORDER_STEPS.map((step, i) => {
                    const currentIdx = ORDER_STEPS.findIndex((s) => s.key === trackedOrder.status);
                    return <i key={step.key} className={i <= Math.max(0, currentIdx) ? "on" : ""} />;
                  })}
                </div>
                <div className="stlab" style={{ "--n": ORDER_STEPS.length } as React.CSSProperties}>
                  {ORDER_STEPS.map((step) => (
                    <span key={step.key}>{step.label}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="taste-atlas" className="band atl">
          <div className="wrap">
            <span className="bd">Taste Atlas powered by Bebette&apos;s</span>
            <h2 style={{ marginTop: 10 }}>Intimate Pop-Up Dinners (8–12 Seats)</h2>
            <p className="note">
              Curated multi-course regional Ghanaian dining experiences. Reserve your seat below.
            </p>

            <div className="evg">
              {events.map((ev) => {
                const seatsLeft = Math.max(0, ev.totalSeats - ev.bookedSeats);
                return (
                  <article key={ev.id} className="evc">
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
                      className="btn alt"
                      onClick={() => setSelectedEventId(ev.id)}
                    >
                      Select Experience
                    </button>
                  </article>
                );
              })}
            </div>

            <form onSubmit={bookTasteAtlas} className="bkbox" style={{ marginTop: 24 }}>
              <h3>Reserve Your Taste Atlas Seat</h3>
              <div className="f">
                <label>Experience</label>
                <select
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
                <label>Full Name</label>
                <input required value={taName} onChange={(e) => setTaName(e.target.value)} />
              </div>
              <div className="f">
                <label>Phone Number</label>
                <input required value={taPhone} onChange={(e) => setTaPhone(e.target.value)} />
              </div>
              <div className="f">
                <label>Number of Seats</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={taSeats}
                  onChange={(e) => setTaSeats(Number(e.target.value))}
                />
              </div>
              <div className="f">
                <label>Dietary / Special Requests</label>
                <textarea
                  rows={2}
                  value={taNotes}
                  onChange={(e) => setTaNotes(e.target.value)}
                  placeholder="Allergies, celebrations, or seating notes"
                />
              </div>
              <button type="submit" className="btn">
                Confirm Reservation
              </button>
              {taError && <p className="bd hot" style={{ marginTop: 10 }}>{taError}</p>}
              {taTicket && (
                <p className="bd ok" style={{ marginTop: 10 }}>
                  Reservation confirmed! Your Taste Atlas ticket reference: {taTicket}
                </p>
              )}
            </form>
          </div>
        </section>
      </main>

      {cartCount > 0 && (
        <div className="cartbar" role="region" aria-label="Cart summary">
          <a href="#checkout">
            <span>View Cart ({cartCount} {cartCount === 1 ? "item" : "items"})</span>
            <span>GHS {cartTotal} →</span>
          </a>
        </div>
      )}
    </>
  );
}

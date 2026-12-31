"use client";

import { useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import QuantityStepper from "@/components/QuantityStepper";
import { getRemainingSkuStock, getSkuCartQuantity } from "@/lib/cartStock";
import {
  DAILY_LUNCH_CATEGORIES,
  DIETARY_TAGS,
  type DailyLunchDayData,
  type DailyLunchItemData,
  getDailyLunchFallbackImage,
  getLunchItemStatus,
  getTodayDateStr,
  isPastOrderCutoff,
} from "@/lib/dailyLunch";

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DailyLunchCustomerView({
  day,
  globalSearch,
  onAddLunchItem,
}: {
  day: DailyLunchDayData | null;
  globalSearch: string;
  onAddLunchItem: (item: DailyLunchItemData, quantity: number) => void;
}) {
  const { items: cartItems } = useCart();
  const [lunchQtys, setLunchQtys] = useState<Record<string, number>>({});
  const [subCategory, setSubCategory] = useState<string>("All");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [localSearch, setLocalSearch] = useState<string>("");

  const todayDate = day?.date || getTodayDateStr();
  const isPublished = Boolean(day && day.status === "PUBLISHED" && day.items.length > 0);
  const pastCutoff = day ? isPastOrderCutoff(day.date, day.orderCutoff) : false;

  const specialItem = useMemo(() => {
    if (!day) return null;
    return day.items.find((i) => i.isSpecial) || null;
  }, [day]);

  const filteredItems = useMemo(() => {
    if (!day) return [];
    const q = (localSearch || globalSearch).trim().toLowerCase();
    const maxPriceNum = maxPrice ? Number(maxPrice) : null;

    return day.items.filter((item) => {
      if (subCategory !== "All" && item.category !== subCategory) return false;
      if (selectedTags.length > 0 && !selectedTags.every((t) => item.tags.includes(t))) {
        return false;
      }
      if (maxPriceNum !== null && Number.isFinite(maxPriceNum) && item.priceGhs > maxPriceNum) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category} ${item.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [day, subCategory, selectedTags, maxPrice, localSearch, globalSearch]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function renderStatusBadge(item: DailyLunchItemData) {
    const status = getLunchItemStatus(item);
    if (status === "sold-out") {
      return <span className="bd hot">Sold out</span>;
    }
    if (status === "low-stock") {
      return <span className="bd">Low stock ({item.stock} left)</span>;
    }
    return <span className="bd ok">Available</span>;
  }

  function renderItemCard(item: DailyLunchItemData, highlight = false) {
    const status = getLunchItemStatus(item);
    const disabled = status === "sold-out" || pastCutoff;
    const skuId = `lunch-${item.id}`;
    const inCartQty = getSkuCartQuantity(cartItems, skuId);
    const remainingStock = getRemainingSkuStock(cartItems, skuId, item.stock) ?? 0;
    const selectedQty =
      remainingStock > 0 ? Math.min(lunchQtys[item.id] ?? 1, remainingStock) : 1;
    const atLimit = !disabled && remainingStock <= 0;

    return (
      <article
        key={item.id}
        className={`card ${highlight ? "hl" : ""}`}
        style={highlight ? { borderColor: "var(--gold)", borderWidth: 2 } : undefined}
      >
        <img
          src={getDailyLunchFallbackImage(item)}
          alt={item.name}
          loading="lazy"
          style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }}
        />
        <div className="cb">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
            <span className="bd">{item.category}</span>
            {item.isSpecial && <span className="bd hot">Special of the day</span>}
            {renderStatusBadge(item)}
          </div>

          <h3>{item.name}</h3>
          <p className="cd">{item.description}</p>

          {item.tags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 2 }}>
              {item.tags.map((tag) => (
                <span key={tag} className="bd off" style={{ fontSize: 12 }}>
                  {tag}
                </span>
              ))}
            </div>
          )}

          {item.allergens.length > 0 && (
            <p className="note" style={{ margin: "2px 0 0" }}>
              Allergens: {item.allergens.join(", ")}
            </p>
          )}

          <div className="cp" style={{ marginTop: 10, justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div>
              <span>GHS {item.priceGhs}</span>
              {inCartQty > 0 && (
                <span className="note" style={{ display: "block", fontSize: 12 }}>
                  {inCartQty} in cart
                </span>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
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
                onClick={() => {
                  onAddLunchItem(item, selectedQty);
                  setLunchQtys((prev) => ({ ...prev, [item.id]: 1 }));
                }}
              >
                {status === "sold-out"
                  ? "Sold out"
                  : pastCutoff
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
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="boxp" style={{ margin: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <span className="bd">Daily Lunch Menu</span>
            <h3 style={{ marginTop: 6 }}>{formatDisplayDate(todayDate)}</h3>
          </div>
          {isPublished && day && (
            <span className={pastCutoff ? "bd hot" : "bd ok"}>
              {pastCutoff
                ? `Lunch ordering closed at ${day.orderCutoff}`
                : `Order cutoff: ${day.orderCutoff} today`}
            </span>
          )}
        </div>
        {isPublished && pastCutoff && (
          <p className="note" style={{ marginTop: 8, color: "var(--redk)", fontWeight: 600 }}>
            Ordering for today&apos;s lunch menu closed at {day?.orderCutoff}. You can still browse today&apos;s dishes.
          </p>
        )}
      </div>

      {!isPublished ? (
        <div className="boxp">
          <strong>No lunch menu published today.</strong>
          <p className="note" style={{ marginTop: 4 }}>
            Check back soon or browse our regular menu categories.
          </p>
        </div>
      ) : (
        <>
          {specialItem && (() => {
            const specialDisabled = getLunchItemStatus(specialItem) === "sold-out" || pastCutoff;
            const specialRemaining =
              getRemainingSkuStock(cartItems, `lunch-${specialItem.id}`, specialItem.stock) ?? 0;
            const specialQty =
              specialRemaining > 0
                ? Math.min(lunchQtys[specialItem.id] ?? 1, specialRemaining)
                : 1;
            const specialAtLimit = !specialDisabled && specialRemaining <= 0;
            return (
              <div className="boxp hl" style={{ margin: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span className="bd hot">Special of the day</span>
                  {renderStatusBadge(specialItem)}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
                  <div style={{ flex: "1 1 260px" }}>
                    <h3>{specialItem.name}</h3>
                    <p className="note" style={{ marginTop: 4 }}>{specialItem.description}</p>
                    {specialItem.allergens.length > 0 && (
                      <p className="note">Allergens: {specialItem.allergens.join(", ")}</p>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <strong>GHS {specialItem.priceGhs}</strong>
                    {!specialDisabled && specialRemaining > 0 && (
                      <QuantityStepper
                        qty={specialQty}
                        min={1}
                        max={specialRemaining}
                        label={specialItem.name}
                        onChange={(nextQty) =>
                          setLunchQtys((prev) => ({ ...prev, [specialItem.id]: nextQty }))
                        }
                      />
                    )}
                    <button
                      type="button"
                      className="btn alt"
                      disabled={specialDisabled || specialAtLimit}
                      onClick={() => {
                        onAddLunchItem(specialItem, specialQty);
                        setLunchQtys((prev) => ({ ...prev, [specialItem.id]: 1 }));
                      }}
                    >
                      {specialAtLimit ? "Max in cart" : "Add Special"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="boxp" style={{ margin: 0, display: "grid", gap: 12 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="search"
                className="srch"
                style={{ marginLeft: 0 }}
                aria-label="Search lunch dishes"
                placeholder="Search today's lunch..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
              <select
                aria-label="Filter by max price"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                style={{ minHeight: 44, padding: "8px 12px", borderRadius: 999, border: "2px solid var(--line)", background: "var(--bg)" }}
              >
                <option value="">Any price</option>
                <option value="40">Under GHS 40</option>
                <option value="90">Under GHS 90</option>
                <option value="140">Under GHS 140</option>
              </select>
            </div>

            <div className="chips" aria-label="Lunch sub-categories">
              {["All", ...DAILY_LUNCH_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="chip"
                  aria-pressed={subCategory === cat}
                  onClick={() => setSubCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="chips" aria-label="Dietary tag filters">
              {DIETARY_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="chip"
                  aria-pressed={selectedTags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="boxp">No lunch dishes match your current filters.</div>
          ) : (
            DAILY_LUNCH_CATEGORIES.map((group) => {
              const groupItems = filteredItems.filter((i) => i.category === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} style={{ display: "grid", gap: 10 }}>
                  <h3>{group}</h3>
                  <div className="grid">
                    {groupItems.map((item) => renderItemCard(item, item.isSpecial))}
                  </div>
                </div>
              );
            })
          )}
        </>
      )}
    </div>
  );
}

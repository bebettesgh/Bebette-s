"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { getRemainingSkuStock, getSkuCartQuantity } from "@/lib/cartStock";
import {
  formatBuilderSelections,
  validateBuilderSelections,
  type BuilderSelections,
} from "@/lib/catalogPricing";
import {
  getCategoryBySlug,
  getProductImageUrl,
  type MarketplaceCategoryMeta,
  type MarketplaceProduct,
} from "@/lib/marketplace";

function isSkuOrderable(sku: { isAvailable: boolean; stock?: number | null }) {
  return sku.isAvailable && (sku.stock === null || sku.stock === undefined || sku.stock > 0);
}

export default function ProductDetailClient({
  product,
  category: categoryProp,
}: {
  product: MarketplaceProduct;
  category?: MarketplaceCategoryMeta | null;
}) {
  const { items: cartItems, addItem } = useCart();
  const category = categoryProp ?? getCategoryBySlug(product.categorySlug);

  const [selectedSkuId, setSelectedSkuId] = useState<string>(
    product.skus.length === 1 && isSkuOrderable(product.skus[0]) ? product.skus[0].id : ""
  );
  const [qty, setQty] = useState(1);
  const [addedBanner, setAddedBanner] = useState("");
  const [addedTone, setAddedTone] = useState<"ok" | "hot">("ok");

  // Custom builder selections: groupName -> optionLabel -> quantity
  const [builderSelections, setBuilderSelections] = useState<BuilderSelections>(() => {
    const init: BuilderSelections = {};
    product.builder?.groups.forEach((g) => {
      const groupSel: Record<string, number> = {};
      const availableOpts = g.options.filter((o) => o.isAvailable !== false);
      if (!g.multi && availableOpts.length > 0 && (g.required || !g.allowQuantities)) {
        groupSel[availableOpts[0].label] = g.minQtyPerOption ?? 1;
      } else if (g.required && availableOpts.length > 0) {
        const needed = Math.max(1, g.minSelections ?? 1);
        for (const opt of availableOpts.slice(0, needed)) {
          groupSel[opt.label] = g.minQtyPerOption ?? 1;
        }
      }
      init[g.name] = groupSel;
    });
    return init;
  });

  const selectedSku = product.skus.find((s) => s.id === selectedSkuId) || null;
  const skuIndex = product.skus.findIndex((s) => s.id === selectedSkuId);
  const inCartSkuQty = selectedSku ? getSkuCartQuantity(cartItems, selectedSku.id) : 0;
  const remainingSkuStock = selectedSku
    ? getRemainingSkuStock(cartItems, selectedSku.id, selectedSku.stock ?? null)
    : null;
  const effectiveQty =
    remainingSkuStock !== null && remainingSkuStock > 0
      ? Math.min(qty, remainingSkuStock)
      : qty;

  const builderValidation = useMemo(() => {
    if (!product.builder) {
      return { valid: true, errors: [] as string[], unitPriceGhs: selectedSku?.priceGhs ?? 0 };
    }
    return validateBuilderSelections(product.builder, builderSelections);
  }, [product.builder, builderSelections, selectedSku]);

  const unitPrice = selectedSku
    ? (product.builder ? builderValidation.unitPriceGhs : selectedSku.priceGhs)
    : null;

  function setSingleOption(groupName: string, label: string, minQty = 1, allowDeselect = false) {
    setBuilderSelections((prev) => {
      const current = prev[groupName] ?? {};
      if (allowDeselect && (current[label] ?? 0) > 0) {
        return { ...prev, [groupName]: {} };
      }
      return { ...prev, [groupName]: { [label]: minQty } };
    });
  }

  function adjustOptionQty(
    groupName: string,
    label: string,
    delta: number,
    rules: {
      multi: boolean;
      allowQuantities?: boolean;
      maxSelections?: number;
      minQtyPerOption?: number;
      maxQtyPerOption?: number;
    }
  ) {
    setBuilderSelections((prev) => {
      const current = { ...(prev[groupName] ?? {}) };
      const curQty = current[label] ?? 0;
      const minQty = rules.minQtyPerOption ?? 1;
      const maxQty = rules.allowQuantities ? (rules.maxQtyPerOption ?? 99) : 1;

      let nextQty = curQty + delta;
      if (curQty === 0 && delta > 0) {
        const distinctSelected = Object.values(current).filter((q) => q > 0).length;
        if (!rules.multi && distinctSelected >= 1) {
          // Single-select replacement
          return { ...prev, [groupName]: { [label]: Math.min(maxQty, minQty) } };
        }
        if (rules.maxSelections !== undefined && distinctSelected >= rules.maxSelections) {
          return prev;
        }
        nextQty = Math.min(maxQty, Math.max(minQty, delta));
      } else if (delta < 0 && nextQty < minQty) {
        nextQty = 0;
      } else {
        nextQty = Math.max(0, Math.min(maxQty, nextQty));
      }

      if (nextQty <= 0) {
        delete current[label];
      } else {
        current[label] = nextQty;
      }
      return { ...prev, [groupName]: current };
    });
  }

  function handleAdd() {
    if (!selectedSku || unitPrice === null || !product.isAvailable || !isSkuOrderable(selectedSku)) return;
    if (product.builder && !builderValidation.valid) return;
    const customNotes = product.builder
      ? formatBuilderSelections(product.builder, builderSelections)
      : undefined;

    const result = addItem({
      skuId: selectedSku.id,
      itemType: "CATALOG",
      productName: product.name,
      skuName: selectedSku.label,
      unitPriceGhs: unitPrice,
      quantity: effectiveQty,
      maxStock: selectedSku.stock ?? null,
      customNotes: customNotes || undefined,
    });
    setAddedTone(result.addedQty > 0 && !result.capped ? "ok" : "hot");
    setAddedBanner(
      result.addedQty > 0 && !result.capped
        ? `Added ${result.addedQty}× ${product.name} (${selectedSku.label}) to your cart.`
        : result.message
    );
    if (result.remainingAfter !== null) {
      setQty(Math.max(1, Math.min(effectiveQty, Math.max(1, result.remainingAfter))));
    }
  }

  return (
    <>
      <SiteHeader />

      <main className="band">
        <div className="wrap">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <Link href="/#categories" className="note">Categories</Link>
            <span className="note">/</span>
            {category && (
              <>
                <Link href={category.href} className="note">{category.name}</Link>
                <span className="note">/</span>
              </>
            )}
            <span className="note">{product.name}</span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
              gap: 28,
              alignItems: "start",
            }}
          >
            <div style={{ borderRadius: 18, overflow: "hidden", border: "1px solid var(--line)" }}>
              <DishArt
                kind={product.artKind}
                hue={product.hue}
                variant={skuIndex >= 0 ? skuIndex % 3 : 0}
                imageUrl={selectedSku?.imageUrl || getProductImageUrl(product)}
                alt={product.name}
              />
            </div>

            <div className="boxp" style={{ margin: 0 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                {category && <span className="bd">{category.name}</span>}
                {product.leadTimeHours && <span className="bd hot">{product.leadTimeHours}h advance order</span>}
                {product.promoBadge && <span className="bd hot">{product.promoBadge}</span>}
                {product.freshnessNote && <span className="bd ok">{product.freshnessNote}</span>}
              </div>

              <h1>{product.name}</h1>
              <p className="note" style={{ fontSize: 16, marginTop: 8 }}>{product.description}</p>

              {product.skus.length > 1 && (
                <div className="f">
                  <label>Select Option (required to view price)</label>
                  <div className="chips">
                    {product.skus.map((sku) => {
                      const orderable = isSkuOrderable(sku);
                      return (
                        <button
                          key={sku.id}
                          type="button"
                          className="chip"
                          aria-pressed={selectedSkuId === sku.id}
                          disabled={!orderable}
                          onClick={() => {
                            setSelectedSkuId(sku.id);
                            setQty(1);
                          }}
                        >
                          {sku.label} — GHS {sku.priceGhs}
                          {!orderable ? " (Sold out)" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {product.builder && (
                <div style={{ marginTop: 16, display: "grid", gap: 14 }}>
                  <p className="note" style={{ margin: 0 }}>
                    Base: <strong>{product.builder.baseLabel}</strong> (GHS {product.builder.basePriceGhs})
                  </p>
                  {product.builder.groups.map((group) => {
                    const groupSel = builderSelections[group.name] ?? {};
                    const selectedCount = Object.values(groupSel).filter((q) => q > 0).length;
                    const rulesParts: string[] = [];
                    if (group.required) rulesParts.push("Required");
                    if (group.multi) {
                      rulesParts.push(
                        group.maxSelections ? `Up to ${group.maxSelections} options` : "Multiple options"
                      );
                    } else {
                      rulesParts.push("Choose 1");
                    }
                    if (group.allowQuantities) {
                      rulesParts.push(
                        group.maxQtyPerOption
                          ? `Max ${group.maxQtyPerOption} portions each`
                          : "Portions allowed"
                      );
                    }

                    return (
                      <div key={group.name}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                          <strong>{group.name}</strong>
                          <span className="note" style={{ fontSize: 12 }}>
                            {rulesParts.join(" · ")}
                          </span>
                        </div>
                        <div className="chips" style={{ gap: 8 }}>
                          {group.options.map((opt) => {
                            const optQty = groupSel[opt.label] ?? 0;
                            const isUnavailable = opt.isAvailable === false;

                            if (!group.multi && !group.allowQuantities) {
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  className="chip"
                                  aria-pressed={optQty > 0}
                                  disabled={isUnavailable}
                                  onClick={() =>
                                    setSingleOption(
                                      group.name,
                                      opt.label,
                                      group.minQtyPerOption ?? 1,
                                      !group.required
                                    )
                                  }
                                >
                                  {opt.label} (+GHS {opt.priceGhs})
                                  {isUnavailable ? " (Unavailable)" : ""}
                                </button>
                              );
                            }

                            const atSelectionLimit =
                              optQty === 0 &&
                              group.multi &&
                              group.maxSelections !== undefined &&
                              selectedCount >= group.maxSelections;
                            const maxPerOpt =
                              group.allowQuantities && opt.priceGhs > 0
                                ? (group.maxQtyPerOption ?? 99)
                                : 1;
                            const showSteppers = Boolean(group.allowQuantities) && opt.priceGhs > 0;

                            return (
                              <div
                                key={opt.label}
                                className="chip"
                                aria-pressed={optQty > 0}
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 8,
                                  padding: "6px 10px",
                                  opacity: isUnavailable ? 0.5 : 1,
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={isUnavailable || (optQty === 0 && atSelectionLimit)}
                                  onClick={() =>
                                    adjustOptionQty(
                                      group.name,
                                      opt.label,
                                      optQty > 0 ? (showSteppers ? 1 : -optQty) : 1,
                                      group
                                    )
                                  }
                                  style={{
                                    background: "none",
                                    border: "none",
                                    padding: 0,
                                    color: "inherit",
                                    font: "inherit",
                                    cursor: isUnavailable ? "not-allowed" : "pointer",
                                    textAlign: "left",
                                  }}
                                >
                                  {opt.label} (+GHS {opt.priceGhs})
                                  {isUnavailable ? " (Unavailable)" : ""}
                                </button>

                                {showSteppers ? (
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <button
                                      type="button"
                                      aria-label={`Decrease ${opt.label}`}
                                      disabled={isUnavailable || optQty <= 0}
                                      onClick={() => adjustOptionQty(group.name, opt.label, -1, group)}
                                      style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: "50%",
                                        border: "1px solid currentColor",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: optQty > 0 ? "pointer" : "default",
                                        lineHeight: 1,
                                      }}
                                    >
                                      −
                                    </button>
                                    <strong style={{ minWidth: 16, textAlign: "center" }}>{optQty}</strong>
                                    <button
                                      type="button"
                                      aria-label={`Increase ${opt.label}`}
                                      disabled={isUnavailable || atSelectionLimit || optQty >= maxPerOpt}
                                      onClick={() => adjustOptionQty(group.name, opt.label, 1, group)}
                                      style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: "50%",
                                        border: "1px solid currentColor",
                                        background: "transparent",
                                        color: "inherit",
                                        cursor: !isUnavailable && !atSelectionLimit && optQty < maxPerOpt ? "pointer" : "default",
                                        lineHeight: 1,
                                      }}
                                    >
                                      +
                                    </button>
                                  </span>
                                ) : (
                                  optQty > 0 && <strong>✓</strong>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {!builderValidation.valid && (
                    <p className="bd hot" style={{ margin: 0 }}>
                      {builderValidation.errors[0]}
                    </p>
                  )}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 14,
                  marginTop: 20,
                  paddingTop: 14,
                  borderTop: "1px solid var(--line)",
                }}
              >
                <div>
                  <span className="note" style={{ display: "block" }}>Price</span>
                  <strong style={{ fontSize: 24 }}>
                    {unitPrice !== null ? `GHS ${unitPrice * effectiveQty}` : "Select an option above"}
                  </strong>
                  {inCartSkuQty > 0 && selectedSku && (
                    <span className="note" style={{ display: "block", fontSize: 12, marginTop: 2 }}>
                      {inCartSkuQty} in cart
                      {remainingSkuStock !== null ? ` · ${remainingSkuStock} more available` : ""}
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    className="chip"
                    aria-label="Decrease quantity"
                    disabled={effectiveQty <= 1}
                    onClick={() => setQty((q) => Math.max(1, Math.min(q, effectiveQty) - 1))}
                  >
                    −
                  </button>
                  <strong>{effectiveQty}</strong>
                  <button
                    type="button"
                    className="chip"
                    aria-label="Increase quantity"
                    disabled={remainingSkuStock !== null && effectiveQty >= remainingSkuStock}
                    onClick={() =>
                      setQty((q) => {
                        const base = Math.min(q, remainingSkuStock ?? q);
                        return remainingSkuStock !== null
                          ? Math.min(Math.max(1, remainingSkuStock), base + 1)
                          : base + 1;
                      })
                    }
                  >
                    +
                  </button>

                  <button
                    type="button"
                    className="btn"
                    disabled={
                      !selectedSku ||
                      !product.isAvailable ||
                      !isSkuOrderable(selectedSku) ||
                      remainingSkuStock === 0 ||
                      (Boolean(product.builder) && !builderValidation.valid)
                    }
                    onClick={handleAdd}
                  >
                    {!product.isAvailable || (selectedSku && !isSkuOrderable(selectedSku))
                      ? "Unavailable"
                      : remainingSkuStock === 0
                        ? "Max in Cart"
                        : "Add to Cart"}
                  </button>
                </div>
              </div>

              {addedBanner && (
                <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <span className={`bd ${addedTone}`}>{addedBanner}</span>
                  <Link href="/checkout" className="btn alt">
                    Proceed to Checkout →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

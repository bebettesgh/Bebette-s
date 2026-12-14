"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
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
  const { addItem } = useCart();
  const category = categoryProp ?? getCategoryBySlug(product.categorySlug);

  const [selectedSkuId, setSelectedSkuId] = useState<string>(
    product.skus.length === 1 && isSkuOrderable(product.skus[0]) ? product.skus[0].id : ""
  );
  const [qty, setQty] = useState(1);
  const [addedBanner, setAddedBanner] = useState("");

  // Custom builder selections
  const [singleChoices, setSingleChoices] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    product.builder?.groups.forEach((g) => {
      if (!g.multi && g.options.length > 0) init[g.name] = 0;
    });
    return init;
  });
  const [multiChoices, setMultiChoices] = useState<Record<string, number[]>>({});

  const selectedSku = product.skus.find((s) => s.id === selectedSkuId) || null;
  const skuIndex = product.skus.findIndex((s) => s.id === selectedSkuId);

  const builderExtrasPrice = useMemo(() => {
    if (!product.builder) return 0;
    let total = 0;
    for (const group of product.builder.groups) {
      if (!group.multi) {
        const idx = singleChoices[group.name] ?? 0;
        total += group.options[idx]?.priceGhs ?? 0;
      } else {
        const indices = multiChoices[group.name] ?? [];
        indices.forEach((idx) => {
          total += group.options[idx]?.priceGhs ?? 0;
        });
      }
    }
    return total;
  }, [product.builder, singleChoices, multiChoices]);

  const unitPrice = selectedSku
    ? (product.builder ? product.builder.basePriceGhs + builderExtrasPrice : selectedSku.priceGhs)
    : null;

  function toggleMulti(groupName: string, idx: number) {
    setMultiChoices((prev) => {
      const current = prev[groupName] ?? [];
      const exists = current.includes(idx);
      return {
        ...prev,
        [groupName]: exists ? current.filter((i) => i !== idx) : [...current, idx],
      };
    });
  }

  function handleAdd() {
    if (!selectedSku || unitPrice === null || !product.isAvailable || !isSkuOrderable(selectedSku)) return;
    let customNotes: string | undefined;
    if (product.builder) {
      const parts: string[] = [];
      for (const group of product.builder.groups) {
        if (!group.multi) {
          const opt = group.options[singleChoices[group.name] ?? 0];
          if (opt) parts.push(`${group.name}: ${opt.label}`);
        } else {
          const labels = (multiChoices[group.name] ?? [])
            .map((i) => group.options[i]?.label)
            .filter(Boolean);
          if (labels.length > 0) parts.push(`${group.name}: ${labels.join(", ")}`);
        }
      }
      customNotes = parts.join(" | ");
    }

    addItem({
      skuId: selectedSku.id,
      itemType: "CATALOG",
      productName: product.name,
      skuName: selectedSku.label,
      unitPriceGhs: unitPrice,
      quantity: qty,
      maxStock: selectedSku.stock ?? null,
      customNotes,
    });
    setAddedBanner(`Added ${qty}× ${product.name} (${selectedSku.label}) to your cart.`);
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
                  {product.builder.groups.map((group) => (
                    <div key={group.name}>
                      <strong style={{ display: "block", marginBottom: 6 }}>{group.name}</strong>
                      <div className="chips">
                        {group.options.map((opt, idx) => {
                          const pressed = group.multi
                            ? (multiChoices[group.name] ?? []).includes(idx)
                            : (singleChoices[group.name] ?? 0) === idx;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              className="chip"
                              aria-pressed={pressed}
                              onClick={() =>
                                group.multi
                                  ? toggleMulti(group.name, idx)
                                  : setSingleChoices((p) => ({ ...p, [group.name]: idx }))
                              }
                            >
                              {opt.label} (+GHS {opt.priceGhs})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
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
                    {unitPrice !== null ? `GHS ${unitPrice * qty}` : "Select an option above"}
                  </strong>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    className="chip"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                  >
                    −
                  </button>
                  <strong>{qty}</strong>
                  <button
                    type="button"
                    className="chip"
                    aria-label="Increase quantity"
                    onClick={() =>
                      setQty((q) =>
                        selectedSku?.stock !== null && selectedSku?.stock !== undefined
                          ? Math.min(selectedSku.stock, q + 1)
                          : q + 1
                      )
                    }
                  >
                    +
                  </button>

                  <button
                    type="button"
                    className="btn"
                    disabled={!selectedSku || !product.isAvailable || !isSkuOrderable(selectedSku)}
                    onClick={handleAdd}
                  >
                    {!product.isAvailable || (selectedSku && !isSkuOrderable(selectedSku))
                      ? "Unavailable"
                      : "Add to Cart"}
                  </button>
                </div>
              </div>

              {addedBanner && (
                <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <span className="bd ok">{addedBanner}</span>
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

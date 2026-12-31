"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import QuantityStepper from "@/components/QuantityStepper";
import { getRemainingSkuStock, getSkuCartQuantity } from "@/lib/cartStock";
import { getProductImageUrl, type MarketplaceProduct } from "@/lib/marketplace";

function isSkuOrderable(sku: { isAvailable: boolean; stock?: number | null }) {
  return sku.isAvailable && (sku.stock === null || sku.stock === undefined || sku.stock > 0);
}

export default function ProductCard({ product }: { product: MarketplaceProduct }) {
  const { items: cartItems, addItem } = useCart();
  const [qty, setQty] = useState(1);

  const isSingleSku = product.skus.length === 1 && !product.builder;
  const singleSku = isSingleSku ? product.skus[0] : null;
  const uniquePrices = new Set(product.skus.map((s) => s.priceGhs));
  const hasMultiplePrices = product.skus.length > 1 && uniquePrices.size > 1;
  const anyOrderable = product.isAvailable && product.skus.some(isSkuOrderable);
  const singleOrderable = Boolean(singleSku && product.isAvailable && isSkuOrderable(singleSku));
  const inCartQty = singleSku ? getSkuCartQuantity(cartItems, singleSku.id) : 0;
  const remainingStock = singleSku
    ? getRemainingSkuStock(cartItems, singleSku.id, singleSku.stock ?? null)
    : null;
  const effectiveQty =
    remainingStock !== null && remainingStock > 0 ? Math.min(qty, remainingStock) : qty;
  const atLimit = singleOrderable && remainingStock === 0;

  const statusBadge = !anyOrderable ? (
    <span className="bd hot">Sold out</span>
  ) : product.promoBadge ? (
    <span className="bd hot">{product.promoBadge}</span>
  ) : product.leadTimeHours ? (
    <span className="bd hot">{product.leadTimeHours}h notice</span>
  ) : product.freshnessNote ? (
    <span className="bd ok">{product.freshnessNote}</span>
  ) : (
    <span className="bd ok">Available</span>
  );

  return (
    <article className="card" style={{ scrollSnapAlign: "start" }}>
      <Link href={`/products/${product.slug}`} aria-label={product.name} style={{ display: "block" }}>
        <DishArt
          kind={product.artKind}
          hue={product.hue}
          imageUrl={singleSku?.imageUrl || getProductImageUrl(product)}
          alt={product.name}
        />
      </Link>

      <div className="cb" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
          {statusBadge}
          {product.isBestSeller && <span className="bd">Best Seller</span>}
        </div>

        <Link
          href={`/products/${product.slug}`}
          style={{ textDecoration: "none", color: "var(--ink)" }}
        >
          <h3>{product.name}</h3>
        </Link>

        <p className="cd" style={{ margin: 0 }}>
          {product.description}
        </p>

        <div
          className="cp"
          style={{
            marginTop: "auto",
            paddingTop: 8,
            justifyContent: "space-between",
          }}
        >
          <div>
            {singleSku ? (
              <div>
                <span>
                  {product.promoWasGhs && (
                    <s style={{ marginRight: 6, color: "var(--mute)", fontWeight: 400 }}>
                      GHS {product.promoWasGhs}
                    </s>
                  )}
                  GHS {singleSku.priceGhs}
                </span>
                {inCartQty > 0 && (
                  <span className="note" style={{ display: "block", fontSize: 12 }}>
                    {inCartQty} in cart
                  </span>
                )}
              </div>
            ) : hasMultiplePrices || product.builder ? (
              <span className="note" style={{ fontWeight: 700, color: "var(--redk)" }}>
                Select Option
              </span>
            ) : (
              <span>GHS {product.skus[0]?.priceGhs ?? 0}</span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {singleOrderable && singleSku ? (
              <>
                {!atLimit && (
                  <QuantityStepper
                    qty={effectiveQty}
                    min={1}
                    max={remainingStock}
                    label={product.name}
                    onChange={setQty}
                  />
                )}
                <button
                  type="button"
                  className="btn"
                  disabled={atLimit}
                  style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
                  onClick={() => {
                    addItem({
                      skuId: singleSku.id,
                      itemType: "CATALOG",
                      productName: product.name,
                      skuName: singleSku.label,
                      unitPriceGhs: singleSku.priceGhs,
                      quantity: effectiveQty,
                      maxStock: singleSku.stock ?? null,
                    });
                    setQty(1);
                  }}
                >
                  {atLimit ? "Max in cart" : "Add"}
                </button>
              </>
            ) : !anyOrderable ? (
              <Link
                href={`/products/${product.slug}`}
                className="chip"
                style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
              >
                Unavailable
              </Link>
            ) : (
              <Link
                href={`/products/${product.slug}`}
                className="btn"
                style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
              >
                Select Option
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

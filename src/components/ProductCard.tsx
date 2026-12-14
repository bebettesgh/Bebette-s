"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import { getProductImageUrl, type MarketplaceProduct } from "@/lib/marketplace";

function isSkuOrderable(sku: { isAvailable: boolean; stock?: number | null }) {
  return sku.isAvailable && (sku.stock === null || sku.stock === undefined || sku.stock > 0);
}

export default function ProductCard({ product }: { product: MarketplaceProduct }) {
  const { addItem } = useCart();

  const isSingleSku = product.skus.length === 1 && !product.builder;
  const singleSku = isSingleSku ? product.skus[0] : null;
  const uniquePrices = new Set(product.skus.map((s) => s.priceGhs));
  const hasMultiplePrices = product.skus.length > 1 && uniquePrices.size > 1;
  const anyOrderable = product.isAvailable && product.skus.some(isSkuOrderable);
  const singleOrderable = Boolean(singleSku && product.isAvailable && isSkuOrderable(singleSku));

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
              <span>
                {product.promoWasGhs && (
                  <s style={{ marginRight: 6, color: "var(--mute)", fontWeight: 400 }}>
                    GHS {product.promoWasGhs}
                  </s>
                )}
                GHS {singleSku.priceGhs}
              </span>
            ) : hasMultiplePrices || product.builder ? (
              <span className="note" style={{ fontWeight: 700, color: "var(--redk)" }}>
                Select Option
              </span>
            ) : (
              <span>GHS {product.skus[0]?.priceGhs ?? 0}</span>
            )}
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            {singleOrderable && singleSku ? (
              <button
                type="button"
                className="btn"
                style={{ minHeight: 38, padding: "6px 14px", fontSize: 14 }}
                onClick={() =>
                  addItem({
                    skuId: singleSku.id,
                    itemType: "CATALOG",
                    productName: product.name,
                    skuName: singleSku.label,
                    unitPriceGhs: singleSku.priceGhs,
                    maxStock: singleSku.stock ?? null,
                  })
                }
              >
                Add
              </button>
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

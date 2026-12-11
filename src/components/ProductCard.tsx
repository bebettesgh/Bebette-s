"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import { DishArt } from "@/components/DishArt";
import { getProductImageUrl, type MarketplaceProduct } from "@/lib/marketplace";

export default function ProductCard({ product }: { product: MarketplaceProduct }) {
  const { addItem } = useCart();

  const isSingleSku = product.skus.length === 1 && !product.builder;
  const singleSku = isSingleSku ? product.skus[0] : null;
  const uniquePrices = new Set(product.skus.map((s) => s.priceGhs));
  const hasMultiplePrices = product.skus.length > 1 && uniquePrices.size > 1;

  const statusBadge = !product.isAvailable ? (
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
          imageUrl={getProductImageUrl(product)}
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
            {singleSku && product.isAvailable ? (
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
                  })
                }
              >
                Add
              </button>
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

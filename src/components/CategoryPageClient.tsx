"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import DailyLunchCustomerView from "@/components/DailyLunchCustomerView";
import ProductCard from "@/components/ProductCard";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import type { DailyLunchDayData, DailyLunchItemData } from "@/lib/dailyLunch";
import type { MarketplaceCategoryMeta, MarketplaceProduct } from "@/lib/marketplace";

export default function CategoryPageClient({
  category,
  products,
  lunchDay,
}: {
  category: MarketplaceCategoryMeta;
  products: MarketplaceProduct[];
  lunchDay: DailyLunchDayData | null;
}) {
  const { addItem } = useCart();

  function handleAddLunch(item: DailyLunchItemData, quantity = 1) {
    addItem({
      skuId: `lunch-${item.id}`,
      itemType: "DAILY_LUNCH",
      lunchMenuItemId: item.id,
      productName: item.name,
      skuName: `Today's Lunch • ${item.category}`,
      unitPriceGhs: item.priceGhs,
      quantity,
      maxStock: item.stock,
    });
  }

  return (
    <>
      <SiteHeader />

      <main className="band">
        <div className="wrap">
          <Link href="/#categories" className="note" style={{ display: "inline-block", marginBottom: 10 }}>
            ← Back to all categories
          </Link>

          <div className="sh">
            <div>
              <h1>{category.name}</h1>
              <p className="note" style={{ marginTop: 6 }}>{category.tagline}</p>
            </div>
            {category.highlightNote && <span className="bd">{category.highlightNote}</span>}
          </div>

          {category.slug === "bulk-meals" && (
            <div className="boxp hl">
              <strong>72-Hour Advance Order Notice:</strong> Please place Bulk Meal orders at least 72 hours ahead of your event or pickup time.
            </div>
          )}

          {category.slug === "todays-lunch-menu" ? (
            <DailyLunchCustomerView
              day={lunchDay}
              globalSearch=""
              onAddLunchItem={handleAddLunch}
            />
          ) : (
            <div className="grid" style={{ marginTop: 18 }}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

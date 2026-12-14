import { notFound, redirect } from "next/navigation";
import CategoryPageClient from "@/components/CategoryPageClient";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { type DailyLunchDayData, getTodayDateStr } from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";
import { loadStorefrontCategoryBySlug } from "@/lib/storefrontCatalog";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (slug === "taste-atlas-powered-by-bebettes") {
    redirect("/taste-atlas");
  }
  if (slug === "catering") {
    redirect("/catering");
  }

  const { dbAvailable, category, products } = await loadStorefrontCategoryBySlug(slug);
  if (!dbAvailable) {
    return (
      <>
        <SiteHeader />
        <main className="band">
          <div className="wrap">
            <div className="boxp hl">
              <h1>Menu Temporarily Unavailable</h1>
              <p className="note">
                We could not reach our live menu database right now. Please refresh in a moment or message us on WhatsApp.
              </p>
            </div>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }
  if (!category) {
    notFound();
  }

  let lunchDay: DailyLunchDayData | null = null;
  if (category.slug === "todays-lunch-menu") {
    try {
      const dbDay = await prisma.lunchMenuDay.findUnique({
        where: { date: getTodayDateStr() },
        include: {
          items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        },
      });
      if (dbDay && dbDay.status === "PUBLISHED") {
        lunchDay = {
          id: dbDay.id,
          date: dbDay.date,
          status: dbDay.status,
          orderCutoff: dbDay.orderCutoff,
          items: dbDay.items.map((item) => ({
            id: item.id,
            menuDayId: item.menuDayId,
            name: item.name,
            description: item.description,
            category: item.category,
            priceGhs: item.priceGhs,
            imageUrl: item.imageUrl,
            tags: item.tags,
            allergens: item.allergens,
            stock: item.stock,
            isAvailable: item.isAvailable,
            isSpecial: item.isSpecial,
            sortOrder: item.sortOrder,
          })),
        };
      }
    } catch {
      lunchDay = null;
    }
  }

  return <CategoryPageClient category={category} products={products} lunchDay={lunchDay} />;
}

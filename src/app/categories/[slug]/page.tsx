import { notFound, redirect } from "next/navigation";
import CategoryPageClient from "@/components/CategoryPageClient";
import { type DailyLunchDayData, getTodayDateStr } from "@/lib/dailyLunch";
import { getCategoryBySlug, getProductsByCategory } from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";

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

  const category = getCategoryBySlug(slug);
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

  const products = getProductsByCategory(category.slug);
  return <CategoryPageClient category={category} products={products} lunchDay={lunchDay} />;
}

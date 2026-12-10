import BebettesApp from "@/components/BebettesApp";
import Phase3Extras from "@/components/Phase3Extras";
import { INITIAL_EVENTS, INITIAL_PRODUCTS, type CatalogProduct, type TasteAtlasEventItem } from "@/lib/catalog";
import { type DailyLunchDayData, getTodayDateStr } from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function loadData(): Promise<{
  products: CatalogProduct[];
  events: TasteAtlasEventItem[];
  lunchDay: DailyLunchDayData | null;
}> {
  try {
    const todayStr = getTodayDateStr();
    const [dbProducts, dbEvents, dbLunchDay] = await Promise.all([
      prisma.product.findMany({
        include: { category: true, skus: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.tasteAtlasEvent.findMany({
        orderBy: { eventDate: "asc" },
      }),
      prisma.lunchMenuDay.findUnique({
        where: { date: todayStr },
        include: {
          items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        },
      }),
    ]);

    const products: CatalogProduct[] =
      dbProducts.length > 0
        ? dbProducts.map((p) => ({
            id: p.id,
            slug: p.slug,
            name: p.name,
            description: p.description,
            categorySlug: p.category.slug,
            categoryName: p.category.name,
            isAvailable: p.isAvailable,
            isCustomBuilder: p.isCustomBuilder,
            leadTimeHours: p.leadTimeHours,
            skus: p.skus.map((s) => ({
              id: s.id,
              name: s.name,
              priceGhs: s.priceGhs,
              isAvailable: s.isAvailable,
            })),
          }))
        : INITIAL_PRODUCTS;

    const events: TasteAtlasEventItem[] =
      dbEvents.length > 0
        ? dbEvents.map((e) => ({
            id: e.id,
            slug: e.slug,
            title: e.title,
            theme: e.theme,
            eventDate: e.eventDate.toISOString(),
            totalSeats: e.totalSeats,
            bookedSeats: e.bookedSeats,
            priceGhs: e.priceGhs,
            description: e.description,
          }))
        : INITIAL_EVENTS;

    const lunchDay: DailyLunchDayData | null =
      dbLunchDay && dbLunchDay.status === "PUBLISHED"
        ? {
            id: dbLunchDay.id,
            date: dbLunchDay.date,
            status: dbLunchDay.status,
            orderCutoff: dbLunchDay.orderCutoff,
            items: dbLunchDay.items.map((item) => ({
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
          }
        : null;

    return { products, events, lunchDay };
  } catch {
    return { products: INITIAL_PRODUCTS, events: INITIAL_EVENTS, lunchDay: null };
  }
}

export default async function HomePage() {
  const { products, events, lunchDay } = await loadData();
  return (
    <>
      <BebettesApp products={products} initialEvents={events} initialLunchDay={lunchDay} />
      <Phase3Extras />
    </>
  );
}

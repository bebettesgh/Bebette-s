import LandingMarketplace from "@/components/LandingMarketplace";
import Phase3Extras from "@/components/Phase3Extras";
import { INITIAL_EVENTS, type TasteAtlasEventItem } from "@/lib/catalog";
import { type DailyLunchDayData, getTodayDateStr } from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";
import { loadStorefrontCatalog } from "@/lib/storefrontCatalog";

export const dynamic = "force-dynamic";

async function loadData(): Promise<{
  events: TasteAtlasEventItem[];
  lunchDay: DailyLunchDayData | null;
}> {
  try {
    const todayStr = getTodayDateStr();
    const [dbEvents, dbLunchDay] = await Promise.all([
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

    return { events, lunchDay };
  } catch {
    return { events: INITIAL_EVENTS, lunchDay: null };
  }
}

export default async function HomePage() {
  const [{ events, lunchDay }, catalog] = await Promise.all([
    loadData(),
    loadStorefrontCatalog(),
  ]);
  return (
    <LandingMarketplace
      initialCategories={catalog.categories}
      initialProducts={catalog.products}
      catalogUnavailable={!catalog.dbAvailable}
      initialEvents={events}
      initialLunchDay={lunchDay}
    >
      <Phase3Extras />
    </LandingMarketplace>
  );
}

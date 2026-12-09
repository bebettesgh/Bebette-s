import BebettesApp from "@/components/BebettesApp";
import Phase3Extras from "@/components/Phase3Extras";
import { INITIAL_EVENTS, INITIAL_PRODUCTS, type CatalogProduct, type TasteAtlasEventItem } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function loadData(): Promise<{
  products: CatalogProduct[];
  events: TasteAtlasEventItem[];
}> {
  try {
    const [dbProducts, dbEvents] = await Promise.all([
      prisma.product.findMany({
        include: { category: true, skus: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.tasteAtlasEvent.findMany({
        orderBy: { eventDate: "asc" },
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

    return { products, events };
  } catch {
    return { products: INITIAL_PRODUCTS, events: INITIAL_EVENTS };
  }
}

export default async function HomePage() {
  const { products, events } = await loadData();
  return (
    <>
      <BebettesApp products={products} initialEvents={events} />
      <Phase3Extras />
    </>
  );
}

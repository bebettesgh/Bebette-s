import TasteAtlasPageClient from "@/components/TasteAtlasPageClient";
import { INITIAL_EVENTS, type TasteAtlasEventItem } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function TasteAtlasPage() {
  let events: TasteAtlasEventItem[] = INITIAL_EVENTS;
  try {
    const dbEvents = await prisma.tasteAtlasEvent.findMany({
      orderBy: { eventDate: "asc" },
    });
    if (dbEvents.length > 0) {
      events = dbEvents.map((e) => ({
        id: e.id,
        slug: e.slug,
        title: e.title,
        theme: e.theme,
        eventDate: e.eventDate.toISOString(),
        totalSeats: e.totalSeats,
        bookedSeats: e.bookedSeats,
        priceGhs: e.priceGhs,
        description: e.description,
      }));
    }
  } catch {
    events = INITIAL_EVENTS;
  }

  return <TasteAtlasPageClient initialEvents={events} />;
}

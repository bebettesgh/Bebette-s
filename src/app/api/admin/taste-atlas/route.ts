import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const [events, reservations] = await Promise.all([
      prisma.tasteAtlasEvent.findMany({
        orderBy: { eventDate: "asc" },
      }),
      prisma.reservation.findMany({
        include: { event: { select: { title: true, eventDate: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);
    return NextResponse.json({ events, reservations });
  } catch {
    return NextResponse.json({ error: "Could not load Taste Atlas data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const theme = typeof body.theme === "string" ? body.theme.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const eventDate = typeof body.eventDate === "string" ? new Date(body.eventDate) : null;
    const totalSeats = Math.max(1, Math.round(Number(body.totalSeats) || 12));
    const priceGhs = Math.max(0, Math.round(Number(body.priceGhs) || 0));
    const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : title);

    if (!title || !theme || !description || !eventDate || Number.isNaN(eventDate.getTime()) || !slug) {
      return NextResponse.json(
        { error: "Title, theme, description, and valid event date are required." },
        { status: 400 }
      );
    }

    const event = await prisma.tasteAtlasEvent.create({
      data: { slug, title, theme, description, eventDate, totalSeats, priceGhs },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "TASTE_ATLAS_EVENT_CREATED",
      entityType: "TasteAtlasEvent",
      entityId: event.id,
      entityName: event.title,
      newValue: `seats=${totalSeats}, priceGhs=${priceGhs}`,
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: string }).code : "";
    if (code === "P2002") {
      return NextResponse.json({ error: "An event with that slug already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create Taste Atlas event." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    if (typeof body.reservationId === "string" && body.reservationId.trim()) {
      const status = typeof body.status === "string" ? body.status.trim().toUpperCase() : "";
      if (!["CONFIRMED", "CANCELLED"].includes(status)) {
        return NextResponse.json({ error: "Invalid reservation status." }, { status: 400 });
      }
      const txResult = await prisma.$transaction(async (tx) => {
        const existing = await tx.reservation.findUnique({
          where: { id: body.reservationId.trim() },
        });
        if (!existing) {
          return { error: "Reservation not found.", status: 404 as const };
        }
        if (existing.status === status) {
          return { reservation: existing, changed: false as const, previousStatus: existing.status };
        }

        const claimed = await tx.reservation.updateMany({
          where: { id: existing.id, status: existing.status },
          data: { status },
        });
        if (claimed.count !== 1) {
          return {
            error: "Reservation status changed concurrently. Please refresh and try again.",
            status: 409 as const,
          };
        }

        const event = await tx.tasteAtlasEvent.findUnique({
          where: { id: existing.eventId },
        });
        if (event) {
          if (existing.status === "CONFIRMED" && status === "CANCELLED") {
            const nextBooked = Math.max(0, event.bookedSeats - existing.seats);
            await tx.tasteAtlasEvent.update({
              where: { id: event.id },
              data: { bookedSeats: nextBooked },
            });
          } else if (existing.status === "CANCELLED" && status === "CONFIRMED") {
            if (event.bookedSeats + existing.seats > event.totalSeats) {
              throw new Error("CAPACITY_EXCEEDED");
            }
            await tx.tasteAtlasEvent.update({
              where: { id: event.id },
              data: { bookedSeats: { increment: existing.seats } },
            });
          }
        }

        const updated = await tx.reservation.findUnique({ where: { id: existing.id } });
        return { reservation: updated!, changed: true as const, previousStatus: existing.status };
      }).catch((err: unknown) => {
        if (err instanceof Error && err.message === "CAPACITY_EXCEEDED") {
          return {
            error: "Not enough seats remaining on this event to reactivate the reservation.",
            status: 409 as const,
          };
        }
        throw err;
      });

      if ("error" in txResult) {
        return NextResponse.json({ error: txResult.error }, { status: txResult.status });
      }

      if (txResult.changed) {
        await writeAuditLog({
          actor: auth.actor,
          actorRole: auth.role,
          action: "TASTE_ATLAS_RESERVATION_UPDATED",
          entityType: "Reservation",
          entityId: txResult.reservation.id,
          entityName: txResult.reservation.ticketRef,
          previousValue: txResult.previousStatus,
          newValue: status,
        });
      }
      return NextResponse.json({ reservation: txResult.reservation });
    }

    const eventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
    if (!eventId) {
      return NextResponse.json({ error: "eventId or reservationId is required." }, { status: 400 });
    }
    const existing = await prisma.tasteAtlasEvent.findUnique({ where: { id: eventId } });
    if (!existing) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const data: {
      title?: string;
      theme?: string;
      description?: string;
      totalSeats?: number;
      priceGhs?: number;
      eventDate?: Date;
    } = {};
    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim();
    if (typeof body.theme === "string" && body.theme.trim()) data.theme = body.theme.trim();
    if (typeof body.description === "string" && body.description.trim()) {
      data.description = body.description.trim();
    }
    if (body.totalSeats !== undefined) {
      data.totalSeats = Math.max(existing.bookedSeats, Math.round(Number(body.totalSeats) || 1));
    }
    if (body.priceGhs !== undefined) {
      data.priceGhs = Math.max(0, Math.round(Number(body.priceGhs) || 0));
    }
    if (typeof body.eventDate === "string" && body.eventDate.trim()) {
      const d = new Date(body.eventDate);
      if (!Number.isNaN(d.getTime())) data.eventDate = d;
    }

    const event = await prisma.tasteAtlasEvent.update({ where: { id: eventId }, data });
    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "TASTE_ATLAS_EVENT_UPDATED",
      entityType: "TasteAtlasEvent",
      entityId: event.id,
      entityName: event.title,
      newValue: JSON.stringify(data),
    });

    return NextResponse.json({ event });
  } catch {
    return NextResponse.json({ error: "Could not update Taste Atlas record." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { INITIAL_EVENTS } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const events = await prisma.tasteAtlasEvent.findMany({
      orderBy: { eventDate: "asc" },
    });
    if (events.length > 0) {
      return NextResponse.json({ events });
    }
  } catch {
    // Fallback to initial events when DB is not connected
  }
  return NextResponse.json({ events: INITIAL_EVENTS });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { eventId, customerName, customerPhone, customerEmail, seats, dietaryNotes } = body;
    const seatCount = Math.max(1, Number(seats) || 1);

    if (!eventId || !customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Event, name, and phone number are required." },
        { status: 400 }
      );
    }

    const ticketRef = `TA-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      const event = await prisma.tasteAtlasEvent.findUnique({ where: { id: eventId } });
      if (!event) {
        return NextResponse.json({ error: "Event not found." }, { status: 404 });
      }
      if (event.bookedSeats + seatCount > event.totalSeats) {
        return NextResponse.json({ error: "Not enough seats remaining." }, { status: 400 });
      }

      const [reservation] = await prisma.$transaction([
        prisma.reservation.create({
          data: {
            ticketRef,
            eventId,
            customerName,
            customerPhone,
            customerEmail: customerEmail || null,
            seats: seatCount,
            dietaryNotes: dietaryNotes || null,
            totalGhs: event.priceGhs * seatCount,
          },
        }),
        prisma.tasteAtlasEvent.update({
          where: { id: eventId },
          data: { bookedSeats: { increment: seatCount } },
        }),
      ]);

      return NextResponse.json({ reservation }, { status: 201 });
    } catch {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Unable to complete reservation right now. Database service unavailable." },
          { status: 503 }
        );
      }
      const fallbackEvent = INITIAL_EVENTS.find((e) => e.id === eventId) ?? INITIAL_EVENTS[0];
      return NextResponse.json(
        {
          reservation: {
            ticketRef,
            eventId,
            customerName,
            customerPhone,
            seats: seatCount,
            totalGhs: fallbackEvent.priceGhs * seatCount,
            status: "CONFIRMED",
          },
          demoMode: true,
        },
        { status: 201 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}

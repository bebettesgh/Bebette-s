import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;

  try {
    const order = await prisma.order.findUnique({
      where: { reference: reference.toUpperCase() },
      include: {
        items: true,
        trackingEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json(
      { error: "Database not connected. Connect PostgreSQL in .env to persist and look up orders." },
      { status: 503 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;
  const body = await req.json();
  const { paymentMethod, paymentProofUrl } = body;

  try {
    const order = await prisma.order.update({
      where: { reference: reference.toUpperCase() },
      data: {
        status: "PAYMENT_SUBMITTED",
        paymentMethod: paymentMethod || "Mobile Money",
        paymentProofUrl: paymentProofUrl || "uploaded-proof",
        trackingEvents: {
          create: {
            status: "PAYMENT_SUBMITTED",
            note: `Payment proof submitted via ${paymentMethod || "Mobile Money"}. Awaiting admin verification.`,
          },
        },
      },
      include: {
        items: true,
        trackingEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ order });
  } catch {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Unable to record payment proof right now. Database service unavailable." },
        { status: 503 }
      );
    }
    return NextResponse.json({
      order: {
        reference: reference.toUpperCase(),
        status: "PAYMENT_SUBMITTED",
        paymentMethod: paymentMethod || "Mobile Money",
        trackingEvents: [
          {
            status: "PAYMENT_SUBMITTED",
            note: `Payment proof submitted via ${paymentMethod || "Mobile Money"}.`,
            createdAt: new Date().toISOString(),
          },
        ],
      },
      demoMode: true,
    });
  }
}

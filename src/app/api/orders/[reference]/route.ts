import { NextResponse } from "next/server";
import { releaseOrderReservation } from "@/lib/orderInventory";
import { prisma } from "@/lib/prisma";

class PaymentSubmissionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  const { reference } = await params;
  const normalizedRef = reference.trim().toUpperCase();

  try {
    let order = await prisma.order.findUnique({
      where: { reference: normalizedRef },
      include: {
        items: true,
        trackingEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (
      order.status === "PENDING_PAYMENT" &&
      order.paymentDeadline &&
      new Date() > order.paymentDeadline
    ) {
      await prisma.$transaction(async (tx) => {
        const released = await releaseOrderReservation(tx, {
          orderId: order!.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["PENDING_PAYMENT"],
          reason: "30-minute payment window expired",
        });
        if (released.transitioned) {
          await tx.trackingEvent.create({
            data: {
              orderId: order!.id,
              status: "EXPIRED",
              note: "Payment window expired — order cancelled and items released.",
            },
          });
        }
      });

      order = await prisma.order.findUnique({
        where: { reference: normalizedRef },
        include: {
          items: true,
          trackingEvents: { orderBy: { createdAt: "asc" } },
        },
      });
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
  const normalizedRef = reference.trim().toUpperCase();

  try {
    const body = await req.json();
    const paymentMethod =
      typeof body.paymentMethod === "string" && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : "Mobile Money";
    const paymentProofUrl =
      typeof body.paymentProofUrl === "string" && body.paymentProofUrl.trim()
        ? body.paymentProofUrl.trim()
        : "uploaded-proof";

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { reference: normalizedRef },
      });
      if (!existing) {
        throw new PaymentSubmissionError("Order not found.", 404);
      }

      if (existing.status !== "PENDING_PAYMENT") {
        throw new PaymentSubmissionError(
          `Payment proof cannot be submitted when order status is ${existing.status}.`,
          400
        );
      }

      if (existing.paymentDeadline && new Date() > existing.paymentDeadline) {
        const released = await releaseOrderReservation(tx, {
          orderId: existing.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["PENDING_PAYMENT"],
          reason: "30-minute payment window expired before payment proof submission",
        });
        if (released.transitioned) {
          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "EXPIRED",
              note: "Payment window expired — order cancelled and items released.",
            },
          });
        }
        return { expired: true as const, order: null };
      }

      const claimed = await tx.order.updateMany({
        where: {
          id: existing.id,
          status: "PENDING_PAYMENT",
        },
        data: {
          status: "PAYMENT_SUBMITTED",
          paymentMethod,
          paymentProofUrl,
        },
      });

      if (claimed.count !== 1) {
        throw new PaymentSubmissionError(
          "Order status changed concurrently. Please refresh and check your order status.",
          409
        );
      }

      await tx.trackingEvent.create({
        data: {
          orderId: existing.id,
          status: "PAYMENT_SUBMITTED",
          note: `Payment proof submitted via ${paymentMethod}. Awaiting administrator verification.`,
        },
      });

      const updatedOrder = await tx.order.findUnique({
        where: { id: existing.id },
        include: {
          items: true,
          trackingEvents: { orderBy: { createdAt: "asc" } },
        },
      });
      return { expired: false as const, order: updatedOrder };
    });

    if (result.expired) {
      return NextResponse.json(
        { error: "The 30-minute payment window for this order has expired." },
        { status: 400 }
      );
    }

    return NextResponse.json({ order: result.order });
  } catch (err) {
    if (err instanceof PaymentSubmissionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to record payment proof right now. Database service unavailable." },
      { status: 503 }
    );
  }
}

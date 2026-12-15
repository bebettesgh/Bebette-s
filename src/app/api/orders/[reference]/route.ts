import { NextResponse } from "next/server";
import { releaseOrderReservation } from "@/lib/orderInventory";
import {
  deletePrivatePaymentScreenshot,
  isPrivateBlobConfigured,
  uploadPrivatePaymentScreenshot,
  validatePaymentScreenshotFile,
} from "@/lib/paymentScreenshot";
import { prisma } from "@/lib/prisma";

function sanitizeCustomerOrder<T extends { paymentScreenshotPath?: string | null }>(order: T) {
  const { paymentScreenshotPath, ...rest } = order;
  return {
    ...rest,
    hasPaymentScreenshot: Boolean(paymentScreenshotPath),
  };
}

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

    return NextResponse.json({ order: order ? sanitizeCustomerOrder(order) : null });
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

  let uploadedPathname: string | null = null;

  try {
    const contentType = req.headers.get("content-type") || "";
    let body: Record<string, unknown> = {};
    let screenshotFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      body = {
        action: formData.get("action"),
        paymentMethod: formData.get("paymentMethod"),
        paymentProofUrl: formData.get("paymentProofUrl"),
      };
      const fileEntry = formData.get("screenshot");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        screenshotFile = fileEntry;
      }
    } else {
      body = (await req.json()) as Record<string, unknown>;
    }

    const action = typeof body.action === "string" ? body.action.trim() : "";

    if (action === "ACKNOWLEDGE_WHATSAPP") {
      const ackResult = await prisma.$transaction(async (tx) => {
        const existing = await tx.order.findUnique({
          where: { reference: normalizedRef },
        });
        if (!existing) {
          throw new PaymentSubmissionError("Order not found.", 404);
        }
        if (existing.status !== "AWAITING_AVAILABILITY") {
          throw new PaymentSubmissionError(
            `WhatsApp acknowledgement is only recorded while awaiting availability (current status: ${existing.status}).`,
            400
          );
        }

        const now = new Date();
        const claimed = await tx.order.updateMany({
          where: {
            id: existing.id,
            status: "AWAITING_AVAILABILITY",
            whatsappAcknowledgedAt: null,
          },
          data: { whatsappAcknowledgedAt: now },
        });

        if (claimed.count === 1) {
          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "AWAITING_AVAILABILITY",
              note: "Customer reported sending order via WhatsApp.",
            },
          });
        }

        return tx.order.findUnique({
          where: { id: existing.id },
          include: {
            items: true,
            trackingEvents: { orderBy: { createdAt: "asc" } },
          },
        });
      });

      return NextResponse.json({ order: ackResult ? sanitizeCustomerOrder(ackResult) : null });
    }

    const paymentMethod =
      typeof body.paymentMethod === "string" && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : "Mobile Money";
    const paymentProofUrl =
      typeof body.paymentProofUrl === "string" ? body.paymentProofUrl.trim() : "";

    if (!paymentProofUrl) {
      return NextResponse.json(
        { error: "Transaction ID / payment reference is required." },
        { status: 400 }
      );
    }

    if (screenshotFile) {
      const validated = await validatePaymentScreenshotFile(screenshotFile);
      if (!validated.ok) {
        return NextResponse.json({ error: validated.error }, { status: validated.status });
      }
      if (!isPrivateBlobConfigured()) {
        return NextResponse.json(
          { error: "Private payment screenshot storage is not configured on the server." },
          { status: 503 }
        );
      }

      const precheck = await prisma.order.findUnique({
        where: { reference: normalizedRef },
        select: { id: true, status: true, paymentDeadline: true },
      });
      if (!precheck) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      if (precheck.status !== "PENDING_PAYMENT") {
        return NextResponse.json(
          { error: `Payment proof cannot be submitted when order status is ${precheck.status}.` },
          { status: 400 }
        );
      }
      if (precheck.paymentDeadline && new Date() > precheck.paymentDeadline) {
        return NextResponse.json(
          { error: "The 30-minute payment window for this order has expired." },
          { status: 400 }
        );
      }

      uploadedPathname = await uploadPrivatePaymentScreenshot({
        reference: normalizedRef,
        bytes: validated.bytes,
        mimeType: validated.mimeType,
        ext: validated.ext,
      });
    }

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
          ...(uploadedPathname ? { paymentScreenshotPath: uploadedPathname } : {}),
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
          note: `Payment proof submitted via ${paymentMethod}${uploadedPathname ? " (screenshot attached)" : ""}. Awaiting administrator verification.`,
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
      await deletePrivatePaymentScreenshot(uploadedPathname);
      return NextResponse.json(
        { error: "The 30-minute payment window for this order has expired." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      order: result.order ? sanitizeCustomerOrder(result.order) : null,
    });
  } catch (err) {
    await deletePrivatePaymentScreenshot(uploadedPathname);
    if (err instanceof PaymentSubmissionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to record payment proof right now. Database service unavailable." },
      { status: 503 }
    );
  }
}

import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import {
  escalateOverdueAvailabilityReviews,
  expireOverdueOrders,
} from "@/lib/orderExpiry";
import { commitOrderReservation, releaseOrderReservation } from "@/lib/orderInventory";
import { prisma } from "@/lib/prisma";

const ALLOWED_ORDER_STATUSES = [
  "AWAITING_AVAILABILITY",
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
] as const;

const KITCHEN_VISIBLE_STATUSES = [
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

const SUPERVISOR_VISIBLE_STATUSES = [
  "AWAITING_AVAILABILITY",
  ...KITCHEN_VISIBLE_STATUSES,
];

function getValidNextStatuses(currentStatus: string, fulfillmentType: string): string[] {
  const isCollection = fulfillmentType === "COLLECTION";
  switch (currentStatus) {
    case "AWAITING_AVAILABILITY":
      return ["PENDING_PAYMENT", "CANCELLED"];
    case "PENDING_PAYMENT":
      return ["PAYMENT_SUBMITTED", "CONFIRMED", "CANCELLED", "EXPIRED"];
    case "PAYMENT_SUBMITTED":
      return ["CONFIRMED", "PENDING_PAYMENT", "CANCELLED", "EXPIRED"];
    case "CONFIRMED":
      return ["PREPARING", "CANCELLED"];
    case "PREPARING":
      return isCollection ? ["READY_FOR_PICKUP"] : ["READY_FOR_DISPATCH"];
    case "READY_FOR_PICKUP":
      return isCollection ? ["COMPLETED"] : [];
    case "READY_FOR_DISPATCH":
      return isCollection ? [] : ["OUT_FOR_DELIVERY"];
    case "OUT_FOR_DELIVERY":
      return ["COMPLETED"];
    default:
      return [];
  }
}

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const isAdmin = auth.role === "admin";
    const isSupervisor = auth.role === "supervisor";
    const orders = await prisma.order.findMany({
      where: isAdmin
        ? undefined
        : { status: { in: isSupervisor ? SUPERVISOR_VISIBLE_STATUSES : KITCHEN_VISIBLE_STATUSES } },
      select: {
        id: true,
        reference: true,
        customerName: true,
        customerPhone: isAdmin,
        fulfillmentType: true,
        deliveryAddress: true,
        notes: true,
        status: true,
        totalGhs: isAdmin,
        paymentMethod: isAdmin,
        paymentProofUrl: isAdmin,
        paymentScreenshotPath: isAdmin,
        paymentDeadline: isAdmin,
        inventoryStatus: isAdmin,
        cancellationReason: isAdmin,
        availabilityReviewDeadline: isAdmin || isSupervisor,
        availabilityConfirmedAt: isAdmin || isSupervisor,
        availabilityEscalatedAt: isAdmin || isSupervisor,
        whatsappAcknowledgedAt: isAdmin || isSupervisor,
        orderType: true,
        lunchMenuDate: true,
        createdAt: true,
        items: true,
        trackingEvents: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      orders: orders.map((order) => {
        const { paymentScreenshotPath, ...rest } = order as typeof order & {
          paymentScreenshotPath?: string | null;
        };
        return isAdmin
          ? { ...rest, hasPaymentScreenshot: Boolean(paymentScreenshotPath) }
          : rest;
      }),
    });
  } catch {
    return NextResponse.json({ error: "Could not load orders." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();

    if (body.action === "EXPIRE_OVERDUE") {
      if (auth.role !== "admin") {
        return NextResponse.json(
          { error: "Only administrators can trigger overdue order expiry." },
          { status: 403 }
        );
      }
      const [result, escalation] = await Promise.all([
        expireOverdueOrders({ batchSize: 50, actor: auth.actor }),
        escalateOverdueAvailabilityReviews({ batchSize: 50 }),
      ]);
      if (result.expiredCount > 0) {
        await writeAuditLog({
          actor: auth.actor,
          actorRole: auth.role,
          action: "ORDERS_EXPIRED_BATCH",
          entityType: "Order",
          newValue: `Expired ${result.expiredCount} order(s): ${result.expiredReferences.join(", ")}`,
        });
      }
      return NextResponse.json({
        ok: true,
        ...result,
        escalatedCount: escalation.escalatedCount,
        escalatedReferences: escalation.escalatedReferences,
      });
    }

    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (!orderId || !status) {
      return NextResponse.json({ error: "orderId and status are required." }, { status: 400 });
    }

    if (status === "CANCELLED" && !note) {
      return NextResponse.json(
        { error: "A cancellation reason is required." },
        { status: 400 }
      );
    }

    if (!ALLOWED_ORDER_STATUSES.includes(status as (typeof ALLOWED_ORDER_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }

    if (
      status === "CONFIRMED" ||
      status === "PAYMENT_SUBMITTED" ||
      status === "EXPIRED"
    ) {
      if (auth.role !== "admin") {
        return NextResponse.json(
          { error: "Only administrators can verify payments or expire orders." },
          { status: 403 }
        );
      }
    }

    if ((status === "OUT_FOR_DELIVERY" || status === "COMPLETED") && auth.role === "staff") {
      return NextResponse.json(
        { error: "Kitchen staff cannot mark orders out for delivery or completed." },
        { status: 403 }
      );
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            sku: { select: { trackInventory: true } },
            lunchMenuItem: { select: { stock: true } },
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (auth.role === "staff" && !KITCHEN_VISIBLE_STATUSES.includes(existing.status)) {
      return NextResponse.json(
        { error: "Order is not yet authorised for kitchen processing." },
        { status: 403 }
      );
    }

    if (auth.role === "supervisor" && !SUPERVISOR_VISIBLE_STATUSES.includes(existing.status)) {
      return NextResponse.json(
        { error: "Supervisors cannot modify orders in this payment stage." },
        { status: 403 }
      );
    }

    if (
      auth.role === "supervisor" &&
      (status === "PENDING_PAYMENT" || status === "CANCELLED") &&
      existing.status !== "AWAITING_AVAILABILITY"
    ) {
      return NextResponse.json(
        { error: "Supervisors may only confirm or reject orders awaiting availability." },
        { status: 403 }
      );
    }

    const validNext = getValidNextStatuses(existing.status, existing.fulfillmentType);
    if (!validNext.includes(status)) {
      return NextResponse.json(
        {
          error: `Invalid transition from ${existing.status} to ${status} for ${existing.fulfillmentType} order.`,
        },
        { status: 400 }
      );
    }

    const actorDisplay = auth.actor.fullName || auth.actor.username || auth.role;

    const txResult = await prisma.$transaction(async (tx) => {
      if (status === "CANCELLED" || status === "EXPIRED") {
        const releaseReason =
          note ||
          (status === "EXPIRED"
            ? "Expired by administrator"
            : "Cancelled by administrator");

        const released = await releaseOrderReservation(tx, {
          orderId,
          targetStatus: status,
          eligibleStatuses: [existing.status],
          reason: releaseReason,
          actor: auth.actor,
        });

        if (!released.transitioned) {
          return { conflict: true as const };
        }

        await tx.trackingEvent.create({
          data: {
            orderId,
            status,
            note: releaseReason,
          },
        });
      } else if (existing.status === "AWAITING_AVAILABILITY" && status === "PENDING_PAYMENT") {
        const requiresReservedStock = existing.items.some(
          (it) => Boolean(it.sku?.trackInventory) || it.lunchMenuItem?.stock != null
        );
        if (requiresReservedStock && existing.inventoryStatus !== "RESERVED") {
          return { conflict: true as const };
        }

        const now = new Date();
        const paymentDeadline = new Date(now.getTime() + 30 * 60 * 1000);
        const claimed = await tx.order.updateMany({
          where: { id: orderId, status: "AWAITING_AVAILABILITY" },
          data: {
            status: "PENDING_PAYMENT",
            paymentDeadline,
            availabilityConfirmedAt: now,
          },
        });
        if (claimed.count !== 1) {
          return { conflict: true as const };
        }

        await tx.trackingEvent.create({
          data: {
            orderId,
            status: "PENDING_PAYMENT",
            note:
              note ||
              "Availability confirmed. Payment instructions issued — complete payment within 30 minutes.",
          },
        });
      } else {
        const claimed = await tx.order.updateMany({
          where: { id: orderId, status: existing.status },
          data: { status },
        });
        if (claimed.count !== 1) {
          return { conflict: true as const };
        }

        if (status === "CONFIRMED") {
          await commitOrderReservation(tx, orderId, auth.actor);
        }

        await tx.trackingEvent.create({
          data: {
            orderId,
            status,
            note: note || `Status updated to ${status.replaceAll("_", " ")} by ${actorDisplay}.`,
          },
        });
      }

      const updatedOrder = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          trackingEvents: { orderBy: { createdAt: "desc" } },
        },
      });
      return { conflict: false as const, order: updatedOrder };
    });

    if (txResult.conflict || !txResult.order) {
      return NextResponse.json(
        { error: "Order status changed concurrently. Please refresh and try again." },
        { status: 409 }
      );
    }

    const order = txResult.order;

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "ORDER_STATUS_UPDATED",
      entityType: "Order",
      entityId: order.id,
      entityName: order.reference,
      previousValue: existing.status,
      newValue: status,
      reason: note || null,
    });

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Could not update order." }, { status: 500 });
  }
}

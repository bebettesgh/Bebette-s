import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { extractScheduledIsoFromNotes } from "@/lib/catalogPricing";
import { getTodayDateStr, isPastOrderCutoff } from "@/lib/dailyLunch";
import {
  escalateOverdueAvailabilityReviews,
  escalateOverdueFinalConfirmations,
  expireOverdueAmendments,
  expireOverdueOrders,
} from "@/lib/orderExpiry";
import {
  commitOrderReservation,
  releaseAmendmentReplacements,
  releaseOrderReservation,
  reserveCatalogSkuStock,
  reserveLunchItemStock,
} from "@/lib/orderInventory";
import { prisma } from "@/lib/prisma";

const ALLOWED_ORDER_STATUSES = [
  "AWAITING_AVAILABILITY",
  "AMENDMENT_PENDING_CUSTOMER",
  "AMENDMENT_ACCEPTED",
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

const SUPERVISOR_PREPAYMENT_STATUSES = [
  "AWAITING_AVAILABILITY",
  "AMENDMENT_PENDING_CUSTOMER",
  "AMENDMENT_ACCEPTED",
];

const KITCHEN_VISIBLE_STATUSES = [
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
];

const SUPERVISOR_VISIBLE_STATUSES = [
  ...SUPERVISOR_PREPAYMENT_STATUSES,
  ...KITCHEN_VISIBLE_STATUSES,
];

function sanitizeAmendmentForRole(amendment: Record<string, unknown>, isAdmin: boolean) {
  if (isAdmin) return amendment;
  const { previousTotalGhs: _p, proposedTotalGhs: _q, items, ...rest } = amendment;
  return {
    ...rest,
    items: Array.isArray(items)
      ? items.map((it: Record<string, unknown>) => {
          const {
            originalUnitPriceGhs: _ou,
            replacementUnitPriceGhs: _ru,
            ...safeItem
          } = it;
          return safeItem;
        })
      : items,
  };
}

function redactOrderForRole(order: Record<string, unknown>, role: "admin" | "supervisor" | "staff") {
  const isAdmin = role === "admin";
  const isSupervisor = role === "supervisor";
  const {
    paymentScreenshotPath,
    amendments,
    totalGhs,
    originalTotalGhs,
    customerPhone,
    paymentMethod,
    paymentProofUrl,
    paymentDeadline,
    paymentConfirmedAt,
    refundedAmountGhs,
    refunds,
    inventoryStatus,
    cancellationReason,
    availabilityReviewDeadline,
    availabilityConfirmedAt,
    availabilityEscalatedAt,
    amendmentDeadline,
    finalConfirmDeadline,
    finalConfirmEscalatedAt,
    whatsappAcknowledgedAt,
    ...base
  } = order;

  const safeAmendments =
    (isAdmin || isSupervisor) && Array.isArray(amendments)
      ? amendments.map((a) => sanitizeAmendmentForRole(a as Record<string, unknown>, isAdmin))
      : undefined;

  if (isAdmin) {
    return {
      ...base,
      totalGhs,
      originalTotalGhs,
      customerPhone,
      paymentMethod,
      paymentProofUrl,
      paymentDeadline,
      paymentConfirmedAt,
      refundedAmountGhs,
      ...(Array.isArray(refunds) ? { refunds } : {}),
      inventoryStatus,
      cancellationReason,
      availabilityReviewDeadline,
      availabilityConfirmedAt,
      availabilityEscalatedAt,
      amendmentDeadline,
      finalConfirmDeadline,
      finalConfirmEscalatedAt,
      whatsappAcknowledgedAt,
      ...(safeAmendments !== undefined ? { amendments: safeAmendments } : {}),
      hasPaymentScreenshot: Boolean(paymentScreenshotPath),
    };
  }

  if (isSupervisor) {
    return {
      ...base,
      availabilityReviewDeadline,
      availabilityConfirmedAt,
      availabilityEscalatedAt,
      amendmentDeadline,
      finalConfirmDeadline,
      finalConfirmEscalatedAt,
      whatsappAcknowledgedAt,
      ...(safeAmendments !== undefined ? { amendments: safeAmendments } : {}),
    };
  }

  return base;
}

function getValidNextStatuses(currentStatus: string, fulfillmentType: string): string[] {
  const isCollection = fulfillmentType === "COLLECTION";
  switch (currentStatus) {
    case "AWAITING_AVAILABILITY":
      return ["PENDING_PAYMENT", "AMENDMENT_PENDING_CUSTOMER", "CANCELLED"];
    case "AMENDMENT_PENDING_CUSTOMER":
      return ["CANCELLED", "EXPIRED"];
    case "AMENDMENT_ACCEPTED":
      return ["PENDING_PAYMENT", "CANCELLED", "EXPIRED"];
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
        paymentConfirmedAt: isAdmin,
        refundedAmountGhs: isAdmin,
        inventoryStatus: isAdmin,
        cancellationReason: isAdmin,
        availabilityReviewDeadline: isAdmin || isSupervisor,
        availabilityConfirmedAt: isAdmin || isSupervisor,
        availabilityEscalatedAt: isAdmin || isSupervisor,
        originalTotalGhs: isAdmin,
        amendmentDeadline: isAdmin || isSupervisor,
        finalConfirmDeadline: isAdmin || isSupervisor,
        finalConfirmEscalatedAt: isAdmin || isSupervisor,
        whatsappAcknowledgedAt: isAdmin || isSupervisor,
        orderType: true,
        lunchMenuDate: true,
        createdAt: true,
        items: true,
        amendments: isAdmin || isSupervisor
          ? { include: { items: true }, orderBy: { revisionNumber: "desc" } }
          : false,
        refunds: isAdmin ? { orderBy: { createdAt: "desc" } } : false,
        trackingEvents: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      orders: orders.map((order) => {
        const { paymentScreenshotPath, amendments, ...rest } = order as typeof order & {
          paymentScreenshotPath?: string | null;
          amendments?: Record<string, unknown>[];
        };
        const safeAmendments = Array.isArray(amendments)
          ? amendments.map((a) => sanitizeAmendmentForRole(a, isAdmin))
          : undefined;
        return isAdmin
          ? {
              ...rest,
              ...(safeAmendments ? { amendments: safeAmendments } : {}),
              hasPaymentScreenshot: Boolean(paymentScreenshotPath),
            }
          : {
              ...rest,
              ...(safeAmendments ? { amendments: safeAmendments } : {}),
            };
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
      const [result, escalation, amendmentExpiry, finalConfirm] = await Promise.all([
        expireOverdueOrders({ batchSize: 50, actor: auth.actor }),
        escalateOverdueAvailabilityReviews({ batchSize: 50 }),
        expireOverdueAmendments({ batchSize: 50, actor: auth.actor }),
        escalateOverdueFinalConfirmations({ batchSize: 50, actor: auth.actor }),
      ]);
      if (result.expiredCount > 0 || amendmentExpiry.expiredCount > 0 || finalConfirm.expiredCount > 0) {
        await writeAuditLog({
          actor: auth.actor,
          actorRole: auth.role,
          action: "ORDERS_EXPIRED_BATCH",
          entityType: "Order",
          newValue: `Expired ${result.expiredCount + amendmentExpiry.expiredCount + finalConfirm.expiredCount} order(s): ${[...result.expiredReferences, ...amendmentExpiry.expiredReferences, ...finalConfirm.expiredReferences].join(", ")}`,
        });
      }
      return NextResponse.json({
        ok: true,
        ...result,
        escalatedCount: escalation.escalatedCount,
        escalatedReferences: escalation.escalatedReferences,
        expiredAmendmentCount: amendmentExpiry.expiredCount,
        expiredAmendmentReferences: amendmentExpiry.expiredReferences,
        escalatedFinalConfirmCount: finalConfirm.escalatedCount,
        expiredFinalConfirmCount: finalConfirm.expiredCount,
      });
    }

    if (body.action === "RECORD_REFUND") {
      if (auth.role !== "admin") {
        return NextResponse.json(
          { error: "Only administrators can record administrative refunds." },
          { status: 403 }
        );
      }

      const refundOrderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
      const idempotencyKey =
        typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
      const amountGhs = Number(body.amountGhs);
      const refundReason = typeof body.reason === "string" ? body.reason.trim() : "";

      if (!refundOrderId || !idempotencyKey) {
        return NextResponse.json(
          { error: "orderId and idempotencyKey are required." },
          { status: 400 }
        );
      }
      if (!Number.isInteger(amountGhs) || amountGhs <= 0) {
        return NextResponse.json(
          { error: "Refund amount must be a positive whole-number GHS amount." },
          { status: 400 }
        );
      }
      if (!refundReason) {
        return NextResponse.json(
          { error: "An administrative refund reason is required." },
          { status: 400 }
        );
      }

      const actorDisplay = auth.actor.fullName || auth.actor.username || auth.role;

      const runRefundTx = async () =>
        prisma.$transaction(async (tx) => {
          const existingRefund = await tx.orderRefund.findUnique({
            where: {
              orderId_idempotencyKey: { orderId: refundOrderId, idempotencyKey },
            },
          });

          if (existingRefund) {
            if (
              existingRefund.amountGhs !== amountGhs ||
              existingRefund.reason !== refundReason
            ) {
              return {
                error:
                  "Idempotency key already used for this order with a different refund amount or reason.",
                status: 409 as const,
              };
            }
            const currentOrder = await tx.order.findUnique({
              where: { id: refundOrderId },
              include: {
                items: true,
                refunds: { orderBy: { createdAt: "desc" } },
                trackingEvents: { orderBy: { createdAt: "desc" } },
              },
            });
            return {
              order: currentOrder!,
              refund: existingRefund,
              idempotent: true as const,
            };
          }

          const existingOrder = await tx.order.findUnique({
            where: { id: refundOrderId },
          });
          if (!existingOrder) {
            return { error: "Order not found.", status: 404 as const };
          }
          if (existingOrder.status !== "COMPLETED") {
            return {
              error: `Administrative refunds can only be recorded on COMPLETED orders (current status: ${existingOrder.status}).`,
              status: 400 as const,
            };
          }
          if (!existingOrder.paymentConfirmedAt) {
            return {
              error: "Administrative refunds require confirmed payment on the order.",
              status: 400 as const,
            };
          }
          const remainingGhs = existingOrder.totalGhs - existingOrder.refundedAmountGhs;
          if (amountGhs > remainingGhs) {
            return {
              error: `Refund amount (GHS ${amountGhs}) exceeds remaining refundable balance (GHS ${remainingGhs}).`,
              status: 400 as const,
            };
          }

          const nextRefundedTotal = existingOrder.refundedAmountGhs + amountGhs;
          const claimed = await tx.order.updateMany({
            where: {
              id: refundOrderId,
              status: "COMPLETED",
              refundedAmountGhs: existingOrder.refundedAmountGhs,
            },
            data: { refundedAmountGhs: nextRefundedTotal },
          });
          if (claimed.count !== 1) {
            return {
              error: "Order refund state changed concurrently. Please refresh and try again.",
              status: 409 as const,
            };
          }

          const refund = await tx.orderRefund.create({
            data: {
              orderId: refundOrderId,
              idempotencyKey,
              amountGhs,
              reason: refundReason,
              actorId: auth.actor.userId ?? null,
              actorRole: auth.role,
              actorLabel: actorDisplay,
            },
          });

          await tx.trackingEvent.create({
            data: {
              orderId: refundOrderId,
              status: existingOrder.status,
              note: `Administrative refund recorded (GHS ${amountGhs} of GHS ${existingOrder.totalGhs}) by ${actorDisplay}: ${refundReason}. (Record only — no automated transfer.)`,
            },
          });

          await tx.auditLog.create({
            data: {
              actorId: auth.actor.userId ?? null,
              actorRole: auth.role,
              actorLabel: actorDisplay,
              action: "ORDER_REFUND_RECORDED",
              entityType: "Order",
              entityId: refundOrderId,
              entityName: existingOrder.reference,
              previousValue: `refundedGhs=${existingOrder.refundedAmountGhs}`,
              newValue: `refundedGhs=${nextRefundedTotal} (+${amountGhs})`,
              reason: refundReason,
              approvalStatus: "APPROVED",
            },
          });

          const updatedOrder = await tx.order.findUnique({
            where: { id: refundOrderId },
            include: {
              items: true,
              refunds: { orderBy: { createdAt: "desc" } },
              trackingEvents: { orderBy: { createdAt: "desc" } },
            },
          });

          return {
            order: updatedOrder!,
            refund,
            idempotent: false as const,
          };
        });

      let refundOutcome: Awaited<ReturnType<typeof runRefundTx>>;
      try {
        refundOutcome = await runRefundTx();
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err && "code" in err
            ? (err as { code?: string }).code
            : "";
        if (code === "P2002") {
          const existingRefund = await prisma.orderRefund.findUnique({
            where: {
              orderId_idempotencyKey: { orderId: refundOrderId, idempotencyKey },
            },
          });
          if (existingRefund) {
            if (
              existingRefund.amountGhs !== amountGhs ||
              existingRefund.reason !== refundReason
            ) {
              return NextResponse.json(
                {
                  error:
                    "Idempotency key already used for this order with a different refund amount or reason.",
                },
                { status: 409 }
              );
            }
            const currentOrder = await prisma.order.findUnique({
              where: { id: refundOrderId },
              include: {
                items: true,
                refunds: { orderBy: { createdAt: "desc" } },
                trackingEvents: { orderBy: { createdAt: "desc" } },
              },
            });
            return NextResponse.json({
              order: redactOrderForRole(
                currentOrder as unknown as Record<string, unknown>,
                auth.role
              ),
              refund: existingRefund,
              idempotent: true,
            });
          }
        }
        throw err;
      }

      if ("error" in refundOutcome) {
        return NextResponse.json(
          { error: refundOutcome.error },
          { status: refundOutcome.status }
        );
      }

      return NextResponse.json({
        order: redactOrderForRole(
          refundOutcome.order as unknown as Record<string, unknown>,
          auth.role
        ),
        refund: refundOutcome.refund,
        idempotent: refundOutcome.idempotent,
      });
    }

    if (body.action === "PROPOSE_AMENDMENT") {
      if (auth.role !== "admin" && auth.role !== "supervisor") {
        return NextResponse.json(
          { error: "Only administrators or supervisors may propose order amendments." },
          { status: 403 }
        );
      }

      const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
      const supervisorNote =
        typeof body.supervisorNote === "string" && body.supervisorNote.trim()
          ? body.supervisorNote.trim().slice(0, 500)
          : null;
      const incomingItems = Array.isArray(body.items) ? body.items : [];

      if (!orderId || incomingItems.length === 0) {
        return NextResponse.json(
          { error: "orderId and item availability decisions are required." },
          { status: 400 }
        );
      }

      const reviewMinutes = Math.max(
        15,
        Math.round(Number(process.env.ORDER_AMENDMENT_REVIEW_MINUTES) || 120)
      );
      const actorDisplay = auth.actor.fullName || auth.actor.username || auth.role;

      try {
        const proposeResult = await prisma.$transaction(async (tx) => {
          const existing = await tx.order.findUnique({
            where: { id: orderId },
            include: {
              items: {
                include: {
                  sku: { include: { product: true } },
                  lunchMenuItem: true,
                },
              },
              amendments: { orderBy: { revisionNumber: "desc" }, take: 1 },
            },
          });
          if (!existing) {
            return { error: "Order not found.", status: 404 as const };
          }
          if (
            existing.status !== "AWAITING_AVAILABILITY" &&
            existing.status !== "AMENDMENT_PENDING_CUSTOMER"
          ) {
            return {
              error: `Cannot propose amendment when order status is ${existing.status}.`,
              status: 400 as const,
            };
          }

          // Supersede any open customer proposal and release its unaccepted replacement reservations
          const openAmendments = await tx.orderAmendment.findMany({
            where: { orderId: existing.id, status: "PENDING_CUSTOMER" },
            select: { id: true },
          });
          for (const am of openAmendments) {
            await releaseAmendmentReplacements(tx, {
              amendmentId: am.id,
              orderReference: existing.reference,
              reason: `Superseded by new amendment from ${actorDisplay}`,
              actor: auth.actor,
            });
            await tx.orderAmendment.updateMany({
              where: { id: am.id, status: "PENDING_CUSTOMER" },
              data: { status: "SUPERSEDED", respondedAt: new Date() },
            });
          }

          const decisionMap = new Map<string, Record<string, unknown>>();
          for (const raw of incomingItems) {
            if (raw && typeof raw.orderItemId === "string") {
              decisionMap.set(raw.orderItemId, raw);
            }
          }

          if (decisionMap.size !== existing.items.length) {
            return {
              error: "Every existing order item must have an explicit availability decision.",
              status: 400 as const,
            };
          }

          let hasMutation = false;
          let keptOrSubstitutedCount = 0;
          let proposedTotalGhs = 0;
          const todayStr = getTodayDateStr();
          const scheduledDate = extractScheduledIsoFromNotes(existing.notes);

          const amendmentItemsData: {
            originalOrderItemId: string;
            action: "KEEP" | "REMOVE" | "SUBSTITUTE";
            originalItemType: string;
            originalSkuId: string | null;
            originalLunchMenuItemId: string | null;
            originalProductName: string;
            originalSkuName: string;
            originalUnitPriceGhs: number;
            originalQuantity: number;
            originalCustomNotes: string | null;
            replacementItemType: string | null;
            replacementSkuId: string | null;
            replacementLunchMenuItemId: string | null;
            replacementProductName: string | null;
            replacementSkuName: string | null;
            replacementUnitPriceGhs: number | null;
            replacementQuantity: number | null;
            replacementCustomNotes: string | null;
            replacementReserved: boolean;
          }[] = [];

          for (const orig of existing.items) {
            const dec = decisionMap.get(orig.id);
            const act = typeof dec?.action === "string" ? dec.action.toUpperCase() : "";
            if (act !== "KEEP" && act !== "REMOVE" && act !== "SUBSTITUTE") {
              return { error: `Invalid item decision "${act}".`, status: 400 as const };
            }

            if (act === "KEEP") {
              keptOrSubstitutedCount += 1;
              proposedTotalGhs += orig.unitPriceGhs * orig.quantity;
              amendmentItemsData.push({
                originalOrderItemId: orig.id,
                action: "KEEP",
                originalItemType: orig.itemType,
                originalSkuId: orig.skuId,
                originalLunchMenuItemId: orig.lunchMenuItemId,
                originalProductName: orig.productName,
                originalSkuName: orig.skuName,
                originalUnitPriceGhs: orig.unitPriceGhs,
                originalQuantity: orig.quantity,
                originalCustomNotes: orig.customNotes,
                replacementItemType: null,
                replacementSkuId: null,
                replacementLunchMenuItemId: null,
                replacementProductName: null,
                replacementSkuName: null,
                replacementUnitPriceGhs: null,
                replacementQuantity: null,
                replacementCustomNotes: null,
                replacementReserved: false,
              });
            } else if (act === "REMOVE") {
              hasMutation = true;
              amendmentItemsData.push({
                originalOrderItemId: orig.id,
                action: "REMOVE",
                originalItemType: orig.itemType,
                originalSkuId: orig.skuId,
                originalLunchMenuItemId: orig.lunchMenuItemId,
                originalProductName: orig.productName,
                originalSkuName: orig.skuName,
                originalUnitPriceGhs: orig.unitPriceGhs,
                originalQuantity: orig.quantity,
                originalCustomNotes: orig.customNotes,
                replacementItemType: null,
                replacementSkuId: null,
                replacementLunchMenuItemId: null,
                replacementProductName: null,
                replacementSkuName: null,
                replacementUnitPriceGhs: null,
                replacementQuantity: null,
                replacementCustomNotes: null,
                replacementReserved: false,
              });
            } else {
              // SUBSTITUTE
              hasMutation = true;
              keptOrSubstitutedCount += 1;
              const repQty = Number(dec?.replacementQuantity ?? orig.quantity);
              if (!Number.isInteger(repQty) || repQty < 1 || repQty > 500) {
                return { error: "Replacement quantity must be a whole number (1–500).", status: 400 as const };
              }
              const repType =
                typeof dec?.replacementItemType === "string" && dec.replacementItemType === "DAILY_LUNCH"
                  ? "DAILY_LUNCH"
                  : "CATALOG";

              if (repType === "DAILY_LUNCH") {
                const lunchId =
                  typeof dec?.replacementLunchMenuItemId === "string"
                    ? dec.replacementLunchMenuItemId.trim()
                    : "";
                const lunch = lunchId
                  ? await tx.lunchMenuItem.findUnique({
                      where: { id: lunchId },
                      include: { menuDay: true },
                    })
                  : null;
                if (
                  !lunch ||
                  lunch.menuDay.status !== "PUBLISHED" ||
                  lunch.menuDay.date !== todayStr ||
                  !lunch.isAvailable ||
                  isPastOrderCutoff(lunch.menuDay.date, lunch.menuDay.orderCutoff)
                ) {
                  return {
                    error: "Selected replacement Daily Lunch item is not available today.",
                    status: 400 as const,
                  };
                }
                const reserved = await reserveLunchItemStock(tx, {
                  lunchMenuItemId: lunch.id,
                  quantity: repQty,
                });
                proposedTotalGhs += lunch.priceGhs * repQty;
                amendmentItemsData.push({
                  originalOrderItemId: orig.id,
                  action: "SUBSTITUTE",
                  originalItemType: orig.itemType,
                  originalSkuId: orig.skuId,
                  originalLunchMenuItemId: orig.lunchMenuItemId,
                  originalProductName: orig.productName,
                  originalSkuName: orig.skuName,
                  originalUnitPriceGhs: orig.unitPriceGhs,
                  originalQuantity: orig.quantity,
                  originalCustomNotes: orig.customNotes,
                  replacementItemType: "DAILY_LUNCH",
                  replacementSkuId: null,
                  replacementLunchMenuItemId: lunch.id,
                  replacementProductName: lunch.name,
                  replacementSkuName: `Today's Lunch • ${lunch.category}`,
                  replacementUnitPriceGhs: lunch.priceGhs,
                  replacementQuantity: repQty,
                  replacementCustomNotes: null,
                  replacementReserved: reserved,
                });
              } else {
                const repSkuId =
                  typeof dec?.replacementSkuId === "string" ? dec.replacementSkuId.trim() : "";
                const repSku = repSkuId
                  ? await tx.productSku.findUnique({
                      where: { id: repSkuId },
                      include: { product: { include: { category: true } } },
                    })
                  : null;
                if (
                  !repSku ||
                  !repSku.isAvailable ||
                  !repSku.product.isAvailable ||
                  !repSku.product.category.isActive
                ) {
                  return {
                    error: "Selected replacement product/SKU is currently unavailable.",
                    status: 400 as const,
                  };
                }
                if (repSku.product.isCustomBuilder) {
                  return {
                    error: "Cannot substitute into an unconfigured custom builder product.",
                    status: 400 as const,
                  };
                }
                if (repSku.product.leadTimeHours > 0) {
                  const minMs = Date.now() + repSku.product.leadTimeHours * 60 * 60 * 1000 - 60_000;
                  if (!scheduledDate || scheduledDate.getTime() < minMs) {
                    return {
                      error: `${repSku.product.name} requires ${repSku.product.leadTimeHours}-hour advance scheduling.`,
                      status: 400 as const,
                    };
                  }
                }
                const resStock = await reserveCatalogSkuStock(tx, {
                  skuId: repSku.id,
                  quantity: repQty,
                  reference: existing.reference,
                  reason: `Reserved replacement for Order ${existing.reference}`,
                  actor: auth.actor,
                });
                proposedTotalGhs += repSku.priceGhs * repQty;
                amendmentItemsData.push({
                  originalOrderItemId: orig.id,
                  action: "SUBSTITUTE",
                  originalItemType: orig.itemType,
                  originalSkuId: orig.skuId,
                  originalLunchMenuItemId: orig.lunchMenuItemId,
                  originalProductName: orig.productName,
                  originalSkuName: orig.skuName,
                  originalUnitPriceGhs: orig.unitPriceGhs,
                  originalQuantity: orig.quantity,
                  originalCustomNotes: orig.customNotes,
                  replacementItemType: "CATALOG",
                  replacementSkuId: repSku.id,
                  replacementLunchMenuItemId: null,
                  replacementProductName: repSku.product.name,
                  replacementSkuName: repSku.name,
                  replacementUnitPriceGhs: repSku.priceGhs,
                  replacementQuantity: repQty,
                  replacementCustomNotes: null,
                  replacementReserved: resStock.reserved,
                });
              }
            }
          }

          if (!hasMutation) {
            return {
              error: "Select at least one unavailable item to remove or substitute, or confirm full availability.",
              status: 400 as const,
            };
          }
          if (keptOrSubstitutedCount === 0) {
            return {
              error: "All items were marked unavailable. Cancel the order instead of proposing an empty revision.",
              status: 400 as const,
            };
          }

          const now = new Date();
          const amendmentDeadline = new Date(now.getTime() + reviewMinutes * 60 * 1000);
          const nextRevision = (existing.amendments[0]?.revisionNumber ?? 0) + 1;

          const claimedOrder = await tx.order.updateMany({
            where: { id: existing.id, status: existing.status },
            data: {
              status: "AMENDMENT_PENDING_CUSTOMER",
              originalTotalGhs: existing.originalTotalGhs ?? existing.totalGhs,
              amendmentDeadline,
            },
          });
          if (claimedOrder.count !== 1) {
            return { conflict: true as const };
          }

          await tx.orderAmendment.create({
            data: {
              orderId: existing.id,
              revisionNumber: nextRevision,
              status: "PENDING_CUSTOMER",
              proposedByActorId: auth.actor.userId,
              proposedByRole: auth.role,
              proposedByLabel: actorDisplay,
              previousTotalGhs: existing.totalGhs,
              proposedTotalGhs,
              supervisorNote,
              items: { create: amendmentItemsData },
            },
          });

          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "AMENDMENT_PENDING_CUSTOMER",
              note: supervisorNote
                ? `Revised order proposed (Rev ${nextRevision}): ${supervisorNote}`
                : `Revised order proposed (Rev ${nextRevision}). Awaiting customer review.`,
            },
          });

          const updated = await tx.order.findUnique({
            where: { id: existing.id },
            include: {
              items: true,
              amendments: { include: { items: true }, orderBy: { revisionNumber: "desc" } },
              trackingEvents: { orderBy: { createdAt: "desc" } },
            },
          });
          return { order: updated, revisionNumber: nextRevision };
        });

        if ("error" in proposeResult && proposeResult.error) {
          return NextResponse.json({ error: proposeResult.error }, { status: proposeResult.status });
        }
        if ("conflict" in proposeResult && proposeResult.conflict) {
          return NextResponse.json(
            { error: "Order status changed concurrently. Please refresh and try again." },
            { status: 409 }
          );
        }

        const updated = proposeResult.order!;
        await writeAuditLog({
          actor: auth.actor,
          actorRole: auth.role,
          action: "ORDER_AMENDMENT_PROPOSED",
          entityType: "Order",
          entityId: updated.id,
          entityName: updated.reference,
          newValue: `Revision ${proposeResult.revisionNumber}`,
          reason: supervisorNote,
        });

        return NextResponse.json({
          order: redactOrderForRole(updated as unknown as Record<string, unknown>, auth.role),
        });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Could not propose order amendment." },
          { status: 400 }
        );
      }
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
      !SUPERVISOR_PREPAYMENT_STATUSES.includes(existing.status)
    ) {
      return NextResponse.json(
        { error: "Supervisors may only confirm or reject pre-payment orders." },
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

        if (existing.status === "AMENDMENT_PENDING_CUSTOMER") {
          const openAmendments = await tx.orderAmendment.findMany({
            where: { orderId, status: "PENDING_CUSTOMER" },
            select: { id: true },
          });
          for (const am of openAmendments) {
            await releaseAmendmentReplacements(tx, {
              amendmentId: am.id,
              orderReference: existing.reference,
              reason: releaseReason,
              actor: auth.actor,
            });
            await tx.orderAmendment.updateMany({
              where: { id: am.id, status: "PENDING_CUSTOMER" },
              data: { status, respondedAt: new Date() },
            });
          }
        }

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
      } else if (
        (existing.status === "AWAITING_AVAILABILITY" || existing.status === "AMENDMENT_ACCEPTED") &&
        status === "PENDING_PAYMENT"
      ) {
        const requiresReservedStock = existing.items.some(
          (it) => Boolean(it.sku?.trackInventory) || it.lunchMenuItem?.stock != null
        );
        if (requiresReservedStock && existing.inventoryStatus !== "RESERVED") {
          return { conflict: true as const };
        }

        const now = new Date();
        const paymentDeadline = new Date(now.getTime() + 30 * 60 * 1000);
        const claimed = await tx.order.updateMany({
          where: { id: orderId, status: existing.status },
          data: {
            status: "PENDING_PAYMENT",
            paymentDeadline,
            availabilityConfirmedAt: now,
            finalConfirmDeadline: null,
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
          data: {
            status,
            ...(status === "CONFIRMED"
              ? { paymentConfirmedAt: existing.paymentConfirmedAt ?? new Date() }
              : {}),
          },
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

    return NextResponse.json({
      order: redactOrderForRole(order as unknown as Record<string, unknown>, auth.role),
    });
  } catch {
    return NextResponse.json({ error: "Could not update order." }, { status: 500 });
  }
}

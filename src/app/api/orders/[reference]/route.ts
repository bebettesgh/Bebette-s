import { NextResponse } from "next/server";
import {
  releaseAmendmentReplacements,
  releaseCatalogSkuStock,
  releaseLunchItemStock,
  releaseOrderReservation,
} from "@/lib/orderInventory";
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
        amendments: {
          include: { items: true },
          orderBy: { revisionNumber: "desc" },
        },
        trackingEvents: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (
      order.status === "AMENDMENT_PENDING_CUSTOMER" &&
      order.amendmentDeadline &&
      new Date() > order.amendmentDeadline
    ) {
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        const openAmendments = await tx.orderAmendment.findMany({
          where: { orderId: order!.id, status: "PENDING_CUSTOMER" },
          select: { id: true },
        });
        for (const am of openAmendments) {
          await releaseAmendmentReplacements(tx, {
            amendmentId: am.id,
            orderReference: order!.reference,
            reason: `Amendment review expired for Order ${order!.reference}`,
          });
          await tx.orderAmendment.updateMany({
            where: { id: am.id, status: "PENDING_CUSTOMER" },
            data: { status: "EXPIRED", respondedAt: now },
          });
        }

        const released = await releaseOrderReservation(tx, {
          orderId: order!.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["AMENDMENT_PENDING_CUSTOMER"],
          reason: "Customer amendment review window expired",
        });
        if (released.transitioned) {
          await tx.trackingEvent.create({
            data: {
              orderId: order!.id,
              status: "EXPIRED",
              note: "Revised order offer expired before customer response — order cancelled and items released.",
            },
          });
        }
      });

      order = await prisma.order.findUnique({
        where: { reference: normalizedRef },
        include: {
          items: true,
          amendments: {
            include: { items: true },
            orderBy: { revisionNumber: "desc" },
          },
          trackingEvents: { orderBy: { createdAt: "asc" } },
        },
      });
    }

    if (
      order &&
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
          amendments: {
            include: { items: true },
            orderBy: { revisionNumber: "desc" },
          },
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

    if (action === "RESPOND_AMENDMENT") {
      const amendmentId = typeof body.amendmentId === "string" ? body.amendmentId.trim() : "";
      const revisionNumber = Number(body.revisionNumber);
      const decision = typeof body.decision === "string" ? body.decision.trim().toUpperCase() : "";
      const customerNote =
        typeof body.customerNote === "string" && body.customerNote.trim()
          ? body.customerNote.trim().slice(0, 500)
          : null;

      if (
        !amendmentId ||
        !Number.isInteger(revisionNumber) ||
        !["ACCEPT", "REQUEST_RE_AMENDMENT", "CANCEL"].includes(decision)
      ) {
        return NextResponse.json(
          { error: "Valid amendmentId, revisionNumber, and decision are required." },
          { status: 400 }
        );
      }

      const finalConfirmMinutes = Math.max(
        15,
        Math.round(Number(process.env.ORDER_FINAL_CONFIRM_MINUTES) || 60)
      );

      const respondResult = await prisma.$transaction(async (tx) => {
        const existing = await tx.order.findUnique({
          where: { reference: normalizedRef },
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
          throw new PaymentSubmissionError("Order not found.", 404);
        }
        if (existing.status !== "AMENDMENT_PENDING_CUSTOMER") {
          throw new PaymentSubmissionError(
            "This order is no longer awaiting a customer amendment decision.",
            409
          );
        }

        const now = new Date();
        if (existing.amendmentDeadline && now > existing.amendmentDeadline) {
          const openAmendments = await tx.orderAmendment.findMany({
            where: { orderId: existing.id, status: "PENDING_CUSTOMER" },
            select: { id: true },
          });
          for (const am of openAmendments) {
            await releaseAmendmentReplacements(tx, {
              amendmentId: am.id,
              orderReference: existing.reference,
              reason: `Amendment review expired for Order ${existing.reference}`,
            });
            await tx.orderAmendment.updateMany({
              where: { id: am.id, status: "PENDING_CUSTOMER" },
              data: { status: "EXPIRED", respondedAt: now },
            });
          }
          await releaseOrderReservation(tx, {
            orderId: existing.id,
            targetStatus: "EXPIRED",
            eligibleStatuses: ["AMENDMENT_PENDING_CUSTOMER"],
            reason: "Customer amendment review window expired",
          });
          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "EXPIRED",
              note: "Revised order offer expired before customer response — order cancelled and items released.",
            },
          });
          throw new PaymentSubmissionError(
            "The amendment review window has expired and the order was cancelled.",
            400
          );
        }

        const nextAmendmentStatus =
          decision === "ACCEPT"
            ? "ACCEPTED"
            : decision === "REQUEST_RE_AMENDMENT"
              ? "RE_AMENDMENT_REQUESTED"
              : "CANCELLED";

        const claimedAmendment = await tx.orderAmendment.updateMany({
          where: {
            id: amendmentId,
            orderId: existing.id,
            revisionNumber,
            status: "PENDING_CUSTOMER",
          },
          data: {
            status: nextAmendmentStatus,
            respondedAt: now,
            customerNote,
          },
        });
        if (claimedAmendment.count !== 1) {
          throw new PaymentSubmissionError(
            "This amendment revision is no longer active. Please refresh and check the latest revision.",
            409
          );
        }

        const amendment = await tx.orderAmendment.findUnique({
          where: { id: amendmentId },
          include: { items: true },
        });
        if (!amendment) {
          throw new PaymentSubmissionError("Amendment revision not found.", 404);
        }

        if (decision === "CANCEL") {
          await releaseAmendmentReplacements(tx, {
            amendmentId: amendment.id,
            orderReference: existing.reference,
            reason: customerNote || `Customer cancelled Order ${existing.reference} during amendment review`,
          });
          const released = await releaseOrderReservation(tx, {
            orderId: existing.id,
            targetStatus: "CANCELLED",
            eligibleStatuses: ["AMENDMENT_PENDING_CUSTOMER"],
            reason: customerNote || "Customer cancelled order during amendment review",
          });
          if (!released.transitioned) {
            throw new PaymentSubmissionError(
              "Order status changed concurrently. Please refresh.",
              409
            );
          }
          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "CANCELLED",
              note: customerNote
                ? `Customer declined revised order (${customerNote}). Items released.`
                : "Customer declined revised order — order cancelled and items released.",
            },
          });
        } else if (decision === "REQUEST_RE_AMENDMENT") {
          await releaseAmendmentReplacements(tx, {
            amendmentId: amendment.id,
            orderReference: existing.reference,
            reason: `Customer requested another amendment for Order ${existing.reference}`,
          });
          const claimedOrder = await tx.order.updateMany({
            where: { id: existing.id, status: "AMENDMENT_PENDING_CUSTOMER" },
            data: {
              status: "AWAITING_AVAILABILITY",
              amendmentDeadline: null,
              availabilityEscalatedAt: null,
            },
          });
          if (claimedOrder.count !== 1) {
            throw new PaymentSubmissionError(
              "Order status changed concurrently. Please refresh.",
              409
            );
          }
          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "AWAITING_AVAILABILITY",
              note: customerNote
                ? `Customer requested another amendment: ${customerNote}`
                : "Customer requested another amendment from Bebette's.",
            },
          });
        } else {
          // ACCEPT: atomically claim Order first so no duplicate acceptance can occur
          const finalConfirmDeadline = new Date(now.getTime() + finalConfirmMinutes * 60 * 1000);
          const claimedOrder = await tx.order.updateMany({
            where: { id: existing.id, status: "AMENDMENT_PENDING_CUSTOMER" },
            data: {
              status: "AMENDMENT_ACCEPTED",
              originalTotalGhs: existing.originalTotalGhs ?? existing.totalGhs,
              totalGhs: amendment.proposedTotalGhs,
              amendmentDeadline: null,
              finalConfirmDeadline,
              finalConfirmEscalatedAt: null,
            },
          });
          if (claimedOrder.count !== 1) {
            throw new PaymentSubmissionError(
              "Order status changed concurrently. Please refresh.",
              409
            );
          }

          const origItemById = new Map(existing.items.map((it) => [it.id, it]));
          for (const amItem of amendment.items) {
            const origItem = amItem.originalOrderItemId
              ? origItemById.get(amItem.originalOrderItemId)
              : undefined;

            if (amItem.action === "REMOVE" && origItem) {
              if (existing.inventoryStatus === "RESERVED") {
                if (origItem.itemType === "DAILY_LUNCH" && origItem.lunchMenuItemId) {
                  await releaseLunchItemStock(tx, {
                    lunchMenuItemId: origItem.lunchMenuItemId,
                    quantity: origItem.quantity,
                  });
                } else if (origItem.skuId) {
                  await releaseCatalogSkuStock(tx, {
                    skuId: origItem.skuId,
                    quantity: origItem.quantity,
                    reference: existing.reference,
                    reason: `Removed by accepted amendment rev ${amendment.revisionNumber} on Order ${existing.reference}`,
                  });
                }
              }
              await tx.orderItem.delete({ where: { id: origItem.id } });
            } else if (amItem.action === "SUBSTITUTE" && origItem) {
              if (existing.inventoryStatus === "RESERVED") {
                if (origItem.itemType === "DAILY_LUNCH" && origItem.lunchMenuItemId) {
                  await releaseLunchItemStock(tx, {
                    lunchMenuItemId: origItem.lunchMenuItemId,
                    quantity: origItem.quantity,
                  });
                } else if (origItem.skuId) {
                  await releaseCatalogSkuStock(tx, {
                    skuId: origItem.skuId,
                    quantity: origItem.quantity,
                    reference: existing.reference,
                    reason: `Substituted by accepted amendment rev ${amendment.revisionNumber} on Order ${existing.reference}`,
                  });
                }
              }
              await tx.orderItem.update({
                where: { id: origItem.id },
                data: {
                  itemType: amItem.replacementItemType || "CATALOG",
                  skuId: amItem.replacementSkuId,
                  lunchMenuItemId: amItem.replacementLunchMenuItemId,
                  productName: amItem.replacementProductName || origItem.productName,
                  skuName: amItem.replacementSkuName || origItem.skuName,
                  unitPriceGhs: amItem.replacementUnitPriceGhs ?? origItem.unitPriceGhs,
                  quantity: amItem.replacementQuantity ?? origItem.quantity,
                  customNotes: amItem.replacementCustomNotes ?? null,
                },
              });
              if (amItem.replacementReserved) {
                await tx.orderAmendmentItem.update({
                  where: { id: amItem.id },
                  data: { replacementReserved: false },
                });
              }
            }
          }

          const finalItems = await tx.orderItem.findMany({
            where: { orderId: existing.id },
            include: {
              sku: { select: { trackInventory: true } },
              lunchMenuItem: { select: { stock: true } },
            },
          });
          const hasAnyLunch = finalItems.some((i) => i.itemType === "DAILY_LUNCH");
          const hasAnyCatalog = finalItems.some((i) => i.itemType !== "DAILY_LUNCH");
          const nextOrderType =
            hasAnyLunch && hasAnyCatalog ? "MIXED" : hasAnyLunch ? "DAILY_LUNCH" : "STANDARD";
          const hasAnyReserved = finalItems.some(
            (i) => Boolean(i.sku?.trackInventory) || i.lunchMenuItem?.stock != null
          );
          await tx.order.update({
            where: { id: existing.id },
            data: {
              orderType: nextOrderType,
              inventoryStatus: hasAnyReserved ? "RESERVED" : "NONE",
            },
          });

          await tx.trackingEvent.create({
            data: {
              orderId: existing.id,
              status: "AMENDMENT_ACCEPTED",
              note: `Customer accepted revised order (Rev ${amendment.revisionNumber}, GHS ${amendment.proposedTotalGhs}). Awaiting final confirmation.`,
            },
          });
        }

        return tx.order.findUnique({
          where: { id: existing.id },
          include: {
            items: true,
            amendments: {
              include: { items: true },
              orderBy: { revisionNumber: "desc" },
            },
            trackingEvents: { orderBy: { createdAt: "asc" } },
          },
        });
      });

      return NextResponse.json({
        order: respondResult ? sanitizeCustomerOrder(respondResult) : null,
      });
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

import type { AuthActor } from "@/lib/adminAuth";
import { releaseOrderReservation } from "@/lib/orderInventory";
import { prisma } from "@/lib/prisma";

export interface ExpireBatchResult {
  scanned: number;
  expiredCount: number;
  skippedCount: number;
  failedCount: number;
  expiredReferences: string[];
  hasMore: boolean;
}

export async function expireOverdueOrders(options?: {
  batchSize?: number;
  actor?: AuthActor | null;
}): Promise<ExpireBatchResult> {
  const batchSize = Math.min(100, Math.max(1, options?.batchSize ?? 50));
  const now = new Date();

  const candidates = await prisma.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      paymentDeadline: { not: null, lt: now },
    },
    orderBy: { paymentDeadline: "asc" },
    take: batchSize + 1,
    select: { id: true, reference: true },
  });

  const hasMore = candidates.length > batchSize;
  const batch = hasMore ? candidates.slice(0, batchSize) : candidates;

  let expiredCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const expiredReferences: string[] = [];

  for (const candidate of batch) {
    try {
      const transitioned = await prisma.$transaction(async (tx) => {
        const res = await releaseOrderReservation(tx, {
          orderId: candidate.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["PENDING_PAYMENT"],
          reason: "30-minute payment window expired",
          actor: options?.actor ?? null,
        });

        if (!res.transitioned) {
          return false;
        }

        await tx.trackingEvent.create({
          data: {
            orderId: candidate.id,
            status: "EXPIRED",
            note: "Payment window expired — order cancelled and items released.",
          },
        });
        return true;
      });

      if (transitioned) {
        expiredCount++;
        expiredReferences.push(candidate.reference);
      } else {
        skippedCount++;
      }
    } catch {
      failedCount++;
    }
  }

  return {
    scanned: batch.length,
    expiredCount,
    skippedCount,
    failedCount,
    expiredReferences,
    hasMore,
  };
}

export async function escalateOverdueAvailabilityReviews(options?: {
  batchSize?: number;
}): Promise<{ escalatedCount: number; escalatedReferences: string[] }> {
  const batchSize = Math.min(100, Math.max(1, options?.batchSize ?? 50));
  const now = new Date();

  const overdue = await prisma.order.findMany({
    where: {
      status: "AWAITING_AVAILABILITY",
      availabilityReviewDeadline: { not: null, lt: now },
      availabilityEscalatedAt: null,
    },
    orderBy: { availabilityReviewDeadline: "asc" },
    take: batchSize,
    select: { id: true, reference: true },
  });

  const escalatedReferences: string[] = [];
  for (const ord of overdue) {
    const claimed = await prisma.order.updateMany({
      where: {
        id: ord.id,
        status: "AWAITING_AVAILABILITY",
        availabilityEscalatedAt: null,
      },
      data: { availabilityEscalatedAt: now },
    });
    if (claimed.count === 1) {
      escalatedReferences.push(ord.reference);
      await prisma.auditLog.create({
        data: {
          actorRole: "system",
          actorLabel: "schedule",
          action: "ORDER_AVAILABILITY_REVIEW_OVERDUE",
          entityType: "Order",
          entityId: ord.id,
          entityName: ord.reference,
          reason: "Order exceeded availability-review SLA; stock reservation held for staff escalation.",
        },
      });
    }
  }

  return {
    escalatedCount: escalatedReferences.length,
    escalatedReferences,
  };
}

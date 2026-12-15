import type { AuthActor } from "@/lib/adminAuth";
import { releaseAmendmentReplacements, releaseOrderReservation } from "@/lib/orderInventory";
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

export async function expireOverdueAmendments(options?: {
  batchSize?: number;
  actor?: AuthActor | null;
}): Promise<{ expiredCount: number; expiredReferences: string[] }> {
  const batchSize = Math.min(100, Math.max(1, options?.batchSize ?? 50));
  const now = new Date();

  const candidates = await prisma.order.findMany({
    where: {
      status: "AMENDMENT_PENDING_CUSTOMER",
      amendmentDeadline: { not: null, lt: now },
    },
    orderBy: { amendmentDeadline: "asc" },
    take: batchSize,
    select: { id: true, reference: true },
  });

  const expiredReferences: string[] = [];
  for (const ord of candidates) {
    try {
      const transitioned = await prisma.$transaction(async (tx) => {
        const openAmendments = await tx.orderAmendment.findMany({
          where: { orderId: ord.id, status: "PENDING_CUSTOMER" },
          select: { id: true },
        });
        for (const am of openAmendments) {
          await releaseAmendmentReplacements(tx, {
            amendmentId: am.id,
            orderReference: ord.reference,
            reason: `Amendment review expired for Order ${ord.reference}`,
            actor: options?.actor ?? null,
          });
          await tx.orderAmendment.updateMany({
            where: { id: am.id, status: "PENDING_CUSTOMER" },
            data: { status: "EXPIRED", respondedAt: now },
          });
        }

        const released = await releaseOrderReservation(tx, {
          orderId: ord.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["AMENDMENT_PENDING_CUSTOMER"],
          reason: "Customer amendment review window expired",
          actor: options?.actor ?? null,
        });

        if (released.transitioned) {
          await tx.trackingEvent.create({
            data: {
              orderId: ord.id,
              status: "EXPIRED",
              note: "Revised order offer expired before customer response — order cancelled and items released.",
            },
          });
          return true;
        }
        return false;
      });
      if (transitioned) expiredReferences.push(ord.reference);
    } catch {
      // Continue processing remaining candidates safely.
    }
  }

  return { expiredCount: expiredReferences.length, expiredReferences };
}

export async function escalateOverdueFinalConfirmations(options?: {
  batchSize?: number;
  actor?: AuthActor | null;
}): Promise<{
  escalatedCount: number;
  escalatedReferences: string[];
  expiredCount: number;
  expiredReferences: string[];
}> {
  const batchSize = Math.min(100, Math.max(1, options?.batchSize ?? 50));
  const now = new Date();
  const hardExpireMinutes = Math.max(
    30,
    Math.round(Number(process.env.ORDER_FINAL_CONFIRM_HARD_EXPIRE_MINUTES) || 240)
  );
  const hardExpireCutoff = new Date(now.getTime() - hardExpireMinutes * 60 * 1000);

  // 1. Escalate overdue AMENDMENT_ACCEPTED orders past finalConfirmDeadline
  const overdue = await prisma.order.findMany({
    where: {
      status: "AMENDMENT_ACCEPTED",
      finalConfirmDeadline: { not: null, lt: now },
      finalConfirmEscalatedAt: null,
    },
    orderBy: { finalConfirmDeadline: "asc" },
    take: batchSize,
    select: { id: true, reference: true },
  });

  const escalatedReferences: string[] = [];
  for (const ord of overdue) {
    const claimed = await prisma.order.updateMany({
      where: {
        id: ord.id,
        status: "AMENDMENT_ACCEPTED",
        finalConfirmEscalatedAt: null,
      },
      data: { finalConfirmEscalatedAt: now },
    });
    if (claimed.count === 1) {
      escalatedReferences.push(ord.reference);
      await prisma.auditLog.create({
        data: {
          actorRole: "system",
          actorLabel: "schedule",
          action: "ORDER_FINAL_CONFIRM_OVERDUE",
          entityType: "Order",
          entityId: ord.id,
          entityName: ord.reference,
          reason: "Accepted amendment exceeded final-confirmation SLA; escalated for administrator/supervisor review.",
        },
      });
    }
  }

  // 2. Hard-expire unattended AMENDMENT_ACCEPTED orders past hardExpireCutoff so stock is never locked indefinitely
  const hardExpired = await prisma.order.findMany({
    where: {
      status: "AMENDMENT_ACCEPTED",
      finalConfirmDeadline: { not: null, lt: hardExpireCutoff },
    },
    orderBy: { finalConfirmDeadline: "asc" },
    take: batchSize,
    select: { id: true, reference: true },
  });

  const expiredReferences: string[] = [];
  for (const ord of hardExpired) {
    try {
      const transitioned = await prisma.$transaction(async (tx) => {
        const released = await releaseOrderReservation(tx, {
          orderId: ord.id,
          targetStatus: "EXPIRED",
          eligibleStatuses: ["AMENDMENT_ACCEPTED"],
          reason: "Final confirmation window expired after escalation",
          actor: options?.actor ?? null,
        });
        if (released.transitioned) {
          await tx.trackingEvent.create({
            data: {
              orderId: ord.id,
              status: "EXPIRED",
              note: "Accepted order expired before final confirmation — order cancelled and items released.",
            },
          });
          return true;
        }
        return false;
      });
      if (transitioned) expiredReferences.push(ord.reference);
    } catch {
      // Continue processing remaining candidates safely.
    }
  }

  return {
    escalatedCount: escalatedReferences.length,
    escalatedReferences,
    expiredCount: expiredReferences.length,
    expiredReferences,
  };
}

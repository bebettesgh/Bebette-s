import { handleSchedule } from "@vercel/schedules";
import {
  escalateOverdueAvailabilityReviews,
  escalateOverdueFinalConfirmations,
  expireOverdueAmendments,
  expireOverdueOrders,
} from "@/lib/orderExpiry";

export const POST = handleSchedule(async (metadata) => {
  const [result, escalation, amendmentExpiry, finalConfirm] = await Promise.all([
    expireOverdueOrders({ batchSize: 50 }),
    escalateOverdueAvailabilityReviews({ batchSize: 50 }),
    expireOverdueAmendments({ batchSize: 50 }),
    escalateOverdueFinalConfirmations({ batchSize: 50 }),
  ]);
  console.log(
    JSON.stringify({
      event: "schedule_expire_orders",
      scheduleName: metadata.name,
      executionId: metadata.executionId,
      scheduledAt: metadata.scheduledAt.toISOString(),
      scanned: result.scanned,
      expiredCount: result.expiredCount,
      skippedCount: result.skippedCount,
      failedCount: result.failedCount,
      hasMore: result.hasMore,
      escalatedAvailabilityCount: escalation.escalatedCount,
      expiredAmendmentsCount: amendmentExpiry.expiredCount,
      escalatedFinalConfirmCount: finalConfirm.escalatedCount,
      expiredFinalConfirmCount: finalConfirm.expiredCount,
    })
  );
});

-- Approved Loyalty Policy & Administrative Refunds (Additive Only)

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "payment_confirmed_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "refunded_amount_ghs" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "order_refund" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "amount_ghs" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_role" TEXT NOT NULL,
    "actor_label" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_refund_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "order_refund_order_id_idempotency_key_key" ON "order_refund"("order_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "order_refund_order_id_idx" ON "order_refund"("order_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'order_refund_order_id_fkey'
  ) THEN
    ALTER TABLE "order_refund"
      ADD CONSTRAINT "order_refund_order_id_fkey"
      FOREIGN KEY ("order_id") REFERENCES "Order"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Conservative historical payment-confirmation backfill:
-- Only backfill orders in CONFIRMED+ stages that have explicit confirmation evidence
-- (CONFIRMED TrackingEvent, ORDER_STATUS_UPDATED->CONFIRMED AuditLog, or committed_at).
UPDATE "Order" AS o
SET "payment_confirmed_at" = COALESCE(
  (
    SELECT MIN(te."createdAt")
    FROM "TrackingEvent" AS te
    WHERE te."orderId" = o."id" AND te."status" = 'CONFIRMED'
  ),
  (
    SELECT MIN(al."created_at")
    FROM "audit_log" AS al
    WHERE al."entity_type" = 'Order'
      AND al."entity_id" = o."id"
      AND al."action" = 'ORDER_STATUS_UPDATED'
      AND al."new_value" = 'CONFIRMED'
  ),
  o."committed_at"
)
WHERE o."payment_confirmed_at" IS NULL
  AND o."status" IN ('CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'COMPLETED')
  AND (
    o."committed_at" IS NOT NULL
    OR EXISTS (
      SELECT 1 FROM "TrackingEvent" AS te
      WHERE te."orderId" = o."id" AND te."status" = 'CONFIRMED'
    )
    OR EXISTS (
      SELECT 1 FROM "audit_log" AS al
      WHERE al."entity_type" = 'Order'
        AND al."entity_id" = o."id"
        AND al."action" = 'ORDER_STATUS_UPDATED'
        AND al."new_value" = 'CONFIRMED'
    )
  );

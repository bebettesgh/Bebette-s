-- Phase 2.5: Additive Awaiting Availability Order Lifecycle

ALTER TABLE "Order" ALTER COLUMN "paymentDeadline" DROP NOT NULL;
ALTER TABLE "Order" ALTER COLUMN "status" SET DEFAULT 'AWAITING_AVAILABILITY';

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "availability_review_deadline" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "availability_confirmed_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "availability_escalated_at" TIMESTAMP(3);

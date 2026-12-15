-- Phase 2.6: Additive Partial Availability & Order Amendment Lifecycle

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "original_total_ghs" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "amendment_deadline" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "final_confirm_deadline" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "final_confirm_escalated_at" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "order_amendment" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING_CUSTOMER',
  "proposed_by_actor_id" TEXT,
  "proposed_by_role" TEXT NOT NULL,
  "proposed_by_label" TEXT,
  "previous_total_ghs" INTEGER NOT NULL,
  "proposed_total_ghs" INTEGER NOT NULL,
  "supervisor_note" TEXT,
  "customer_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "responded_at" TIMESTAMP(3),
  CONSTRAINT "order_amendment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "order_amendment_item" (
  "id" TEXT NOT NULL,
  "amendment_id" TEXT NOT NULL,
  "original_order_item_id" TEXT,
  "action" TEXT NOT NULL,
  "original_item_type" TEXT NOT NULL DEFAULT 'CATALOG',
  "original_sku_id" TEXT,
  "original_lunch_menu_item_id" TEXT,
  "original_product_name" TEXT NOT NULL,
  "original_sku_name" TEXT NOT NULL,
  "original_unit_price_ghs" INTEGER NOT NULL,
  "original_quantity" INTEGER NOT NULL,
  "original_custom_notes" TEXT,
  "replacement_item_type" TEXT,
  "replacement_sku_id" TEXT,
  "replacement_lunch_menu_item_id" TEXT,
  "replacement_product_name" TEXT,
  "replacement_sku_name" TEXT,
  "replacement_unit_price_ghs" INTEGER,
  "replacement_quantity" INTEGER,
  "replacement_custom_notes" TEXT,
  "replacement_reserved" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "order_amendment_item_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "order_amendment_order_id_revision_number_key"
  ON "order_amendment"("order_id", "revision_number");

CREATE INDEX IF NOT EXISTS "order_amendment_order_id_status_idx"
  ON "order_amendment"("order_id", "status");

CREATE INDEX IF NOT EXISTS "order_amendment_item_amendment_id_idx"
  ON "order_amendment_item"("amendment_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'order_amendment_order_id_fkey'
  ) THEN
    ALTER TABLE "order_amendment"
      ADD CONSTRAINT "order_amendment_order_id_fkey"
      FOREIGN KEY ("order_id") REFERENCES "Order"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'order_amendment_item_amendment_id_fkey'
  ) THEN
    ALTER TABLE "order_amendment_item"
      ADD CONSTRAINT "order_amendment_item_amendment_id_fkey"
      FOREIGN KEY ("amendment_id") REFERENCES "order_amendment"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

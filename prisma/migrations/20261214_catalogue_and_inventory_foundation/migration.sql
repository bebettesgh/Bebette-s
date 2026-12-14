-- Phase 2.2A: Additive Catalogue, Presentation, Promo, Custom Builder & Inventory Foundation

ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "anchorId" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "tagline" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "highlightNote" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "artKind" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "hue" INTEGER;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "artKind" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "hue" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isBestSeller" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isHighlight" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "freshnessNote" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "promoBadge" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "promoWasGhs" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "promoStartsAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "promoEndsAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "builderConfig" JSONB;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ProductSku" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductSku" ADD COLUMN IF NOT EXISTS "trackInventory" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductSku" ADD COLUMN IF NOT EXISTS "stockQuantity" INTEGER;
ALTER TABLE "ProductSku" ADD COLUMN IF NOT EXISTS "lowStockThreshold" INTEGER;
ALTER TABLE "ProductSku" ADD COLUMN IF NOT EXISTS "hueShift" INTEGER;

CREATE TABLE IF NOT EXISTS "inventory_movement" (
  "id" TEXT NOT NULL,
  "sku_id" TEXT NOT NULL,
  "actor_id" TEXT,
  "actor_role" TEXT NOT NULL,
  "actor_label" TEXT,
  "change_type" TEXT NOT NULL,
  "quantity_delta" INTEGER NOT NULL,
  "previous_stock" INTEGER,
  "new_stock" INTEGER,
  "reason" TEXT,
  "reference_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "inventory_movement_sku_id_idx" ON "inventory_movement"("sku_id");
CREATE INDEX IF NOT EXISTS "inventory_movement_actor_id_idx" ON "inventory_movement"("actor_id");
CREATE INDEX IF NOT EXISTS "inventory_movement_created_at_idx" ON "inventory_movement"("created_at");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_movement_sku_id_fkey') THEN
    ALTER TABLE "inventory_movement"
      ADD CONSTRAINT "inventory_movement_sku_id_fkey"
      FOREIGN KEY ("sku_id") REFERENCES "ProductSku"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_movement_actor_id_fkey') THEN
    ALTER TABLE "inventory_movement"
      ADD CONSTRAINT "inventory_movement_actor_id_fkey"
      FOREIGN KEY ("actor_id") REFERENCES "staff_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

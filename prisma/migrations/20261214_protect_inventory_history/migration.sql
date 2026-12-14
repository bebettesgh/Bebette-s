-- Phase 2.2C: Protect historical InventoryMovement records from cascade deletion

ALTER TABLE "inventory_movement" ALTER COLUMN "sku_id" DROP NOT NULL;
ALTER TABLE "inventory_movement" ADD COLUMN IF NOT EXISTS "sku_name" TEXT;

ALTER TABLE "inventory_movement" DROP CONSTRAINT IF EXISTS "inventory_movement_sku_id_fkey";

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_movement_sku_id_fkey') THEN
    ALTER TABLE "inventory_movement"
      ADD CONSTRAINT "inventory_movement_sku_id_fkey"
      FOREIGN KEY ("sku_id") REFERENCES "ProductSku"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

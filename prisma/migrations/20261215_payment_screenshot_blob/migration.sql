-- Phase 2.5: Private Vercel Blob Payment Screenshot Reference

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "payment_screenshot_path" TEXT;

-- Phase 2.5: Customer WhatsApp Send Acknowledgement (Informational)

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "whatsapp_acknowledged_at" TIMESTAMP(3);

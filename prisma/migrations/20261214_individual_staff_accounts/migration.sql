-- Additive migration for Individual Staff Accounts and Audit/Operational attribution

CREATE TABLE IF NOT EXISTS "staff_account" (
  "id" TEXT NOT NULL,
  "username" TEXT NOT NULL,
  "email" TEXT,
  "full_name" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "token_version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_account_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "staff_account_username_key" ON "staff_account"("username");
CREATE UNIQUE INDEX IF NOT EXISTS "staff_account_email_key" ON "staff_account"("email");

ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "actor_id" TEXT;
ALTER TABLE "audit_log" ADD COLUMN IF NOT EXISTS "actor_label" TEXT;
ALTER TABLE "operational_report" ADD COLUMN IF NOT EXISTS "author_id" TEXT;
ALTER TABLE "operational_report" ADD COLUMN IF NOT EXISTS "author_label" TEXT;

CREATE INDEX IF NOT EXISTS "audit_log_actor_id_idx" ON "audit_log"("actor_id");
CREATE INDEX IF NOT EXISTS "operational_report_author_id_idx" ON "operational_report"("author_id");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_log_actor_id_fkey') THEN
    ALTER TABLE "audit_log"
      ADD CONSTRAINT "audit_log_actor_id_fkey"
      FOREIGN KEY ("actor_id") REFERENCES "staff_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'operational_report_author_id_fkey') THEN
    ALTER TABLE "operational_report"
      ADD CONSTRAINT "operational_report_author_id_fkey"
      FOREIGN KEY ("author_id") REFERENCES "staff_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

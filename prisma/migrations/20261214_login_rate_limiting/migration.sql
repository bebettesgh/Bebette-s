-- Additive migration for persistent serverless-compatible admin login rate limiting

CREATE TABLE IF NOT EXISTS "login_attempt" (
  "key" TEXT NOT NULL,
  "ip_key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "window_start" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "blocked_until" TIMESTAMP(3),
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_attempt_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "login_attempt_ip_key_idx" ON "login_attempt"("ip_key");
CREATE INDEX IF NOT EXISTS "login_attempt_window_start_idx" ON "login_attempt"("window_start");

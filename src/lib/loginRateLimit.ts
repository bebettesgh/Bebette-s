import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_TARGET_ATTEMPTS = 5;
const MAX_IP_ATTEMPTS = 25;

interface MemoryBucket {
  count: number;
  windowStart: number;
  blockedUntil: number | null;
}

const memoryFallback = new Map<string, MemoryBucket>();

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function hashKey(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function buildKeys(ip: string, mode: "account" | "passcode", target: string) {
  const normalizedTarget = target.trim().toLowerCase() || "empty";
  const targetKey = hashKey(`target:${ip}:${mode}:${normalizedTarget}`);
  const ipKey = hashKey(`ip:${ip}`);
  return { targetKey, ipKey };
}

function checkMemoryBucket(key: string, limit: number, now: number): number | null {
  const bucket = memoryFallback.get(key);
  if (!bucket) return null;
  if (bucket.blockedUntil && bucket.blockedUntil > now) {
    return Math.max(1, Math.ceil((bucket.blockedUntil - now) / 1000));
  }
  if (now - bucket.windowStart < WINDOW_MS && bucket.count >= limit) {
    return Math.max(1, Math.ceil((bucket.windowStart + WINDOW_MS - now) / 1000));
  }
  return null;
}

function recordMemoryBucket(key: string, limit: number, now: number) {
  const existing = memoryFallback.get(key);
  if (!existing || now - existing.windowStart >= WINDOW_MS) {
    memoryFallback.set(key, { count: 1, windowStart: now, blockedUntil: null });
    return;
  }
  const nextCount = existing.count + 1;
  existing.count = nextCount;
  if (nextCount >= limit) {
    existing.blockedUntil = now + WINDOW_MS;
  }
}

export async function checkLoginRateLimit(
  req: Request,
  mode: "account" | "passcode",
  target: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const ip = getClientIp(req);
  const { targetKey, ipKey } = buildKeys(ip, mode, target);
  const now = Date.now();

  try {
    const rows = await prisma.loginAttempt.findMany({
      where: { key: { in: [targetKey, ipKey] } },
    });

    for (const row of rows) {
      const limit = row.key === targetKey ? MAX_TARGET_ATTEMPTS : MAX_IP_ATTEMPTS;
      if (row.blockedUntil && row.blockedUntil.getTime() > now) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((row.blockedUntil.getTime() - now) / 1000)),
        };
      }
      if (now - row.windowStart.getTime() < WINDOW_MS && row.count >= limit) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((row.windowStart.getTime() + WINDOW_MS - now) / 1000)),
        };
      }
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    const targetRetry = checkMemoryBucket(targetKey, MAX_TARGET_ATTEMPTS, now);
    const ipRetry = checkMemoryBucket(ipKey, MAX_IP_ATTEMPTS, now);
    const retry = Math.max(targetRetry ?? 0, ipRetry ?? 0);
    return { allowed: retry === 0, retryAfterSeconds: retry };
  }
}

async function incrementDbBucket(key: string, ipKey: string, limit: number, nowDate: Date) {
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });
  const nowMs = nowDate.getTime();
  if (!existing || nowMs - existing.windowStart.getTime() >= WINDOW_MS) {
    await prisma.loginAttempt.upsert({
      where: { key },
      create: { key, ipKey, count: 1, windowStart: nowDate, blockedUntil: null },
      update: { ipKey, count: 1, windowStart: nowDate, blockedUntil: null },
    });
    return;
  }
  const nextCount = existing.count + 1;
  const blockedUntil = nextCount >= limit ? new Date(nowMs + WINDOW_MS) : null;
  await prisma.loginAttempt.update({
    where: { key },
    data: { count: nextCount, blockedUntil },
  });
}

export async function recordFailedLogin(
  req: Request,
  mode: "account" | "passcode",
  target: string
): Promise<void> {
  const ip = getClientIp(req);
  const { targetKey, ipKey } = buildKeys(ip, mode, target);
  const nowDate = new Date();
  const nowMs = nowDate.getTime();

  try {
    await incrementDbBucket(targetKey, ipKey, MAX_TARGET_ATTEMPTS, nowDate);
    await incrementDbBucket(ipKey, ipKey, MAX_IP_ATTEMPTS, nowDate);
  } catch {
    recordMemoryBucket(targetKey, MAX_TARGET_ATTEMPTS, nowMs);
    recordMemoryBucket(ipKey, MAX_IP_ATTEMPTS, nowMs);
  }
}

export async function clearLoginRateLimit(
  req: Request,
  mode: "account" | "passcode",
  target: string
): Promise<void> {
  const ip = getClientIp(req);
  const { targetKey } = buildKeys(ip, mode, target);
  memoryFallback.delete(targetKey);
  try {
    await prisma.loginAttempt.deleteMany({ where: { key: targetKey } });
  } catch {
    // Ignore if table unavailable
  }
}

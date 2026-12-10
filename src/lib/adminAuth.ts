import crypto from "node:crypto";
import { cookies } from "next/headers";

export type AdminRole = "admin" | "staff";

const COOKIE_NAME = "bebettes_admin_session";

function getSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.DATABASE_URL || "bebettes-local-dev-secret";
}

export function getExpectedPasscode(role: AdminRole): string {
  if (role === "staff") {
    return process.env.STAFF_PASSCODE || "bebettes-staff";
  }
  return process.env.ADMIN_PASSCODE || "bebettes-admin";
}

function signPayload(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export function createSessionToken(role: AdminRole): string {
  const payload = `${role}:${Date.now()}`;
  const sig = signPayload(payload);
  return `${payload}:${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminRole | null {
  if (!token) return null;
  const parts = token.split(":");
  if (parts.length !== 3) return null;
  const [role, ts, sig] = parts;
  if (role !== "admin" && role !== "staff") return null;
  const payload = `${role}:${ts}`;
  const expected = signPayload(payload);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return role;
}

export async function getServerAdminRole(req?: Request): Promise<AdminRole | null> {
  if (req) {
    const headerKey = req.headers.get("x-admin-key");
    if (headerKey) {
      if (headerKey === getExpectedPasscode("admin")) return "admin";
      if (headerKey === getExpectedPasscode("staff")) return "staff";
    }
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;

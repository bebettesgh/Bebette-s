import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export type AdminRole = "admin" | "staff";

const COOKIE_NAME = "bebettes_admin_session";
const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

function getSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (isProduction()) return null;
  return "bebettes-local-dev-secret";
}

export function getExpectedPasscode(role: AdminRole): string | null {
  if (role === "staff") {
    const staff = process.env.STAFF_PASSCODE?.trim();
    if (staff) return staff;
    return isProduction() ? null : "bebettes-staff";
  }
  const admin = process.env.ADMIN_PASSCODE?.trim();
  if (admin) return admin;
  return isProduction() ? null : "bebettes-admin";
}

export function isAuthConfigured(role: AdminRole = "admin"): boolean {
  return Boolean(getSecret() && getExpectedPasscode(role));
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function createSessionToken(role: AdminRole): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload = `${role}:${Date.now()}`;
  const sig = signPayload(payload, secret);
  return `${payload}:${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminRole | null {
  if (!token) return null;
  const secret = getSecret();
  if (!secret) return null;

  const parts = token.split(":");
  if (parts.length !== 3) return null;
  const [role, tsStr, sig] = parts;
  if (role !== "admin" && role !== "staff") return null;

  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Date.now() - ts > SESSION_MAX_AGE_MS || ts > Date.now() + 60_000) {
    return null;
  }

  const payload = `${role}:${tsStr}`;
  const expected = signPayload(payload, secret);
  if (!timingSafeMatch(sig, expected)) return null;
  return role;
}

export async function getServerAdminRole(req?: Request): Promise<AdminRole | null> {
  if (req) {
    const headerKey = req.headers.get("x-admin-key")?.trim();
    if (headerKey) {
      const adminPass = getExpectedPasscode("admin");
      if (adminPass && timingSafeMatch(headerKey, adminPass)) return "admin";
      const staffPass = getExpectedPasscode("staff");
      if (staffPass && timingSafeMatch(headerKey, staffPass)) return "staff";
    }
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdminRole(
  req: Request,
  allowedRoles: readonly AdminRole[] = ["admin", "staff"]
): Promise<{ role: AdminRole } | { response: NextResponse }> {
  const role = await getServerAdminRole(req);
  if (!role) {
    return {
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(role)) {
    return {
      response: NextResponse.json(
        { error: "Insufficient permissions for this action." },
        { status: 403 }
      ),
    };
  }
  return { role };
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type AdminRole = "admin" | "supervisor" | "staff";

export interface AuthActor {
  userId: string | null;
  username: string | null;
  fullName: string | null;
  role: AdminRole;
  authSource: "account" | "passcode";
}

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
  if (role === "supervisor") {
    return process.env.SUPERVISOR_PASSCODE?.trim() || null;
  }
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

export function isSessionSecretConfigured(): boolean {
  return Boolean(getSecret());
}

export function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const derivedHex = crypto.scryptSync(password, salt, 64).toString("hex");
  return timingSafeMatch(derivedHex, expectedHex);
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function isFreshTimestamp(tsStr: string): boolean {
  const ts = Number(tsStr);
  return Number.isFinite(ts) && Date.now() - ts <= SESSION_MAX_AGE_MS && ts <= Date.now() + 60_000;
}

export function createSessionToken(role: AdminRole): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload = `p:${role}:${Date.now()}`;
  const sig = signPayload(payload, secret);
  return `${payload}:${sig}`;
}

export function createAccountSessionToken(params: {
  userId: string;
  role: AdminRole;
  tokenVersion: number;
}): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload = `u:${params.userId}:${params.role}:${params.tokenVersion}:${Date.now()}`;
  const sig = signPayload(payload, secret);
  return `${payload}:${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminRole | null {
  if (!token) return null;
  const secret = getSecret();
  if (!secret) return null;

  const parts = token.split(":");
  if (parts[0] === "p" && parts.length === 4) {
    const [, role, tsStr, sig] = parts;
    if (role !== "admin" && role !== "supervisor" && role !== "staff") return null;
    if (!isFreshTimestamp(tsStr)) return null;
    const expected = signPayload(`p:${role}:${tsStr}`, secret);
    return timingSafeMatch(sig, expected) ? role : null;
  }

  // Legacy 3-part passcode token compatibility
  if (parts.length === 3) {
    const [role, tsStr, sig] = parts;
    if (role !== "admin" && role !== "supervisor" && role !== "staff") return null;
    if (!isFreshTimestamp(tsStr)) return null;
    const expected = signPayload(`${role}:${tsStr}`, secret);
    return timingSafeMatch(sig, expected) ? role : null;
  }

  return null;
}

export async function getServerAuthActor(req?: Request): Promise<AuthActor | null> {
  if (req) {
    const headerKey = req.headers.get("x-admin-key")?.trim();
    if (headerKey) {
      const adminPass = getExpectedPasscode("admin");
      if (adminPass && timingSafeMatch(headerKey, adminPass)) {
        return { userId: null, username: null, fullName: null, role: "admin", authSource: "passcode" };
      }
      const supervisorPass = getExpectedPasscode("supervisor");
      if (supervisorPass && timingSafeMatch(headerKey, supervisorPass)) {
        return { userId: null, username: null, fullName: null, role: "supervisor", authSource: "passcode" };
      }
      const staffPass = getExpectedPasscode("staff");
      if (staffPass && timingSafeMatch(headerKey, staffPass)) {
        return { userId: null, username: null, fullName: null, role: "staff", authSource: "passcode" };
      }
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const secret = getSecret();
  if (!secret) return null;

  const parts = token.split(":");
  if (parts[0] === "u" && parts.length === 6) {
    const [, userId, role, versionStr, tsStr, sig] = parts;
    if (role !== "admin" && role !== "supervisor" && role !== "staff") return null;
    if (!isFreshTimestamp(tsStr)) return null;
    const payload = `u:${userId}:${role}:${versionStr}:${tsStr}`;
    const expected = signPayload(payload, secret);
    if (!timingSafeMatch(sig, expected)) return null;

    const tokenVersion = Number(versionStr);
    if (!Number.isInteger(tokenVersion)) return null;

    try {
      const account = await prisma.staffAccount.findUnique({
        where: { id: userId },
        select: { id: true, username: true, fullName: true, role: true, isActive: true, tokenVersion: true },
      });
      if (!account || !account.isActive || account.tokenVersion !== tokenVersion) {
        return null;
      }
      if (account.role !== "admin" && account.role !== "supervisor" && account.role !== "staff") {
        return null;
      }
      return {
        userId: account.id,
        username: account.username,
        fullName: account.fullName,
        role: account.role,
        authSource: "account",
      };
    } catch {
      return null;
    }
  }

  const passcodeRole = verifySessionToken(token);
  if (!passcodeRole) return null;
  return {
    userId: null,
    username: null,
    fullName: null,
    role: passcodeRole,
    authSource: "passcode",
  };
}

export async function getServerAdminRole(req?: Request): Promise<AdminRole | null> {
  const actor = await getServerAuthActor(req);
  return actor?.role ?? null;
}

export async function requireAdminRole(
  req: Request,
  allowedRoles: readonly AdminRole[] = ["admin", "supervisor", "staff"]
): Promise<{ role: AdminRole; actor: AuthActor } | { response: NextResponse }> {
  const actor = await getServerAuthActor(req);
  if (!actor) {
    return {
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(actor.role)) {
    return {
      response: NextResponse.json(
        { error: "Insufficient permissions for this action." },
        { status: 403 }
      ),
    };
  }
  return { role: actor.role, actor };
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;

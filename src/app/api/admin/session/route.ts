import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  type AdminRole,
  createAccountSessionToken,
  createSessionToken,
  getExpectedPasscode,
  getServerAuthActor,
  isAuthConfigured,
  isSessionSecretConfigured,
  timingSafeMatch,
  verifyPassword,
} from "@/lib/adminAuth";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLogin,
} from "@/lib/loginRateLimit";
import { prisma } from "@/lib/prisma";

function parseRole(input: unknown): AdminRole | null {
  if (input === "admin" || input === "supervisor" || input === "staff") {
    return input;
  }
  return null;
}

export async function GET(req: Request) {
  const actor = await getServerAuthActor(req);
  if (!actor) {
    return NextResponse.json({ role: null });
  }
  return NextResponse.json({
    role: actor.role,
    userId: actor.userId,
    username: actor.username,
    fullName: actor.fullName,
    authSource: actor.authSource,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      new URL(req.url).protocol === "https:";

    // Individual staff account authentication
    const identifier = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (identifier) {
      if (!isSessionSecretConfigured()) {
        return NextResponse.json(
          { error: "Session secret is not configured on the server." },
          { status: 503 }
        );
      }
      if (!password) {
        return NextResponse.json({ error: "Password is required." }, { status: 400 });
      }

      const rate = await checkLoginRateLimit(req, "account", identifier);
      if (!rate.allowed) {
        return NextResponse.json(
          { error: "Too many failed login attempts. Please try again later." },
          { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
        );
      }

      const account = await prisma.staffAccount.findFirst({
        where: {
          OR: [{ username: identifier }, { email: identifier }],
        },
      });

      if (!account || !verifyPassword(password, account.passwordHash)) {
        await recordFailedLogin(req, "account", identifier);
        return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
      }
      if (!account.isActive) {
        await recordFailedLogin(req, "account", identifier);
        return NextResponse.json(
          { error: "This account has been deactivated. Contact an administrator." },
          { status: 403 }
        );
      }

      const accountRole = parseRole(account.role);
      if (!accountRole) {
        return NextResponse.json({ error: "Account role is invalid." }, { status: 403 });
      }

      const token = createAccountSessionToken({
        userId: account.id,
        role: accountRole,
        tokenVersion: account.tokenVersion,
      });
      if (!token) {
        return NextResponse.json(
          { error: "Session secret is not configured." },
          { status: 503 }
        );
      }

      await clearLoginRateLimit(req, "account", identifier);

      const res = NextResponse.json({
        role: accountRole,
        userId: account.id,
        username: account.username,
        fullName: account.fullName,
        authSource: "account",
      });
      res.cookies.set(ADMIN_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 12,
      });
      return res;
    }

    // Transition shared role passcode authentication
    const role = parseRole(body.role);
    const passcode = typeof body.passcode === "string" ? body.passcode.trim() : "";

    if (!role) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    if (!isAuthConfigured(role)) {
      return NextResponse.json(
        { error: `${role} authentication is not configured on the server.` },
        { status: 503 }
      );
    }

    const rate = await checkLoginRateLimit(req, "passcode", role);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const expected = getExpectedPasscode(role);
    if (!passcode || !expected || !timingSafeMatch(passcode, expected)) {
      await recordFailedLogin(req, "passcode", role);
      return NextResponse.json({ error: "Invalid passcode for selected role." }, { status: 401 });
    }

    await clearLoginRateLimit(req, "passcode", role);

    const token = createSessionToken(role);
    if (!token) {
      return NextResponse.json(
        { error: "Admin session secret is not configured." },
        { status: 503 }
      );
    }

    const res = NextResponse.json({
      role,
      userId: null,
      username: null,
      fullName: null,
      authSource: "passcode",
    });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}

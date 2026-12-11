import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  type AdminRole,
  createSessionToken,
  getExpectedPasscode,
  getServerAdminRole,
  isAuthConfigured,
} from "@/lib/adminAuth";

export async function GET(req: Request) {
  const role = await getServerAdminRole(req);
  return NextResponse.json({ role });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const role: AdminRole = body.role === "staff" ? "staff" : "admin";
    const passcode = typeof body.passcode === "string" ? body.passcode.trim() : "";

    if (!isAuthConfigured(role)) {
      return NextResponse.json(
        { error: "Admin authentication is not configured on the server." },
        { status: 503 }
      );
    }

    const expected = getExpectedPasscode(role);
    if (!passcode || !expected || passcode !== expected) {
      return NextResponse.json({ error: "Invalid passcode for selected role." }, { status: 401 });
    }

    const token = createSessionToken(role);
    if (!token) {
      return NextResponse.json(
        { error: "Admin session secret is not configured." },
        { status: 503 }
      );
    }

    const res = NextResponse.json({ role });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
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

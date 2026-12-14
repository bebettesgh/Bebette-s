import { NextResponse } from "next/server";
import { hashPassword, requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const VALID_ROLES = ["admin", "supervisor", "staff"] as const;

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const accounts = await prisma.staffAccount.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ accounts });
  } catch {
    return NextResponse.json({ error: "Could not load staff accounts." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const emailRaw = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be at least 3 characters (letters, numbers, ., _, -)." },
        { status: 400 }
      );
    }
    if (!fullName) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }
    if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
      return NextResponse.json({ error: "Role must be admin, supervisor, or staff." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }

    const account = await prisma.staffAccount.create({
      data: {
        username,
        email: emailRaw || null,
        fullName,
        role,
        passwordHash: hashPassword(password),
      },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "STAFF_ACCOUNT_CREATED",
      entityType: "StaffAccount",
      entityId: account.id,
      entityName: `${account.fullName} (${account.username})`,
      newValue: `role=${account.role}, active=true`,
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: string }).code : "";
    if (code === "P2002") {
      return NextResponse.json({ error: "Username or email already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create staff account." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const accountId = typeof body.accountId === "string" ? body.accountId.trim() : "";
    if (!accountId) {
      return NextResponse.json({ error: "accountId is required." }, { status: 400 });
    }

    const existing = await prisma.staffAccount.findUnique({ where: { id: accountId } });
    if (!existing) {
      return NextResponse.json({ error: "Staff account not found." }, { status: 404 });
    }

    if (auth.actor.userId === existing.id && body.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own active administrator account." },
        { status: 400 }
      );
    }

    if (auth.actor.userId === existing.id && typeof body.role === "string" && body.role !== "admin") {
      return NextResponse.json(
        { error: "You cannot demote your own active administrator account." },
        { status: 400 }
      );
    }

    if (body.role !== undefined && (typeof body.role !== "string" || !VALID_ROLES.includes(body.role as (typeof VALID_ROLES)[number]))) {
      return NextResponse.json({ error: "Role must be admin, supervisor, or staff." }, { status: 400 });
    }

    const willDeactivateAdmin = existing.role === "admin" && existing.isActive && body.isActive === false;
    const willDemoteAdmin =
      existing.role === "admin" &&
      existing.isActive &&
      typeof body.role === "string" &&
      body.role !== "admin";

    if (willDeactivateAdmin || willDemoteAdmin) {
      const activeAdminCount = await prisma.staffAccount.count({
        where: { role: "admin", isActive: true },
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json(
          { error: "At least one active administrator account must remain." },
          { status: 400 }
        );
      }
    }

    const data: Record<string, unknown> = {};
    const changes: string[] = [];

    if (typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
      data.tokenVersion = { increment: 1 };
      changes.push(`active=${body.isActive}`);
    }
    if (typeof body.role === "string" && VALID_ROLES.includes(body.role as (typeof VALID_ROLES)[number])) {
      data.role = body.role;
      data.tokenVersion = { increment: 1 };
      changes.push(`role=${body.role}`);
    }
    if (typeof body.password === "string" && body.password.length > 0) {
      if (body.password.length < 8) {
        return NextResponse.json({ error: "New password must be at least 8 characters." }, { status: 400 });
      }
      data.passwordHash = hashPassword(body.password);
      data.tokenVersion = { increment: 1 };
      changes.push("password_reset");
    }

    if (changes.length === 0) {
      return NextResponse.json({ error: "No valid updates provided." }, { status: 400 });
    }

    const account = await prisma.staffAccount.update({
      where: { id: existing.id },
      data,
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        tokenVersion: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "STAFF_ACCOUNT_UPDATED",
      entityType: "StaffAccount",
      entityId: account.id,
      entityName: `${account.fullName} (${account.username})`,
      previousValue: `role=${existing.role}, active=${existing.isActive}`,
      newValue: changes.join(", "),
    });

    return NextResponse.json({ account });
  } catch {
    return NextResponse.json({ error: "Could not update staff account." }, { status: 500 });
  }
}

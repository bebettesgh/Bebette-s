import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const STAFF_ALLOWED_REPORT_TYPES = ["UNAVAILABLE_CONCERN", "WASTAGE", "LOW_STOCK"];
const SUPERVISOR_ALLOWED_REPORT_TYPES = [
  "LOW_STOCK",
  "WASTAGE",
  "REPLENISHMENT_REQUEST",
  "SHIFT_HANDOVER",
  "UNAVAILABLE_CONCERN",
];

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const reports = await prisma.operationalReport.findMany({
      where:
        auth.role === "staff"
          ? auth.actor.userId
            ? { authorId: auth.actor.userId }
            : { authorRole: "staff" }
          : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    if (auth.role === "staff") {
      return NextResponse.json({ reports, lowStockItems: [], availabilityLogs: [] });
    }

    const [lowStockItems, availabilityLogs] = await Promise.all([
      prisma.lunchMenuItem.findMany({
        where: { stock: { not: null, lte: 5 } },
        orderBy: { stock: "asc" },
        take: 25,
      }),
      prisma.auditLog.findMany({
        where: {
          entityType: { in: ["Product", "LunchMenuItem"] },
          action: {
            in: [
              "PRODUCT_MARKED_UNAVAILABLE",
              "PRODUCT_AVAILABILITY_RESTORED",
              "LUNCH_ITEM_MARKED_UNAVAILABLE",
              "LUNCH_ITEM_AVAILABILITY_RESTORED",
            ],
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    return NextResponse.json({ reports, lowStockItems, availabilityLogs });
  } catch {
    return NextResponse.json({ error: "Could not load operational data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const reportType = typeof body.reportType === "string" ? body.reportType.trim() : "";
    const targetName = typeof body.targetName === "string" ? body.targetName.trim() : "";
    const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!reportType || !message) {
      return NextResponse.json({ error: "reportType and message are required." }, { status: 400 });
    }

    if (auth.role === "staff" && !STAFF_ALLOWED_REPORT_TYPES.includes(reportType)) {
      return NextResponse.json(
        { error: "Kitchen staff cannot submit this report type." },
        { status: 403 }
      );
    }

    if (auth.role === "supervisor" && !SUPERVISOR_ALLOWED_REPORT_TYPES.includes(reportType)) {
      return NextResponse.json({ error: "Invalid operational report type." }, { status: 400 });
    }

    const report = await prisma.operationalReport.create({
      data: {
        reportType,
        authorId: auth.actor.userId ?? null,
        authorRole: auth.role,
        authorLabel: auth.actor.fullName || auth.actor.username || auth.role,
        targetName: targetName || null,
        targetId: targetId || null,
        message,
      },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: `REPORT_${reportType}`,
      entityType: "OperationalReport",
      entityId: report.id,
      entityName: targetName || reportType,
      newValue: message,
      approvalStatus: auth.role === "admin" ? "APPROVED" : "PENDING_REVIEW",
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit operational report." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";

    if (!reportId || !["OPEN", "REVIEWED", "RESOLVED"].includes(status)) {
      return NextResponse.json({ error: "Valid reportId and status are required." }, { status: 400 });
    }

    if (status === "RESOLVED" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can mark operational reports resolved." },
        { status: 403 }
      );
    }

    const existing = await prisma.operationalReport.findUnique({ where: { id: reportId } });
    if (!existing) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const report = await prisma.operationalReport.update({
      where: { id: existing.id },
      data: { status, reviewedByRole: auth.role },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "REPORT_STATUS_UPDATED",
      entityType: "OperationalReport",
      entityId: report.id,
      entityName: report.targetName || report.reportType,
      previousValue: existing.status,
      newValue: status,
    });

    return NextResponse.json({ report });
  } catch {
    return NextResponse.json({ error: "Could not update operational report." }, { status: 500 });
  }
}

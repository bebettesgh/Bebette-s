import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
] as const;

const ADMIN_ONLY_STATUSES = new Set(["PENDING_PAYMENT", "CONFIRMED"]);

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        trackingEvents: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: "Could not load orders." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";

    if (!orderId || !status) {
      return NextResponse.json({ error: "orderId and status are required." }, { status: 400 });
    }

    if (!ALLOWED_ORDER_STATUSES.includes(status as (typeof ALLOWED_ORDER_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }

    if (ADMIN_ONLY_STATUSES.has(status) && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can confirm or reset payment status." },
        { status: 403 }
      );
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        trackingEvents: {
          create: {
            status,
            note: note || `Status updated to ${status} by ${auth.role}.`,
          },
        },
      },
      include: {
        items: true,
        trackingEvents: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Could not update order." }, { status: 500 });
  }
}

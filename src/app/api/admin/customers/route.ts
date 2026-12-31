import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { summarizeLoyaltyOrders } from "@/lib/loyalty";
import { prisma } from "@/lib/prisma";

const CONFIRMED_STATUSES = new Set([
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
]);

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const [orders, reservations] = await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          reference: true,
          customerName: true,
          customerPhone: true,
          fulfillmentType: true,
          status: true,
          totalGhs: true,
          paymentConfirmedAt: true,
          refundedAmountGhs: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.reservation.findMany({
        select: {
          id: true,
          ticketRef: true,
          customerName: true,
          customerPhone: true,
          customerEmail: true,
          seats: true,
          totalGhs: true,
          status: true,
          createdAt: true,
          event: { select: { title: true, eventDate: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const byPhone = new Map<
      string,
      {
        customerPhone: string;
        customerName: string;
        customerEmail: string | null;
        totalOrders: number;
        confirmedOrders: number;
        cancelledOrExpiredOrders: number;
        totalSpendGhs: number;
        loyaltyPoints: number;
        isRepeatCustomer: boolean;
        lastOrderAt: string | null;
        lastOrderReference: string | null;
        _loyaltyInputs: Array<{
          status: string;
          totalGhs: number;
          paymentConfirmedAt: Date | null;
          refundedAmountGhs: number;
        }>;
        orders: Array<{
          id: string;
          reference: string;
          status: string;
          totalGhs: number;
          fulfillmentType: string;
          createdAt: string;
        }>;
        reservations: Array<{
          id: string;
          ticketRef: string;
          eventTitle: string;
          seats: number;
          totalGhs: number;
          status: string;
          createdAt: string;
        }>;
      }
    >();

    for (const o of orders) {
      const key = o.customerPhone.trim();
      const existing = byPhone.get(key) ?? {
        customerPhone: key,
        customerName: o.customerName,
        customerEmail: null,
        totalOrders: 0,
        confirmedOrders: 0,
        cancelledOrExpiredOrders: 0,
        totalSpendGhs: 0,
        loyaltyPoints: 0,
        isRepeatCustomer: false,
        lastOrderAt: o.createdAt.toISOString(),
        lastOrderReference: o.reference,
        _loyaltyInputs: [],
        orders: [],
        reservations: [],
      };

      existing.totalOrders += 1;
      existing._loyaltyInputs.push({
        status: o.status,
        totalGhs: o.totalGhs,
        paymentConfirmedAt: o.paymentConfirmedAt,
        refundedAmountGhs: o.refundedAmountGhs,
      });
      if (CONFIRMED_STATUSES.has(o.status)) {
        existing.confirmedOrders += 1;
        existing.totalSpendGhs += Math.max(0, o.totalGhs - o.refundedAmountGhs);
      } else if (o.status === "CANCELLED" || o.status === "EXPIRED") {
        existing.cancelledOrExpiredOrders += 1;
      }
      existing.loyaltyPoints = summarizeLoyaltyOrders(existing._loyaltyInputs).points;
      existing.isRepeatCustomer = existing.totalOrders > 1;
      existing.orders.push({
        id: o.id,
        reference: o.reference,
        status: o.status,
        totalGhs: o.totalGhs,
        fulfillmentType: o.fulfillmentType,
        createdAt: o.createdAt.toISOString(),
      });

      byPhone.set(key, existing);
    }

    for (const r of reservations) {
      const key = r.customerPhone.trim();
      const existing = byPhone.get(key) ?? {
        customerPhone: key,
        customerName: r.customerName,
        customerEmail: r.customerEmail,
        totalOrders: 0,
        confirmedOrders: 0,
        cancelledOrExpiredOrders: 0,
        totalSpendGhs: 0,
        loyaltyPoints: 0,
        isRepeatCustomer: false,
        lastOrderAt: null,
        lastOrderReference: null,
        _loyaltyInputs: [],
        orders: [],
        reservations: [],
      };
      if (!existing.customerEmail && r.customerEmail) {
        existing.customerEmail = r.customerEmail;
      }
      existing.reservations.push({
        id: r.id,
        ticketRef: r.ticketRef,
        eventTitle: r.event.title,
        seats: r.seats,
        totalGhs: r.totalGhs,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      });
      byPhone.set(key, existing);
    }

    const customers = Array.from(byPhone.values())
      .map(({ _loyaltyInputs: _unused, ...rest }) => rest)
      .sort((a, b) => {
        if (b.totalSpendGhs !== a.totalSpendGhs) return b.totalSpendGhs - a.totalSpendGhs;
        return b.totalOrders - a.totalOrders;
      });

    return NextResponse.json({ customers });
  } catch {
    return NextResponse.json({ error: "Could not load customer profiles." }, { status: 500 });
  }
}

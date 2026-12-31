import { NextResponse } from "next/server";
import { summarizeLoyaltyOrders } from "@/lib/loyalty";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const phone = searchParams.get("phone")?.trim();

  if (!phone) {
    return NextResponse.json({ error: "Phone number is required." }, { status: 400 });
  }

  try {
    const orders = await prisma.order.findMany({
      where: { customerPhone: phone },
      select: {
        status: true,
        totalGhs: true,
        paymentConfirmedAt: true,
        refundedAmountGhs: true,
      },
    });

    const summary = summarizeLoyaltyOrders(orders);

    return NextResponse.json({
      phone,
      orderCount: summary.eligibleOrderCount,
      totalSpentGhs: summary.eligibleSpendGhs,
      points: summary.points,
    });
  } catch {
    return NextResponse.json({
      phone,
      orderCount: 0,
      totalSpentGhs: 0,
      points: 0,
    });
  }
}

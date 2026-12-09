import { NextResponse } from "next/server";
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
      select: { totalGhs: true, status: true },
    });

    const totalSpentGhs = orders.reduce((sum, o) => sum + o.totalGhs, 0);
    const points = Math.floor(totalSpentGhs / 10);

    return NextResponse.json({
      phone,
      orderCount: orders.length,
      totalSpentGhs,
      points,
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

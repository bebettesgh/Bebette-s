import { NextResponse } from "next/server";
import { getTodayDateStr } from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const today = getTodayDateStr();

  try {
    const day = await prisma.lunchMenuDay.findUnique({
      where: { date: today },
      include: {
        items: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });

    if (!day || day.status !== "PUBLISHED" || day.items.length === 0) {
      return NextResponse.json({ day: null, date: today });
    }

    return NextResponse.json({ day, date: today });
  } catch {
    return NextResponse.json(
      { error: "Could not load today's lunch menu." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { getTodayDateStr, isPastOrderCutoff } from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";

function makeRef(prefix: string) {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

interface IncomingOrderItem {
  skuId?: string;
  itemType?: string;
  lunchMenuItemId?: string;
  productName: string;
  skuName: string;
  unitPriceGhs: number;
  quantity: number;
  customNotes?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customerName,
      customerPhone,
      fulfillmentType,
      deliveryAddress,
      notes,
      items,
      totalGhs,
    } = body;

    if (!customerName || !customerPhone || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Customer name, phone, and at least one item are required." },
        { status: 400 }
      );
    }

    const typedItems = items as IncomingOrderItem[];
    const lunchItems = typedItems.filter((i) => i.itemType === "DAILY_LUNCH" || i.lunchMenuItemId);
    const catalogItems = typedItems.filter((i) => !i.lunchMenuItemId && i.itemType !== "DAILY_LUNCH");

    const orderType =
      lunchItems.length > 0 && catalogItems.length > 0
        ? "MIXED"
        : lunchItems.length > 0
          ? "DAILY_LUNCH"
          : "STANDARD";

    const todayStr = getTodayDateStr();
    const reference = makeRef("BEB");
    const paymentDeadline = new Date(Date.now() + 30 * 60 * 1000);

    try {
      // Validate Daily Lunch items (published, before cutoff, available, and in stock)
      if (lunchItems.length > 0) {
        const ids = lunchItems.map((i) => i.lunchMenuItemId!).filter(Boolean);
        const dbLunchItems = await prisma.lunchMenuItem.findMany({
          where: { id: { in: ids } },
          include: { menuDay: true },
        });
        const byId = new Map(dbLunchItems.map((d) => [d.id, d]));

        for (const reqItem of lunchItems) {
          const dbItem = reqItem.lunchMenuItemId ? byId.get(reqItem.lunchMenuItemId) : undefined;
          if (!dbItem || dbItem.menuDay.status !== "PUBLISHED" || dbItem.menuDay.date !== todayStr) {
            return NextResponse.json(
              { error: `${reqItem.productName} is no longer on today's published lunch menu.` },
              { status: 400 }
            );
          }
          if (isPastOrderCutoff(dbItem.menuDay.date, dbItem.menuDay.orderCutoff)) {
            return NextResponse.json(
              {
                error: `Lunch ordering closed at ${dbItem.menuDay.orderCutoff} today.`,
              },
              { status: 400 }
            );
          }
          if (!dbItem.isAvailable || (dbItem.stock !== null && dbItem.stock < reqItem.quantity)) {
            return NextResponse.json(
              { error: `${dbItem.name} is sold out or has insufficient stock remaining.` },
              { status: 400 }
            );
          }
        }
      }

      const order = await prisma.$transaction(async (tx) => {
        for (const reqItem of lunchItems) {
          if (!reqItem.lunchMenuItemId) continue;
          const dbItem = await tx.lunchMenuItem.findUnique({ where: { id: reqItem.lunchMenuItemId } });
          if (dbItem && dbItem.stock !== null) {
            const nextStock = Math.max(0, dbItem.stock - Number(reqItem.quantity));
            await tx.lunchMenuItem.update({
              where: { id: dbItem.id },
              data: {
                stock: nextStock,
                isAvailable: nextStock > 0 ? dbItem.isAvailable : false,
              },
            });
          }
        }

        return tx.order.create({
          data: {
            reference,
            customerName,
            customerPhone,
            fulfillmentType: fulfillmentType || "DELIVERY",
            deliveryAddress: deliveryAddress || null,
            notes: notes || null,
            totalGhs: Number(totalGhs),
            paymentDeadline,
            orderType,
            lunchMenuDate: lunchItems.length > 0 ? todayStr : null,
            items: {
              create: typedItems.map((item) => ({
                skuId: item.lunchMenuItemId ? null : item.skuId || null,
                itemType: item.lunchMenuItemId ? "DAILY_LUNCH" : "CATALOG",
                lunchMenuItemId: item.lunchMenuItemId || null,
                productName: item.productName,
                skuName: item.skuName,
                unitPriceGhs: Number(item.unitPriceGhs),
                quantity: Number(item.quantity),
                customNotes: item.customNotes || null,
              })),
            },
            trackingEvents: {
              create: {
                status: "PENDING_PAYMENT",
                note: "Order placed. Awaiting payment within 30 minutes.",
              },
            },
          },
          include: { items: true, trackingEvents: true },
        });
      });

      return NextResponse.json({ order }, { status: 201 });
    } catch {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Unable to process order right now. Database service unavailable." },
          { status: 503 }
        );
      }
      // Fallback in local development when PostgreSQL is not yet connected
      return NextResponse.json(
        {
          order: {
            reference,
            customerName,
            customerPhone,
            fulfillmentType: fulfillmentType || "DELIVERY",
            deliveryAddress: deliveryAddress || null,
            status: "PENDING_PAYMENT",
            orderType,
            totalGhs: Number(totalGhs),
            paymentDeadline: paymentDeadline.toISOString(),
            items,
            trackingEvents: [
              {
                status: "PENDING_PAYMENT",
                note: "Order placed. Awaiting payment within 30 minutes.",
                createdAt: new Date().toISOString(),
              },
            ],
          },
          demoMode: true,
        },
        { status: 201 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function makeRef(prefix: string) {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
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

    const reference = makeRef("BEB");
    const paymentDeadline = new Date(Date.now() + 30 * 60 * 1000);

    try {
      const order = await prisma.order.create({
        data: {
          reference,
          customerName,
          customerPhone,
          fulfillmentType: fulfillmentType || "DELIVERY",
          deliveryAddress: deliveryAddress || null,
          notes: notes || null,
          totalGhs: Number(totalGhs),
          paymentDeadline,
          items: {
            create: items.map((item: {
              skuId: string;
              productName: string;
              skuName: string;
              unitPriceGhs: number;
              quantity: number;
              customNotes?: string;
            }) => ({
              skuId: item.skuId,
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

      return NextResponse.json({ order }, { status: 201 });
    } catch {
      // Fallback when PostgreSQL is not yet connected
      return NextResponse.json(
        {
          order: {
            reference,
            customerName,
            customerPhone,
            fulfillmentType: fulfillmentType || "DELIVERY",
            deliveryAddress: deliveryAddress || null,
            status: "PENDING_PAYMENT",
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

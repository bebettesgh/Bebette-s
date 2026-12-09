import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const products = await prisma.product.findMany({
      include: { category: true, skus: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "Could not load products." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { productId, isAvailable, skuId, priceGhs } = await req.json();

    if (productId && typeof isAvailable === "boolean") {
      const product = await prisma.product.update({
        where: { id: productId },
        data: { isAvailable },
        include: { category: true, skus: true },
      });
      return NextResponse.json({ product });
    }

    if (skuId && typeof priceGhs === "number") {
      const sku = await prisma.productSku.update({
        where: { id: skuId },
        data: { priceGhs },
      });
      return NextResponse.json({ sku });
    }

    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not update product." }, { status: 500 });
  }
}

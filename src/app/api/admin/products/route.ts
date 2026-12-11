import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "staff"]);
  if ("response" in auth) return auth.response;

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
  const auth = await requireAdminRole(req, ["admin", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const { productId, isAvailable, skuId, priceGhs } = body;

    if (typeof productId === "string" && productId.trim() && typeof isAvailable === "boolean") {
      const product = await prisma.product.update({
        where: { id: productId.trim() },
        data: { isAvailable },
        include: { category: true, skus: true },
      });
      return NextResponse.json({ product });
    }

    if (typeof skuId === "string" && skuId.trim() && typeof priceGhs === "number") {
      if (auth.role !== "admin") {
        return NextResponse.json(
          { error: "Only administrators can modify product prices." },
          { status: 403 }
        );
      }
      if (!Number.isFinite(priceGhs) || priceGhs < 0) {
        return NextResponse.json({ error: "Price must be 0 or greater." }, { status: 400 });
      }
      const sku = await prisma.productSku.update({
        where: { id: skuId.trim() },
        data: { priceGhs: Math.round(priceGhs) },
      });
      return NextResponse.json({ sku });
    }

    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not update product." }, { status: 500 });
  }
}

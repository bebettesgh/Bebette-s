import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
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
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const { productId, isAvailable, skuId, priceGhs, reason } = body;

    if (typeof productId === "string" && productId.trim() && typeof isAvailable === "boolean") {
      if (auth.role === "staff") {
        return NextResponse.json(
          { error: "Kitchen staff cannot change menu availability directly. Submit a concern to a supervisor." },
          { status: 403 }
        );
      }

      const reasonText = typeof reason === "string" ? reason.trim() : "";
      if (auth.role === "supervisor" && !isAvailable && !reasonText) {
        return NextResponse.json(
          { error: "Supervisor must provide a reason when marking a menu item unavailable." },
          { status: 400 }
        );
      }

      const existing = await prisma.product.findUnique({ where: { id: productId.trim() } });
      if (!existing) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }

      const product = await prisma.product.update({
        where: { id: existing.id },
        data: { isAvailable },
        include: { category: true, skus: true },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: isAvailable ? "PRODUCT_AVAILABILITY_RESTORED" : "PRODUCT_MARKED_UNAVAILABLE",
        entityType: "Product",
        entityId: product.id,
        entityName: product.name,
        previousValue: String(existing.isAvailable),
        newValue: String(isAvailable),
        reason: reasonText || null,
        approvalStatus: auth.role === "admin" ? "APPROVED" : "PENDING_REVIEW",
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
      const existingSku = await prisma.productSku.findUnique({ where: { id: skuId.trim() } });
      if (!existingSku) {
        return NextResponse.json({ error: "SKU not found." }, { status: 404 });
      }
      const sku = await prisma.productSku.update({
        where: { id: existingSku.id },
        data: { priceGhs: Math.round(priceGhs) },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: "SKU_PRICE_UPDATED",
        entityType: "ProductSku",
        entityId: sku.id,
        entityName: sku.name,
        previousValue: String(existingSku.priceGhs),
        newValue: String(sku.priceGhs),
      });

      return NextResponse.json({ sku });
    }

    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not update product." }, { status: 500 });
  }
}

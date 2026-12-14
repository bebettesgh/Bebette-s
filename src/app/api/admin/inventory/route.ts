import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const VALID_CHANGE_TYPES = [
  "INITIAL_STOCK",
  "RESTOCK",
  "WASTAGE",
  "MANUAL_ADJUSTMENT",
] as const;

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const skus = await prisma.productSku.findMany({
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            isAvailable: true,
            category: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: [{ product: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    });

    const lowStockSkus = skus.filter(
      (s) =>
        s.trackInventory &&
        s.stockQuantity !== null &&
        s.stockQuantity <= (s.lowStockThreshold ?? 5)
    );

    const movements =
      auth.role === "admin"
        ? await prisma.inventoryMovement.findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
          })
        : [];

    return NextResponse.json({ skus, lowStockSkus, movements });
  } catch {
    return NextResponse.json({ error: "Could not load inventory data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const skuId = typeof body.skuId === "string" ? body.skuId.trim() : "";
    const changeType = typeof body.changeType === "string" ? body.changeType.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    const rawDelta = Number(body.quantityDelta);

    if (!skuId) {
      return NextResponse.json({ error: "skuId is required." }, { status: 400 });
    }
    if (!VALID_CHANGE_TYPES.includes(changeType as (typeof VALID_CHANGE_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid inventory change type." }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json({ error: "An adjustment reason is required." }, { status: 400 });
    }
    if (!Number.isInteger(rawDelta) || rawDelta === 0) {
      return NextResponse.json({ error: "Quantity adjustment must be a non-zero whole number." }, { status: 400 });
    }

    let quantityDelta = rawDelta;
    if ((changeType === "RESTOCK" || changeType === "INITIAL_STOCK") && quantityDelta < 0) {
      return NextResponse.json({ error: `${changeType} quantity must be positive.` }, { status: 400 });
    }
    if (changeType === "WASTAGE" && quantityDelta > 0) {
      quantityDelta = -quantityDelta;
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.productSku.findUnique({
        where: { id: skuId },
        include: { product: true },
      });
      if (!existing) {
        return { error: "SKU not found.", status: 404 as const };
      }

      const previousStock = existing.stockQuantity ?? 0;
      const newStock = previousStock + quantityDelta;
      if (newStock < 0) {
        return {
          error: `Stock cannot drop below 0 (current stock: ${previousStock}).`,
          status: 400 as const,
        };
      }

      const lowStockThreshold =
        body.lowStockThreshold !== undefined && body.lowStockThreshold !== null
          ? Math.max(0, Math.round(Number(body.lowStockThreshold) || 0))
          : existing.lowStockThreshold ?? 5;

      const sku = await tx.productSku.update({
        where: { id: existing.id },
        data: {
          trackInventory: true,
          stockQuantity: newStock,
          lowStockThreshold,
        },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              isAvailable: true,
              category: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          skuId: existing.id,
          skuName: `${existing.product.name} (${existing.name})`,
          actorId: auth.actor.userId,
          actorRole: auth.role,
          actorLabel: auth.actor.fullName || auth.actor.username || auth.role,
          changeType,
          quantityDelta,
          previousStock,
          newStock,
          reason,
        },
      });

      return { sku, movement, previousStock, newStock };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: `INVENTORY_${changeType}`,
      entityType: "ProductSku",
      entityId: result.sku.id,
      entityName: result.movement.skuName ?? undefined,
      previousValue: String(result.previousStock),
      newValue: String(result.newStock),
      reason,
    });

    return NextResponse.json({ sku: result.sku, movement: result.movement }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not record inventory adjustment." }, { status: 500 });
  }
}

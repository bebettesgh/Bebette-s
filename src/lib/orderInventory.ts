import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { AuthActor } from "@/lib/adminAuth";

export function generateOrderReference(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `BEB-${y}${m}${d}-${rand}`;
}

export function isUniqueReferenceCollision(err: unknown): boolean {
  if (!err || typeof err !== "object" || !("code" in err)) return false;
  if ((err as { code?: string }).code !== "P2002") return false;
  const target = (err as { meta?: { target?: unknown } }).meta?.target;
  if (Array.isArray(target)) return target.includes("reference");
  if (typeof target === "string") return target.includes("reference");
  return true;
}

export async function commitOrderReservation(
  tx: Prisma.TransactionClient,
  orderId: string,
  actor?: AuthActor | null
): Promise<boolean> {
  const now = new Date();
  const claimed = await tx.order.updateMany({
    where: { id: orderId, inventoryStatus: "RESERVED" },
    data: { inventoryStatus: "COMMITTED", committedAt: now },
  });

  if (claimed.count !== 1) {
    return false;
  }

  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) return false;

  for (const item of order.items) {
    if (item.itemType === "CATALOG" && item.skuId) {
      const sku = await tx.productSku.findUnique({
        where: { id: item.skuId },
        include: { product: { select: { name: true } } },
      });
      if (sku && sku.trackInventory) {
        const nextReserved = Math.max(0, sku.reservedQuantity - item.quantity);
        await tx.productSku.update({
          where: { id: sku.id },
          data: { reservedQuantity: nextReserved },
        });
        await tx.inventoryMovement.create({
          data: {
            skuId: sku.id,
            skuName: `${sku.product.name} (${sku.name})`,
            actorId: actor?.userId ?? null,
            actorRole: actor?.role ?? "admin",
            actorLabel: actor?.fullName || actor?.username || actor?.role || "admin",
            changeType: "STOCK_COMMITTED",
            quantityDelta: 0,
            previousStock: sku.stockQuantity,
            newStock: sku.stockQuantity,
            reason: `Payment confirmed for Order ${order.reference}`,
            referenceId: order.reference,
          },
        });
      }
    }
  }

  return true;
}

export async function releaseOrderReservation(
  tx: Prisma.TransactionClient,
  params: {
    orderId: string;
    targetStatus: "CANCELLED" | "EXPIRED";
    eligibleStatuses: string[];
    reason: string;
    actor?: AuthActor | null;
  }
): Promise<{ transitioned: boolean; releasedStock: boolean }> {
  const now = new Date();
  const { orderId, targetStatus, eligibleStatuses, reason, actor } = params;

  const existing = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!existing || !eligibleStatuses.includes(existing.status)) {
    return { transitioned: false, releasedStock: false };
  }

  // Case 1: Order has RESERVED or COMMITTED inventory -> atomically claim release
  if (existing.inventoryStatus === "RESERVED" || existing.inventoryStatus === "COMMITTED") {
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: { in: eligibleStatuses },
        inventoryStatus: existing.inventoryStatus,
      },
      data: {
        status: targetStatus,
        inventoryStatus: "RELEASED",
        releasedAt: now,
        expiredAt: targetStatus === "EXPIRED" ? now : existing.expiredAt,
        cancelledAt: targetStatus === "CANCELLED" ? now : existing.cancelledAt,
        cancellationReason: reason,
      },
    });

    if (claimed.count !== 1) {
      return { transitioned: false, releasedStock: false };
    }

    for (const item of existing.items) {
      if (item.itemType === "CATALOG" && item.skuId) {
        const sku = await tx.productSku.findUnique({
          where: { id: item.skuId },
          include: { product: { select: { name: true } } },
        });
        if (sku && sku.trackInventory && sku.stockQuantity !== null) {
          const previousStock = sku.stockQuantity;
          const newStock = previousStock + item.quantity;
          const nextReserved =
            existing.inventoryStatus === "RESERVED"
              ? Math.max(0, sku.reservedQuantity - item.quantity)
              : sku.reservedQuantity;

          await tx.productSku.update({
            where: { id: sku.id },
            data: {
              stockQuantity: { increment: item.quantity },
              reservedQuantity: nextReserved,
            },
          });

          await tx.inventoryMovement.create({
            data: {
              skuId: sku.id,
              skuName: `${sku.product.name} (${sku.name})`,
              actorId: actor?.userId ?? null,
              actorRole: actor?.role ?? "system",
              actorLabel: actor?.fullName || actor?.username || actor?.role || "system",
              changeType: "RESERVATION_RELEASED",
              quantityDelta: item.quantity,
              previousStock,
              newStock,
              reason,
              referenceId: existing.reference,
            },
          });
        }
      } else if (item.itemType === "DAILY_LUNCH" && item.lunchMenuItemId) {
        const lunchItem = await tx.lunchMenuItem.findUnique({
          where: { id: item.lunchMenuItemId },
        });
        if (lunchItem && lunchItem.stock !== null) {
          const nextStock = lunchItem.stock + item.quantity;
          await tx.lunchMenuItem.update({
            where: { id: lunchItem.id },
            data: {
              stock: { increment: item.quantity },
              isAvailable: nextStock > 0 ? true : lunchItem.isAvailable,
            },
          });
        }
      }
    }

    return { transitioned: true, releasedStock: true };
  }

  // Case 2: Order has NONE (untracked or legacy order) -> transition status without touching stock
  if (existing.inventoryStatus === "NONE") {
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: { in: eligibleStatuses },
        inventoryStatus: "NONE",
      },
      data: {
        status: targetStatus,
        expiredAt: targetStatus === "EXPIRED" ? now : existing.expiredAt,
        cancelledAt: targetStatus === "CANCELLED" ? now : existing.cancelledAt,
        cancellationReason: reason,
      },
    });
    return { transitioned: claimed.count === 1, releasedStock: false };
  }

  return { transitioned: false, releasedStock: false };
}

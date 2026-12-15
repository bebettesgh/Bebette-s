import { NextResponse } from "next/server";
import { getTodayDateStr, isPastOrderCutoff } from "@/lib/dailyLunch";
import { generateOrderReference, isUniqueReferenceCollision } from "@/lib/orderInventory";
import { prisma } from "@/lib/prisma";

function makeRef(prefix: string) {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface IncomingOrderItem {
  skuId?: string;
  itemType?: string;
  lunchMenuItemId?: string;
  productName?: string;
  skuName?: string;
  unitPriceGhs?: number;
  quantity: number;
  customNotes?: string;
}

interface BuilderOption {
  label: string;
  priceGhs: number;
}

interface BuilderGroup {
  name: string;
  multi: boolean;
  options: BuilderOption[];
}

interface BuilderConfig {
  baseLabel?: string;
  basePriceGhs: number;
  groups: BuilderGroup[];
}

function computeServerBuilderPrice(
  builderConfigRaw: unknown,
  customNotes: string | undefined
): number {
  if (!builderConfigRaw || typeof builderConfigRaw !== "object") {
    throw new OrderValidationError("Custom builder configuration is missing.", 400);
  }
  const config = builderConfigRaw as BuilderConfig;
  let total = Number(config.basePriceGhs);
  if (!Number.isFinite(total) || total < 0) {
    throw new OrderValidationError("Invalid custom builder base price.", 400);
  }

  const trimmed = typeof customNotes === "string" ? customNotes.trim() : "";
  if (!trimmed) {
    return Math.round(total);
  }

  const groupMap = new Map(config.groups.map((g) => [g.name, g]));
  const segments = trimmed.split("|").map((s) => s.trim()).filter(Boolean);

  for (const segment of segments) {
    const colonIdx = segment.indexOf(":");
    if (colonIdx <= 0) {
      throw new OrderValidationError("Invalid custom builder selection format.", 400);
    }
    const groupName = segment.slice(0, colonIdx).trim();
    const chosenStr = segment.slice(colonIdx + 1).trim();
    const group = groupMap.get(groupName);
    if (!group) {
      throw new OrderValidationError(`Unknown custom builder group: ${groupName}.`, 400);
    }

    const optionMap = new Map(group.options.map((o) => [o.label, o]));
    const chosenLabels = chosenStr.split(",").map((l) => l.trim()).filter(Boolean);
    if (!group.multi && chosenLabels.length > 1) {
      throw new OrderValidationError(`Only one option may be selected for ${groupName}.`, 400);
    }

    for (const label of chosenLabels) {
      const opt = optionMap.get(label);
      if (!opt) {
        throw new OrderValidationError(`Invalid option "${label}" for ${groupName}.`, 400);
      }
      total += Number(opt.priceGhs);
    }
  }

  return Math.round(total);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customerName,
      customerPhone,
      fulfillmentType,
      deliveryAddress,
      scheduledFor,
      notes,
      items,
    } = body;

    if (!customerName || !customerPhone || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Customer name, phone, and at least one item are required." },
        { status: 400 }
      );
    }

    const typedItems = items as IncomingOrderItem[];
    for (const item of typedItems) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 500) {
        return NextResponse.json(
          { error: "Each item quantity must be a whole number between 1 and 500." },
          { status: 400 }
        );
      }
    }

    const lunchItems = typedItems.filter((i) => i.itemType === "DAILY_LUNCH" || i.lunchMenuItemId);
    const catalogItems = typedItems.filter((i) => !i.lunchMenuItemId && i.itemType !== "DAILY_LUNCH");

    for (const item of catalogItems) {
      if (typeof item.skuId !== "string" || !item.skuId.trim()) {
        return NextResponse.json(
          { error: "Every catalogue item must reference a valid SKU." },
          { status: 400 }
        );
      }
    }

    const orderType =
      lunchItems.length > 0 && catalogItems.length > 0
        ? "MIXED"
        : lunchItems.length > 0
          ? "DAILY_LUNCH"
          : "STANDARD";

    const todayStr = getTodayDateStr();
    const reviewMinutes = Math.max(
      15,
      Math.round(Number(process.env.ORDER_AVAILABILITY_REVIEW_MINUTES) || 120)
    );
    const availabilityReviewDeadline = new Date(Date.now() + reviewMinutes * 60 * 1000);
    const maxAttempts = 5;

    let order = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const reference = generateOrderReference();
      try {
        order = await prisma.$transaction(async (tx) => {
          let hasReservedInventory = false;
          const validatedLineItems: {
            skuId: string | null;
            itemType: string;
            lunchMenuItemId: string | null;
            productName: string;
            skuName: string;
            unitPriceGhs: number;
            quantity: number;
            customNotes: string | null;
          }[] = [];

          // 1. Validate & reserve Daily Lunch items
          if (lunchItems.length > 0) {
            const ids = lunchItems.map((i) => i.lunchMenuItemId!).filter(Boolean);
            const dbLunchItems = await tx.lunchMenuItem.findMany({
              where: { id: { in: ids } },
              include: { menuDay: true },
            });
            const byId = new Map(dbLunchItems.map((d) => [d.id, d]));

            for (const reqItem of lunchItems) {
              const qty = Number(reqItem.quantity);
              const dbItem = reqItem.lunchMenuItemId ? byId.get(reqItem.lunchMenuItemId) : undefined;
              if (!dbItem || dbItem.menuDay.status !== "PUBLISHED" || dbItem.menuDay.date !== todayStr) {
                throw new OrderValidationError(
                  `${reqItem.productName || "Selected lunch item"} is no longer on today's published lunch menu.`,
                  400
                );
              }
              if (isPastOrderCutoff(dbItem.menuDay.date, dbItem.menuDay.orderCutoff)) {
                throw new OrderValidationError(
                  `Lunch ordering closed at ${dbItem.menuDay.orderCutoff} today.`,
                  400
                );
              }
              if (!dbItem.isAvailable || (dbItem.stock !== null && dbItem.stock < qty)) {
                throw new OrderValidationError(
                  `${dbItem.name} is sold out or has insufficient stock remaining.`,
                  400
                );
              }

              if (dbItem.stock !== null) {
                const updatedLunch = await tx.lunchMenuItem.updateMany({
                  where: { id: dbItem.id, stock: { gte: qty } },
                  data: { stock: { decrement: qty } },
                });
                if (updatedLunch.count === 0) {
                  throw new OrderValidationError(
                    `${dbItem.name} is sold out or has insufficient stock remaining.`,
                    400
                  );
                }
                const nextStock = dbItem.stock - qty;
                if (nextStock <= 0) {
                  await tx.lunchMenuItem.update({
                    where: { id: dbItem.id },
                    data: { isAvailable: false },
                  });
                }
                hasReservedInventory = true;
              }

              validatedLineItems.push({
                skuId: null,
                itemType: "DAILY_LUNCH",
                lunchMenuItemId: dbItem.id,
                productName: dbItem.name,
                skuName: `Today's Lunch • ${dbItem.category}`,
                unitPriceGhs: dbItem.priceGhs,
                quantity: qty,
                customNotes: reqItem.customNotes || null,
              });
            }
          }

          // 2. Validate & reserve General Catalogue items against PostgreSQL
          let maxLeadTimeHours = 0;

          if (catalogItems.length > 0) {
            const skuIds = Array.from(new Set(catalogItems.map((i) => i.skuId!.trim())));
            const dbSkus = await tx.productSku.findMany({
              where: { id: { in: skuIds } },
              include: { product: { include: { category: true } } },
            });
            const skuById = new Map(dbSkus.map((s) => [s.id, s]));

            for (const reqItem of catalogItems) {
              const qty = Number(reqItem.quantity);
              const dbSku = skuById.get(reqItem.skuId!.trim());
              if (!dbSku) {
                throw new OrderValidationError(
                  `Selected option for "${reqItem.productName || "item"}" is no longer available.`,
                  400
                );
              }
              if (!dbSku.product.category.isActive) {
                throw new OrderValidationError(
                  `${dbSku.product.name} is currently unavailable.`,
                  400
                );
              }
              if (!dbSku.product.isAvailable || !dbSku.isAvailable) {
                throw new OrderValidationError(
                  `${dbSku.product.name} (${dbSku.name}) is currently sold out or unavailable.`,
                  400
                );
              }

              if (dbSku.product.leadTimeHours > maxLeadTimeHours) {
                maxLeadTimeHours = dbSku.product.leadTimeHours;
              }

              const unitPriceGhs =
                dbSku.product.isCustomBuilder && dbSku.product.builderConfig
                  ? computeServerBuilderPrice(dbSku.product.builderConfig, reqItem.customNotes)
                  : dbSku.priceGhs;

              if (dbSku.trackInventory && dbSku.stockQuantity !== null) {
                const currentRow = await tx.productSku.findUnique({
                  where: { id: dbSku.id },
                  select: { stockQuantity: true },
                });
                const previousStock = currentRow?.stockQuantity ?? 0;

                const updated = await tx.productSku.updateMany({
                  where: {
                    id: dbSku.id,
                    trackInventory: true,
                    stockQuantity: { gte: qty },
                  },
                  data: {
                    stockQuantity: { decrement: qty },
                    reservedQuantity: { increment: qty },
                  },
                });

                if (updated.count === 0) {
                  throw new OrderValidationError(
                    `${dbSku.product.name} (${dbSku.name}) is out of stock or has insufficient quantity remaining.`,
                    400
                  );
                }

                hasReservedInventory = true;
                const newStock = previousStock - qty;
                await tx.inventoryMovement.create({
                  data: {
                    skuId: dbSku.id,
                    skuName: `${dbSku.product.name} (${dbSku.name})`,
                    actorRole: "customer",
                    actorLabel: String(customerName).trim(),
                    changeType: "STOCK_RESERVED",
                    quantityDelta: -qty,
                    previousStock,
                    newStock,
                    reason: `Reserved for unpaid Order ${reference}`,
                    referenceId: reference,
                  },
                });
              }

              validatedLineItems.push({
                skuId: dbSku.id,
                itemType: "CATALOG",
                lunchMenuItemId: null,
                productName: dbSku.product.name,
                skuName: dbSku.name,
                unitPriceGhs,
                quantity: qty,
                customNotes: reqItem.customNotes || null,
              });
            }
          }

          // 3. Enforce advance-order leadTimeHours (e.g., 72h Bulk Meals)
          let finalNotes = typeof notes === "string" && notes.trim() ? notes.trim() : null;
          if (maxLeadTimeHours > 0) {
            if (typeof scheduledFor !== "string" || !scheduledFor.trim()) {
              throw new OrderValidationError(
                `This order includes items requiring ${maxLeadTimeHours}-hour advance notice. Please select a requested delivery or pickup date and time.`,
                400
              );
            }
            const scheduledDate = new Date(scheduledFor);
            if (Number.isNaN(scheduledDate.getTime())) {
              throw new OrderValidationError("Requested delivery or pickup date/time is invalid.", 400);
            }
            const minAllowedMs = Date.now() + maxLeadTimeHours * 60 * 60 * 1000 - 60_000;
            if (scheduledDate.getTime() < minAllowedMs) {
              throw new OrderValidationError(
                `This order includes items requiring at least ${maxLeadTimeHours} hours advance notice.`,
                400
              );
            }
            const scheduleNote = `[Scheduled: ${scheduledDate.toISOString()}]`;
            finalNotes = finalNotes ? `${scheduleNote} ${finalNotes}` : scheduleNote;
          }

          const serverTotalGhs = validatedLineItems.reduce(
            (sum, item) => sum + item.unitPriceGhs * item.quantity,
            0
          );

          return tx.order.create({
            data: {
              reference,
              customerName: String(customerName).trim(),
              customerPhone: String(customerPhone).trim(),
              fulfillmentType: fulfillmentType === "COLLECTION" ? "COLLECTION" : "DELIVERY",
              deliveryAddress: deliveryAddress || null,
              notes: finalNotes,
              status: "AWAITING_AVAILABILITY",
              totalGhs: serverTotalGhs,
              paymentDeadline: null,
              availabilityReviewDeadline,
              orderType,
              lunchMenuDate: lunchItems.length > 0 ? todayStr : null,
              inventoryStatus: hasReservedInventory ? "RESERVED" : "NONE",
              reservedAt: hasReservedInventory ? new Date() : null,
              items: {
                create: validatedLineItems,
              },
              trackingEvents: {
                create: {
                  status: "AWAITING_AVAILABILITY",
                  note: "Order submitted. Awaiting availability confirmation from Bebette's.",
                },
              },
            },
            include: { items: true, trackingEvents: true },
          });
        });
        break;
      } catch (txErr) {
        if (isUniqueReferenceCollision(txErr) && attempt < maxAttempts) {
          continue;
        }
        throw txErr;
      }
    }

    if (!order) {
      throw new Error("Could not generate unique order reference.");
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    if (err instanceof OrderValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to process order right now. Database service unavailable." },
      { status: 503 }
    );
  }
}

import { NextResponse } from "next/server";
import { getServerAdminRole, requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import {
  DAILY_LUNCH_CATEGORIES,
  getTodayDateStr,
  isValidCutoffTime,
} from "@/lib/dailyLunch";
import { prisma } from "@/lib/prisma";

function isValidDateStr(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function validateItemPayload(item: Record<string, unknown>) {
  const name = typeof item.name === "string" ? item.name.trim() : "";
  const description = typeof item.description === "string" ? item.description.trim() : "";
  const category = typeof item.category === "string" ? item.category.trim() : "Mains";
  const priceGhs = Number(item.priceGhs);
  const stockRaw = item.stock === "" || item.stock === null || item.stock === undefined
    ? null
    : Number(item.stock);

  if (!name) return { error: "Dish name is required." };
  if (!DAILY_LUNCH_CATEGORIES.includes(category as (typeof DAILY_LUNCH_CATEGORIES)[number])) {
    return { error: "Invalid lunch category." };
  }
  if (!Number.isFinite(priceGhs) || priceGhs < 0) {
    return { error: "Price must be 0 or greater." };
  }
  if (stockRaw !== null && (!Number.isInteger(stockRaw) || stockRaw < 0)) {
    return { error: "Stock must be a whole number (0 or more)." };
  }

  const tags = Array.isArray(item.tags)
    ? item.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
    : [];
  const allergens = Array.isArray(item.allergens)
    ? item.allergens.map((a) => String(a).trim().toLowerCase()).filter(Boolean)
    : [];
  const imageUrl = typeof item.imageUrl === "string" && item.imageUrl.trim()
    ? item.imageUrl.trim()
    : null;

  return {
    data: {
      name,
      description: description || `${name} freshly prepared for today's lunch service.`,
      category,
      priceGhs: Math.round(priceGhs),
      imageUrl,
      tags,
      allergens,
      stock: stockRaw,
      isAvailable: typeof item.isAvailable === "boolean" ? item.isAvailable : true,
      isSpecial: Boolean(item.isSpecial),
    },
  };
}

export async function GET(req: Request) {
  const role = await getServerAdminRole(req);
  if (!role) {
    return NextResponse.json({ error: "Admin or staff sign-in required." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const dateParam = searchParams.get("date") || getTodayDateStr();
  if (!isValidDateStr(dateParam)) {
    return NextResponse.json({ error: "Invalid date format (use YYYY-MM-DD)." }, { status: 400 });
  }

  try {
    const day = await prisma.lunchMenuDay.findUnique({
      where: { date: dateParam },
      include: {
        items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      },
    });

    return NextResponse.json({
      day: day ?? {
        id: "",
        date: dateParam,
        status: "DRAFT",
        orderCutoff: "11:30",
        items: [],
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not load lunch menu day." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const action = body.action as string;
    const dateStr = typeof body.date === "string" && isValidDateStr(body.date)
      ? body.date
      : getTodayDateStr();

    if (action !== "upsert_day" && auth.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can create, copy, or duplicate lunch dishes." },
        { status: 403 }
      );
    }

    if (action === "upsert_day") {
      const status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
      const orderCutoff = typeof body.orderCutoff === "string" ? body.orderCutoff : "11:30";
      if (!isValidCutoffTime(orderCutoff)) {
        return NextResponse.json({ error: "Order cutoff must be HH:MM (24-hour)." }, { status: 400 });
      }

      const day = await prisma.lunchMenuDay.upsert({
        where: { date: dateStr },
        update: { status, orderCutoff },
        create: { date: dateStr, status, orderCutoff },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      return NextResponse.json({ day });
    }

    if (action === "copy_yesterday") {
      const prevDay = await prisma.lunchMenuDay.findFirst({
        where: { date: { lt: dateStr }, items: { some: {} } },
        orderBy: { date: "desc" },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      if (!prevDay || prevDay.items.length === 0) {
        return NextResponse.json(
          { error: "No previous lunch menu found to copy." },
          { status: 404 }
        );
      }

      const targetDay = await prisma.lunchMenuDay.upsert({
        where: { date: dateStr },
        update: {},
        create: { date: dateStr, status: "DRAFT", orderCutoff: prevDay.orderCutoff },
      });

      await prisma.lunchMenuItem.createMany({
        data: prevDay.items.map((item, idx) => ({
          menuDayId: targetDay.id,
          name: item.name,
          description: item.description,
          category: item.category,
          priceGhs: item.priceGhs,
          imageUrl: item.imageUrl,
          tags: item.tags,
          allergens: item.allergens,
          stock: item.stock,
          isAvailable: item.isAvailable,
          isSpecial: item.isSpecial,
          sortOrder: idx + 1,
        })),
      });

      const refreshed = await prisma.lunchMenuDay.findUnique({
        where: { id: targetDay.id },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      return NextResponse.json({ day: refreshed, copiedFrom: prevDay.date });
    }

    if (action === "create_item") {
      const parsed = validateItemPayload(body.item || {});
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }

      const day = await prisma.lunchMenuDay.upsert({
        where: { date: dateStr },
        update: {},
        create: { date: dateStr, status: "DRAFT", orderCutoff: "11:30" },
        include: { items: true },
      });

      await prisma.$transaction(async (tx) => {
        if (parsed.data.isSpecial) {
          await tx.lunchMenuItem.updateMany({
            where: { menuDayId: day.id, isSpecial: true },
            data: { isSpecial: false },
          });
        }
        await tx.lunchMenuItem.create({
          data: {
            menuDayId: day.id,
            ...parsed.data,
            sortOrder: day.items.length + 1,
          },
        });
      });

      const updatedDay = await prisma.lunchMenuDay.findUnique({
        where: { id: day.id },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      return NextResponse.json({ day: updatedDay }, { status: 201 });
    }

    if (action === "bulk_create") {
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        return NextResponse.json({ error: "No items provided." }, { status: 400 });
      }

      const validItems = [];
      for (const raw of rawItems) {
        const parsed = validateItemPayload(raw);
        if ("error" in parsed) {
          return NextResponse.json({ error: parsed.error }, { status: 400 });
        }
        validItems.push(parsed.data);
      }

      const day = await prisma.lunchMenuDay.upsert({
        where: { date: dateStr },
        update: {},
        create: { date: dateStr, status: "DRAFT", orderCutoff: "11:30" },
        include: { items: true },
      });

      await prisma.lunchMenuItem.createMany({
        data: validItems.map((item, idx) => ({
          menuDayId: day.id,
          ...item,
          isSpecial: false,
          sortOrder: day.items.length + idx + 1,
        })),
      });

      const updatedDay = await prisma.lunchMenuDay.findUnique({
        where: { id: day.id },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      return NextResponse.json({ day: updatedDay }, { status: 201 });
    }

    if (action === "duplicate_item") {
      const itemId = typeof body.itemId === "string" ? body.itemId : "";
      const source = await prisma.lunchMenuItem.findUnique({ where: { id: itemId } });
      if (!source) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }

      await prisma.lunchMenuItem.create({
        data: {
          menuDayId: source.menuDayId,
          name: `${source.name} (Copy)`,
          description: source.description,
          category: source.category,
          priceGhs: source.priceGhs,
          imageUrl: source.imageUrl,
          tags: source.tags,
          allergens: source.allergens,
          stock: source.stock,
          isAvailable: source.isAvailable,
          isSpecial: false,
          sortOrder: source.sortOrder + 1,
        },
      });

      const updatedDay = await prisma.lunchMenuDay.findUnique({
        where: { id: source.menuDayId },
        include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
      });

      return NextResponse.json({ day: updatedDay }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not process lunch menu request." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const itemId = typeof body.itemId === "string" ? body.itemId : "";
    if (!itemId) {
      return NextResponse.json({ error: "itemId is required." }, { status: 400 });
    }

    if (auth.role === "supervisor" && ("stock" in body || "isSpecial" in body || "item" in body)) {
      return NextResponse.json(
        { error: "Supervisors can only update operational availability, not stock, pricing, or dish definitions." },
        { status: 403 }
      );
    }

    const existing = await prisma.lunchMenuItem.findUnique({ where: { id: itemId } });
    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    if (auth.role === "supervisor") {
      if (typeof body.isAvailable === "boolean") {
        const reasonText = typeof body.reason === "string" ? body.reason.trim() : "";
        if (!body.isAvailable && !reasonText) {
          return NextResponse.json(
            { error: "Supervisor must provide a reason when marking a dish unavailable." },
            { status: 400 }
          );
        }
        if (body.isAvailable && existing.stock !== null && existing.stock <= 0) {
          return NextResponse.json(
            { error: "Cannot restore availability when stock is 0; administrator replenishment approval required." },
            { status: 400 }
          );
        }
      }
    }

    const data: Record<string, unknown> = {};

    if (typeof body.isAvailable === "boolean") data.isAvailable = body.isAvailable;
    if (body.stock === null || body.stock === "") {
      if ("stock" in body) data.stock = null;
    } else if (body.stock !== undefined) {
      const stockNum = Number(body.stock);
      if (!Number.isInteger(stockNum) || stockNum < 0) {
        return NextResponse.json({ error: "Stock must be a whole number >= 0." }, { status: 400 });
      }
      data.stock = stockNum;
    }
    if (typeof body.isSpecial === "boolean") data.isSpecial = body.isSpecial;

    if (body.item && typeof body.item === "object") {
      const parsed = validateItemPayload(body.item as Record<string, unknown>);
      if ("error" in parsed) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      Object.assign(data, parsed.data);
    }

    await prisma.$transaction(async (tx) => {
      if (data.isSpecial === true) {
        await tx.lunchMenuItem.updateMany({
          where: { menuDayId: existing.menuDayId, id: { not: existing.id } },
          data: { isSpecial: false },
        });
      }
      await tx.lunchMenuItem.update({
        where: { id: existing.id },
        data,
      });
    });

    if (typeof body.isAvailable === "boolean") {
      const reasonText = typeof body.reason === "string" ? body.reason.trim() : "";
      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: body.isAvailable
          ? "LUNCH_ITEM_AVAILABILITY_RESTORED"
          : "LUNCH_ITEM_MARKED_UNAVAILABLE",
        entityType: "LunchMenuItem",
        entityId: existing.id,
        entityName: existing.name,
        previousValue: String(existing.isAvailable),
        newValue: String(body.isAvailable),
        reason: reasonText || null,
        approvalStatus: auth.role === "admin" ? "APPROVED" : "PENDING_REVIEW",
      });
    }

    const updatedDay = await prisma.lunchMenuDay.findUnique({
      where: { id: existing.menuDayId },
      include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
    });

    return NextResponse.json({ day: updatedDay });
  } catch {
    return NextResponse.json({ error: "Could not update item." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get("itemId") || "";
  if (!itemId) {
    return NextResponse.json({ error: "itemId is required." }, { status: 400 });
  }

  try {
    const existing = await prisma.lunchMenuItem.findUnique({ where: { id: itemId } });
    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    await prisma.lunchMenuItem.delete({ where: { id: itemId } });
    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "LUNCH_ITEM_DELETED",
      entityType: "LunchMenuItem",
      entityId: existing.id,
      entityName: existing.name,
      previousValue: existing.name,
    });
    const updatedDay = await prisma.lunchMenuDay.findUnique({
      where: { id: existing.menuDayId },
      include: { items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
    });

    return NextResponse.json({ day: updatedDay });
  } catch {
    return NextResponse.json({ error: "Could not delete item." }, { status: 500 });
  }
}

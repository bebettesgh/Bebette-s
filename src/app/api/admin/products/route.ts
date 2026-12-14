import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseOptionalDate(val: unknown): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  if (typeof val !== "string") return undefined;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        include: {
          category: true,
          skus: { orderBy: { sortOrder: "asc" } },
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);
    return NextResponse.json({ products, categories });
  } catch {
    return NextResponse.json({ error: "Could not load products." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const categoryId = typeof body.categoryId === "string" ? body.categoryId.trim() : "";
    const slugInput = typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : name;
    const slug = slugify(slugInput);

    if (!name || !description || !categoryId || !slug) {
      return NextResponse.json(
        { error: "Product name, description, slug, and category are required." },
        { status: 400 }
      );
    }

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: "Selected category not found." }, { status: 404 });
    }

    const skusInput = Array.isArray(body.skus) ? body.skus : [];
    if (skusInput.length === 0) {
      return NextResponse.json({ error: "At least one SKU option is required." }, { status: 400 });
    }

    const parsedSkus = skusInput.map((s: Record<string, unknown>, idx: number) => {
      const skuName = typeof s.name === "string" ? s.name.trim() : "";
      const priceGhs = Number(s.priceGhs);
      const trackInventory = Boolean(s.trackInventory);
      const stockQty =
        trackInventory && s.stockQuantity !== undefined && s.stockQuantity !== null && s.stockQuantity !== ""
          ? Number(s.stockQuantity)
          : null;
      const lowThreshold =
        trackInventory && s.lowStockThreshold !== undefined && s.lowStockThreshold !== null && s.lowStockThreshold !== ""
          ? Number(s.lowStockThreshold)
          : trackInventory
            ? 5
            : null;

      if (!skuName || !Number.isFinite(priceGhs) || priceGhs < 0) {
        throw new Error("Each SKU requires a valid name and non-negative price.");
      }
      if (stockQty !== null && (!Number.isInteger(stockQty) || stockQty < 0)) {
        throw new Error("Initial stock quantity must be a whole number (0 or more).");
      }

      return {
        name: skuName,
        priceGhs: Math.round(priceGhs),
        imageUrl: typeof s.imageUrl === "string" && s.imageUrl.trim() ? s.imageUrl.trim() : null,
        isAvailable: typeof s.isAvailable === "boolean" ? s.isAvailable : true,
        sortOrder: idx + 1,
        trackInventory,
        stockQuantity: stockQty,
        lowStockThreshold: lowThreshold,
      };
    });

    const leadTimeHours =
      body.leadTimeHours !== undefined ? Math.max(0, Math.round(Number(body.leadTimeHours) || 0)) : 0;
    const sortOrder =
      body.sortOrder !== undefined ? Math.max(0, Math.round(Number(body.sortOrder) || 0)) : 100;
    const promoWasGhs =
      body.promoWasGhs !== undefined && body.promoWasGhs !== null && body.promoWasGhs !== ""
        ? Math.round(Number(body.promoWasGhs))
        : null;
    if (promoWasGhs !== null && (!Number.isFinite(promoWasGhs) || promoWasGhs < 0)) {
      return NextResponse.json({ error: "Original price must be 0 or greater." }, { status: 400 });
    }

    const promoStartsAt = parseOptionalDate(body.promoStartsAt) ?? null;
    const promoEndsAt = parseOptionalDate(body.promoEndsAt) ?? null;

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          slug,
          name,
          description,
          categoryId,
          imageUrl: typeof body.imageUrl === "string" && body.imageUrl.trim() ? body.imageUrl.trim() : null,
          isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : true,
          leadTimeHours,
          isBestSeller: Boolean(body.isBestSeller),
          isHighlight: Boolean(body.isHighlight),
          freshnessNote:
            typeof body.freshnessNote === "string" && body.freshnessNote.trim()
              ? body.freshnessNote.trim()
              : null,
          promoBadge:
            typeof body.promoBadge === "string" && body.promoBadge.trim()
              ? body.promoBadge.trim()
              : null,
          promoWasGhs,
          promoStartsAt,
          promoEndsAt,
          sortOrder,
          skus: {
            create: parsedSkus,
          },
        },
        include: {
          category: true,
          skus: { orderBy: { sortOrder: "asc" } },
        },
      });

      for (const sku of created.skus) {
        if (sku.trackInventory && sku.stockQuantity !== null && sku.stockQuantity > 0) {
          await tx.inventoryMovement.create({
            data: {
              skuId: sku.id,
              skuName: `${created.name} (${sku.name})`,
              actorId: auth.actor.userId,
              actorRole: auth.role,
              actorLabel: auth.actor.fullName || auth.actor.username || auth.role,
              changeType: "INITIAL_STOCK",
              quantityDelta: sku.stockQuantity,
              previousStock: 0,
              newStock: sku.stockQuantity,
              reason: "Initial stock on product creation",
            },
          });
        }
      }

      return created;
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      entityName: product.name,
      newValue: `${product.skus.length} SKU(s) in ${category.name}`,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: string }).code : "";
    if (code === "P2002") {
      return NextResponse.json({ error: "A product with this slug already exists." }, { status: 409 });
    }
    const message = err instanceof Error ? err.message : "Could not create product.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin", "supervisor", "staff"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const { action, productId, isAvailable, skuId, priceGhs, reason } = body;

    // 1. Availability toggle (Admin or Supervisor with reason)
    if (!action && typeof productId === "string" && productId.trim() && typeof isAvailable === "boolean") {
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
        include: { category: true, skus: { orderBy: { sortOrder: "asc" } } },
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

    // All remaining catalogue mutations are Administrator-only
    if (auth.role !== "admin") {
      return NextResponse.json(
        { error: "Only administrators can modify products, SKUs, prices, promotions, or categories." },
        { status: 403 }
      );
    }

    // 2. Category metadata update (preserves slug & anchorId)
    if (action === "UPDATE_CATEGORY") {
      const categoryId = typeof body.categoryId === "string" ? body.categoryId.trim() : "";
      if (!categoryId) {
        return NextResponse.json({ error: "categoryId is required." }, { status: 400 });
      }
      const existingCat = await prisma.category.findUnique({ where: { id: categoryId } });
      if (!existingCat) {
        return NextResponse.json({ error: "Category not found." }, { status: 404 });
      }

      const category = await prisma.category.update({
        where: { id: existingCat.id },
        data: {
          name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existingCat.name,
          tagline: typeof body.tagline === "string" ? body.tagline.trim() : existingCat.tagline,
          description: typeof body.tagline === "string" ? body.tagline.trim() : existingCat.description,
          highlightNote:
            body.highlightNote === null
              ? null
              : typeof body.highlightNote === "string"
                ? body.highlightNote.trim() || null
                : existingCat.highlightNote,
          sortOrder:
            typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)
              ? Math.round(body.sortOrder)
              : existingCat.sortOrder,
          isActive: typeof body.isActive === "boolean" ? body.isActive : existingCat.isActive,
        },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: "CATEGORY_UPDATED",
        entityType: "Category",
        entityId: category.id,
        entityName: category.name,
        newValue: `sortOrder=${category.sortOrder}, active=${category.isActive}`,
      });

      return NextResponse.json({ category });
    }

    // 3. Full Product update (details, image, order, featured, promotions)
    if (action === "UPDATE_PRODUCT") {
      if (typeof productId !== "string" || !productId.trim()) {
        return NextResponse.json({ error: "productId is required." }, { status: 400 });
      }
      const existing = await prisma.product.findUnique({ where: { id: productId.trim() } });
      if (!existing) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }

      const promoWasGhs =
        body.promoWasGhs === undefined
          ? existing.promoWasGhs
          : body.promoWasGhs === null || body.promoWasGhs === ""
            ? null
            : Math.round(Number(body.promoWasGhs));
      if (promoWasGhs !== null && (!Number.isFinite(promoWasGhs) || promoWasGhs < 0)) {
        return NextResponse.json({ error: "Original promo price must be 0 or greater." }, { status: 400 });
      }

      const promoStartsAt = parseOptionalDate(body.promoStartsAt);
      const promoEndsAt = parseOptionalDate(body.promoEndsAt);

      const product = await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim()
              : existing.description,
          categoryId:
            typeof body.categoryId === "string" && body.categoryId.trim()
              ? body.categoryId.trim()
              : existing.categoryId,
          imageUrl:
            body.imageUrl === undefined
              ? existing.imageUrl
              : typeof body.imageUrl === "string" && body.imageUrl.trim()
                ? body.imageUrl.trim()
                : null,
          isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : existing.isAvailable,
          leadTimeHours:
            typeof body.leadTimeHours === "number" && Number.isFinite(body.leadTimeHours)
              ? Math.max(0, Math.round(body.leadTimeHours))
              : existing.leadTimeHours,
          sortOrder:
            typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)
              ? Math.max(0, Math.round(body.sortOrder))
              : existing.sortOrder,
          isBestSeller: typeof body.isBestSeller === "boolean" ? body.isBestSeller : existing.isBestSeller,
          isHighlight: typeof body.isHighlight === "boolean" ? body.isHighlight : existing.isHighlight,
          freshnessNote:
            body.freshnessNote === undefined
              ? existing.freshnessNote
              : typeof body.freshnessNote === "string" && body.freshnessNote.trim()
                ? body.freshnessNote.trim()
                : null,
          promoBadge:
            body.promoBadge === undefined
              ? existing.promoBadge
              : typeof body.promoBadge === "string" && body.promoBadge.trim()
                ? body.promoBadge.trim()
                : null,
          promoWasGhs,
          promoStartsAt: promoStartsAt === undefined ? existing.promoStartsAt : promoStartsAt,
          promoEndsAt: promoEndsAt === undefined ? existing.promoEndsAt : promoEndsAt,
        },
        include: { category: true, skus: { orderBy: { sortOrder: "asc" } } },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: "PRODUCT_UPDATED",
        entityType: "Product",
        entityId: product.id,
        entityName: product.name,
        newValue: `sort=${product.sortOrder}, promo=${product.promoBadge ?? "none"}, available=${product.isAvailable}`,
      });

      return NextResponse.json({ product });
    }

    // 4. Create new SKU on an existing Product
    if (action === "CREATE_SKU") {
      if (typeof productId !== "string" || !productId.trim()) {
        return NextResponse.json({ error: "productId is required." }, { status: 400 });
      }
      const existingProduct = await prisma.product.findUnique({
        where: { id: productId.trim() },
        include: { skus: true },
      });
      if (!existingProduct) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }

      const skuName = typeof body.name === "string" ? body.name.trim() : "";
      const skuPrice = Number(body.priceGhs);
      if (!skuName || !Number.isFinite(skuPrice) || skuPrice < 0) {
        return NextResponse.json({ error: "SKU name and valid non-negative price are required." }, { status: 400 });
      }

      const trackInventory = Boolean(body.trackInventory);
      const stockQuantity =
        trackInventory && body.stockQuantity !== undefined && body.stockQuantity !== null && body.stockQuantity !== ""
          ? Math.max(0, Math.round(Number(body.stockQuantity) || 0))
          : trackInventory
            ? 0
            : null;
      const lowStockThreshold = trackInventory
        ? Math.max(0, Math.round(Number(body.lowStockThreshold ?? 5) || 5))
        : null;

      const createdSku = await prisma.productSku.create({
        data: {
          productId: existingProduct.id,
          name: skuName,
          priceGhs: Math.round(skuPrice),
          imageUrl: typeof body.imageUrl === "string" && body.imageUrl.trim() ? body.imageUrl.trim() : null,
          isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : true,
          sortOrder: existingProduct.skus.length + 1,
          trackInventory,
          stockQuantity,
          lowStockThreshold,
        },
      });

      if (trackInventory && stockQuantity !== null && stockQuantity > 0) {
        await prisma.inventoryMovement.create({
          data: {
            skuId: createdSku.id,
            skuName: `${existingProduct.name} (${createdSku.name})`,
            actorId: auth.actor.userId,
            actorRole: auth.role,
            actorLabel: auth.actor.fullName || auth.actor.username || auth.role,
            changeType: "INITIAL_STOCK",
            quantityDelta: stockQuantity,
            previousStock: 0,
            newStock: stockQuantity,
            reason: "Initial stock on SKU creation",
          },
        });
      }

      const product = await prisma.product.findUnique({
        where: { id: existingProduct.id },
        include: { category: true, skus: { orderBy: { sortOrder: "asc" } } },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: "SKU_CREATED",
        entityType: "ProductSku",
        entityId: createdSku.id,
        entityName: `${existingProduct.name} (${createdSku.name})`,
        newValue: `GHS ${createdSku.priceGhs}`,
      });

      return NextResponse.json({ sku: createdSku, product }, { status: 201 });
    }

    // 5. Update SKU (name, price, image, availability, inventory tracking flag)
    if (typeof skuId === "string" && skuId.trim()) {
      const existingSku = await prisma.productSku.findUnique({
        where: { id: skuId.trim() },
        include: { product: true },
      });
      if (!existingSku) {
        return NextResponse.json({ error: "SKU not found." }, { status: 404 });
      }

      let nextPrice = existingSku.priceGhs;
      if (priceGhs !== undefined) {
        if (typeof priceGhs !== "number" || !Number.isFinite(priceGhs) || priceGhs < 0) {
          return NextResponse.json({ error: "Price must be 0 or greater." }, { status: 400 });
        }
        nextPrice = Math.round(priceGhs);
      }

      const nextTrack =
        typeof body.trackInventory === "boolean" ? body.trackInventory : existingSku.trackInventory;
      const nextStock = nextTrack
        ? existingSku.stockQuantity === null
          ? 0
          : existingSku.stockQuantity
        : existingSku.stockQuantity;
      const nextLowThreshold = nextTrack
        ? body.lowStockThreshold !== undefined && body.lowStockThreshold !== null
          ? Math.max(0, Math.round(Number(body.lowStockThreshold) || 0))
          : existingSku.lowStockThreshold ?? 5
        : null;

      const sku = await prisma.productSku.update({
        where: { id: existingSku.id },
        data: {
          name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existingSku.name,
          priceGhs: nextPrice,
          imageUrl:
            body.imageUrl === undefined
              ? existingSku.imageUrl
              : typeof body.imageUrl === "string" && body.imageUrl.trim()
                ? body.imageUrl.trim()
                : null,
          isAvailable: typeof body.isAvailable === "boolean" ? body.isAvailable : existingSku.isAvailable,
          trackInventory: nextTrack,
          stockQuantity: nextStock,
          lowStockThreshold: nextLowThreshold,
          sortOrder:
            typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)
              ? Math.max(0, Math.round(body.sortOrder))
              : existingSku.sortOrder,
        },
      });

      const product = await prisma.product.findUnique({
        where: { id: existingSku.productId },
        include: { category: true, skus: { orderBy: { sortOrder: "asc" } } },
      });

      await writeAuditLog({
        actor: auth.actor,
        actorRole: auth.role,
        action: nextPrice !== existingSku.priceGhs ? "SKU_PRICE_UPDATED" : "SKU_UPDATED",
        entityType: "ProductSku",
        entityId: sku.id,
        entityName: `${existingSku.product.name} (${sku.name})`,
        previousValue: `GHS ${existingSku.priceGhs}, active=${existingSku.isAvailable}`,
        newValue: `GHS ${sku.priceGhs}, active=${sku.isAvailable}`,
      });

      return NextResponse.json({ sku, product });
    }

    return NextResponse.json({ error: "Invalid product or SKU update payload." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Could not update product catalogue." }, { status: 500 });
  }
}

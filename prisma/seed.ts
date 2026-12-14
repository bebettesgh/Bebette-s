import { Prisma, PrismaClient } from "@prisma/client";
import { INITIAL_EVENTS } from "../src/lib/catalog";
import {
  getOffsetDateStr,
  getTodayDateStr,
  INITIAL_LUNCH_SEED_ITEMS,
} from "../src/lib/dailyLunch";
import {
  getProductImageUrl,
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_PRODUCTS,
} from "../src/lib/marketplace";

const prisma = new PrismaClient();

async function main() {
  const categoryMap = new Map<string, string>();

  for (let i = 0; i < MARKETPLACE_CATEGORIES.length; i++) {
    const cat = MARKETPLACE_CATEGORIES[i];
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        anchorId: cat.anchorId,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.tagline,
        anchorId: cat.anchorId,
        tagline: cat.tagline,
        highlightNote: cat.highlightNote ?? null,
        artKind: cat.artKind,
        hue: cat.hue,
        isActive: true,
        sortOrder: i + 1,
      },
    });
    categoryMap.set(cat.slug, record.id);
  }

  // Deactivate only explicit legacy pre-Phase-2 categories without deleting them (preserves historical OrderItem FKs)
  await prisma.category.updateMany({
    where: { slug: { in: ["daily-lunch", "pantry"] } },
    data: { isActive: false },
  });

  for (let pIdx = 0; pIdx < MARKETPLACE_PRODUCTS.length; pIdx++) {
    const prod = MARKETPLACE_PRODUCTS[pIdx];
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) continue;

    const imageUrl = getProductImageUrl(prod);
    const builderConfig = prod.builder
      ? (prod.builder as unknown as Prisma.InputJsonValue)
      : Prisma.DbNull;

    const existingProd = await prisma.product.findFirst({
      where: { OR: [{ id: prod.id }, { slug: prod.slug }] },
      select: { id: true },
    });

    const prodData = {
      slug: prod.slug,
      name: prod.name,
      description: prod.description,
      categoryId,
      isAvailable: prod.isAvailable,
      isCustomBuilder: Boolean(prod.builder),
      leadTimeHours: prod.leadTimeHours ?? 0,
      artKind: prod.artKind,
      hue: prod.hue,
      imageUrl,
      isBestSeller: Boolean(prod.isBestSeller),
      isHighlight: Boolean(prod.isHighlight),
      freshnessNote: prod.freshnessNote ?? null,
      promoBadge: prod.promoBadge ?? null,
      promoWasGhs: prod.promoWasGhs ?? null,
      builderConfig,
      sortOrder: pIdx + 1,
    };

    const dbProduct = existingProd
      ? existingProd
      : await prisma.product.create({
          data: { id: prod.id, ...prodData },
          select: { id: true },
        });

    for (let sIdx = 0; sIdx < prod.skus.length; sIdx++) {
      const sku = prod.skus[sIdx];
      const hasStock = sku.stock !== undefined && sku.stock !== null;
      await prisma.productSku.upsert({
        where: { id: sku.id },
        update: {},
        create: {
          id: sku.id,
          productId: dbProduct.id,
          name: sku.label,
          priceGhs: sku.priceGhs,
          isAvailable: sku.isAvailable,
          sortOrder: sIdx + 1,
          trackInventory: hasStock,
          stockQuantity: hasStock ? sku.stock! : null,
          lowStockThreshold: hasStock ? 5 : null,
          hueShift: sku.hueShift ?? null,
        },
      });
    }
  }

  for (const ev of INITIAL_EVENTS) {
    await prisma.tasteAtlasEvent.upsert({
      where: { slug: ev.slug },
      update: {},
      create: {
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        theme: ev.theme,
        eventDate: new Date(ev.eventDate),
        totalSeats: ev.totalSeats,
        bookedSeats: ev.bookedSeats,
        priceGhs: ev.priceGhs,
        description: ev.description,
      },
    });
  }

  // Seed today's and yesterday's Daily Lunch Menu
  const todayStr = getTodayDateStr();
  const yesterdayStr = getOffsetDateStr(-1);

  const yesterdayDay = await prisma.lunchMenuDay.upsert({
    where: { date: yesterdayStr },
    update: {},
    create: {
      date: yesterdayStr,
      status: "PUBLISHED",
      orderCutoff: "11:30",
      items: {
        create: INITIAL_LUNCH_SEED_ITEMS.slice(0, 4).map((item) => ({
          name: item.name,
          description: item.description,
          category: item.category,
          priceGhs: item.priceGhs,
          imageUrl: item.imageUrl ?? null,
          tags: item.tags,
          allergens: item.allergens,
          stock: item.stock,
          isAvailable: item.isAvailable,
          isSpecial: item.isSpecial,
          sortOrder: item.sortOrder,
        })),
      },
    },
  });

  const existingToday = await prisma.lunchMenuDay.findUnique({
    where: { date: todayStr },
    include: { items: true },
  });

  if (!existingToday) {
    await prisma.lunchMenuDay.create({
      data: {
        date: todayStr,
        status: "PUBLISHED",
        orderCutoff: "23:30",
        items: {
          create: INITIAL_LUNCH_SEED_ITEMS.map((item) => ({
            name: item.name,
            description: item.description,
            category: item.category,
            priceGhs: item.priceGhs,
            imageUrl: item.imageUrl ?? null,
            tags: item.tags,
            allergens: item.allergens,
            stock: item.stock,
            isAvailable: item.isAvailable,
            isSpecial: item.isSpecial,
            sortOrder: item.sortOrder,
          })),
        },
      },
    });
  }

  console.log(`Seeded Bebette's catalog, Taste Atlas, and Daily Lunch Menu (${yesterdayDay.date} & ${todayStr}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

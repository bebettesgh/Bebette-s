import { PrismaClient } from "@prisma/client";
import { INITIAL_EVENTS, INITIAL_PRODUCTS } from "../src/lib/catalog";
import {
  getOffsetDateStr,
  getTodayDateStr,
  INITIAL_LUNCH_SEED_ITEMS,
} from "../src/lib/dailyLunch";

const prisma = new PrismaClient();

async function main() {
  const categoryMap = new Map<string, string>();
  const categories = [
    { slug: "breakfast", name: "Breakfast", sortOrder: 1 },
    { slug: "daily-lunch", name: "Daily Lunch", sortOrder: 2 },
    { slug: "bulk-meals", name: "Bulk Meals", sortOrder: 3 },
    { slug: "pantry", name: "Pantry & Store", sortOrder: 4 },
    { slug: "drinks", name: "Drinks", sortOrder: 5 },
  ];

  for (const cat of categories) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoryMap.set(cat.slug, record.id);
  }

  for (const prod of INITIAL_PRODUCTS) {
    const categoryId = categoryMap.get(prod.categorySlug);
    if (!categoryId) continue;

    await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        description: prod.description,
        isAvailable: prod.isAvailable,
        isCustomBuilder: Boolean(prod.isCustomBuilder),
        leadTimeHours: prod.leadTimeHours,
      },
      create: {
        id: prod.id,
        slug: prod.slug,
        name: prod.name,
        description: prod.description,
        categoryId,
        isAvailable: prod.isAvailable,
        isCustomBuilder: Boolean(prod.isCustomBuilder),
        leadTimeHours: prod.leadTimeHours,
        skus: {
          create: prod.skus.map((sku) => ({
            id: sku.id,
            name: sku.name,
            priceGhs: sku.priceGhs,
            isAvailable: sku.isAvailable,
          })),
        },
      },
    });
  }

  for (const ev of INITIAL_EVENTS) {
    await prisma.tasteAtlasEvent.upsert({
      where: { slug: ev.slug },
      update: {
        title: ev.title,
        theme: ev.theme,
        eventDate: new Date(ev.eventDate),
        totalSeats: ev.totalSeats,
        bookedSeats: ev.bookedSeats,
        priceGhs: ev.priceGhs,
        description: ev.description,
      },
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
  } else if (existingToday.items.length === 0) {
    await prisma.lunchMenuItem.createMany({
      data: INITIAL_LUNCH_SEED_ITEMS.map((item) => ({
        menuDayId: existingToday.id,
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

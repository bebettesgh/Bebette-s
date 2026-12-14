import type {
  DishArtKind,
  MarketplaceCategoryMeta,
  MarketplaceCategorySlug,
  MarketplaceProduct,
} from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";

type BuilderConfig = NonNullable<MarketplaceProduct["builder"]>;

function mapCategoryRow(row: {
  slug: string;
  name: string;
  description: string | null;
  anchorId: string | null;
  tagline: string | null;
  highlightNote: string | null;
  artKind: string | null;
  hue: number | null;
}): MarketplaceCategoryMeta {
  return {
    slug: row.slug as MarketplaceCategorySlug,
    anchorId: row.anchorId || row.slug,
    name: row.name,
    href: `/categories/${row.slug}`,
    tagline: row.tagline || row.description || "",
    highlightNote: row.highlightNote ?? undefined,
    artKind: (row.artKind as DishArtKind) || "plate",
    hue: row.hue ?? 24,
  };
}

function mapProductRow(row: {
  id: string;
  slug: string;
  name: string;
  description: string;
  isAvailable: boolean;
  isCustomBuilder: boolean;
  leadTimeHours: number;
  artKind: string | null;
  hue: number | null;
  imageUrl: string | null;
  isBestSeller: boolean;
  isHighlight: boolean;
  freshnessNote: string | null;
  promoBadge: string | null;
  promoWasGhs: number | null;
  promoStartsAt: Date | null;
  promoEndsAt: Date | null;
  builderConfig: unknown;
  category: { slug: string };
  skus: {
    id: string;
    name: string;
    priceGhs: number;
    isAvailable: boolean;
    imageUrl: string | null;
    trackInventory: boolean;
    stockQuantity: number | null;
    hueShift: number | null;
  }[];
}): MarketplaceProduct {
  const now = Date.now();
  const promoActive =
    (!row.promoStartsAt || row.promoStartsAt.getTime() <= now) &&
    (!row.promoEndsAt || row.promoEndsAt.getTime() >= now);

  const builder =
    row.isCustomBuilder && row.builderConfig && typeof row.builderConfig === "object"
      ? (row.builderConfig as BuilderConfig)
      : undefined;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    categorySlug: row.category.slug as MarketplaceCategorySlug,
    artKind: (row.artKind as DishArtKind) || "plate",
    hue: row.hue ?? 24,
    imageUrl: row.imageUrl,
    isAvailable: row.isAvailable,
    isBestSeller: row.isBestSeller || undefined,
    isHighlight: row.isHighlight || undefined,
    leadTimeHours: row.leadTimeHours > 0 ? row.leadTimeHours : undefined,
    promoWasGhs: promoActive && row.promoWasGhs ? row.promoWasGhs : undefined,
    promoBadge: promoActive && row.promoBadge ? row.promoBadge : undefined,
    freshnessNote: row.freshnessNote ?? undefined,
    skus: row.skus.map((sku) => ({
      id: sku.id,
      label: sku.name,
      priceGhs: sku.priceGhs,
      isAvailable: sku.isAvailable,
      imageUrl: sku.imageUrl,
      stock: sku.trackInventory ? sku.stockQuantity : null,
      hueShift: sku.hueShift ?? undefined,
    })),
    builder,
  };
}

export async function loadStorefrontCatalog(): Promise<{
  dbAvailable: boolean;
  categories: MarketplaceCategoryMeta[];
  products: MarketplaceProduct[];
}> {
  try {
    const [catRows, prodRows] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.product.findMany({
        where: { category: { isActive: true } },
        include: {
          category: { select: { slug: true } },
          skus: { orderBy: { sortOrder: "asc" } },
        },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return {
      dbAvailable: true,
      categories: catRows.map(mapCategoryRow),
      products: prodRows.map(mapProductRow),
    };
  } catch {
    return {
      dbAvailable: false,
      categories: [],
      products: [],
    };
  }
}

export async function loadStorefrontCategoryBySlug(slug: string): Promise<{
  dbAvailable: boolean;
  category: MarketplaceCategoryMeta | null;
  products: MarketplaceProduct[];
}> {
  try {
    const catRow = await prisma.category.findFirst({
      where: { slug, isActive: true },
    });
    if (!catRow) {
      return { dbAvailable: true, category: null, products: [] };
    }

    const prodRows = await prisma.product.findMany({
      where: { categoryId: catRow.id },
      include: {
        category: { select: { slug: true } },
        skus: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: { sortOrder: "asc" },
    });

    return {
      dbAvailable: true,
      category: mapCategoryRow(catRow),
      products: prodRows.map(mapProductRow),
    };
  } catch {
    return { dbAvailable: false, category: null, products: [] };
  }
}

export async function loadStorefrontProductBySlug(slug: string): Promise<{
  dbAvailable: boolean;
  product: MarketplaceProduct | null;
  category: MarketplaceCategoryMeta | null;
}> {
  try {
    const prodRow = await prisma.product.findFirst({
      where: { slug, category: { isActive: true } },
      include: {
        category: true,
        skus: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!prodRow) {
      return { dbAvailable: true, product: null, category: null };
    }

    return {
      dbAvailable: true,
      product: mapProductRow(prodRow),
      category: mapCategoryRow(prodRow.category),
    };
  } catch {
    return { dbAvailable: false, product: null, category: null };
  }
}

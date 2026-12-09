export interface CatalogSku {
  id: string;
  name: string;
  priceGhs: number;
  isAvailable: boolean;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  isAvailable: boolean;
  isCustomBuilder?: boolean;
  leadTimeHours: number;
  skus: CatalogSku[];
}

export interface TasteAtlasEventItem {
  id: string;
  slug: string;
  title: string;
  theme: string;
  eventDate: string;
  totalSeats: number;
  bookedSeats: number;
  priceGhs: number;
  description: string;
}

export const INITIAL_PRODUCTS: CatalogProduct[] = [
  {
    id: "prod-waakye-special",
    slug: "waakye-special",
    name: "Bebette's Waakye Special",
    description: "Slow-cooked sorghum-leaf rice with gari, shito, talia, and your choice of protein.",
    categorySlug: "breakfast",
    categoryName: "Breakfast",
    isAvailable: true,
    leadTimeHours: 0,
    skus: [
      { id: "sku-waakye-regular", name: "Regular (Egg + Wele)", priceGhs: 65, isAvailable: true },
      { id: "sku-waakye-deluxe", name: "Deluxe (Beef + Fish + Egg)", priceGhs: 95, isAvailable: true },
    ],
  },
  {
    id: "prod-custom-breakfast",
    slug: "custom-breakfast",
    name: "Build-Your-Own Breakfast",
    description: "Pick your base, eggs, protein, and sides—priced dynamically as you build.",
    categorySlug: "breakfast",
    categoryName: "Breakfast",
    isAvailable: true,
    isCustomBuilder: true,
    leadTimeHours: 0,
    skus: [
      { id: "sku-custom-bf-base", name: "Custom Breakfast Box", priceGhs: 55, isAvailable: true },
    ],
  },
  {
    id: "prod-jollof-bowl",
    slug: "smoky-party-jollof",
    name: "Smoky Accra Party Jollof",
    description: "Firewood-style jollof rice with charred chicken, kelewele, and house slaw.",
    categorySlug: "daily-lunch",
    categoryName: "Daily Lunch",
    isAvailable: true,
    leadTimeHours: 0,
    skus: [
      { id: "sku-jollof-chicken", name: "With Grilled Chicken", priceGhs: 85, isAvailable: true },
      { id: "sku-jollof-tilapia", name: "With Whole Tilapia", priceGhs: 120, isAvailable: true },
    ],
  },
  {
    id: "prod-bulk-jollof-tray",
    slug: "bulk-jollof-tray",
    name: "Party Jollof Bulk Tray",
    description: "72-hour pre-order tray for offices, family gatherings, and celebrations.",
    categorySlug: "bulk-meals",
    categoryName: "Bulk Meals",
    isAvailable: true,
    leadTimeHours: 72,
    skus: [
      { id: "sku-tray-10", name: "10-Person Tray", priceGhs: 750, isAvailable: true },
      { id: "sku-tray-25", name: "25-Person Tray", priceGhs: 1750, isAvailable: true },
    ],
  },
  {
    id: "prod-shito-jar",
    slug: "house-shito-jar",
    name: "Bebette's House Shito",
    description: "Small-batch smoky black pepper sauce with dried shrimp and spices.",
    categorySlug: "pantry",
    categoryName: "Pantry & Store",
    isAvailable: true,
    leadTimeHours: 0,
    skus: [
      { id: "sku-shito-250", name: "250g Jar", priceGhs: 50, isAvailable: true },
      { id: "sku-shito-500", name: "500g Jar", priceGhs: 90, isAvailable: true },
    ],
  },
  {
    id: "prod-sobolo-bottle",
    slug: "spiced-hibiscus-sobolo",
    name: "Spiced Pineapple Sobolo",
    description: "Chilled hibiscus infusion with fresh pineapple, ginger, and cloves.",
    categorySlug: "drinks",
    categoryName: "Drinks",
    isAvailable: true,
    leadTimeHours: 0,
    skus: [
      { id: "sku-sobolo-500", name: "500ml Bottle", priceGhs: 25, isAvailable: true },
      { id: "sku-sobolo-1l", name: "1 Litre Bottle", priceGhs: 45, isAvailable: true },
    ],
  },
];

export const INITIAL_EVENTS: TasteAtlasEventItem[] = [
  {
    id: "ev-accra-coastal",
    slug: "coastal-ghana-supper",
    title: "Coastal Ghana Supper Club",
    theme: "5-Course Tasting • Accra",
    eventDate: "2026-12-19T19:00:00.000Z",
    totalSeats: 12,
    bookedSeats: 7,
    priceGhs: 450,
    description: "An intimate 12-seat culinary journey through Ada, Elmina, and Jamestown flavours.",
  },
  {
    id: "ev-northern-spice",
    slug: "northern-harvest-table",
    title: "Northern Harvest Table",
    theme: "6-Course Tasting • Tamale & Bolga",
    eventDate: "2026-12-26T19:00:00.000Z",
    totalSeats: 10,
    bookedSeats: 4,
    priceGhs: 520,
    description: "Millet, shea, dawadawa, and smoked guinea fowl reimagined in a candlelit supper.",
  },
];

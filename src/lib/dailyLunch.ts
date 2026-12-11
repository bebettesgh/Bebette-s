export const DAILY_LUNCH_CATEGORIES = [
  "Starters",
  "Mains",
  "Sides",
  "Drinks",
  "Desserts",
] as const;

export type DailyLunchCategory = (typeof DAILY_LUNCH_CATEGORIES)[number];

export const DIETARY_TAGS = [
  "vegetarian",
  "vegan",
  "halal",
  "gluten-free",
  "spicy",
] as const;

export type DietaryTag = (typeof DIETARY_TAGS)[number];

export interface DailyLunchItemData {
  id: string;
  menuDayId: string;
  name: string;
  description: string;
  category: DailyLunchCategory | string;
  priceGhs: number;
  imageUrl?: string | null;
  tags: string[];
  allergens: string[];
  stock: number | null;
  isAvailable: boolean;
  isSpecial: boolean;
  sortOrder: number;
}

export interface DailyLunchDayData {
  id: string;
  date: string;
  status: "DRAFT" | "PUBLISHED" | string;
  orderCutoff: string;
  items: DailyLunchItemData[];
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getOffsetDateStr(daysOffset: number): string {
  const now = new Date();
  now.setDate(now.getDate() + daysOffset);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidCutoffTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isPastOrderCutoff(dateStr: string, cutoffHHMM: string): boolean {
  const today = getTodayDateStr();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  if (!isValidCutoffTime(cutoffHHMM)) return false;

  const [hh, mm] = cutoffHHMM.split(":").map(Number);
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  return now.getTime() > cutoff.getTime();
}

export type LunchItemStatus = "available" | "low-stock" | "sold-out";

export function getDailyLunchFallbackImage(item: {
  name: string;
  category: string;
  imageUrl?: string | null;
}): string {
  if (item.imageUrl) return item.imageUrl;
  const n = item.name.toLowerCase();
  if (n.includes("kelewele") || n.includes("plantain")) return "/images/stock/kelewele.jpg";
  if (n.includes("yam")) return "/images/stock/samosas.jpg";
  if (n.includes("tilapia") || n.includes("banku")) return "/images/stock/tilapia-banku.jpg";
  if (n.includes("waakye")) return "/images/stock/waakye.jpg";
  if (n.includes("kontomire") || n.includes("chickpea")) return "/images/stock/palava-sauce.jpg";
  if (n.includes("slaw") || n.includes("avocado") || n.includes("salad")) return "/images/stock/avocado-salad.jpg";
  if (n.includes("sobolo") || item.category === "Drinks") return "/images/stock/sobolo.jpg";
  if (n.includes("pudding") || item.category === "Desserts") return "/images/stock/muffins.jpg";
  return "/images/stock/bulk-jollof.jpg";
}

export function getLunchItemStatus(item: {
  isAvailable: boolean;
  stock: number | null;
}): LunchItemStatus {
  if (!item.isAvailable || (item.stock !== null && item.stock <= 0)) {
    return "sold-out";
  }
  if (item.stock !== null && item.stock <= 5) {
    return "low-stock";
  }
  return "available";
}

export const INITIAL_LUNCH_SEED_ITEMS: Omit<DailyLunchItemData, "id" | "menuDayId">[] = [
  {
    name: "Spiced Kelewele Cups",
    description: "Crispy ripe plantains tossed in fresh ginger, cloves, and cayenne pepper with roasted groundnuts.",
    category: "Starters",
    priceGhs: 30,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "gluten-free", "spicy"],
    allergens: ["peanuts"],
    stock: 18,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 1,
  },
  {
    name: "Crispy Yam & Pepper Skewers",
    description: "Golden Pona yam cubes served warm with house smoked tomato-pepper dipping sauce.",
    category: "Starters",
    priceGhs: 35,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "gluten-free", "spicy"],
    allergens: [],
    stock: 4,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 2,
  },
  {
    name: "Charcoal Grilled Tilapia & Banku",
    description: "Whole marinated Volta tilapia grilled over charcoal, paired with smooth banku, fresh okro, and green pepper.",
    category: "Mains",
    priceGhs: 135,
    imageUrl: null,
    tags: ["halal", "gluten-free", "spicy"],
    allergens: ["fish"],
    stock: 10,
    isAvailable: true,
    isSpecial: true,
    sortOrder: 3,
  },
  {
    name: "Waakye Leaf Lunch Bowl",
    description: "Slow-simmered sorghum-leaf rice and black-eyed peas with stewed halal beef, boiled egg, gari, and shito.",
    category: "Mains",
    priceGhs: 90,
    imageUrl: null,
    tags: ["halal", "spicy"],
    allergens: ["eggs", "shellfish"],
    stock: 15,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 4,
  },
  {
    name: "Coconut Chickpea & Kontomire Stew",
    description: "Rich cocoyam-leaf stew braised in coconut oil with chickpeas, ripe plantain, and steamed jasmine rice.",
    category: "Mains",
    priceGhs: 80,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "halal", "gluten-free"],
    allergens: [],
    stock: 12,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 5,
  },
  {
    name: "Sweet Fried Plantain (Alloco)",
    description: "Caramelised ripe plantain slices fried to golden edges—sweet balance for spicy mains.",
    category: "Sides",
    priceGhs: 22,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "gluten-free"],
    allergens: [],
    stock: null,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 6,
  },
  {
    name: "Avocado & Cabbage House Slaw",
    description: "Crisp shredded cabbage, carrots, sweet corn, and ripe Accra avocado in citrus vinaigrette.",
    category: "Sides",
    priceGhs: 25,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "gluten-free"],
    allergens: [],
    stock: 0,
    isAvailable: false,
    isSpecial: false,
    sortOrder: 7,
  },
  {
    name: "Chilled Ginger Pineapple Sobolo",
    description: "Cold-pressed hibiscus flower drink steeped with fresh pineapple, ginger root, and cloves.",
    category: "Drinks",
    priceGhs: 25,
    imageUrl: null,
    tags: ["vegan", "vegetarian", "halal", "gluten-free"],
    allergens: [],
    stock: 25,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 8,
  },
  {
    name: "Warm Millet & Coconut Pudding",
    description: "Spiced Hausa-style roasted millet custard finished with toasted coconut flakes and honey.",
    category: "Desserts",
    priceGhs: 40,
    imageUrl: null,
    tags: ["vegetarian", "halal", "gluten-free"],
    allergens: [],
    stock: 8,
    isAvailable: true,
    isSpecial: false,
    sortOrder: 9,
  },
];

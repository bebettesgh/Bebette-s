export type MarketplaceCategorySlug =
  | "breakfast"
  | "salads-and-sandwiches"
  | "bulk-meals"
  | "bakery-and-desserts"
  | "snacks-and-bites"
  | "todays-lunch-menu"
  | "drinks"
  | "promos-and-specials"
  | "our-store"
  | "taste-atlas-powered-by-bebettes"
  | "catering";

export type DishArtKind =
  | "plate"
  | "bowl"
  | "salad"
  | "sandwich"
  | "pot"
  | "cake"
  | "bread"
  | "snack"
  | "drink"
  | "jar"
  | "tag"
  | "atlas"
  | "catering";

export interface MarketplaceSku {
  id: string;
  label: string;
  priceGhs: number;
  isAvailable: boolean;
  imageUrl?: string | null;
  stock?: number | null;
  hueShift?: number;
}

export interface CustomBuilderGroup {
  name: string;
  multi: boolean;
  required?: boolean;
  minSelections?: number;
  maxSelections?: number;
  allowQuantities?: boolean;
  minQtyPerOption?: number;
  maxQtyPerOption?: number;
  options: { label: string; priceGhs: number; isAvailable?: boolean }[];
}

export interface MarketplaceProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: MarketplaceCategorySlug;
  artKind: DishArtKind;
  hue: number;
  imageUrl?: string | null;
  isAvailable: boolean;
  isBestSeller?: boolean;
  isHighlight?: boolean;
  leadTimeHours?: number;
  promoWasGhs?: number;
  promoBadge?: string;
  freshnessNote?: string;
  skus: MarketplaceSku[];
  builder?: {
    baseLabel: string;
    basePriceGhs: number;
    groups: CustomBuilderGroup[];
  };
}

export interface MarketplaceCategoryMeta {
  slug: MarketplaceCategorySlug;
  anchorId: string;
  name: string;
  href: string;
  tagline: string;
  highlightNote?: string;
  artKind: DishArtKind;
  hue: number;
}

/**
 * Exact 11 categories in exact order (never numbered in UI).
 */
export const MARKETPLACE_CATEGORIES: MarketplaceCategoryMeta[] = [
  {
    slug: "breakfast",
    anchorId: "breakfast",
    name: "Breakfast",
    href: "/categories/breakfast",
    tagline: "Set breakfast menus, crepes, and our build-your-own breakfast box.",
    highlightNote: "Includes Custom Breakfast builder & crepe flavour variants.",
    artKind: "plate",
    hue: 32,
  },
  {
    slug: "salads-and-sandwiches",
    anchorId: "salads-sandwiches",
    name: "Salads & Sandwiches",
    href: "/categories/salads-and-sandwiches",
    tagline: "Crisp bowls, stacked club sandwiches, plus custom salad & sandwich builders.",
    highlightNote: "Customise greens, proteins, breads, toppings & dressings.",
    artKind: "salad",
    hue: 102,
  },
  {
    slug: "bulk-meals",
    anchorId: "bulk-meals",
    name: "Bulk Meals",
    href: "/categories/bulk-meals",
    tagline: "Soups, sauces, stews, jollof rice and grilled proteins in 3L, 5L, 5,000g & 10,000g.",
    highlightNote: "72-hour advance order required for all bulk trays and pots.",
    artKind: "pot",
    hue: 18,
  },
  {
    slug: "bakery-and-desserts",
    anchorId: "bakery-desserts",
    name: "Bakery & Desserts",
    href: "/categories/bakery-and-desserts",
    tagline: "Morning-baked breads, croissants, doughnuts, muffins, cupcakes and celebration cakes.",
    highlightNote: "Baked fresh daily with size & flavour choices.",
    artKind: "cake",
    hue: 336,
  },
  {
    slug: "snacks-and-bites",
    anchorId: "snacks-bites",
    name: "Snacks & Bites",
    href: "/categories/snacks-and-bites",
    tagline: "Individual small chops, finger foods, and party platters.",
    highlightNote: "Available as single packs or 10- and 25-guest party trays.",
    artKind: "snack",
    hue: 36,
  },
  {
    slug: "todays-lunch-menu",
    anchorId: "todays-lunch-menu",
    name: "Today’s Lunch Menu",
    href: "/categories/todays-lunch-menu",
    tagline: "Today’s curated weekday kitchen service with live stock and order cutoff.",
    highlightNote: "Updated daily by Bebette’s kitchen.",
    artKind: "bowl",
    hue: 22,
  },
  {
    slug: "drinks",
    anchorId: "drinks",
    name: "Drinks",
    href: "/categories/drinks",
    tagline: "House sobolo, cold-pressed juices, asaana and chilled packs.",
    highlightNote: "Available in single bottles, 1-litre jars & multi-packs.",
    artKind: "drink",
    hue: 344,
  },
  {
    slug: "promos-and-specials",
    anchorId: "promos-specials",
    name: "Promos & Specials",
    href: "/categories/promos-and-specials",
    tagline: "Featured bundles, limited-stock flash offers and seasonal discounts.",
    highlightNote: "Limited-time offers while daily stocks last.",
    artKind: "tag",
    hue: 28,
  },
  {
    slug: "our-store",
    anchorId: "our-store",
    name: "Our Store",
    href: "/categories/our-store",
    tagline: "Bebette’s signature shito, pepper sauces, marinades and spice blends.",
    highlightNote: "Small-batch pantry jars crafted for your home kitchen.",
    artKind: "jar",
    hue: 12,
  },
  {
    slug: "taste-atlas-powered-by-bebettes",
    anchorId: "taste-atlas",
    name: "Taste Atlas powered by Bebette’s",
    href: "/taste-atlas",
    tagline: "Intimate 8–12 seat multi-course culinary pop-up dinners.",
    highlightNote: "Curated regional menus & live seat reservations.",
    artKind: "atlas",
    hue: 205,
  },
  {
    slug: "catering",
    anchorId: "catering",
    name: "Catering",
    href: "/catering",
    tagline: "Bespoke menus for weddings, corporate luncheons, and private celebrations.",
    highlightNote: "Custom quotations & tasting consultations.",
    artKind: "catering",
    hue: 30,
  },
];

export const MARKETPLACE_PRODUCTS: MarketplaceProduct[] = [
  // 1. Breakfast
  {
    id: "prod-waakye-special",
    slug: "bebettes-waakye-special",
    name: "Bebette’s Waakye Breakfast",
    description: "Slow-cooked sorghum-leaf rice with gari, shito, talia and choice of protein.",
    categorySlug: "breakfast",
    artKind: "bowl",
    hue: 348,
    isAvailable: true,
    isBestSeller: true,
    isHighlight: true,
    skus: [
      { id: "sku-waakye-regular", label: "Regular (Egg + Wele)", priceGhs: 65, isAvailable: true },
      { id: "sku-waakye-deluxe", label: "Deluxe (Beef + Fish + Egg)", priceGhs: 95, isAvailable: true },
    ],
  },
  {
    id: "prod-full-ghanaian-breakfast",
    slug: "full-ghanaian-breakfast",
    name: "Full Ghanaian Breakfast",
    description: "Eggs your way, grilled sausages, baked beans, fried plantain, toast and hot drink.",
    categorySlug: "breakfast",
    artKind: "plate",
    hue: 30,
    isAvailable: true,
    skus: [
      { id: "sku-fgb-reg", label: "Regular Plate", priceGhs: 85, isAvailable: true },
      { id: "sku-fgb-lrg", label: "Large Feast", priceGhs: 110, isAvailable: true },
    ],
  },
  {
    id: "prod-crepes-variants",
    slug: "artisanal-crepes",
    name: "Artisanal Crepes",
    description: "Delicate golden crepes folded with sweet or savoury fillings.",
    categorySlug: "breakfast",
    artKind: "plate",
    hue: 42,
    isAvailable: true,
    skus: [
      { id: "sku-crepe-honey", label: "Honey & Banana", priceGhs: 50, isAvailable: true },
      { id: "sku-crepe-choc", label: "Dark Chocolate & Berry", priceGhs: 65, isAvailable: true },
      { id: "sku-crepe-sav", label: "Smoked Chicken & Herb", priceGhs: 75, isAvailable: true },
    ],
  },
  {
    id: "prod-custom-breakfast",
    slug: "custom-breakfast-builder",
    name: "Custom Breakfast Builder",
    description: "Build your morning plate with eggs, sides, bread or porridge, and a drink.",
    categorySlug: "breakfast",
    artKind: "plate",
    hue: 38,
    isAvailable: true,
    isHighlight: true,
    skus: [{ id: "sku-custom-bf-base", label: "Custom Breakfast Box", priceGhs: 35, isAvailable: true }],
    builder: {
      baseLabel: "Warm breakfast plate base",
      basePriceGhs: 35,
      groups: [
        {
          name: "Eggs",
          multi: true,
          required: true,
          minSelections: 1,
          maxSelections: 3,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 5,
          options: [
            { label: "Fried eggs (2)", priceGhs: 15 },
            { label: "Scrambled eggs", priceGhs: 15 },
            { label: "Boiled eggs (2)", priceGhs: 12 },
          ],
        },
        {
          name: "Sides",
          multi: true,
          required: false,
          minSelections: 0,
          maxSelections: 4,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 5,
          options: [
            { label: "Sausages (2)", priceGhs: 18 },
            { label: "Fried plantain", priceGhs: 12 },
            { label: "Baked beans", priceGhs: 10 },
            { label: "Sliced avocado", priceGhs: 15 },
          ],
        },
        {
          name: "Bread & Porridge",
          multi: true,
          required: false,
          minSelections: 0,
          maxSelections: 3,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 3,
          options: [
            { label: "Toasted tea bread", priceGhs: 8 },
            { label: "Hausa koko cup", priceGhs: 15 },
            { label: "Oats bowl", priceGhs: 15 },
          ],
        },
      ],
    },
  },

  // 2. Salads & Sandwiches
  {
    id: "prod-chicken-avocado-salad",
    slug: "chicken-avocado-salad",
    name: "Chicken Avocado Salad",
    description: "Char-grilled chicken, Accra avocado, sweet corn, crisp greens & honey mustard.",
    categorySlug: "salads-and-sandwiches",
    artKind: "salad",
    hue: 105,
    isAvailable: true,
    isBestSeller: true,
    skus: [
      { id: "sku-cas-reg", label: "Regular Bowl", priceGhs: 75, isAvailable: true },
      { id: "sku-cas-lrg", label: "Large Bowl", priceGhs: 95, isAvailable: true },
    ],
  },
  {
    id: "prod-club-sandwich",
    slug: "bebettes-club-sandwich",
    name: "Bebette’s Club Sandwich",
    description: "Triple-decker toasted sandwich layered with egg, crisp lettuce, tomato and fries.",
    categorySlug: "salads-and-sandwiches",
    artKind: "sandwich",
    hue: 40,
    isAvailable: true,
    skus: [
      { id: "sku-club-chk", label: "Grilled Chicken", priceGhs: 80, isAvailable: true },
      { id: "sku-club-beef", label: "Spiced Beef", priceGhs: 90, isAvailable: true },
    ],
  },
  {
    id: "prod-custom-salad",
    slug: "custom-salad-builder",
    name: "Custom Salad Builder",
    description: "Choose your greens, protein, fresh toppings and signature house dressing.",
    categorySlug: "salads-and-sandwiches",
    artKind: "salad",
    hue: 118,
    isAvailable: true,
    skus: [{ id: "sku-custom-salad", label: "Custom Salad Bowl", priceGhs: 30, isAvailable: true }],
    builder: {
      baseLabel: "Mixed crisp garden greens base",
      basePriceGhs: 30,
      groups: [
        {
          name: "Protein",
          multi: true,
          required: false,
          minSelections: 0,
          maxSelections: 3,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 3,
          options: [
            { label: "No extra protein", priceGhs: 0 },
            { label: "Grilled chicken", priceGhs: 25 },
            { label: "Flaked tuna", priceGhs: 20 },
            { label: "Boiled eggs (2)", priceGhs: 12 },
          ],
        },
        {
          name: "Toppings",
          multi: true,
          required: false,
          minSelections: 0,
          maxSelections: 4,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 4,
          options: [
            { label: "Avocado", priceGhs: 12 },
            { label: "Sweetcorn", priceGhs: 6 },
            { label: "Cucumber & cherry tomatoes", priceGhs: 6 },
            { label: "Croutons", priceGhs: 6 },
          ],
        },
        {
          name: "Dressing",
          multi: false,
          required: true,
          minSelections: 1,
          maxSelections: 1,
          allowQuantities: false,
          options: [
            { label: "Honey mustard", priceGhs: 5 },
            { label: "Citrus vinaigrette", priceGhs: 5 },
            { label: "Creamy Caesar", priceGhs: 6 },
          ],
        },
      ],
    },
  },
  {
    id: "prod-custom-sandwich",
    slug: "custom-sandwich-builder",
    name: "Custom Sandwich Builder",
    description: "Pick your artisan bread, fillings, and toasted extras made to order.",
    categorySlug: "salads-and-sandwiches",
    artKind: "sandwich",
    hue: 34,
    isAvailable: true,
    skus: [{ id: "sku-custom-sandwich", label: "Custom Sandwich", priceGhs: 25, isAvailable: true }],
    builder: {
      baseLabel: "Fresh bread & herb butter base",
      basePriceGhs: 25,
      groups: [
        {
          name: "Bread",
          multi: false,
          required: true,
          minSelections: 1,
          maxSelections: 1,
          allowQuantities: false,
          options: [
            { label: "Soft Tea Bread", priceGhs: 0 },
            { label: "Whole Wheat", priceGhs: 4 },
            { label: "Toasted Brioche", priceGhs: 8 },
          ],
        },
        {
          name: "Fillings",
          multi: true,
          required: true,
          minSelections: 1,
          maxSelections: 4,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 4,
          options: [
            { label: "Grilled chicken", priceGhs: 25 },
            { label: "Sardine & onion", priceGhs: 14 },
            { label: "Fried egg", priceGhs: 10 },
            { label: "Cheddar cheese", priceGhs: 12 },
          ],
        },
        {
          name: "Extras",
          multi: true,
          required: false,
          minSelections: 0,
          maxSelections: 3,
          allowQuantities: true,
          minQtyPerOption: 1,
          maxQtyPerOption: 4,
          options: [
            { label: "Avocado", priceGhs: 12 },
            { label: "House shito mayo", priceGhs: 5 },
            { label: "Side of fries", priceGhs: 20 },
          ],
        },
      ],
    },
  },

  // 3. Bulk Meals (72h advance notice)
  {
    id: "prod-bulk-jollof-tray",
    slug: "party-jollof-bulk-tray",
    name: "Smoky Party Jollof Rice",
    description: "Firewood-style jollof rice prepared in bulk weights for events and offices.",
    categorySlug: "bulk-meals",
    artKind: "pot",
    hue: 16,
    isAvailable: true,
    leadTimeHours: 72,
    isBestSeller: true,
    skus: [
      { id: "sku-bulk-jollof-5kg", label: "5,000g Pack", priceGhs: 520, isAvailable: true },
      { id: "sku-bulk-jollof-10kg", label: "10,000g Pack", priceGhs: 980, isAvailable: true },
    ],
  },
  {
    id: "prod-bulk-light-soup",
    slug: "goat-light-soup-pot",
    name: "Peppery Light Soup with Goat",
    description: "Traditional aromatic tomato light soup simmered with tender goat meat.",
    categorySlug: "bulk-meals",
    artKind: "pot",
    hue: 8,
    isAvailable: true,
    leadTimeHours: 72,
    skus: [
      { id: "sku-soup-3l", label: "3L Pot", priceGhs: 450, isAvailable: true },
      { id: "sku-soup-5l", label: "5L Pot", priceGhs: 720, isAvailable: true },
    ],
  },
  {
    id: "prod-bulk-palava-sauce",
    slug: "kontomire-palava-sauce-pot",
    name: "Kontomire Palava Sauce",
    description: "Rich cocoyam leaf, egusi and smoked fish stew ready for family or office feasts.",
    categorySlug: "bulk-meals",
    artKind: "pot",
    hue: 112,
    isAvailable: true,
    leadTimeHours: 72,
    skus: [
      { id: "sku-palava-3l", label: "3L Pot", priceGhs: 420, isAvailable: true },
      { id: "sku-palava-5l", label: "5L Pot", priceGhs: 680, isAvailable: true },
    ],
  },
  {
    id: "prod-bulk-grilled-chicken",
    slug: "bulk-glazed-grilled-chicken",
    name: "Herb & Spice Grilled Chicken",
    description: "Marinated chicken portions flame-grilled and glazed in Bebette’s spice reduction.",
    categorySlug: "bulk-meals",
    artKind: "pot",
    hue: 28,
    isAvailable: true,
    leadTimeHours: 72,
    skus: [
      { id: "sku-chk-5kg", label: "5,000g Tray", priceGhs: 780, isAvailable: true },
      { id: "sku-chk-10kg", label: "10,000g Tray", priceGhs: 1500, isAvailable: true },
    ],
  },

  // 4. Bakery & Desserts
  {
    id: "prod-butter-croissants",
    slug: "french-butter-croissants",
    name: "Flaky Butter Croissants",
    description: "Laminated golden pastry baked every morning for crisp layers and tender crumb.",
    categorySlug: "bakery-and-desserts",
    artKind: "bread",
    hue: 34,
    isAvailable: true,
    freshnessNote: "Baked fresh 7:00 AM daily",
    skus: [
      { id: "sku-crois-2", label: "Classic Butter (2 pcs)", priceGhs: 45, isAvailable: true },
      { id: "sku-crois-6", label: "Chocolate & Almond (6 pcs)", priceGhs: 120, isAvailable: true },
    ],
  },
  {
    id: "prod-brioche-doughnuts",
    slug: "glazed-brioche-doughnuts",
    name: "Glazed Brioche Doughnuts",
    description: "Pillow-soft brioche doughnuts rolled in cinnamon sugar or vanilla bean glaze.",
    categorySlug: "bakery-and-desserts",
    artKind: "bread",
    hue: 38,
    isAvailable: true,
    freshnessNote: "Fresh morning batch",
    skus: [
      { id: "sku-donut-sugar", label: "Cinnamon Sugar (6 pcs)", priceGhs: 45, isAvailable: true },
      { id: "sku-donut-glaze", label: "Vanilla & Chocolate Glaze (6 pcs)", priceGhs: 60, isAvailable: true },
    ],
  },
  {
    id: "prod-bakery-muffins",
    slug: "spiced-bakery-muffins",
    name: "Bakery Muffins Box",
    description: "Moist bakery muffins studded with blueberries or double dark chocolate chunks.",
    categorySlug: "bakery-and-desserts",
    artKind: "cake",
    hue: 28,
    isAvailable: true,
    freshnessNote: "Available today",
    skus: [
      { id: "sku-muf-blue", label: "Blueberry (4 pcs)", priceGhs: 65, isAvailable: true },
      { id: "sku-muf-choc", label: "Double Chocolate (4 pcs)", priceGhs: 70, isAvailable: true },
    ],
  },
  {
    id: "prod-celebration-cake",
    slug: "bebettes-celebration-cake",
    name: "Signature Celebration Cake",
    description: "Layered sponge finished in silky buttercream with custom piped message.",
    categorySlug: "bakery-and-desserts",
    artKind: "cake",
    hue: 342,
    isAvailable: true,
    freshnessNote: "Made to order",
    isBestSeller: true,
    skus: [
      { id: "sku-cake-6v", label: "6-inch Vanilla Bean", priceGhs: 350, isAvailable: true },
      { id: "sku-cake-8rv", label: "8-inch Red Velvet", priceGhs: 520, isAvailable: true },
      { id: "sku-cake-10c", label: "10-inch Dark Chocolate", priceGhs: 700, isAvailable: true },
    ],
  },

  // 5. Snacks & Bites
  {
    id: "prod-kelewele-cups",
    slug: "spiced-kelewele-bites",
    name: "Spiced Kelewele & Groundnuts",
    description: "Crispy ripe plantain cubes tossed in ginger, cloves and roasted peanuts.",
    categorySlug: "snacks-and-bites",
    artKind: "snack",
    hue: 40,
    isAvailable: true,
    skus: [{ id: "sku-kel-reg", label: "Individual Cup", priceGhs: 30, isAvailable: true }],
  },
  {
    id: "prod-spring-rolls-samosas",
    slug: "crispy-spring-rolls-samosas",
    name: "Spring Rolls & Beef Samosas",
    description: "Hand-folded crispy rolls and spiced minced beef samosas with sweet chilli dip.",
    categorySlug: "snacks-and-bites",
    artKind: "snack",
    hue: 32,
    isAvailable: true,
    skus: [
      { id: "sku-srs-6", label: "Pack of 6", priceGhs: 45, isAvailable: true },
      { id: "sku-srs-12", label: "Pack of 12", priceGhs: 85, isAvailable: true },
    ],
  },
  {
    id: "prod-suya-wings",
    slug: "suya-glazed-chicken-wings",
    name: "Suya Glazed Chicken Wings",
    description: "Char-grilled wings dusted in house suya spice and sticky honey-pepper glaze.",
    categorySlug: "snacks-and-bites",
    artKind: "snack",
    hue: 16,
    isAvailable: true,
    isBestSeller: true,
    skus: [
      { id: "sku-wings-8", label: "8 Pieces", priceGhs: 65, isAvailable: true },
      { id: "sku-wings-16", label: "16 Pieces", priceGhs: 120, isAvailable: true },
    ],
  },
  {
    id: "prod-small-chops-tray",
    slug: "small-chops-party-tray",
    name: "Small Chops Party Tray",
    description: "Spring rolls, samosas, kelewele, puff-puff and suya wings arranged for sharing.",
    categorySlug: "snacks-and-bites",
    artKind: "snack",
    hue: 26,
    isAvailable: true,
    skus: [
      { id: "sku-chops-10", label: "Tray for 10", priceGhs: 450, isAvailable: true },
      { id: "sku-chops-25", label: "Tray for 25", priceGhs: 1050, isAvailable: true },
    ],
  },

  // 7. Drinks
  {
    id: "prod-sobolo-bottle",
    slug: "spiced-pineapple-sobolo",
    name: "Spiced Pineapple Sobolo",
    description: "Chilled hibiscus infusion steeped with fresh pineapple, ginger root and cloves.",
    categorySlug: "drinks",
    artKind: "drink",
    hue: 344,
    isAvailable: true,
    isBestSeller: true,
    skus: [
      { id: "sku-sobolo-500", label: "500ml Bottle", priceGhs: 25, isAvailable: true },
      { id: "sku-sobolo-1l", label: "1 Litre Bottle", priceGhs: 45, isAvailable: true },
      { id: "sku-sobolo-6pk", label: "6-Pack (500ml)", priceGhs: 135, isAvailable: true },
    ],
  },
  {
    id: "prod-fresh-cold-juice",
    slug: "cold-pressed-tropical-juice",
    name: "Cold-Pressed Tropical Juice",
    description: "Pressed every morning with zero added sugar in vibrant seasonal flavours.",
    categorySlug: "drinks",
    artKind: "drink",
    hue: 44,
    isAvailable: true,
    skus: [
      { id: "sku-juice-pine", label: "Pineapple Ginger 500ml", priceGhs: 30, isAvailable: true },
      { id: "sku-juice-wm", label: "Watermelon Mint 500ml", priceGhs: 30, isAvailable: true },
    ],
  },
  {
    id: "prod-asaana-chilled",
    slug: "caramelised-asaana",
    name: "Chilled House Asaana",
    description: "Classic Ghanaian caramelised fermented corn beverage served ice cold.",
    categorySlug: "drinks",
    artKind: "drink",
    hue: 30,
    isAvailable: true,
    skus: [{ id: "sku-asaana-500", label: "500ml Bottle", priceGhs: 22, isAvailable: true }],
  },

  // 8. Promos & Specials
  {
    id: "prod-promo-wings-combo",
    slug: "weekend-wings-sobolo-bundle",
    name: "Wings & Sobolo Feast Bundle",
    description: "16 suya-glazed wings paired with two chilled 500ml bottles of house sobolo.",
    categorySlug: "promos-and-specials",
    artKind: "tag",
    hue: 22,
    isAvailable: true,
    promoWasGhs: 170,
    promoBadge: "Save GHS 35",
    isHighlight: true,
    skus: [{ id: "sku-promo-wings", label: "Bundle Pack", priceGhs: 135, isAvailable: true, stock: 12 }],
  },
  {
    id: "prod-promo-cupcake-flash",
    slug: "cupcake-flash-box",
    name: "Bakery Flash Box (6 Cupcakes)",
    description: "Limited afternoon batch of vanilla & chocolate buttercream cupcakes.",
    categorySlug: "promos-and-specials",
    artKind: "cake",
    hue: 332,
    isAvailable: true,
    promoWasGhs: 80,
    promoBadge: "Flash Deal • 6 left",
    skus: [{ id: "sku-promo-cupcake", label: "Box of 6", priceGhs: 55, isAvailable: true, stock: 6 }],
  },
  {
    id: "prod-promo-pantry-trio",
    slug: "shito-and-spice-trio",
    name: "Bebette’s Pantry Trio Deal",
    description: "Mild shito 250g, hot shito 250g and suya spice rub packaged as a gift bundle.",
    categorySlug: "promos-and-specials",
    artKind: "jar",
    hue: 10,
    isAvailable: true,
    promoWasGhs: 135,
    promoBadge: "Bundle Offer",
    skus: [{ id: "sku-promo-trio", label: "3-Jar Gift Bundle", priceGhs: 110, isAvailable: true }],
  },

  // 9. Our Store
  {
    id: "prod-shito-jar",
    slug: "bebettes-signature-shito",
    name: "Bebette’s Signature Shito",
    description: "Small-batch smoky black pepper sauce slow-cooked with dried shrimp and spices.",
    categorySlug: "our-store",
    artKind: "jar",
    hue: 8,
    isAvailable: true,
    isBestSeller: true,
    skus: [
      { id: "sku-shito-250", label: "250g Jar", priceGhs: 50, isAvailable: true },
      { id: "sku-shito-500", label: "500g Jar", priceGhs: 90, isAvailable: true },
      { id: "sku-shito-3pk", label: "3-Jar Pantry Pack", priceGhs: 135, isAvailable: true },
    ],
  },
  {
    id: "prod-suya-spice",
    slug: "roasted-suya-spice-blend",
    name: "Roasted Suya Spice Blend",
    description: "Aromatic groundnut, ginger, clove and cayenne rub for meats and roasted veggies.",
    categorySlug: "our-store",
    artKind: "jar",
    hue: 28,
    isAvailable: true,
    skus: [
      { id: "sku-suya-100", label: "100g Tin", priceGhs: 30, isAvailable: true },
      { id: "sku-suya-250", label: "250g Jar", priceGhs: 65, isAvailable: true },
    ],
  },
  {
    id: "prod-green-marinade",
    slug: "herb-ginger-marinade",
    name: "Herb & Ginger Marinade",
    description: "Fresh blended ginger, garlic, scallions and herbs—marinates up to 2kg of protein.",
    categorySlug: "our-store",
    artKind: "jar",
    hue: 102,
    isAvailable: true,
    skus: [{ id: "sku-marinade-250", label: "250ml Bottle", priceGhs: 45, isAvailable: true }],
  },
];

export const CATERING_PACKAGES = [
  {
    id: "cat-corp",
    title: "Corporate Lunch & Boardroom Boxes",
    subtitle: "From 15 to 250 guests",
    description: "Individual plated bowls, sandwiches, fresh juices and small chops delivered on time.",
    startingNote: "Custom per-head quotes",
    imageUrl: "/images/stock/catering.jpg",
  },
  {
    id: "cat-celebration",
    title: "Weddings & Private Celebrations",
    subtitle: "Full buffet or plated service",
    description: "Bespoke Ghanaian & continental spreads, live grill stations and dessert tables.",
    startingNote: "Tailored tasting menu",
    imageUrl: "/images/stock/small-chops.jpg",
  },
  {
    id: "cat-drop",
    title: "Drop-Off Party Trays & Pots",
    subtitle: "72-hour advance notice",
    description: "Chafing-ready bulk rice, soups, stews and finger food platters ready to serve.",
    startingNote: "From GHS 420 / tray",
    imageUrl: "/images/stock/bulk-jollof.jpg",
  },
];

export const STOCK_PRODUCT_IMAGES: Record<string, string> = {
  "bebettes-waakye-special": "/images/stock/waakye.jpg",
  "full-ghanaian-breakfast": "/images/stock/breakfast-full.jpg",
  "artisanal-crepes": "/images/stock/crepes.jpg",
  "custom-breakfast-builder": "/images/stock/custom-breakfast.jpg",
  "chicken-avocado-salad": "/images/stock/avocado-salad.jpg",
  "bebettes-club-sandwich": "/images/stock/club-sandwich.jpg",
  "custom-salad-builder": "/images/stock/custom-salad.jpg",
  "custom-sandwich-builder": "/images/stock/custom-sandwich.jpg",
  "party-jollof-bulk-tray": "/images/stock/bulk-jollof.jpg",
  "goat-light-soup-pot": "/images/stock/light-soup.jpg",
  "kontomire-palava-sauce-pot": "/images/stock/palava-sauce.jpg",
  "bulk-glazed-grilled-chicken": "/images/stock/grilled-chicken.jpg",
  "french-butter-croissants": "/images/stock/croissants.jpg",
  "glazed-brioche-doughnuts": "/images/stock/doughnuts.jpg",
  "spiced-bakery-muffins": "/images/stock/muffins.jpg",
  "bebettes-celebration-cake": "/images/stock/celebration-cake.jpg",
  "spiced-kelewele-bites": "/images/stock/kelewele.jpg",
  "crispy-spring-rolls-samosas": "/images/stock/samosas.jpg",
  "suya-glazed-chicken-wings": "/images/stock/wings.jpg",
  "small-chops-party-tray": "/images/stock/small-chops.jpg",
  "spiced-pineapple-sobolo": "/images/stock/sobolo.jpg",
  "cold-pressed-tropical-juice": "/images/stock/tropical-juice.jpg",
  "caramelised-asaana": "/images/stock/asaana.jpg",
  "weekend-wings-sobolo-bundle": "/images/stock/wings.jpg",
  "cupcake-flash-box": "/images/stock/cupcake-box.jpg",
  "shito-and-spice-trio": "/images/stock/shito.jpg",
  "bebettes-signature-shito": "/images/stock/shito.jpg",
  "roasted-suya-spice-blend": "/images/stock/suya-spice.jpg",
  "herb-ginger-marinade": "/images/stock/marinade.jpg",
};

export function getProductImageUrl(product: MarketplaceProduct): string | null {
  return product.imageUrl ?? STOCK_PRODUCT_IMAGES[product.slug] ?? null;
}

export function getCategoryBySlug(slug: string): MarketplaceCategoryMeta | undefined {
  return MARKETPLACE_CATEGORIES.find((c) => c.slug === slug);
}

export function getProductBySlug(slug: string): MarketplaceProduct | undefined {
  return MARKETPLACE_PRODUCTS.find((p) => p.slug === slug);
}

export function getProductsByCategory(slug: MarketplaceCategorySlug): MarketplaceProduct[] {
  return MARKETPLACE_PRODUCTS.filter((p) => p.categorySlug === slug);
}

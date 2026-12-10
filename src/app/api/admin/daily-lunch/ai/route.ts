import { NextResponse } from "next/server";
import { getServerAdminRole } from "@/lib/adminAuth";
import { DAILY_LUNCH_CATEGORIES, DIETARY_TAGS } from "@/lib/dailyLunch";

function heuristicDescription(name: string, category: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("jollof")) {
    return "Smoky Accra-style jollof rice slow-cooked in spiced tomato reduction and served hot for midday service.";
  }
  if (lower.includes("waakye")) {
    return "Traditional sorghum-leaf rice and black-eyed peas paired with Bebette's house shito and classic accompaniments.";
  }
  if (lower.includes("tilapia") || lower.includes("fish")) {
    return "Freshly seasoned charcoal-grilled catch finished with ginger, garlic, and vibrant Accra pepper sauce.";
  }
  if (lower.includes("kelewele") || lower.includes("plantain")) {
    return "Sweet ripe plantain glazed in warm Ghanaian ginger-clove spice and fried to golden crisp edges.";
  }
  if (lower.includes("sobolo") || category === "Drinks") {
    return "Chilled small-batch house refreshment steeped with fresh local botanicals and bright citrus notes.";
  }
  if (category === "Desserts") {
    return "Light, comforting midday sweet crafted fresh in Bebette's kitchen with warm spice and tropical notes.";
  }
  return `${name} prepared fresh each morning in Bebette's kitchen for today's ${category.toLowerCase()} lunch service.`;
}

function heuristicSuggestions(name: string, description: string, category: string) {
  const text = `${name} ${description}`.toLowerCase();
  const tags = new Set<string>();
  const allergens = new Set<string>();

  if (text.includes("vegan") || text.includes("chickpea") || text.includes("sobolo") || text.includes("kelewele") || text.includes("plantain") || text.includes("slaw")) {
    if (!text.includes("egg") && !text.includes("beef") && !text.includes("chicken") && !text.includes("fish") && !text.includes("tilapia") && !text.includes("milk") && !text.includes("honey")) {
      tags.add("vegan");
      tags.add("vegetarian");
    }
  }
  if (text.includes("honey") || text.includes("egg") || text.includes("cheese") || text.includes("milk")) {
    if (!text.includes("beef") && !text.includes("chicken") && !text.includes("fish") && !text.includes("tilapia") && !text.includes("meat")) {
      tags.add("vegetarian");
    }
  }
  if (!text.includes("pork") && !text.includes("bacon") && !text.includes("ham") && !text.includes("wine")) {
    tags.add("halal");
  }
  if (text.includes("pepper") || text.includes("spicy") || text.includes("shito") || text.includes("kelewele") || text.includes("ginger") || text.includes("chili")) {
    tags.add("spicy");
  }
  if (!text.includes("wheat") && !text.includes("bread") && !text.includes("pasta") && !text.includes("talia") && !text.includes("flour") && !text.includes("pie")) {
    if (category === "Drinks" || text.includes("rice") || text.includes("yam") || text.includes("plantain") || text.includes("banku") || text.includes("millet")) {
      tags.add("gluten-free");
    }
  }

  if (text.includes("peanut") || text.includes("groundnut") || text.includes("nkatenkwan")) allergens.add("peanuts");
  if (text.includes("tilapia") || text.includes("fish") || text.includes("salmon") || text.includes("tuna")) allergens.add("fish");
  if (text.includes("shrimp") || text.includes("prawn") || text.includes("crab") || text.includes("shito")) allergens.add("shellfish");
  if (text.includes("egg")) allergens.add("eggs");
  if (text.includes("milk") || text.includes("cream") || text.includes("butter") || text.includes("cheese")) allergens.add("dairy");
  if (text.includes("wheat") || text.includes("bread") || text.includes("flour") || text.includes("talia")) allergens.add("gluten");
  if (text.includes("soy")) allergens.add("soy");

  return {
    tags: Array.from(tags).filter((t) => DIETARY_TAGS.includes(t as (typeof DIETARY_TAGS)[number])),
    allergens: Array.from(allergens),
  };
}

function parseRoughMenu(rawText: string) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let currentCategory = "Mains";
  const items = [];

  for (const line of lines) {
    const cleanHeading = line.replace(/[:\-]+$/, "").trim();
    const matchedHeading = DAILY_LUNCH_CATEGORIES.find(
      (c) => c.toLowerCase() === cleanHeading.toLowerCase()
    );
    if (matchedHeading && !/\d/.test(line)) {
      currentCategory = matchedHeading;
      continue;
    }

    const stripped = line.replace(/^[-*•\d.)\s]+/, "").trim();
    const priceMatch = stripped.match(/(?:GHS|GH₵|₵)?\s*(\d+(?:\.\d{1,2})?)\s*$/i);
    const priceGhs = priceMatch ? Math.round(Number(priceMatch[1])) : 60;
    const withoutPrice = priceMatch
      ? stripped.slice(0, priceMatch.index).replace(/[-–—:|]+$/, "").trim()
      : stripped;

    const parenMatch = withoutPrice.match(/\(([^)]+)\)/);
    const name = withoutPrice.replace(/\([^)]*\)/g, "").trim() || "Daily Special Dish";

    const inferredCat = DAILY_LUNCH_CATEGORIES.find((c) =>
      stripped.toLowerCase().includes(c.toLowerCase().slice(0, -1))
    ) || currentCategory;

    const description = heuristicDescription(name, inferredCat);
    const { tags, allergens } = heuristicSuggestions(
      `${name} ${parenMatch ? parenMatch[1] : ""}`,
      description,
      inferredCat
    );

    items.push({
      name,
      category: inferredCat,
      priceGhs,
      description,
      tags,
      allergens,
    });
  }

  return items;
}

async function callOpenAiJson(prompt: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You are a culinary menu assistant for Bebette's, an Accra Ghanaian kitchen. Respond strictly with valid JSON when asked for JSON.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const role = await getServerAdminRole(req);
  if (!role) {
    return NextResponse.json({ error: "Admin or staff sign-in required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode = body.mode as string;

    if (mode === "description") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const category = typeof body.category === "string" ? body.category : "Mains";
      if (!name) {
        return NextResponse.json({ error: "Enter a dish name first." }, { status: 400 });
      }

      const aiText = await callOpenAiJson(
        `Write a warm 1-2 sentence menu description (no quotes) for "${name}" in category "${category}". Return JSON: {"description": "..."}`
      );
      if (aiText) {
        try {
          const parsed = JSON.parse(aiText);
          if (parsed.description) {
            return NextResponse.json({ description: parsed.description, source: "openai" });
          }
        } catch {
          // fallback below
        }
      }

      return NextResponse.json({
        description: heuristicDescription(name, category),
        source: "smart-local",
      });
    }

    if (mode === "suggest_tags") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const description = typeof body.description === "string" ? body.description.trim() : "";
      const category = typeof body.category === "string" ? body.category : "Mains";
      if (!name) {
        return NextResponse.json({ error: "Enter a dish name first." }, { status: 400 });
      }

      const aiText = await callOpenAiJson(
        `Suggest dietary tags (only from: ${DIETARY_TAGS.join(", ")}) and likely allergens (e.g. peanuts, fish, shellfish, eggs, dairy, gluten, soy) for "${name}" (${description}). Return JSON: {"tags": [], "allergens": []}`
      );
      if (aiText) {
        try {
          const parsed = JSON.parse(aiText);
          if (Array.isArray(parsed.tags) && Array.isArray(parsed.allergens)) {
            return NextResponse.json({
              tags: parsed.tags,
              allergens: parsed.allergens,
              requiresConfirmation: true,
              source: "openai",
            });
          }
        } catch {
          // fallback below
        }
      }

      const suggested = heuristicSuggestions(name, description, category);
      return NextResponse.json({
        ...suggested,
        requiresConfirmation: true,
        source: "smart-local",
      });
    }

    if (mode === "parse_list") {
      const rawText = typeof body.rawText === "string" ? body.rawText.trim() : "";
      if (!rawText) {
        return NextResponse.json({ error: "Paste a menu list first." }, { status: 400 });
      }

      const aiText = await callOpenAiJson(
        `Convert this rough lunch list into JSON {"items":[{"name":"","category":"Starters|Mains|Sides|Drinks|Desserts","priceGhs":0,"description":"","tags":[],"allergens":[]}]}:\n${rawText}`
      );
      if (aiText) {
        try {
          const parsed = JSON.parse(aiText);
          if (Array.isArray(parsed.items)) {
            return NextResponse.json({ items: parsed.items, source: "openai" });
          }
        } catch {
          // fallback below
        }
      }

      return NextResponse.json({
        items: parseRoughMenu(rawText),
        source: "smart-local",
      });
    }

    return NextResponse.json({ error: "Unsupported AI mode." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "AI helper failed." }, { status: 500 });
  }
}

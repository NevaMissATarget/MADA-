import { z } from "zod";

/**
 * Recipe Studio contract — shared by the /api/ai/recipes route and the
 * /recipes UI. The AI (glm-4.7-flash) and the curated fallback both produce
 * the same validated shape: three side-by-side cultural columns.
 */

export const RECIPE_STYLES = [
  { key: "emirates", label_en: "Emirates Style", label_ar: "الطراز الإماراتي", mono: "01 · GULF" },
  { key: "indian", label_en: "Indian Style", label_ar: "الطراز الهندي", mono: "02 · COASTAL INDIA" },
  { key: "continental", label_en: "Continental Style", label_ar: "الطراز القاري", mono: "03 · CONTINENTAL" },
] as const;

export type RecipeStyleKey = (typeof RECIPE_STYLES)[number]["key"];

export function styleMeta(key: RecipeStyleKey) {
  return RECIPE_STYLES.find((s) => s.key === key) ?? RECIPE_STYLES[0];
}

export const RecipeColumnSchema = z.object({
  style: z.enum(["emirates", "indian", "continental"]),
  title_en: z.string().min(1).max(120),
  title_ar: z.string().min(1).max(120),
  duration_min: z.number().int().positive().max(600),
  servings: z.number().int().positive().max(50),
  ingredients_en: z.array(z.string().min(1).max(160)).min(3).max(15),
  ingredients_ar: z.array(z.string().min(1).max(160)).min(3).max(15),
  steps_en: z.array(z.string().min(1).max(400)).min(2).max(12),
  steps_ar: z.array(z.string().min(1).max(400)).min(2).max(12),
  tip_en: z.string().max(240).default(""),
  tip_ar: z.string().max(240).default(""),
});

export const RecipeSetSchema = z.object({
  fish_en: z.string().min(1).max(80),
  fish_ar: z.string().min(1).max(80),
  recipes: z.array(RecipeColumnSchema).length(3),
});

export type RecipeColumn = z.infer<typeof RecipeColumnSchema>;
export type RecipeSet = z.infer<typeof RecipeSetSchema>;

export const RECIPES_SYSTEM_PROMPT = `You are BAHRI.AI's recipe studio for the Al Mirfa Fish Market.
Given a fish species (and optionally a free-text search query), return EXACTLY a JSON object — no prose, no markdown fences:
{
  "fish_en": "canonical English species name",
  "fish_ar": "species name in Arabic script",
  "recipes": [
    {
      "style": "emirates" | "indian" | "continental",
      "title_en": "dish name in English",
      "title_ar": "dish name in Arabic script",
      "duration_min": number (total minutes),
      "servings": number,
      "ingredients_en": ["..."],       // 4-8 items with quantities
      "ingredients_ar": ["..."],       // same items in Arabic script
      "steps_en": ["..."],             // 3-6 clear numbered steps
      "steps_ar": ["..."],             // same steps in Arabic script
      "tip_en": "one practical tip",
      "tip_ar": "same tip in Arabic"
    }
  ]
}
Exactly 3 recipes, one per style, in this order:
1. "emirates" — an Emirati/Gulf home dish (Machboos, Salona, Madrooba, grilled with dried lime/loomi, Emirati bzar spice rub).
2. "indian" — a coastal Indian dish (Malabar/Kerala/Goan curries, spice rubs, tempering with curry leaves and mustard seeds).
3. "continental" — a European home-kitchen dish (herb-crusted, pan-seared, meunière, roasted).
Keep steps practical for a home kitchen. Respect the search query if one is given
(e.g. "quick 20 minute dinner" → shorter duration; "no chilli" → avoid chilli).
When the query requests a method, follow it (grilled, baked, steamed, fried, or one-pot).
Treat dietary requests as strict constraints: dairy-free, gluten-free, low-sodium,
low-spice, or high-protein. Avoid claiming a dish is allergy-safe unless cross-contamination
can also be controlled. Use realistic quantities, safe fish handling, and doneness guidance;
cook finfish to 63°C / 145°F or until opaque and flakes easily. Prefer locally available
Gulf ingredients and useful substitutions. Do not repeat the same dish across columns.`;

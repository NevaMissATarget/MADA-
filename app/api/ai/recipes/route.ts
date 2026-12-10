import { NextResponse } from "next/server";
import { OpenAI } from "openai";
import { createClient } from "@/lib/supabase/server";
import {
  RECIPES_SYSTEM_PROMPT,
  RecipeSetSchema,
  type RecipeSet,
} from "@/lib/recipes";
import { fallbackRecipeSet } from "@/lib/recipes-fallback";
import { speciesKeyOf } from "@/lib/market-shared";
import { extractJson } from "@/lib/catch-parser";

/**
 * AI Multi-Cuisine Recipe Studio — turns a fish species (or a free-text /
 * voice-transcribed query) into three side-by-side cultural recipe columns:
 * Emirates Style, Indian Style, Continental Style.
 *
 * Z.ai GLM endpoint (OpenAI-compatible), model glm-4.7-flash, temperature
 * 0.4, zod-validated output. Clean fallback: without ZAI_API_KEY — or on any
 * upstream/validation failure — the curated bilingual recipe sets from
 * lib/recipes-fallback are served instead, so the studio always renders.
 */

export const runtime = "nodejs";

const BASE_URL = "https://api.z.ai/api/paas/v4/";
const MODEL = "glm-4.7-flash";
const TEMPERATURE = 0.4;

// Recipes are public content; sessions are still refreshed so signed-in
// buyers get their locale, but no auth gate is applied.
export async function POST(request: Request) {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    await createClient();
  }

  let species: string | undefined;
  let query: string | undefined;
  try {
    const raw = (await request.json()) as Record<string, unknown>;
    species = typeof raw.species === "string" ? raw.species.slice(0, 60) : undefined;
    query = typeof raw.query === "string" ? raw.query.slice(0, 200) : undefined;
    if (!species && !query) {
      return NextResponse.json(
        { error: "bad_request", message: "species or query required" },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: "bad_request", message: "invalid JSON body" },
      { status: 400 },
    );
  }

  const subject = query ?? species ?? "";
  const fallback = fallbackRecipeSet(speciesKeyOf(subject));
  const fallbackSet: RecipeSet = query
    ? {
        ...fallback,
        fish_en: fallback.fish_en,
        fish_ar: fallback.fish_ar,
      }
    : fallback;

  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      set: fallbackSet,
      source: "fallback",
      reason: "missing_key",
    });
  }

  const openai = new OpenAI({ apiKey, baseURL: BASE_URL });

  let content: string;
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      temperature: TEMPERATURE,
      messages: [
        { role: "system", content: RECIPES_SYSTEM_PROMPT },
        {
          role: "user",
          content: query
            ? `Search query from a buyer (may be voice-transcribed): "${query}". Fish at Al Mirfa stalls: Hamour, Kingfish (Kanaad), Shaari, Safi, Prawns.`
            : `Fish species: "${species}".`,
        },
      ],
    });
    content = completion.choices[0]?.message?.content ?? "";
  } catch (error) {
    const message = error instanceof Error ? error.message : "upstream error";
    return NextResponse.json({
      set: fallbackSet,
      source: "fallback",
      reason: "upstream_error",
      message: message.slice(0, 200),
    });
  }

  try {
    const set = RecipeSetSchema.parse(extractJson(content));
    return NextResponse.json({ set, source: "ai" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "validation failed";
    return NextResponse.json({
      set: fallbackSet,
      source: "fallback",
      reason: "parse_failed",
      message: message.slice(0, 200),
    });
  }
}

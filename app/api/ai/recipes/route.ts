import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  RECIPES_SYSTEM_PROMPT,
  RecipeSetSchema,
  type RecipeSet,
} from "@/lib/recipes";
import { fallbackRecipeSet } from "@/lib/recipes-fallback";
import { speciesKeyOf } from "@/lib/market-shared";
import { extractJson } from "@/lib/catch-parser";
import { callAiChat, hasAnyAiKey } from "@/lib/ai-provider";

/**
 * AI Multi-Cuisine Recipe Studio — turns a fish species (or a free-text /
 * voice-transcribed query) into three side-by-side cultural recipe columns:
 * Emirates Style, Indian Style, Continental Style.
 *
 * Uses GEMINI_API_KEY, GROQ_API_KEY, or ZAI_API_KEY (in that order), with
 * curated bilingual fallback recipes when no key is configured or upstream fails.
 */

export const runtime = "nodejs";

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

  if (!hasAnyAiKey()) {
    return NextResponse.json({
      set: fallbackSet,
      source: "fallback",
      reason: "missing_key",
    });
  }

  let content: string;
  let provider: string;
  try {
    const result = await callAiChat({
      system: RECIPES_SYSTEM_PROMPT,
      temperature: 0.4,
      user: query
        ? `Search query from a buyer (may be voice-transcribed): "${query}". Fish at Al Mirfa stalls include Hamour, Kingfish (Kanaad), Shaari, Safi, Sultan Ibrahim, Zubaidi, Prawns, Crab, Squid, Octopus.`
        : `Fish or seafood species: "${species}".`,
    });
    content = result.content;
    provider = result.provider;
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
    return NextResponse.json({ set, source: "ai", provider });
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

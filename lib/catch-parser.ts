import { z } from "zod";

/**
 * Catch-parser core shared by the API route and tests: the GLM system
 * prompt, the zod contract for the parsed record, and the JSON extractor.
 */

export const ParsedCatchSchema = z.object({
  fish_en: z.string().min(1),
  fish_ar: z.string().min(1),
  qty_kg: z.number().nonnegative().max(50_000),
  price_aed: z.number().nonnegative().max(10_000),
  notes_en: z.string().max(300),
  notes_ar: z.string().max(300),
});

export type ParsedCatch = z.infer<typeof ParsedCatchSchema>;

export const CATCH_SYSTEM_PROMPT = `You are the catch parser for BAHRI.AI, the Al Mirfa Fish Market hub.
A vendor writes a short note in Arabic (Gulf), Urdu, Malayalam or English about the fish they just landed.
Extract ONE structured catch record and respond with ONLY a JSON object, no prose, no markdown fences:
{
  "fish_en": "canonical English species name, e.g. Hamour, Kingfish (Kanaad), Shaari, Safi, Prawns",
  "fish_ar": "the species name in Arabic script",
  "qty_kg": number (kilograms; parse Eastern Arabic digits ٠-٩ and South-Asian units like 'maan' ≈ 0.375 kg if needed),
  "price_aed": number (AED per kilogram; if the note gives a total price and a quantity, divide),
  "notes_en": "short English note (≤120 chars), '' if none",
  "notes_ar": "short Arabic note (≤120 chars), '' if none"
}
Rules: numbers as plain JSON numbers (no units). If quantity is missing use 0. If price is missing use 0.
Keep the vendor's meaning; never invent fish that are not mentioned.`;

/** Strips markdown fences / stray prose and extracts the first JSON object. */
export function extractJson(content: string): unknown {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : content).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("no JSON object in model output");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

import "server-only";

import type { Catch, Stall } from "@/types/database";
import {
  fallbackSnapshot,
  type MarketSnapshot,
  type MarketSource,
} from "@/lib/market-shared";

/**
 * Public directory data for this release is deliberately demonstration-only.
 * Keep visitor-facing market pages disconnected from Supabase vendor and
 * inventory tables until the product is formally launched with participating
 * vendors and a verified data policy.
 */
export {
  SPECIES,
  fallbackSnapshot,
  mapsDirUrl,
  normalizeCatch,
  normalizeStall,
  speciesKeyOf,
  speciesKeyOfCatch,
  stallPageHref,
} from "@/lib/market-shared";
export type { MarketSnapshot, MarketSource, SpeciesKey } from "@/lib/market-shared";

export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  return fallbackSnapshot();
}

/** Public single-seller pages resolve only sample profiles in this prototype. */
export async function getStallByCode(code: string): Promise<{
  stall: Stall | null;
  catches: Catch[];
  source: MarketSource;
}> {
  const snapshot = await getMarketSnapshot();
  const stall = snapshot.stalls.find((candidate) => candidate.code === code) ?? null;
  const catches = stall
    ? snapshot.catches.filter((item) => item.stall_id === stall.id)
    : [];
  return { stall, catches, source: snapshot.source };
}

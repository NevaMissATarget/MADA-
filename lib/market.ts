import "server-only";

import type { Catch, Stall } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import {
  fallbackSnapshot,
  normalizeCatch,
  normalizeStall,
  type MarketSnapshot,
  type MarketSource,
} from "@/lib/market-shared";

/**
 * Server-side market fetchers. Re-export the client-safe surface so server
 * components can import everything from one module.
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

/**
 * Reads stalls + live catches from Supabase when the project is connected.
 * Never falls back to fake seed stalls when Supabase env vars are configured.
 */
export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const [
        { data: stalls, error: stallsError },
        { data: catches, error: catchesError },
      ] = await Promise.all([
        supabase
          .from("stalls")
          .select("id,code,name_en,name_ar,zone,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at")
          .order("code", { ascending: true }),
        supabase
          .from("catches")
          .select("*")
          .in("status", ["available", "reserved"])
          .order("price_per_kg_aed", { ascending: false }),
      ]);

      if (stallsError || catchesError) {
        console.error(
          "[market] Supabase query failed:",
          stallsError?.message ?? catchesError?.message,
        );
      }

      if (!stallsError && !catchesError && stalls && catches) {
        // A closed stall is taken off the public market, including its active catches.
        const publicStalls = stalls.filter((stall) => stall.status !== "closed");
        const publicStallIds = new Set(publicStalls.map((stall) => stall.id));
        return {
          stalls: publicStalls.map((s) => normalizeStall({ ...s, vendor_id: null, vip_contacts: null } as Stall)),
          catches: catches.filter((item) => publicStallIds.has(item.stall_id))
            .map((item) => normalizeCatch(item as Catch)),
          source: "supabase",
        };
      }
    } catch (err) {
      // Return empty real-mode snapshot rather than injecting fake stalls
      console.error("[market] Supabase request threw:", err);
    }
    return { stalls: [], catches: [], source: "supabase" };
  }
  return fallbackSnapshot();
}

/** Server-side helper for single-stall pages (/stall/[code]). */
export async function getStallByCode(code: string): Promise<{
  stall: Stall | null;
  catches: Catch[];
  source: MarketSource;
}> {
  const snapshot = await getMarketSnapshot();
  const stall = snapshot.stalls.find((s) => s.code === code) ?? null;
  const catches = stall
    ? snapshot.catches.filter((c) => c.stall_id === stall.id)
    : [];
  return { stall, catches, source: snapshot.source };
}

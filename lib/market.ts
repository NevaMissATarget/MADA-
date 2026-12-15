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
 * Reads the current stall directory and published seafood listings from Supabase.
 * When Supabase is configured, never falls back to demonstration seed stalls.
 */
export async function getMarketSnapshot(): Promise<MarketSnapshot> {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const catchesPromise = supabase
        .from("catches")
        .select("*")
        .in("status", ["available", "reserved"])
        .order("price_per_kg_aed", { ascending: false });

      // Prefer the extended public profile columns. If migration 006 has not
      // been applied yet, fall back to the legacy shape without failing the
      // whole visitor directory.
      let { data: stalls, error: stallsError } = await supabase
        .from("stalls")
        .select("id,code,name_en,name_ar,zone,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at,is_demonstration,photos,hours_confirmed_at,contact_verification_status,contact_verified_at")
        .order("code", { ascending: true });

      if (stallsError) {
        const legacy = await supabase
          .from("stalls")
          .select("id,code,name_en,name_ar,zone,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at")
          .order("code", { ascending: true });
        stalls = legacy.data?.map((stall) => ({
          ...stall,
          // Legacy databases do not have verification/photo columns. Use
          // conservative defaults until migration 006 is applied.
          is_demonstration: stall.code.startsWith("DEMO-"),
          photos: [],
          hours_confirmed_at: null,
          contact_verification_status: "unsubmitted" as const,
          contact_verified_at: null,
        })) ?? null;
        stallsError = legacy.error;
      }

      const { data: catches, error: catchesError } = await catchesPromise;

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
          stalls: publicStalls.map((s) => {
            const verificationStatus =
              (s as Stall).contact_verification_status ?? "unsubmitted";
            return normalizeStall({
              ...s,
              vendor_id: null,
              vip_contacts: null,
              // Hide contact details until the supervisor approves this number.
              phone: verificationStatus === "approved" ? s.phone : null,
              has_contact_number: Boolean(s.phone?.trim()),
              is_demonstration:
                Boolean((s as Stall).is_demonstration) || s.code.startsWith("DEMO-"),
              photos: Array.isArray((s as Stall).photos)
                ? (s as Stall).photos
                : [],
              contact_verification_status: verificationStatus,
            } as Stall);
          }),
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

import type { Catch, Stall, StallService } from "@/types/database";

/**
 * Client-safe market data layer: types, canonical species, URL helpers,
 * row normalizers and the fallback seed snapshot (mirrors the seed in
 * supabase/schema.sql + expanded testing stalls). Server-side fetchers live in lib/market.ts.
 */

export type MarketSource = "supabase" | "fallback";

export interface MarketSnapshot {
  stalls: Stall[];
  catches: Catch[];
  source: MarketSource;
}

/** Canonical species the filters and the AI parser key off. */
export const SPECIES = [
  { key: "hamour", en: "Hamour (Grouper)", ar: "هامور" },
  { key: "kanaad", en: "Kingfish (Kanaad)", ar: "كنعد" },
  { key: "shaari", en: "Shaari (Emperor)", ar: "شعري" },
  { key: "safi", en: "Safi (Rabbitfish)", ar: "صافي" },
  { key: "prawns", en: "Prawns / Shrimp", ar: "روبيان" },
  { key: "subaiti", en: "Subaiti (Sea Bream)", ar: "سبيطي" },
  { key: "sultan_ibrahim", en: "Sultan Ibrahim", ar: "سلطان إبراهيم" },
  { key: "zubaidi", en: "Zubaidi (Pomfret)", ar: "زبيدي" },
  { key: "jesh", en: "Jesh (Trevally)", ar: "جش" },
  { key: "kofer", en: "Kofer (Jobfish)", ar: "كوفر" },
  { key: "faskar", en: "Faskar (Bream)", ar: "فسكر" },
  { key: "farsh", en: "Farsh (Sweetlips)", ar: "فرش" },
  { key: "nagroor", en: "Nagroor (Grunter)", ar: "نقرور" },
  { key: "red_snapper", en: "Red Snapper (Hamra)", ar: "حمراء" },
  { key: "sea_bass", en: "Sea Bass (Qaroos)", ar: "قاروص" },
  { key: "barracuda", en: "Barracuda (Jidd)", ar: "جد / باراكودا" },
  { key: "tuna", en: "Tuna (Qubab)", ar: "قباب / تونة" },
  { key: "mullet", en: "Mullet (Biah)", ar: "بياح" },
  { key: "sardine", en: "Sardine (Oomah)", ar: "عومة / سردين" },
  { key: "crab", en: "Blue Crab (Qabqab)", ar: "قبقوب" },
  { key: "lobster", en: "Lobster", ar: "أم الروبيان" },
  { key: "squid", en: "Squid (Khathaq)", ar: "خثاق" },
  { key: "cuttlefish", en: "Cuttlefish (Habbar)", ar: "حبار" },
  { key: "octopus", en: "Octopus", ar: "أخطبوط" },
  { key: "clams", en: "Clams / Mussels", ar: "محار" },
] as const;

export type SpeciesKey = (typeof SPECIES)[number]["key"];

const SPECIES_MATCHERS: Array<[SpeciesKey, RegExp]> = [
  ["hamour", /hamour|هامور|hamor|grouper/i],
  ["kanaad", /kanaad|kanad|كنعد|kingfish/i],
  ["shaari", /shaari|شعري|shari|sheri|emperor/i],
  ["safi", /safi|صافي|rabbitfish/i],
  ["prawns", /prawn|روبيان|shrimp|jumbo/i],
  ["subaiti", /subaiti|سبيطي|sobaity|seabream|bream/i],
  ["sultan_ibrahim", /sultan|ibrahim|سلطان إبراهيم|red mullet/i],
  ["zubaidi", /zubaidi|زبيدي|pomfret/i],
  ["jesh", /jesh|جش|trevally/i],
  ["kofer", /kofer|كوفر|jobfish/i],
  ["faskar", /faskar|فسكر/i],
  ["farsh", /farsh|فرش|sweetlips/i],
  ["nagroor", /nagroor|نقرور|grunter/i],
  ["red_snapper", /snapper|hamra|حمراء/i],
  ["sea_bass", /sea\s*bass|seabass|qaroos|قاروص/i],
  ["barracuda", /barracuda|jidd|جد/i],
  ["tuna", /tuna|qubab|قباب|تونة/i],
  ["mullet", /mullet|biah|بياح/i],
  ["sardine", /sardine|oomah|عومة|سردين/i],
  ["crab", /crab|قبقوب|سلطعون/i],
  ["lobster", /lobster|أم الروبيان|لوبستر/i],
  ["squid", /squid|خثاق|calamari/i],
  ["cuttlefish", /cuttlefish|habbar|حبار/i],
  ["octopus", /octopus|أخطبوط/i],
  ["clams", /clam|mussel|oyster|محار/i],
];

/** Maps a free-text (often AI-parsed) species name to a canonical filter key. */
export function speciesKeyOf(name: string): SpeciesKey | null {
  for (const [key, matcher] of SPECIES_MATCHERS) {
    if (matcher.test(name)) return key;
  }
  return null;
}

export function speciesKeyOfCatch(catchRow: Catch): SpeciesKey | null {
  return speciesKeyOf(catchRow.species_en) ?? speciesKeyOf(catchRow.species_ar);
}

/** Accept only Google Maps share / place URLs supplied by a vendor. */
export function isGoogleMapsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return (
      host === "maps.app.goo.gl" ||
      host === "goo.gl" ||
      host === "google.com" ||
      host.endsWith(".google.com") ||
      host === "google.ae" ||
      host.endsWith(".google.ae") ||
      host === "google.co.uk" ||
      host.endsWith(".google.co.uk")
    );
  } catch {
    return false;
  }
}

/** Google Maps turn-by-turn link to the stall's exact berth coordinates. */
export function mapsDirUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(
    6,
  )},${lng.toFixed(6)}`;
}

/** Google Maps search/overview link for Al Mirfa Port Fish Market. */
export function mapsAllStallsUrl(): string {
  return "https://www.google.com/maps/search/Al+Mirfa+Fish+Market/@24.101400,53.485600,17z";
}

/** Google Maps embed URL centered on a stall or on Al Mirfa Port. */
export function mapsEmbedUrl(lat = 24.1014, lng = 53.4856, zoom = 17): string {
  return `https://maps.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}&z=${zoom}&output=embed`;
}

export function stallPageHref(code: string): string {
  return `/stall/${encodeURIComponent(code)}`;
}

/* ── Row normalization ──────────────────────────────────────────────────────── */

function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeStall(raw: Stall): Stall {
  return {
    ...raw,
    latitude: toNumber(raw.latitude),
    longitude: toNumber(raw.longitude),
    quota_kg_daily:
      raw.quota_kg_daily === null ? null : toNumber(raw.quota_kg_daily),
    hours_en: raw.hours_en ?? "06:00–14:00 · Sat–Thu",
    hours_ar: raw.hours_ar ?? "06:00–14:00 · السبت–الخميس",
    vip_alert_active: Boolean(raw.vip_alert_active),
    services: Array.isArray((raw as { services?: unknown }).services)
      ? ((raw as { services: StallService[] }).services)
      : [],
  };
}

export function normalizeCatch(raw: Catch): Catch {
  return {
    ...raw,
    quantity_kg: toNumber(raw.quantity_kg),
    price_per_kg_aed: toNumber(raw.price_per_kg_aed),
    is_vip: Boolean(raw.is_vip),
  };
}

/* ── Fallback snapshot — three clearly-labelled demonstration sellers ── */

const isoDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString();

const DEMO_LOCATION = { latitude: 24.1014, longitude: 53.4856 };

export const FALLBACK_STALLS: Stall[] = [
  {
    id: "f0000001-0000-4000-8000-000000000001",
    code: "DEMO-01",
    name_en: "Sample Vendor #1",
    name_ar: "بائع تجريبي رقم ١",
    zone: "A1",
    vendor_id: null,
    ...DEMO_LOCATION,
    status: "open",
    quota_kg_daily: null,
    phone: null,
    maps_url: null,
    is_demonstration: true,
    photos: [],
    hours_confirmed_at: null,
    contact_verification_status: "unsubmitted",
    has_contact_number: false,
    hours_en: "DEMO HOURS · 06:00–14:00 (unconfirmed)",
    hours_ar: "ساعات تجريبية · 06:00–14:00 (غير مؤكدة)",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    services: [],
    created_at: isoDate(0),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000002",
    code: "DEMO-02",
    name_en: "Sample Vendor #2",
    name_ar: "بائع تجريبي رقم ٢",
    zone: "B2",
    vendor_id: null,
    ...DEMO_LOCATION,
    status: "open",
    quota_kg_daily: null,
    phone: null,
    maps_url: null,
    is_demonstration: true,
    photos: [],
    hours_confirmed_at: null,
    contact_verification_status: "unsubmitted",
    has_contact_number: false,
    hours_en: "DEMO HOURS · 07:00–15:00 (unconfirmed)",
    hours_ar: "ساعات تجريبية · 07:00–15:00 (غير مؤكدة)",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    services: [],
    created_at: isoDate(0),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000003",
    code: "DEMO-03",
    name_en: "Sample Vendor #3",
    name_ar: "بائع تجريبي رقم ٣",
    zone: "C3",
    vendor_id: null,
    ...DEMO_LOCATION,
    status: "open",
    quota_kg_daily: null,
    phone: null,
    maps_url: null,
    is_demonstration: true,
    photos: [],
    hours_confirmed_at: null,
    contact_verification_status: "unsubmitted",
    has_contact_number: false,
    hours_en: "DEMO HOURS · 06:30–14:30 (unconfirmed)",
    hours_ar: "ساعات تجريبية · 06:30–14:30 (غير مؤكدة)",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    services: [],
    created_at: isoDate(0),
    updated_at: isoDate(0),
  },
];

export const FALLBACK_CATCHES: Catch[] = [
  {
    id: "f0000002-0000-4000-8000-000000000001",
    stall_id: "f0000001-0000-4000-8000-000000000001",
    species_en: "Hamour",
    species_ar: "هامور",
    quantity_kg: 42,
    price_per_kg_aed: 54,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000002",
    stall_id: "f0000001-0000-4000-8000-000000000001",
    species_en: "Kingfish (Kanaad)",
    species_ar: "كنعد",
    quantity_kg: 28,
    price_per_kg_aed: 39,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000003",
    stall_id: "f0000001-0000-4000-8000-000000000002",
    species_en: "Prawns / Shrimp",
    species_ar: "روبيان",
    quantity_kg: 18,
    price_per_kg_aed: 36,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000004",
    stall_id: "f0000001-0000-4000-8000-000000000003",
    species_en: "Safi (Rabbitfish)",
    species_ar: "صافي",
    quantity_kg: 31,
    price_per_kg_aed: 27,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000005",
    stall_id: "f0000001-0000-4000-8000-000000000003",
    species_en: "Shaari (Emperor)",
    species_ar: "شعري",
    quantity_kg: 24,
    price_per_kg_aed: 32,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000006",
    stall_id: "f0000001-0000-4000-8000-000000000003",
    species_en: "Red Snapper (Hamra)",
    species_ar: "حمراء",
    quantity_kg: 16,
    price_per_kg_aed: 46,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: null,
    photo_url: null,
    notes_en: "DEMONSTRATION DATA ONLY — not live market inventory.",
    notes_ar: "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
];

/** Fallback snapshot, deep-copied so demo edits never mutate the seed. */
export function fallbackSnapshot(): MarketSnapshot {
  return {
    stalls: FALLBACK_STALLS.map((s) => ({ ...s })),
    catches: FALLBACK_CATCHES.map((c) => ({ ...c })),
    source: "fallback",
  };
}

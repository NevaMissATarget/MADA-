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

/* ── Fallback snapshot — 12 stalls across Piers A, B, and C ──────────────── */

const isoDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString();

export const FALLBACK_STALLS: Stall[] = [
  {
    id: "f0000001-0000-4000-8000-000000000001",
    code: "ST-01",
    name_en: "Mirfa Central Fish Trading",
    name_ar: "التجارة المركزية للأسماك",
    zone: "A1",
    vendor_id: null,
    latitude: 24.1017,
    longitude: 53.4851,
    status: "open",
    quota_kg_daily: 400,
    phone: "+971 56 410 2213",
    hours_en: "06:00–14:00 · Sat–Thu",
    hours_ar: "06:00–14:00 · السبت–الخميس",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000002",
    code: "ST-02",
    name_en: "Kanaad Corner — Kingfish Specialists",
    name_ar: "ركن الكنعد",
    zone: "A2",
    vendor_id: null,
    latitude: 24.10152,
    longitude: 53.48558,
    status: "open",
    quota_kg_daily: 350,
    phone: "+971 55 903 7748",
    hours_en: "05:30–13:00 · Daily",
    hours_ar: "05:30–13:00 · يوميًا",
    vip_contacts: null,
    vip_alert_active: true,
    vip_alert_at: isoDate(0),
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000003",
    code: "ST-03",
    name_en: "Hamour House",
    name_ar: "بيت الهامور",
    zone: "A3",
    vendor_id: null,
    latitude: 24.10118,
    longitude: 53.48586,
    status: "open",
    quota_kg_daily: 300,
    phone: "+971 50 617 3352",
    hours_en: "06:00–15:00 · Sat–Thu",
    hours_ar: "06:00–15:00 · السبت–الخميس",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000004",
    code: "ST-04",
    name_en: "Al Shaari Deck",
    name_ar: "سطح الشعري",
    zone: "B1",
    vendor_id: null,
    latitude: 24.10104,
    longitude: 53.48532,
    status: "auction",
    quota_kg_daily: 500,
    phone: "+971 54 228 6491",
    hours_en: "05:00–09:00 · Sunrise auction",
    hours_ar: "05:00–09:00 · مزاد الفجر",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000005",
    code: "ST-05",
    name_en: "Safi Sea Stand",
    name_ar: "رواق الصافي البحري",
    zone: "B2",
    vendor_id: null,
    latitude: 24.10128,
    longitude: 53.48601,
    status: "open",
    quota_kg_daily: 250,
    phone: "+971 52 744 1806",
    hours_en: "07:00–14:00 · Sat–Thu",
    hours_ar: "07:00–14:00 · السبت–الخميس",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000006",
    code: "ST-06",
    name_en: "Gulf Prawns Company",
    name_ar: "شركة روبيان الخليج",
    zone: "B3",
    vendor_id: null,
    latitude: 24.10196,
    longitude: 53.48574,
    status: "open",
    quota_kg_daily: 220,
    phone: "+971 56 330 9524",
    hours_en: "06:00–14:00 · Daily",
    hours_ar: "06:00–14:00 · يوميًا",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-30),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000007",
    code: "ST-07",
    name_en: "Al Dhafra Reef Catch",
    name_ar: "صيد شعاب الظفرة",
    zone: "C1",
    vendor_id: null,
    latitude: 24.10092,
    longitude: 53.48512,
    status: "open",
    quota_kg_daily: 320,
    phone: "+971 50 482 1190",
    hours_en: "06:00–15:00 · Daily",
    hours_ar: "06:00–15:00 · يوميًا",
    vip_contacts: null,
    vip_alert_active: true,
    vip_alert_at: isoDate(0),
    created_at: isoDate(-25),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000008",
    code: "ST-08",
    name_en: "Bani Yas Seafood Pier",
    name_ar: "رصيف بني ياس للمأكولات البحرية",
    zone: "C2",
    vendor_id: null,
    latitude: 24.10109,
    longitude: 53.48625,
    status: "open",
    quota_kg_daily: 280,
    phone: "+971 55 811 4409",
    hours_en: "06:30–16:00 · Daily",
    hours_ar: "06:30–16:00 · يوميًا",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-22),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000009",
    code: "ST-09",
    name_en: "Marawah Crab & Shellfish",
    name_ar: "قبقوب ومحار مروح",
    zone: "C3",
    vendor_id: null,
    latitude: 24.10164,
    longitude: 53.48632,
    status: "open",
    quota_kg_daily: 180,
    phone: "+971 52 908 7731",
    hours_en: "07:00–14:30 · Sat–Thu",
    hours_ar: "07:00–14:30 · السبت–الخميس",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-20),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000010",
    code: "ST-10",
    name_en: "Al Noukhada Boat Lot",
    name_ar: "حصة قارب النوخذة",
    zone: "A4",
    vendor_id: null,
    latitude: 24.10185,
    longitude: 53.48535,
    status: "auction",
    quota_kg_daily: 450,
    phone: "+971 56 774 3012",
    hours_en: "05:00–10:30 · Morning auction",
    hours_ar: "05:00–10:30 · مزاد الصباح",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-18),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000011",
    code: "ST-11",
    name_en: "Delma Squid & Cuttlefish",
    name_ar: "خثاق وحبار دلما",
    zone: "B4",
    vendor_id: null,
    latitude: 24.10142,
    longitude: 53.48488,
    status: "open",
    quota_kg_daily: 160,
    phone: "+971 54 612 9980",
    hours_en: "06:00–13:30 · Daily",
    hours_ar: "06:00–13:30 · يوميًا",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-15),
    updated_at: isoDate(0),
  },
  {
    id: "f0000001-0000-4000-8000-000000000012",
    code: "ST-12",
    name_en: "Sila Heritage Fishermen",
    name_ar: "صيادو السلع التراثي",
    zone: "C4",
    vendor_id: null,
    latitude: 24.10085,
    longitude: 53.48578,
    status: "closed",
    quota_kg_daily: 210,
    phone: "+971 50 319 8840",
    hours_en: "Returns 16:30 · Afternoon tide",
    hours_ar: "يعود 16:30 · مد العصر",
    vip_contacts: null,
    vip_alert_active: false,
    vip_alert_at: null,
    created_at: isoDate(-12),
    updated_at: isoDate(0),
  },
];

export const FALLBACK_CATCHES: Catch[] = [
  {
    id: "f0000002-0000-4000-8000-000000000001",
    stall_id: "f0000001-0000-4000-8000-000000000001",
    species_en: "Hamour",
    species_ar: "هامور",
    quantity_kg: 85,
    price_per_kg_aed: 58,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "sunrise auction",
    photo_url: null,
    notes_en: "Line-caught, iced on arrival",
    notes_ar: "صيد بالسنارة، مُثلَّج فور الوصول",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000002",
    stall_id: "f0000001-0000-4000-8000-000000000002",
    species_en: "Kingfish (Kanaad)",
    species_ar: "كنعد",
    quantity_kg: 120,
    price_per_kg_aed: 27.5,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "sunrise auction",
    photo_url: null,
    notes_en: "Large dawn catch off Al Mirfa",
    notes_ar: "صيد الفجر الكبير قبالة المرفأ",
    is_vip: true,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000003",
    stall_id: "f0000001-0000-4000-8000-000000000003",
    species_en: "Hamour (reef)",
    species_ar: "هامور الشعاب",
    quantity_kg: 62.5,
    price_per_kg_aed: 64,
    grade: "B",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "noon landing",
    photo_url: null,
    notes_en: "Reef hamour — limited VIP quota",
    notes_ar: "هامور الشعاب — حصة VIP محدودة",
    is_vip: true,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000004",
    stall_id: "f0000001-0000-4000-8000-000000000004",
    species_en: "Shaari",
    species_ar: "شعري",
    quantity_kg: 200,
    price_per_kg_aed: 16,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "sunrise auction",
    photo_url: null,
    notes_en: "Bulk lot for the sunrise auction",
    notes_ar: "كمية كبيرة لمزاد الفجر",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000005",
    stall_id: "f0000001-0000-4000-8000-000000000005",
    species_en: "Safi",
    species_ar: "صافي",
    quantity_kg: 90,
    price_per_kg_aed: 13.75,
    grade: "B",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "noon landing",
    photo_url: null,
    notes_en: "Cleaned on request",
    notes_ar: "تُنظَّف عند الطلب",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000006",
    stall_id: "f0000001-0000-4000-8000-000000000006",
    species_en: "Gulf Prawns (Jumbo)",
    species_ar: "روبيان الخليج",
    quantity_kg: 55,
    price_per_kg_aed: 44,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "morning catch",
    photo_url: null,
    notes_en: "Wild-caught Gulf jumbo prawns",
    notes_ar: "روبيان الخليج البري طازج",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000007",
    stall_id: "f0000001-0000-4000-8000-000000000007",
    species_en: "Subaiti (Seabream)",
    species_ar: "سبيطي",
    quantity_kg: 48,
    price_per_kg_aed: 52,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "noon landing",
    photo_url: null,
    notes_en: "Silver Subaiti — prime grilling size",
    notes_ar: "سبيطي فضي — حجم ممتاز للشواء",
    is_vip: true,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000008",
    stall_id: "f0000001-0000-4000-8000-000000000008",
    species_en: "Kingfish (Steaks)",
    species_ar: "كنعد شرائح",
    quantity_kg: 75,
    price_per_kg_aed: 32,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "morning catch",
    photo_url: null,
    notes_en: "Whole or sliced steaks on ice",
    notes_ar: "سمك كامل أو شرائح على الثلج",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000009",
    stall_id: "f0000001-0000-4000-8000-000000000009",
    species_en: "Blue Swimmer Crab",
    species_ar: "قبقوب أزرق",
    quantity_kg: 65,
    price_per_kg_aed: 22,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "morning catch",
    photo_url: null,
    notes_en: "Live crates kept in aerated seawater",
    notes_ar: "أقفاص حية في مياه البحر",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000010",
    stall_id: "f0000001-0000-4000-8000-000000000010",
    species_en: "Shaari & Safi Crate",
    species_ar: "صندوق شعري وصافي",
    quantity_kg: 160,
    price_per_kg_aed: 18.5,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "sunrise auction",
    photo_url: null,
    notes_en: "Restaurant & family bulk auction lot",
    notes_ar: "حصة مزاد للمطاعم والعائلات",
    is_vip: false,
    status: "available",
    created_at: isoDate(0),
  },
  {
    id: "f0000002-0000-4000-8000-000000000011",
    stall_id: "f0000001-0000-4000-8000-000000000011",
    species_en: "Fresh Gulf Squid",
    species_ar: "خثاق طازج",
    quantity_kg: 38,
    price_per_kg_aed: 29,
    grade: "A",
    caught_on: isoDate(0).slice(0, 10),
    auction_slot: "morning catch",
    photo_url: null,
    notes_en: "Cleaned & whole tubes available",
    notes_ar: "متوفر منظف أو كامل",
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

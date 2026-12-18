"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  SPECIES,
  mapsAllStallsUrl,
  mapsDirUrl,
  mapsEmbedUrl,
  speciesKeyOfCatch,
  stallPageHref,
  type MarketSnapshot,
} from "@/lib/market-shared";
import { loadDeviceState } from "@/lib/device-store";
import type { Catch, Stall } from "@/types/database";
import { StallDrawer } from "@/components/map/stall-drawer";

const COORDS = "24.1014° N, 53.4856° E";

const BERTHS: Record<string, { x: number; y: number }> = {
  A1: { x: 205, y: 112 },
  A2: { x: 355, y: 112 },
  A3: { x: 505, y: 112 },
  A4: { x: 655, y: 112 },
  B1: { x: 205, y: 262 },
  B2: { x: 355, y: 262 },
  B3: { x: 505, y: 262 },
  B4: { x: 655, y: 262 },
  C1: { x: 205, y: 412 },
  C2: { x: 355, y: 412 },
  C3: { x: 505, y: 412 },
  C4: { x: 655, y: 412 },
};

function berthFor(zone: string, index: number) {
  if (BERTHS[zone]) return BERTHS[zone];
  const col = index % 4;
  const row = Math.floor(index / 4) % 3;
  return { x: 205 + col * 150, y: 112 + row * 150 };
}

const NODE_W = 128;
const NODE_H = 58;

function isConfirmedOpen(stall: Stall) {
  return stall.status === "open" && Boolean(stall.hours_confirmed_at) &&
    !stall.is_demonstration && !stall.code.startsWith("DEMO-");
}

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

type MapViewMode = "dock" | "google";
type AvailabilityFilter = "all" | "open";
type SortMode = "bay" | "price-asc" | "price-desc" | "weight-desc" | "open-first";

export function HarborMap({ initial }: { initial: MarketSnapshot }) {
  const { t, lang } = useLanguage();
  const [stalls, setStalls] = useState<Stall[]>(initial.stalls);
  const [catches, setCatches] = useState<Catch[]>(initial.catches);

  // Advanced browsing state
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState<string | null>(null);
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [minWeight, setMinWeight] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortMode>("bay");

  // Map & selection state
  const [mapMode, setMapMode] = useState<MapViewMode>("dock");
  const [mapFocusStallId, setMapFocusStallId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    const syncFromDevice = () => {
      const saved = loadDeviceState();
      if (saved.stalls?.length) setStalls(saved.stalls);
      if (saved.catches) setCatches(saved.catches);
    };
    syncFromDevice();
    window.addEventListener("mada:device-state-updated", syncFromDevice);
    return () => {
      window.removeEventListener("mada:device-state-updated", syncFromDevice);
    };
  }, []);

  const visibleCatches = useMemo(
    () => catches.filter((c) => c.status !== "sold"),
    [catches],
  );

  const speciesCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of visibleCatches) {
      const key = speciesKeyOfCatch(c);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [visibleCatches]);

  const query = search.trim().toLowerCase();
  const hasActiveFilters = Boolean(
    query ||
      speciesFilter ||
      availability !== "all" ||
      maxPrice !== null ||
      minWeight !== null ||
      sortBy !== "bay",
  );

  const catchesFor = useCallback(
    (stallId: string) => visibleCatches.filter((c) => c.stall_id === stallId),
    [visibleCatches],
  );

  const stallMetrics = useCallback(
    (stall: Stall) => {
      const list = catchesFor(stall.id);
      const minP = list.length
        ? Math.min(...list.map((c) => c.price_per_kg_aed))
        : Infinity;
      const totalKg = list.reduce((sum, c) => sum + c.quantity_kg, 0);
      return { list, minP, totalKg };
    },
    [catchesFor],
  );

  const matches = useCallback(
    (stall: Stall) => {
      if (availability === "open" && !isConfirmedOpen(stall)) return false;
      const { list, minP, totalKg } = stallMetrics(stall);
      if (speciesFilter && !list.some((c) => speciesKeyOfCatch(c) === speciesFilter)) {
        return false;
      }
      if (maxPrice !== null && (list.length === 0 || minP > maxPrice)) {
        return false;
      }
      if (minWeight !== null && totalKg < minWeight) {
        return false;
      }
      if (query) {
        const hay = [
          stall.code,
          stall.name_en,
          stall.name_ar,
          stall.zone,
          ...list.flatMap((c) => [
            c.species_en,
            c.species_ar,
            c.notes_en ?? "",
            c.notes_ar ?? "",
          ]),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    },
    [availability, maxPrice, minWeight, query, speciesFilter, stallMetrics],
  );

  const filteredStalls = useMemo(() => {
    const base = stalls.filter(matches);
    return [...base].sort((a, b) => {
      if (sortBy === "bay") return a.code.localeCompare(b.code);
      const ma = stallMetrics(a);
      const mb = stallMetrics(b);
      if (sortBy === "price-asc") return ma.minP - mb.minP;
      if (sortBy === "price-desc") {
        const pa = Number.isFinite(ma.minP) ? ma.minP : -1;
        const pb = Number.isFinite(mb.minP) ? mb.minP : -1;
        return pb - pa;
      }
      if (sortBy === "weight-desc") return mb.totalKg - ma.totalKg;
      if (sortBy === "open-first") {
        const rank = (s: Stall) =>
          isConfirmedOpen(s) ? 0 : 1;
        return rank(a) - rank(b) || a.code.localeCompare(b.code);
      }
      return 0;
    });
  }, [matches, sortBy, stallMetrics, stalls]);

  const selectedStall = useMemo(
    () => stalls.find((s) => s.id === selectedId) ?? null,
    [stalls, selectedId],
  );

  const focusedMapStall = useMemo(
    () => stalls.find((s) => s.id === mapFocusStallId) ?? null,
    [stalls, mapFocusStallId],
  );

  const resetFilters = () => {
    setSearch("");
    setSpeciesFilter(null);
    setAvailability("all");
    setMaxPrice(null);
    setMinWeight(null);
    setSortBy("bay");
  };

  const confirmedOpenCount = stalls.filter(isConfirmedOpen).length;
  const isDemoDirectory = stalls.some((stall) => stall.is_demonstration || stall.code.startsWith("DEMO-"));

  return (
    <section id="market" aria-labelledby="market-heading" className="py-10 pb-20 sm:py-12 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="label-mono text-terracotta">
              {lang === "en" ? "SEAFOOD SELLER DIRECTORY" : "دليل بائعي المأكولات البحرية"}
            </p>
            <h2 id="market-heading" className="font-display text-3xl text-gulf sm:text-4xl">
              {t.market.heading}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-gulf/75">{t.market.subheading}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={mapsAllStallsUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm"
            >
              {lang === "en" ? "Open All on Google Maps ↗" : "عرض الكل في خرائط جوجل ↗"}
            </a>
            <span className="label-mono text-gulf/70">
              {isDemoDirectory ? (lang === "en" ? `${stalls.length} SAMPLE STALLS · STATUS UNCONFIRMED` : `${stalls.length} أكشاك تجريبية · الحالة غير مؤكدة`) : `${confirmedOpenCount}/${stalls.length} ${lang === "en" ? "VENDOR-CONFIRMED OPEN" : "مفتوح بتأكيد البائع"}`}
            </span>
          </div>
        </div>

        {stalls.some((stall) => stall.is_demonstration || stall.code.startsWith("DEMO-")) && (
          <div role="note" className="mt-5 border border-terracotta/50 bg-terracotta/5 px-4 py-3">
            <p className="label-mono text-terracotta">
              {lang === "en" ? "DEMONSTRATION DIRECTORY" : "دليل تجريبي"}
            </p>
            <p className="mt-1 text-sm text-gulf/75">
              {lang === "en"
                ? "Sample vendors and seafood listings are shown for demonstration only. They are not real sellers or live market inventory."
                : "يتم عرض بائعين وقوائم مأكولات بحرية نموذجية لأغراض العرض فقط. ليست بائعين حقيقيين أو مخزونًا فعليًا في السوق."}
            </p>
          </div>
        )}

        {/* Current directory data is loaded when the page opens; automatic live catch feeds are a future proposal. */}
        {/* Enhanced Browsing & Filter Bar */}
        <div className="mt-5 space-y-3 border border-line bg-paper p-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === "en"
                  ? "Search fish (Hamour, هامور), stall code (ST-01), or pier…"
                  : "ابحث بالسمك (هامور، Hamour) أو رقم الكشك أو الرصيف…"
              }
              className="input h-10 text-sm"
            />
            <select
              aria-label={lang === "en" ? "Max price" : "الحد الأقصى للسعر"}
              value={maxPrice ?? ""}
              onChange={(e) =>
                setMaxPrice(e.target.value ? Number(e.target.value) : null)
              }
              className="input h-10 text-xs"
            >
              <option value="">{lang === "en" ? "Price: Any AED/kg" : "السعر: الكل"}</option>
              <option value="25">{lang === "en" ? "≤ 25 AED/kg" : "≤ 25 درهم/كجم"}</option>
              <option value="45">{lang === "en" ? "≤ 45 AED/kg" : "≤ 45 درهم/كجم"}</option>
              <option value="65">{lang === "en" ? "≤ 65 AED/kg" : "≤ 65 درهم/كجم"}</option>
            </select>
            <select
              aria-label={lang === "en" ? "Minimum weight" : "الحد الأدنى للوزن"}
              value={minWeight ?? ""}
              onChange={(e) =>
                setMinWeight(e.target.value ? Number(e.target.value) : null)
              }
              className="input h-10 text-xs"
            >
              <option value="">{lang === "en" ? "Weight: Any kg" : "الوزن: الكل"}</option>
              <option value="40">{lang === "en" ? "≥ 40 kg available" : "≥ 40 كجم متوفر"}</option>
              <option value="80">{lang === "en" ? "≥ 80 kg available" : "≥ 80 كجم متوفر"}</option>
              <option value="120">{lang === "en" ? "≥ 120 kg bulk" : "≥ 120 كجم جملة"}</option>
            </select>
            <select
              aria-label={lang === "en" ? "Sort stalls" : "ترتيب النتائج"}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="input h-10 text-xs"
            >
              <option value="bay">{lang === "en" ? "Sort: Bay Order" : "الترتيب: رقم الكشك"}</option>
              <option value="price-asc">{lang === "en" ? "Price: Low → High" : "السعر: الأقل أولاً"}</option>
              <option value="price-desc">{lang === "en" ? "Price: High → Low" : "السعر: الأعلى أولاً"}</option>
              <option value="weight-desc">{lang === "en" ? "Weight: Most Stock" : "الوزن: الأكثر توفراً"}</option>
              <option value="open-first">{lang === "en" ? "Availability: Open First" : "التوفر: المفتوح أولاً"}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeciesFilter(null)}
              className={`chip ${!speciesFilter ? "chip-active" : ""}`}
            >
              {t.market.filters.all}
            </button>
            {SPECIES.slice(0, 6).map((sp) => {
              const count = speciesCounts.get(sp.key) ?? 0;
              const active = speciesFilter === sp.key;
              return (
                <button
                  key={sp.key}
                  type="button"
                  onClick={() => setSpeciesFilter(active ? null : sp.key)}
                  className={`chip ${active ? "chip-active" : ""}`}
                >
                  {lang === "en" ? sp.en.split(" (")[0] : sp.ar}
                  <span className="ms-1 opacity-60">({count})</span>
                </button>
              );
            })}
            <select
              aria-label={lang === "en" ? "More seafood species" : "المزيد من الأسماك"}
              value={speciesFilter ?? ""}
              onChange={(e) => setSpeciesFilter(e.target.value || null)}
              className="input h-10 !py-1.5 text-xs sm:w-auto sm:min-w-[11rem]"
            >
              <option value="">
                {lang === "en" ? `All Species (${SPECIES.length})` : `كل الأنواع (${SPECIES.length})`}
              </option>
              {SPECIES.map((sp) => {
                const count = speciesCounts.get(sp.key) ?? 0;
                return (
                  <option key={sp.key} value={sp.key}>
                    {lang === "en" ? sp.en : sp.ar} ({count})
                  </option>
                );
              })}
            </select>
            <span className="mx-1 h-4 w-px bg-line" />
            {(["all", "open"] as AvailabilityFilter[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAvailability(mode)}
                className={`chip ${availability === mode ? "chip-active" : ""}`}
              >
                {mode === "all"
                  ? (lang === "en" ? "All Stalls" : "كل الأكشاك")
                  : (lang === "en" ? "Vendor-confirmed open" : "مفتوح بتأكيد البائع")}
              </button>
            ))}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="label-mono ms-auto text-terracotta underline-offset-4 hover:underline"
              >
                {lang === "en" ? "Reset filters" : "إعادة ضبط"}
              </button>
            )}
          </div>
        </div>

        {/* Two-column layout: Live Directory + Map (Dock Plan / Google Maps) */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          {/* Left: Directory */}
          <div className="flex max-h-[460px] flex-col border border-line bg-paper">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="label-mono text-gulf/70">
                {lang === "en" ? "STALL DIRECTORY" : "دليل الأكشاك"}
              </span>
              <span className="label-mono text-gulf/60">
                {filteredStalls.length} / {stalls.length}
              </span>
            </div>
            <div className="divide-y divide-line overflow-y-auto">
              {filteredStalls.length === 0 ? (
                <div className="p-6 text-center text-sm text-gulf/70">
                  {lang === "en"
                    ? "No stalls match your current filters."
                    : "لا توجد أكشاك تطابق خيارات البحث الحالية."}
                </div>
              ) : (
                filteredStalls.map((stall) => {
                  const { list, totalKg } = stallMetrics(stall);
                  const top = list[0];
                  const isSelected = selectedId === stall.id;
                  return (
                    <button
                      key={stall.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(stall.id);
                        setMapFocusStallId(stall.id);
                      }}
                      className={`w-full px-4 py-3 text-start transition-colors hover:bg-limestone/80 ${
                        isSelected ? "bg-limestone" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isConfirmedOpen(stall) ? "bg-emerald" : "bg-gulf/25"
                            }`}
                          />
                          <span className="label-mono text-xs text-gulf">{stall.code}</span>
                          <span className="text-sm font-medium text-gulf">
                            {lang === "en" ? stall.name_en : stall.name_ar}
                          </span>
                          {!stall.is_demonstration && stall.contact_verification_status === "approved" && (
                            <span title={lang === "en" ? "Supervisor-verified contact" : "جهة اتصال موثقة بواسطة المشرف"} className="text-[#2785D8]" aria-label={lang === "en" ? "Verified contact" : "جهة اتصال موثقة"}>
                              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M10 1.4 12.2 3l2.7-.1 1.2 2.4 2.3 1.4-.5 2.7.9 2.5-1.9 1.9-.4 2.7-2.6.7L10 18.8l-2.4-1.6-2.7.1-1.2-2.4-2.3-1.4.5-2.7L1 8.3l1.9-1.9.4-2.7 2.6-.7L10 1.4Zm-1 11.3 5-5-1.1-1.1L9 10.5 7.1 8.6 6 9.7l3 3Z"/></svg>
                            </span>
                          )}
                        </div>
                        <span className="label-mono text-[11px] text-gulf/60">
                          {stall.zone}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-gulf/75">
                        <span>
                          {top
                            ? `${lang === "en" ? top.species_en : top.species_ar} · ${totalKg.toFixed(0)} kg`
                            : lang === "en"
                              ? "Closed / Restocking"
                              : "مغلق"}
                        </span>
                        {top && (
                          <span className="label-mono text-terracotta">
                            {top.price_per_kg_aed.toFixed(2)} AED/kg
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Dual Map Switcher (Harbor Dock Plan OR Live Google Maps) */}
          <div className="flex flex-col border border-line bg-paper">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMapMode("dock")}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === "dock"
                      ? "bg-gulf text-limestone"
                      : "border border-line bg-limestone text-gulf hover:border-gulf"
                  }`}
                >
                  {lang === "en" ? "Harbor Dock Plan" : "مخطط الميناء"}
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode("google")}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === "google"
                      ? "bg-gulf text-limestone"
                      : "border border-line bg-limestone text-gulf hover:border-gulf"
                  }`}
                >
                  {lang === "en" ? "Google Maps" : "خرائط جوجل"}
                </button>
              </div>
              <span dir="ltr" className="label-mono text-[11px] text-gulf/65">
                {focusedMapStall
                  ? `${focusedMapStall.code}: ${focusedMapStall.latitude.toFixed(5)}, ${focusedMapStall.longitude.toFixed(5)}`
                  : COORDS}
              </span>
            </div>

            {mapMode === "dock" ? (
              <div className="relative flex-1 p-3">
                <svg
                  viewBox="0 0 760 510"
                  className="h-full w-full rounded-[2px] border border-line bg-paper"
                  role="img"
                  aria-label="Al Mirfa Port Dock Plan"
                >
                  {/* Water & Quay */}
                  <rect x="0" y="0" width="120" height="510" fill="var(--mada-map-quay)" stroke="var(--mada-map-stroke)" />
                  <text
                    x="60"
                    y="255"
                    textAnchor="middle"
                    transform="rotate(-90 60 255)"
                    className="fill-gulf/50 text-[11px] tracking-[0.25em]"
                  >
                    MAIN QUAY · الرصيف الرئيسي
                  </text>
                  <text x="145" y="42" className="fill-gulf/55 text-[10px] tracking-widest">
                    PIER A
                  </text>
                  <text x="145" y="192" className="fill-gulf/55 text-[10px] tracking-widest">
                    PIER B
                  </text>
                  <text x="145" y="342" className="fill-gulf/55 text-[10px] tracking-widest">
                    PIER C
                  </text>

                  {stalls.map((stall, idx) => {
                    const pos = berthFor(stall.zone, idx);
                    const matched = matches(stall);
                    const isSelected = selectedId === stall.id;
                    const stroke = isSelected
                      ? "var(--mada-accent)"
                      : isConfirmedOpen(stall)
                        ? "var(--mada-success)"
                        : stall.status === "auction"
                          ? "var(--mada-map-muted)"
                          : "var(--mada-map-stroke)";
                    return (
                      <g
                        key={stall.id}
                        transform={`translate(${pos.x - NODE_W / 2}, ${pos.y - NODE_H / 2})`}
                        opacity={matched ? 1 : 0.25}
                        className="cursor-pointer"
                        onClick={() => {
                          setSelectedId(stall.id);
                          setMapFocusStallId(stall.id);
                        }}
                      >
                        <rect
                          width={NODE_W}
                          height={NODE_H}
                          rx="2"
                          fill={isSelected ? "var(--mada-map-selected)" : "var(--mada-map-node)"}
                          stroke={stroke}
                          strokeWidth={isSelected ? 2 : 1.2}
                        />
                        <text
                          x="10"
                          y="20"
                          className="fill-gulf text-[11px] font-semibold"
                        >
                          {stall.code} · {stall.zone}
                        </text>
                        <text x="10" y="37" className="fill-gulf/80 text-[10px]">
                          {truncate(lang === "en" ? stall.name_en : stall.name_ar, 18)}
                        </text>
                        <text x="10" y="50" className="fill-terracotta text-[9px]">
                          {isConfirmedOpen(stall) ? (lang === "en" ? "VENDOR-CONFIRMED OPEN" : "مفتوح بتأكيد البائع") : (stall.is_demonstration || stall.code.startsWith("DEMO-") ? (lang === "en" ? "DEMO STATUS" : "حالة تجريبية") : (lang === "en" ? "NOT CONFIRMED OPEN" : "لم يتم تأكيد الفتح"))}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-limestone/60 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMapFocusStallId(null)}
                      className={`chip ${!mapFocusStallId ? "chip-active" : ""}`}
                    >
                      {lang === "en" ? "All Port Stalls" : "جميع الأكشاك"}
                    </button>
                    {filteredStalls.slice(0, 8).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setMapFocusStallId(st.id);
                          setSelectedId(st.id);
                        }}
                        className={`chip ${mapFocusStallId === st.id ? "chip-active" : ""}`}
                      >
                        {st.code}
                      </button>
                    ))}
                  </div>
                  {focusedMapStall && (
                    <a
                      href={mapsDirUrl(focusedMapStall.latitude, focusedMapStall.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="label-mono text-xs text-terracotta hover:underline"
                    >
                      {lang === "en" ? "Directions ↗" : "الاتجاهات ↗"}
                    </a>
                  )}
                </div>
                <iframe
                  title="Al Mirfa Port Google Maps"
                  src={
                    focusedMapStall
                      ? mapsEmbedUrl(focusedMapStall.latitude, focusedMapStall.longitude, 18)
                      : mapsEmbedUrl(24.1014, 53.4856, 17)
                  }
                  className="h-[400px] w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedStall && (
        <StallDrawer
          stall={selectedStall}
          catches={catchesFor(selectedStall.id)}
          mapsUrl={selectedStall.maps_url || mapsDirUrl(selectedStall.latitude, selectedStall.longitude)}
          stallHref={stallPageHref(selectedStall.code)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </section>
  );
}

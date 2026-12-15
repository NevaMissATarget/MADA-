"use client";

import { useEffect, useMemo, useState } from "react";
import { qrMatrix } from "@/lib/qr";
import {
  SPECIES,
  speciesKeyOfCatch,
} from "@/lib/market-shared";
import type { Catch, Stall } from "@/types/database";

/**
 * Bilingual (EN + العربية) digital menu board — one artifact that works on
 * screen, on paper (via the print styles) and as the PNG poster template.
 * Sharp corners, hairlines, flat color only.
 */
export function MenuBoard({
  stall,
  catches,
}: {
  stall: Stall;
  catches: Catch[];
}) {
  const [origin, setOrigin] = useState("");
  const isDemonstration = Boolean(stall.is_demonstration) || stall.code.startsWith("DEMO-");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const liveCatches = useMemo(
    () =>
      catches
        .filter((c) => c.status !== "sold")
        .sort((a, b) => Number(b.is_vip) - Number(a.is_vip) || b.price_per_kg_aed - a.price_per_kg_aed),
    [catches],
  );

  const qr = useMemo(
    () => (origin ? qrMatrix(`${origin}/stall/${stall.code}`) : null),
    [origin, stall.code],
  );

  const speciesDot = (c: Catch) => {
    const key = speciesKeyOfCatch(c);
    return SPECIES.find((s) => s.key === key)?.key ?? null;
  };

  return (
    <div className="card overflow-hidden">
      {/* Header band — Gulf Navy */}
      <div className="bg-gulf px-6 py-5 text-limestone sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="font-mono text-sm tracking-[0.2em]">
            BAHRI.AI
          </span>
          <span className="font-mono text-sm tracking-[0.15em]">
            {stall.code} · {stall.zone}
            <span
              className={`ms-3 inline-block px-2 py-0.5 text-[11px] ${
                isDemonstration || stall.status === "closed" || !stall.hours_confirmed_at
                  ? "bg-limestone/20"
                  : "bg-emerald text-white"
              }`}
            >
              {isDemonstration ? "DEMO STATUS" : stall.status === "closed" ? "CLOSED" : stall.status === "auction" ? "AUCTION" : stall.hours_confirmed_at ? "VENDOR-CONFIRMED OPEN" : "HOURS UNCONFIRMED"}
            </span>
          </span>
        </div>
        <h1 className="mt-3 font-display text-3xl leading-none sm:text-4xl">
          {stall.name_en}
        </h1>
        <p dir="rtl" className="mt-2 font-arabic text-2xl leading-snug text-limestone/90 sm:text-3xl">
          {stall.name_ar}
        </p>
      </div>

      {/* Mono data strip */}
      <div
        dir="ltr"
        className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line bg-paper px-6 py-2.5 font-mono text-xs text-gulf/70 sm:px-8"
      >
        <span>HOURS: {stall.hours_en}</span>
        <span dir="rtl" className="font-arabic">
          {stall.hours_ar}
        </span>
        {stall.phone && <span>TEL: {stall.phone}</span>}
      </div>

      {/* Catch table */}
      <div className="px-6 py-4 sm:px-8">
        <table className="w-full border-collapse text-gulf">
          <thead>
            <tr className="border-b border-line">
              <th className="label-mono py-2 text-start font-medium text-gulf/60">
                SPECIES · النوع
              </th>
              <th className="label-mono py-2 text-center font-medium text-gulf/60">
                KG · GRADE
              </th>
              <th className="label-mono py-2 text-end font-medium text-gulf/60">
                AED/KG
              </th>
            </tr>
          </thead>
          <tbody>
            {liveCatches.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-sm text-gulf/60">
                  {stall.hours_en.includes("prawn")
                    ? "Reopens with prawn season · يُفتتح مع موسم الروبيان"
                    : "No catch published today · لا يوجد صيد منشور اليوم"}
                </td>
              </tr>
            ) : (
              liveCatches.map((c) => (
                <tr key={c.id} className="border-b border-line">
                  <td className="py-3 pe-2 align-baseline">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold">{c.species_en}</span>
                      {c.is_vip && (
                        <span className="label-mono bg-terracotta px-1.5 py-0.5 text-[10px] text-white">
                          VIP
                        </span>
                      )}
                      <span
                        aria-hidden
                        data-species={speciesDot(c)}
                        className="hidden"
                      />
                    </span>
                    <span dir="rtl" className="block font-arabic text-sm text-gulf/70">
                      {c.species_ar}
                    </span>
                    {(c.notes_en || c.notes_ar) && (
                      <span className="mt-1 block text-xs italic leading-snug text-gulf/60">
                        {c.notes_en}
                        {c.notes_en && c.notes_ar ? " · " : ""}
                        <span dir="rtl" className="font-arabic not-italic">
                          {c.notes_ar}
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-center align-baseline font-mono text-sm" dir="ltr">
                    {c.quantity_kg.toFixed(1)}
                    <span className="text-gulf/50"> · {c.grade}</span>
                  </td>
                  <td className="py-3 text-end align-baseline font-mono text-lg" dir="ltr">
                    {c.price_per_kg_aed.toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer — QR + reference data */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-t border-line px-6 py-5 sm:px-8">
        <div className="max-w-xs">
          <p className="font-mono text-sm font-medium text-gulf">
            {isDemonstration ? "SCAN TO VIEW SAMPLE MENU" : "SCAN TO VIEW MENU"}
          </p>
          <p dir="rtl" className="font-arabic text-sm text-gulf/80">
            {isDemonstration ? "امسح لعرض القائمة التجريبية" : "امسح لعرض القائمة"}
          </p>
          <p dir="ltr" className="mt-3 font-mono text-xs text-gulf/60">
            {stall.latitude.toFixed(4)}° N, {stall.longitude.toFixed(4)}° E ·
            UTC+4
          </p>
          <p className="mt-1 text-xs text-gulf/50">
            {isDemonstration
              ? "Illustrative prices only. Availability and prices are not live or vendor-confirmed. · الأسعار توضيحية فقط، وليست مباشرة أو مؤكدة من البائع."
              : "Availability and prices are subject to vendor confirmation. · التوفر والأسعار خاضعة لتأكيد البائع."}
          </p>
        </div>
        <div className="shrink-0">
          {qr ? (
            <svg
              width="132"
              height="132"
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              role="img"
              aria-label={`QR code linking to ${stall.code}`}
              className="qr-code-surface border border-line bg-white p-1"
            >
              {Array.from({ length: qr.size }, (_, y) =>
                Array.from({ length: qr.size }, (_, x) =>
                  qr.isDark(x, y) ? (
                    <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0B2D39" />
                  ) : null,
                ),
              )}
            </svg>
          ) : (
            <div className="h-[132px] w-[132px] animate-pulse border border-line bg-paper" aria-hidden />
          )}
        </div>
      </div>
    </div>
  );
}

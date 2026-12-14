"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { MenuBoard } from "@/components/board/menu-board";
import { BoardActions } from "@/components/board/board-actions";
import { ReservePanel } from "@/components/escrow/reserve-panel";
import { AlertCountdown } from "@/components/countdown";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { mapsDirUrl } from "@/lib/market-shared";
import type { Catch, Stall } from "@/types/database";

/**
 * Public stall page — the target of the QR code printed on every menu
 * board. Shows the bilingual board (printable + downloadable) and the
 * stall's reference data.
 */
export function StallPageClient({
  stall,
  catches,
}: {
  stall: Stall;
  catches: Catch[];
}) {
  const { t, lang } = useLanguage();
  const [reservedIds, setReservedIds] = useState<Set<string>>(new Set());

  const statusChip =
    stall.status === "closed"
      ? t.market.legend.closed
      : stall.status === "auction"
        ? t.market.legend.auction
        : t.market.legend.open;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/#market"
        className="label-mono text-gulf/60 underline-offset-4 hover:text-terracotta hover:underline"
      >
        ← {t.market.heading}
      </Link>

      <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-mono flex items-center gap-2 text-gulf/60">
            <span
              aria-hidden
              className={`inline-block h-2 w-2 ${
                stall.status === "closed"
                  ? "border border-line"
                  : stall.status === "auction"
                    ? "bg-gulf"
                    : "bg-emerald"
              }`}
            />
            {stall.code} · {stall.zone} · {statusChip}
          </p>
          <h1 className="mt-2 font-display text-4xl text-gulf sm:text-5xl">
            {lang === "en" ? stall.name_en : stall.name_ar}
          </h1>
          <p dir="rtl" className="mt-1 font-arabic text-xl text-gulf/70">
            {lang === "en" ? stall.name_ar : stall.name_en}
          </p>
        </div>
        <a
          href={stall.maps_url || mapsDirUrl(stall.latitude, stall.longitude)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          {t.market.drawer.navigate} ↗
        </a>
      </header>

      {stall.vip_alert_active && stall.vip_alert_at && (
        <div className="mt-4">
          <AlertCountdown
            startedISO={stall.vip_alert_at}
            labels={{
              remaining: t.vendor.vipCountdown,
              closed: t.vendor.vipCountdownOver,
            }}
          />
        </div>
      )}

      <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-line py-4 sm:grid-cols-3">
        <div>
          <dt className="label-mono text-gulf/50">{t.market.drawer.hours}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {lang === "en" ? stall.hours_en : stall.hours_ar}
          </dd>
        </div>
        <div>
          <dt className="label-mono text-gulf/50">{t.market.drawer.contact}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {stall.phone ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="label-mono text-gulf/50">{t.board.coords}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {stall.latitude.toFixed(4)}° N, {stall.longitude.toFixed(4)}° E
          </dd>
        </div>
      </dl>

      {/* Live lots — cook links + VIP escrow reservations (Step 3) */}
      {catches.length > 0 && (
        <section className="mt-10">
          <p className="label-mono mb-2 text-gulf/50">{t.market.drawer.liveCatch}</p>
          <ul className="divide-y divide-line border-y border-line">
            {catches.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-2 py-4">
                <span className="text-base font-semibold text-gulf">
                  {lang === "en" ? c.species_en : c.species_ar}
                </span>
                {c.is_vip && (
                  <span className="label-mono bg-terracotta px-1.5 py-0.5 text-[10px] text-white">
                    VIP
                  </span>
                )}
                <span className="label-mono ms-auto text-gulf/60" dir="ltr">
                  {c.quantity_kg.toFixed(1)} kg · {c.grade}
                </span>
                <span className="font-mono text-base text-gulf" dir="ltr">
                  {c.price_per_kg_aed.toFixed(2)}{" "}
                  <span className="text-gulf/50">{t.market.drawer.perKg}</span>
                </span>
                <Link
                  href={`/recipes?fish=${encodeURIComponent(c.species_en)}`}
                  className="label-mono text-terracotta underline-offset-4 hover:underline"
                >
                  {t.recipes.heading} →
                </Link>
                {c.is_vip && c.status === "reserved" && !reservedIds.has(c.id) && (
                  <span className="label-mono bg-emerald px-1.5 py-0.5 text-[10px] text-white">
                    {t.escrow.booked}
                  </span>
                )}
                {c.is_vip && (c.status === "available" || reservedIds.has(c.id)) && (
                  <div className="w-full sm:w-auto sm:min-w-[280px] sm:flex-1 sm:max-w-md">
                    <ReservePanel
                      lot={c}
                      stall={stall}
                      demo={!isSupabaseConfigured}
                      onStatusChange={(s) => {
                        setReservedIds((prev) => {
                          const next = new Set(prev);
                          if (s === "reserved") next.add(c.id);
                          else next.delete(c.id);
                          return next;
                        });
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* The board subtree is the only thing that reaches paper (print CSS) */}
      <div className="print-board mt-10">
        <MenuBoard stall={stall} catches={catches} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="label-mono text-gulf/50">{t.vendor.boardTitle}</p>
        <BoardActions stall={stall} catches={catches} />
      </div>
    </div>
  );
}

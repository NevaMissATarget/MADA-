"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { ReservePanel } from "@/components/escrow/reserve-panel";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Catch, Stall } from "@/types/database";

/**
 * Slide-over manifest drawer for one stall: hours, contact, live catch rows
 * and a Google Maps navigation link. Uses logical `inset-inline-end`, so it
 * docks right in LTR and left in RTL automatically.
 */
export function StallDrawer({
  stall,
  catches,
  onClose,
  mapsUrl,
  stallHref,
}: {
  stall: Stall;
  catches: Catch[];
  onClose: () => void;
  mapsUrl: string;
  stallHref: string;
}) {
  const { t, lang } = useLanguage();
  const closeRef = useRef<HTMLButtonElement>(null);
  // Lots escrow-booked during this drawer session (panel keeps its own state).
  const [reservedIds, setReservedIds] = useState<Set<string>>(new Set());

  // Escape closes; focus lands on the close button for keyboard users.
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const statusLabel =
    stall.status === "open"
      ? t.market.legend.open
      : stall.status === "closed"
        ? t.market.legend.closed
        : t.market.legend.auction;

  const hours = lang === "en" ? stall.hours_en : stall.hours_ar;
  const waDigits = stall.phone ? stall.phone.replace(/[^\d]/g, "") : null;

  return (
    <>
      <button
        type="button"
        aria-label={t.market.drawer.close}
        className="drawer-backdrop"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${t.market.drawer.manifest} — ${stall.code}`}
        className="drawer-panel"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 pb-4 pt-5">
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
              {stall.code} · {stall.zone} · {statusLabel}
              {stall.vip_alert_active && (
                <span className="ms-1 bg-terracotta px-1.5 py-0.5 font-mono text-[10px] text-white">
                  VIP
                </span>
              )}
            </p>
            <h3 className="mt-2 font-display text-2xl leading-tight text-gulf">
              {lang === "en" ? stall.name_en : stall.name_ar}
            </h3>
            <p className="mt-1 font-arabic text-sm text-gulf/60" dir="rtl">
              {lang === "en" ? stall.name_ar : stall.name_en}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t.market.drawer.close}
            className="rounded-[2px] border border-line px-2.5 py-1 font-mono text-sm text-gulf hover:border-gulf"
          >
            ×
          </button>
        </header>

        <div className="flex flex-col gap-5 px-5 py-5">
          {/* Hours */}
          <section>
            <p className="label-mono text-gulf/50">{t.market.drawer.hours}</p>
            <p dir="ltr" className="mt-1 font-mono text-sm text-gulf">
              {hours}
            </p>
          </section>

          {/* Contact */}
          <section>
            <p className="label-mono text-gulf/50">{t.market.drawer.contact}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              {stall.phone && (
                <a
                  href={`tel:${stall.phone.replace(/\s/g, "")}`}
                  dir="ltr"
                  className="font-mono text-sm text-gulf underline-offset-4 hover:text-terracotta hover:underline"
                >
                  {stall.phone}
                </a>
              )}
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="label-mono rounded-[2px] border border-line px-2 py-1 text-gulf hover:border-emerald hover:text-emerald"
                >
                  {t.market.drawer.whatsapp} →
                </a>
              )}
            </div>
          </section>

          {/* Navigate */}
          <section>
            <p className="label-mono text-gulf/50">{t.market.drawer.manifest}</p>
            <p dir="ltr" className="mt-1 font-mono text-xs text-gulf/70">
              {stall.latitude.toFixed(4)}° N, {stall.longitude.toFixed(4)}° E
            </p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary mt-3 w-full"
            >
              {t.market.drawer.navigate} ↗
            </a>
          </section>

          {/* Live catch */}
          <section>
            <p className="label-mono mb-2 text-gulf/50">
              {t.market.drawer.liveCatch}
            </p>
            {catches.length === 0 ? (
              <p className="text-sm text-gulf/60">{t.market.drawer.noCatch}</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {catches.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                    <span className="text-sm font-semibold text-gulf">
                      {lang === "en" ? c.species_en : c.species_ar}
                    </span>
                    {c.is_vip && (
                      <span className="label-mono bg-terracotta px-1.5 py-0.5 text-[10px] text-white">
                        {t.market.drawer.vipBadge}
                      </span>
                    )}
                    <span className="label-mono ms-auto text-gulf/60">
                      {c.quantity_kg.toFixed(1)} kg · {c.grade}
                    </span>
                    <span className="font-mono text-sm text-gulf" dir="ltr">
                      {c.price_per_kg_aed.toFixed(2)}{" "}
                      <span className="text-gulf/50">{t.market.drawer.perKg}</span>
                    </span>
                    {(lang === "en" ? c.notes_en : c.notes_ar) && (
                      <p className="w-full text-xs leading-relaxed text-gulf/60">
                        {lang === "en" ? c.notes_en : c.notes_ar}
                      </p>
                    )}
                    <div className="mt-2 flex w-full flex-wrap items-center gap-3">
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
                    </div>
                    {c.is_vip && (c.status === "available" || reservedIds.has(c.id)) && (
                      <div className="mt-3 w-full">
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
            )}
          </section>
        </div>

        <footer className="mt-auto border-t border-line px-5 py-4">
          <Link
            href={stallHref}
            className="label-mono text-gulf underline-offset-4 hover:text-terracotta hover:underline"
          >
            {t.market.drawer.stallPage} · {t.market.drawer.board} →
          </Link>
        </footer>
      </aside>
    </>
  );
}

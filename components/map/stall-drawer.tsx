"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { ReservePanel } from "@/components/escrow/reserve-panel";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Catch, Stall } from "@/types/database";

/**
 * Slide-over manifest drawer for one stall: hours, advance-order phone/WhatsApp,
 * paid preparation services, live catch rows, and a Google Maps navigation link.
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
  const [reservedIds, setReservedIds] = useState<Set<string>>(new Set());
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set());
  const [orderKg, setOrderKg] = useState<number>(2);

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
  const services = useMemo(() => stall.services ?? [], [stall.services]);

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.has(s.id)),
    [services, selectedServiceIds],
  );

  const servicesTotal = useMemo(() => {
    return selectedServices.reduce((sum, s) => {
      return sum + (s.unit === "per_kg" ? s.price_aed * Math.max(orderKg, 1) : s.price_aed);
    }, 0);
  }, [orderKg, selectedServices]);

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const whatsappOrderUrl = useMemo(() => {
    if (!waDigits) return null;
    const svcText =
      selectedServices.length > 0
        ? ` (${selectedServices.map((s) => (lang === "en" ? s.name_en : s.name_ar || s.name_en)).join(", ")})`
        : "";
    const msg =
      lang === "en"
        ? `Hello ${stall.name_en} (${stall.code}), I'd like to order ${orderKg} kg in advance${svcText}.`
        : `مرحباً ${stall.name_ar} (${stall.code})، أود طلب ${orderKg} كجم مسبقاً${svcText}.`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
  }, [lang, orderKg, selectedServices, stall.code, stall.name_ar, stall.name_en, waDigits]);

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
            className="min-h-[36px] min-w-[36px] rounded-[2px] border border-line px-2.5 py-1 font-mono text-sm text-gulf hover:border-gulf"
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

          {/* Contact & Advance Orders */}
          <section className="rounded-[2px] border border-line bg-limestone/50 p-3.5">
            <p className="label-mono text-gulf/60">
              {lang === "en" ? "ADVANCE ORDERS & CONTACT" : "الطلب المسبق والتواصل"}
            </p>
            {stall.phone ? (
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                <a
                  href={`tel:${stall.phone.replace(/\s/g, "")}`}
                  dir="ltr"
                  className="btn btn-ghost btn-sm font-mono text-xs"
                >
                  📞 {stall.phone}
                </a>
                {whatsappOrderUrl && (
                  <a
                    href={whatsappOrderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-sm text-xs"
                  >
                    {lang === "en" ? "WhatsApp Advance Order ↗" : "طلب مسبق عبر واتساب ↗"}
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-gulf/60">
                {lang === "en"
                  ? "Vendor has not added a mobile number yet."
                  : "لم يضف البائع رقم هاتف بعد."}
              </p>
            )}
          </section>

          {/* Paid Preparation Services */}
          {services.length > 0 && (
            <section className="rounded-[2px] border border-line bg-paper p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="label-mono text-gulf/60">
                  {lang === "en" ? "PREPARATION SERVICES" : "خدمات التجهيز الإضافية"}
                </p>
                <label className="flex items-center gap-1.5 text-xs text-gulf/75">
                  <span>{lang === "en" ? "Qty:" : "الكمية:"}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step={0.5}
                    value={orderKg}
                    onChange={(e) => setOrderKg(Math.max(0.5, Number(e.target.value) || 1))}
                    className="input h-7 w-16 px-1.5 py-0 text-center font-mono text-xs"
                    dir="ltr"
                  />
                  <span>kg</span>
                </label>
              </div>
              <ul className="mt-2.5 space-y-2">
                {services.map((svc) => {
                  const checked = selectedServiceIds.has(svc.id);
                  return (
                    <li key={svc.id}>
                      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-[2px] border border-line px-2.5 py-2 text-xs hover:border-gulf">
                        <span className="flex items-center gap-2 text-gulf">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleService(svc.id)}
                            className="h-4 w-4 accent-[#0B2D39]"
                          />
                          <span>
                            {lang === "en" ? svc.name_en : svc.name_ar || svc.name_en}
                          </span>
                        </span>
                        <span dir="ltr" className="font-mono text-terracotta">
                          +{svc.price_aed.toFixed(2)} AED
                          {svc.unit === "per_kg" ? "/kg" : ""}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {selectedServices.length > 0 && (
                <p className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-xs font-semibold text-gulf">
                  <span>
                    {lang === "en"
                      ? `Selected services (${orderKg} kg):`
                      : `إجمالي الخدمات (${orderKg} كجم):`}
                  </span>
                  <span dir="ltr" className="font-mono text-terracotta">
                    +{servicesTotal.toFixed(2)} AED
                  </span>
                </p>
              )}
            </section>
          )}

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

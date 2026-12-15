"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { CatchSellerReviews } from "@/components/reviews/catch-seller-reviews";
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

  const isDemonstration = Boolean(stall.is_demonstration) || stall.code.startsWith("DEMO-");
  const statusLabel = isDemonstration
    ? (lang === "en" ? "Demo status" : "حالة تجريبية")
    : stall.status === "open" && stall.hours_confirmed_at
      ? (lang === "en" ? "Vendor-confirmed open" : "مفتوح بتأكيد البائع")
      : stall.status === "closed"
        ? t.market.legend.closed
        : stall.status === "auction"
          ? (lang === "en" ? "Auction proposal · not active" : "مزاد مقترح · غير مفعّل")
          : (lang === "en" ? "Hours unconfirmed" : "ساعات العمل غير مؤكدة");

  const hours = lang === "en" ? stall.hours_en : stall.hours_ar;
  const verifiedContact = stall.contact_verification_status === "approved";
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
                  stall.status === "closed" || isDemonstration || !stall.hours_confirmed_at
                    ? "border border-line"
                    : stall.status === "auction"
                      ? "bg-gulf"
                      : "bg-emerald"
                }`}
              />
              {stall.code} · {stall.zone} · {statusLabel}
            </p>
            <h3 className="mt-2 flex flex-wrap items-center gap-2 font-display text-2xl leading-tight text-gulf">
              {lang === "en" ? stall.name_en : stall.name_ar}
              {verifiedContact && (
                <span title={lang === "en" ? "Port Supervisor verified contact" : "تم التحقق من جهة الاتصال بواسطة مشرف الميناء"} aria-label={lang === "en" ? "Verified contact" : "جهة اتصال موثقة"} className="inline-flex items-center justify-center text-[#2785D8]">
                  <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M10 1.4 12.2 3l2.7-.1 1.2 2.4 2.3 1.4-.5 2.7.9 2.5-1.9 1.9-.4 2.7-2.6.7L10 18.8l-2.4-1.6-2.7.1-1.2-2.4-2.3-1.4.5-2.7L1 8.3l1.9-1.9.4-2.7 2.6-.7L10 1.4Zm-1 11.3 5-5-1.1-1.1L9 10.5 7.1 8.6 6 9.7l3 3Z"/></svg>
                </span>
              )}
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
          {isDemonstration && (
            <div role="note" className="border border-terracotta/50 bg-terracotta/5 px-3 py-2">
              <p className="label-mono text-terracotta">
                {lang === "en" ? "DEMONSTRATION PROFILE" : "ملف تجريبي"}
              </p>
              <p className="mt-1 text-xs text-gulf/70">
                {lang === "en" ? "This is sample information, not a real seller or live market inventory." : "هذه معلومات نموذجية وليست بائعًا حقيقيًا أو مخزونًا فعليًا في السوق."}
              </p>
            </div>
          )}

          {stall.photos && stall.photos.length > 0 && (
            <section>
              <div className="grid grid-cols-2 gap-2">
                {stall.photos.map((photo, index) => (
                  <a key={photo.path ?? photo.url} href={photo.url} target="_blank" rel="noopener noreferrer">
                    <img src={photo.url} alt={lang === "en" ? `Photo of ${stall.name_en}, ${index + 1}` : `صورة ${stall.name_ar} رقم ${index + 1}`} loading="lazy" className="h-32 w-full object-cover" />
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Hours */}
          <section>
            <p className="label-mono text-gulf/50">{t.market.drawer.hours}</p>
            <p dir="ltr" className="mt-1 font-mono text-sm text-gulf">
              {hours}
            </p>
            <p className="mt-1 text-xs text-gulf/55">
              {stall.hours_confirmed_at
                ? (lang === "en" ? "Hours confirmed by vendor" : "ساعات العمل مؤكدة من البائع")
                : (lang === "en" ? "Hours not yet confirmed by vendor" : "لم يؤكد البائع ساعات العمل بعد")}
            </p>
          </section>

          {/* Contact & Advance Orders */}
          <section className="rounded-[2px] border border-line bg-limestone/50 p-3.5">
            <p className="label-mono text-gulf/60">
              {lang === "en" ? "ADVANCE ORDERS & CONTACT" : "الطلب المسبق والتواصل"}
            </p>
            {verifiedContact && stall.phone ? (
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
                  ? (stall.has_contact_number
                    ? (stall.contact_verification_status === "rejected" ? "Contact verification was rejected; the vendor can resubmit." : "Contact details are waiting for Port Supervisor approval.")
                    : "Vendor has not added a contact number yet.")
                  : (stall.has_contact_number
                    ? (stall.contact_verification_status === "rejected" ? "تم رفض التحقق ويمكن للبائع إعادة الإرسال." : "بيانات الاتصال بانتظار موافقة مشرف الميناء.")
                    : "لم يضف البائع رقم اتصال بعد.")}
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
            {isDemonstration && (
              <p className="mt-1 text-xs text-gulf/55">
                {lang === "en" ? "General market location only; exact berth position is illustrative." : "موقع السوق العام فقط؛ موضع البساط الدقيق توضيحي."}
              </p>
            )}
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
              {lang === "en" ? (isDemonstration ? "SAMPLE SEAFOOD LISTINGS" : "SEAFOOD LISTINGS") : (isDemonstration ? "قوائم أسماك تجريبية" : "قوائم المأكولات البحرية")}
            </p>
            {isDemonstration && (
              <p className="mb-3 text-xs font-medium text-terracotta">
                {lang === "en" ? "DEMONSTRATION DATA ONLY — NOT LIVE MARKET INVENTORY" : "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق"}
              </p>
            )}
            {catches.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {Array.from(new Set(catches.map((item) => lang === "en" ? item.species_en : item.species_ar))).map((category) => (
                  <span key={category} className="border border-line px-2 py-1 text-xs text-gulf/75">{category}</span>
                ))}
              </div>
            )}
            {catches.length === 0 ? (
              <p className="text-sm text-gulf/60">{t.market.drawer.noCatch}</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {catches.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
                    <CatchSellerReviews lot={c} stall={stall} />
                    <div className="mt-2 flex w-full flex-wrap items-center gap-3">
                      <Link
                        href={`/recipes?fish=${encodeURIComponent(c.species_en)}`}
                        className="label-mono text-terracotta underline-offset-4 hover:underline"
                      >
                        {t.recipes.heading} →
                      </Link>
                    </div>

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

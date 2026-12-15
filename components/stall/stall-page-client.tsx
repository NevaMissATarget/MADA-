"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";
import { MenuBoard } from "@/components/board/menu-board";
import { BoardActions } from "@/components/board/board-actions";
import { CatchSellerReviews } from "@/components/reviews/catch-seller-reviews";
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
  const isDemonstration = Boolean(stall.is_demonstration) || stall.code.startsWith("DEMO-");
  const verifiedContact = stall.contact_verification_status === "approved";
  const publicPhone = verifiedContact ? stall.phone : null;
  const waDigits = publicPhone ? publicPhone.replace(/[^\d]/g, "") : null;

  const statusChip = isDemonstration
    ? (lang === "en" ? "Demo status" : "حالة تجريبية")
    : stall.status === "closed"
      ? t.market.legend.closed
      : stall.status === "auction"
        ? (lang === "en" ? "Auction proposal · not active" : "مزاد مقترح · غير مفعّل")
        : stall.hours_confirmed_at
          ? (lang === "en" ? "Vendor-confirmed open" : "مفتوح بتأكيد البائع")
          : (lang === "en" ? "Hours unconfirmed" : "ساعات العمل غير مؤكدة");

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
                stall.status === "closed" || isDemonstration || !stall.hours_confirmed_at
                  ? "border border-line"
                  : stall.status === "auction"
                    ? "bg-gulf"
                    : "bg-emerald"
              }`}
            />
            {stall.code} · {stall.zone} · {statusChip}
          </p>
          <h1 className="mt-2 flex flex-wrap items-center gap-2 font-display text-4xl text-gulf sm:text-5xl">
            {lang === "en" ? stall.name_en : stall.name_ar}
            {verifiedContact && (
              <span title={lang === "en" ? "Port Supervisor verified contact" : "تم التحقق من جهة الاتصال بواسطة مشرف الميناء"} aria-label={lang === "en" ? "Verified contact" : "جهة اتصال موثقة"} className="inline-flex items-center justify-center text-[#2785D8]">
                <svg viewBox="0 0 20 20" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M10 1.4 12.2 3l2.7-.1 1.2 2.4 2.3 1.4-.5 2.7.9 2.5-1.9 1.9-.4 2.7-2.6.7L10 18.8l-2.4-1.6-2.7.1-1.2-2.4-2.3-1.4.5-2.7L1 8.3l1.9-1.9.4-2.7 2.6-.7L10 1.4Zm-1 11.3 5-5-1.1-1.1L9 10.5 7.1 8.6 6 9.7l3 3Z"/></svg>
              </span>
            )}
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

      {isDemonstration && (
        <div role="note" className="mt-5 border border-terracotta/50 bg-terracotta/5 px-4 py-3">
          <p className="label-mono text-terracotta">
            {lang === "en" ? "DEMONSTRATION PROFILE" : "ملف تجريبي"}
          </p>
          <p className="mt-1 text-sm text-gulf/75">
            {lang === "en" ? "Sample seller profile. This is not a real vendor or live market inventory." : "ملف بائع تجريبي. هذا ليس بائعًا حقيقيًا أو مخزونًا فعليًا في السوق."}
          </p>
        </div>
      )}

      {stall.photos && stall.photos.length > 0 && (
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stall.photos.map((photo, index) => (
            <a key={photo.path ?? photo.url} href={photo.url} target="_blank" rel="noopener noreferrer">
              <img src={photo.url} alt={lang === "en" ? `Photo of ${stall.name_en}, ${index + 1}` : `صورة ${stall.name_ar} رقم ${index + 1}`} loading="lazy" className="h-40 w-full object-cover" />
            </a>
          ))}
        </section>
      )}

      <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-line py-4 sm:grid-cols-3">
        <div>
          <dt className="label-mono text-gulf/50">{t.market.drawer.hours}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {lang === "en" ? stall.hours_en : stall.hours_ar}
          </dd>
          <p className="mt-1 text-xs text-gulf/55">
            {stall.hours_confirmed_at
              ? (lang === "en" ? "Confirmed by vendor" : "مؤكدة من البائع")
              : (lang === "en" ? "Not yet confirmed by vendor" : "لم يؤكدها البائع بعد")}
          </p>
        </div>
        <div>
          <dt className="label-mono text-gulf/50">{t.market.drawer.contact}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {publicPhone ?? (
              stall.has_contact_number
                ? (lang === "en"
                  ? (stall.contact_verification_status === "rejected" ? "Verification rejected; resubmission available" : "Awaiting Port Supervisor approval")
                  : (stall.contact_verification_status === "rejected" ? "تم رفض التحقق؛ يمكن إعادة الإرسال" : "بانتظار موافقة مشرف الميناء"))
                : (lang === "en" ? "No contact number added" : "لم تتم إضافة رقم اتصال")
            )}
          </dd>
          {waDigits && (
            <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-medium text-emerald underline underline-offset-4">
              {lang === "en" ? "Contact on WhatsApp ↗" : "تواصل عبر واتساب ↗"}
            </a>
          )}
        </div>
        <div>
          <dt className="label-mono text-gulf/50">{t.board.coords}</dt>
          <dd dir="ltr" className="mt-1 font-mono text-sm text-gulf">
            {stall.latitude.toFixed(4)}° N, {stall.longitude.toFixed(4)}° E
          </dd>
          {isDemonstration && (
            <p className="mt-1 text-xs text-gulf/55">
              {lang === "en" ? "General market location only; exact berth position is illustrative." : "موقع السوق العام فقط؛ موضع البساط الدقيق توضيحي."}
            </p>
          )}
        </div>
      </dl>

      {catches.length > 0 && (
        <section className="mt-10">
          <p className="label-mono mb-2 text-gulf/50">
            {lang === "en" ? (isDemonstration ? "SAMPLE SEAFOOD LISTINGS" : "SEAFOOD LISTINGS") : (isDemonstration ? "قوائم أسماك تجريبية" : "قوائم المأكولات البحرية")}
          </p>
          {isDemonstration && (
            <p className="mb-3 text-xs font-medium text-terracotta">
              {lang === "en" ? "DEMONSTRATION DATA ONLY — NOT LIVE MARKET INVENTORY" : "بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق"}
            </p>
          )}
          <div className="mb-3 flex flex-wrap gap-2">
            {Array.from(new Set(catches.map((item) => lang === "en" ? item.species_en : item.species_ar))).map((category) => (
              <span key={category} className="border border-line px-2 py-1 text-xs text-gulf/75">{category}</span>
            ))}
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {catches.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-2 py-4">
                <CatchSellerReviews lot={c} stall={stall} />
                <Link
                  href={`/recipes?fish=${encodeURIComponent(c.species_en)}`}
                  className="label-mono text-terracotta underline-offset-4 hover:underline"
                >
                  {t.recipes.heading} →
                </Link>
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

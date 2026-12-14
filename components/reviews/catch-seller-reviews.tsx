"use client";

import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import type { Catch } from "@/types/database";

type SellerReview = {
  id: string;
  rating: number;
  comment: string;
  buyerName: string | null;
  createdAt: string;
};

type SellerReviewsResponse = {
  reviewStorageReady?: boolean;
  sellerName?: string | null;
  stallNameEn?: string;
  stallNameAr?: string;
  averageRating?: number;
  reviewCount?: number;
  reviews?: SellerReview[];
  code?: string;
};

function Stars({ rating }: { rating: number }) {
  const rounded = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span
      className="whitespace-nowrap tracking-[0.1em] text-amber-500"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      {"★".repeat(rounded)}
      <span className="text-line">{"★".repeat(5 - rounded)}</span>
    </span>
  );
}

/**
 * An expandable marketplace listing. Selecting the fish reveals the named
 * seller/stall and recent public buyer feedback for that seller's stall.
 */
export function CatchSellerReviews({
  lot,
  stall,
}: {
  lot: Catch;
  stall: {
    id: string;
    code: string;
    name_en: string;
    name_ar: string;
  };
}) {
  const { lang } = useLanguage();
  const isArabic = lang === "ar";
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<SellerReviewsResponse | null>(null);
  const [loadError, setLoadError] = useState(false);

  async function toggleDetails() {
    if (expanded) {
      setExpanded(false);
      return;
    }

    setExpanded(true);
    if (summary || loading || loadError) return;

    setLoading(true);
    try {
      const response = await fetch(
        `/api/reviews?stallId=${encodeURIComponent(stall.id)}`,
        { cache: "no-store" },
      );
      const result = (await response.json()) as SellerReviewsResponse;
      if (!response.ok) {
        setLoadError(true);
        return;
      }
      setSummary(result);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  const fishName = isArabic ? lot.species_ar : lot.species_en;
  const sellerName = summary?.sellerName ||
    (isArabic ? stall.name_ar : stall.name_en);
  const stallName = isArabic
    ? summary?.stallNameAr || stall.name_ar
    : summary?.stallNameEn || stall.name_en;

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => void toggleDetails()}
        aria-expanded={expanded}
        className={`w-full rounded-[2px] border px-3 py-3 text-start transition-colors hover:border-gulf hover:bg-limestone/50 ${
          expanded ? "border-gulf bg-limestone/40" : "border-line bg-paper"
        }`}
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-gulf">{fishName}</span>
          {lot.is_vip && (
            <span className="label-mono bg-terracotta px-1.5 py-0.5 text-[10px] text-white">
              {isArabic ? "مميز" : "VIP"}
            </span>
          )}
          <span className="ms-auto label-mono text-xs text-gulf/60">
            {lot.quantity_kg.toFixed(1)} kg · {lot.grade}
          </span>
          <span className="font-mono text-sm text-gulf" dir="ltr">
            {lot.price_per_kg_aed.toFixed(2)} AED
            <span className="text-gulf/50"> / kg</span>
          </span>
        </span>
        {(lot.notes_en || lot.notes_ar) && (
          <span className="mt-1 block text-xs leading-relaxed text-gulf/60">
            {isArabic ? lot.notes_ar || lot.notes_en : lot.notes_en || lot.notes_ar}
          </span>
        )}
        <span className="mt-2 flex items-center justify-between gap-2 border-t border-line/70 pt-2 text-[11px] font-medium text-terracotta">
          <span>
            {isArabic ? "عرض البائع وتقييمات المشترين" : "View seller & buyer reviews"}
          </span>
          <span aria-hidden className="font-mono text-sm">
            {expanded ? "−" : "+"}
          </span>
        </span>
      </button>

      {expanded && (
        <section className="border-x border-b border-line bg-limestone/35 px-3 py-4">
          {loading ? (
            <p className="text-xs text-gulf/60" aria-live="polite">
              {isArabic ? "جارٍ تحميل معلومات البائع والتقييمات…" : "Loading seller details and reviews…"}
            </p>
          ) : loadError || !summary ? (
            <div className="space-y-2">
              <p className="label-mono text-gulf/50">
                {isArabic ? "البائع" : "SELLER"}
              </p>
              <p className="text-sm font-semibold text-gulf">{isArabic ? stall.name_ar : stall.name_en}</p>
              <p role="status" className="text-xs leading-relaxed text-gulf/60">
                {isArabic
                  ? "تعذر تحميل التقييمات حالياً. قد لا تكون خدمة التقييمات مفعّلة بعد."
                  : "Seller reviews could not be loaded. The review service may not be enabled yet."}
              </p>
              <Link
                href={`/review/${encodeURIComponent(stall.code)}`}
                className="inline-block text-xs font-medium text-terracotta underline-offset-4 hover:underline"
              >
                {isArabic ? "فتح صفحة التقييمات" : "Open seller review page"} →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-line pb-3">
                <p className="label-mono text-gulf/50">
                  {isArabic ? "البائع" : "SELLER"}
                </p>
                <p className="mt-1 text-base font-semibold text-gulf">{sellerName}</p>
                <p className="mt-0.5 text-xs text-gulf/60">
                  {isArabic ? "الكشك" : "Stall"} · {stall.code} · {stallName}
                </p>
              </div>

              <div>
                {summary.reviewStorageReady ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-2xl text-gulf tabular-nums">
                        {summary.reviewCount ? summary.averageRating?.toFixed(1) : "—"}
                      </span>
                      <div>
                        <Stars rating={summary.averageRating ?? 0} />
                        <p className="mt-0.5 text-[11px] text-gulf/60">
                          {isArabic
                            ? `${summary.reviewCount ?? 0} تقييمات من المشترين`
                            : `${summary.reviewCount ?? 0} buyer reviews`}
                        </p>
                      </div>
                    </div>

                    {summary.reviews && summary.reviews.length > 0 ? (
                      <ul className="mt-3 divide-y divide-line border-y border-line">
                        {summary.reviews.map((review) => (
                          <li key={review.id} className="py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-gulf">
                                {review.buyerName || (isArabic ? "مشتري" : "Buyer")}
                              </span>
                              <span className="text-xs text-gulf/50">
                                <Stars rating={review.rating} />
                              </span>
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-gulf/70">
                              {review.comment}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 border-y border-line py-3 text-xs text-gulf/60">
                        {isArabic
                          ? "لا توجد تقييمات بعد لهذا البائع."
                          : "This seller has no buyer reviews yet."}
                      </p>
                    )}

                    <Link
                      href={`/review/${encodeURIComponent(stall.code)}`}
                      className="mt-3 inline-block text-xs font-semibold text-terracotta underline-offset-4 hover:underline"
                    >
                      {isArabic ? "عرض جميع التقييمات" : "See all seller reviews"} →
                    </Link>
                  </>
                ) : (
                  <p role="status" className="border-y border-line py-3 text-xs leading-relaxed text-gulf/60">
                    {isArabic
                      ? "صفحة البائع متاحة، لكن التقييمات ستظهر بعد تفعيل جدول التقييمات في قاعدة البيانات."
                      : "Seller details are available. Buyer ratings and comments will appear once the reviews table is enabled."}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

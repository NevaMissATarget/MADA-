"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
    vendor_id?: string | null;
    status?: string;
    is_demonstration?: boolean;
  };
}) {
  const { lang } = useLanguage();
  const router = useRouter();
  const isArabic = lang === "ar";
  const [expanded, setExpanded] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [enquiryReference, setEnquiryReference] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<SellerReviewsResponse | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("enquire") === lot.id) {
      setExpanded(true);
      setEnquiryOpen(true);
      try {
        const draft = window.sessionStorage.getItem(`bahri-enquiry-draft-${lot.id}`);
        if (draft) {
          setEnquiryMessage(draft);
          window.sessionStorage.removeItem(`bahri-enquiry-draft-${lot.id}`);
        }
      } catch {
        // The enquiry form remains usable if browser storage is unavailable.
      }
    }
  }, [lot.id]);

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

  async function submitEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enquiryMessage.trim() || enquirySubmitting) return;
    setEnquirySubmitting(true);
    setEnquiryError(null);
    setEnquiryReference(null);
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stallId: stall.id,
          catchId: lot.id,
          message: enquiryMessage.trim(),
        }),
      });
      const result = await response.json() as {
        enquiry?: { reference?: string };
        message?: string;
      };
      if (response.status === 401) {
        try {
          window.sessionStorage.setItem(`bahri-enquiry-draft-${lot.id}`, enquiryMessage);
        } catch {
          // Do not block sign-in if the browser disables session storage.
        }
        const returnUrl = new URL(window.location.href);
        returnUrl.searchParams.set("enquire", lot.id);
        router.push(`/login?next=${encodeURIComponent(returnUrl.pathname + returnUrl.search)}`);
        return;
      }
      if (!response.ok || !result.enquiry?.reference) {
        throw new Error(result.message ?? (isArabic
          ? "تعذر إرسال الاستفسار. حاول مرة أخرى."
          : "Your enquiry could not be sent. Please try again."));
      }
      setEnquiryReference(result.enquiry.reference);
      setEnquiryMessage("");
    } catch (caught) {
      setEnquiryError(caught instanceof Error ? caught.message : (isArabic
        ? "تعذر إرسال الاستفسار. حاول مرة أخرى."
        : "Your enquiry could not be sent. Please try again."));
    } finally {
      setEnquirySubmitting(false);
    }
  }

  const canEnquire = Boolean(
    stall.vendor_id &&
    stall.status === "open" &&
    !stall.is_demonstration &&
    lot.status === "available" &&
    lot.quantity_kg > 0
  );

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

              <div className="mt-5 border-t border-line pt-4">
                {canEnquire ? (
                  enquiryReference ? (
                    <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                      <p className="text-sm font-semibold text-gulf">
                        {isArabic ? "تم إرسال الاستفسار بنجاح" : "Enquiry sent successfully"}
                      </p>
                      <p className="mt-1 font-mono text-sm text-emerald-700 dark:text-emerald-300">{enquiryReference}</p>
                      <p className="mt-1 text-xs text-gulf/70">
                        {isArabic ? "احتفظ بالرقم المرجعي لمتابعة المحادثة." : "Keep this reference to follow the conversation."}
                      </p>
                      <Link href="/enquiries" className="mt-3 inline-flex text-xs font-semibold text-terracotta underline-offset-4 hover:underline">
                        {isArabic ? "عرض استفساراتي" : "View my enquiries"} →
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-gulf">
                            {isArabic ? "هل لديك سؤال للبائع؟" : "Have a question for this seller?"}
                          </p>
                          <p className="mt-1 text-xs text-gulf/60">
                            {isArabic ? "أرسل استفساراً خاصاً. يلزم تسجيل الدخول." : "Send a private enquiry. Sign-in is required."}
                          </p>
                        </div>
                        {!enquiryOpen && (
                          <button type="button" onClick={() => setEnquiryOpen(true)} className="btn btn-primary btn-sm">
                            {isArabic ? "إرسال استفسار" : "Send enquiry"}
                          </button>
                        )}
                      </div>
                      {enquiryOpen && (
                        <form onSubmit={(event) => void submitEnquiry(event)} className="space-y-2">
                          <label htmlFor={`enquiry-${lot.id}`} className="text-xs font-semibold text-gulf">
                            {isArabic ? "رسالتك إلى البائع" : "Your message to the seller"}
                          </label>
                          <textarea
                            id={`enquiry-${lot.id}`}
                            value={enquiryMessage}
                            onChange={(event) => setEnquiryMessage(event.target.value)}
                            rows={3}
                            minLength={10}
                            maxLength={2000}
                            required
                            placeholder={isArabic ? "اسأل عن الكمية أو السعر أو التوفر…" : "Ask about quantity, price or availability…"}
                            className="w-full resize-y rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-gulf outline-none focus:border-terracotta"
                          />
                          {enquiryError && <p role="alert" className="text-xs text-red-600">{enquiryError}</p>}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] text-gulf/50">{enquiryMessage.length}/2000</span>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => { setEnquiryOpen(false); setEnquiryError(null); }} className="btn btn-ghost btn-sm">
                                {isArabic ? "إلغاء" : "Cancel"}
                              </button>
                              <button type="submit" disabled={enquirySubmitting || enquiryMessage.trim().length < 10} className="btn btn-primary btn-sm">
                                {enquirySubmitting ? (isArabic ? "جارٍ الإرسال…" : "Sending…") : (isArabic ? "إرسال إلى البائع" : "Send to seller")}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </div>
                  )
                ) : (
                  <p className="text-xs text-gulf/55">
                    {isArabic
                      ? "الاستفسارات غير متاحة لهذا الإعلان حالياً."
                      : "Enquiries are not available for this listing right now."}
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";

export interface ReviewListItem {
  id: string;
  rating: number;
  comment: string;
  buyerName: string | null;
  createdAt: string;
  updatedAt: string;
}

type ReviewDraft = Pick<ReviewListItem, "rating" | "comment" | "createdAt">;

type Props = {
  stall: {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
    zone: string;
  };
  reviews: ReviewListItem[];
  averageRating: number;
  currentUserRole: "buyer" | "vendor" | "super_admin" | null;
  currentReview: ReviewDraft | null;
  reviewStorageReady: boolean;
  supabaseConfigured: boolean;
};

function Stars({
  value,
  label,
}: {
  value: number;
  label?: string;
}) {
  return (
    <span
      className="whitespace-nowrap tracking-[0.12em] text-amber-500"
      aria-label={label ?? `${value} out of 5 stars`}
    >
      {"★".repeat(Math.max(0, Math.min(5, Math.round(value))))}
      <span className="text-line">{"★".repeat(5 - Math.max(0, Math.min(5, Math.round(value))))}</span>
    </span>
  );
}

export function ReviewPageClient({
  stall,
  reviews,
  averageRating,
  currentUserRole,
  currentReview,
  reviewStorageReady,
  supabaseConfigured,
}: Props) {
  const { lang } = useLanguage();
  const router = useRouter();
  const isArabic = lang === "ar";
  const [rating, setRating] = useState(currentReview?.rating ?? 5);
  const [comment, setComment] = useState(currentReview?.comment ?? "");
  const [hasExistingReview, setHasExistingReview] = useState(Boolean(currentReview));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const name = isArabic ? stall.nameAr : stall.nameEn;
  const nextPath = `/review/${encodeURIComponent(stall.code)}`;

  function messageFor(code: string): string {
    const messages: Record<string, [string, string]> = {
      not_signed_in: ["Please sign in as a buyer before leaving a review.", "يرجى تسجيل الدخول بحساب مشتري قبل إضافة تقييم."],
      buyer_only: ["Only buyer accounts can leave vendor reviews.", "يمكن لحسابات المشترين فقط إضافة تقييمات للبائعين."],
      stall_not_found: ["This vendor page could not be found.", "تعذر العثور على صفحة هذا الكشك."],
      reviews_unavailable: ["The review service is not available yet. Please try again later.", "خدمة التقييمات غير متاحة حالياً. حاول مرة أخرى لاحقاً."],
      review_conflict: ["A review was submitted in another tab. Refresh this page and edit your review.", "تم إرسال تقييم من علامة تبويب أخرى. حدّث الصفحة لتعديل تقييمك."],
      save_failed: ["We could not save your review. Please try again.", "تعذر حفظ تقييمك. حاول مرة أخرى."],
    };
    return messages[code]?.[isArabic ? 1 : 0] ??
      (isArabic ? "تعذر حفظ التقييم. حاول مرة أخرى." : "We could not save your review. Please try again.");
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);

    if (comment.trim().length < 10) {
      setNotice(isArabic ? "اكتب تعليقاً لا يقل عن 10 أحرف." : "Please write a comment of at least 10 characters.");
      return;
    }
    if (comment.trim().length > 1000) {
      setNotice(isArabic ? "يجب ألا يتجاوز التعليق 1000 حرف." : "Comments must be 1,000 characters or fewer.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stallId: stall.id,
          rating,
          comment: comment.trim(),
        }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        code?: string;
      };

      if (!response.ok || !result.ok) {
        setNotice(messageFor(result.code ?? "save_failed"));
        return;
      }

      setHasExistingReview(true);
      setNotice(isArabic ? "شكراً لك، تم حفظ تقييمك." : "Thank you — your review has been saved.");
      router.refresh();
    } catch {
      setNotice(isArabic ? "تعذر الاتصال. تحقق من اتصالك وحاول مجدداً." : "Network error. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="blueprint border-b border-line">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href={`/stall/${encodeURIComponent(stall.code)}`}
          className="label-mono text-gulf/60 underline-offset-4 hover:text-terracotta hover:underline"
        >
          ← {isArabic ? "العودة إلى صفحة الكشك" : "Back to stall page"}
        </Link>

        <header className="mt-6 border-b border-line pb-7">
          <p className="label-mono text-terracotta">
            {isArabic ? "تقييمات المشترين" : "BUYER REVIEWS"} · {stall.code} · {stall.zone}
          </p>
          <h1 className="mt-3 font-display text-4xl text-gulf sm:text-5xl">
            {name}
          </h1>
          <p dir="rtl" className="mt-1 font-arabic text-lg text-gulf/65">
            {isArabic ? stall.nameEn : stall.nameAr}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="font-mono text-3xl text-gulf">
              {reviews.length ? averageRating.toFixed(1) : "—"}
            </span>
            <div>
              <Stars value={averageRating} />
              <p className="mt-1 text-xs text-gulf/60">
                {reviews.length === 1
                  ? (isArabic ? "تقييم واحد" : "1 review")
                  : (isArabic ? `${reviews.length} تقييمات` : `${reviews.length} reviews`)}
              </p>
            </div>
          </div>
        </header>

        {!reviewStorageReady && (
          <div role="status" className="mt-6 border border-line bg-paper px-4 py-3 text-sm leading-relaxed text-gulf/70">
            {isArabic
              ? "سيتم تفعيل استقبال التقييمات بعد إعداد جدول التقييمات في قاعدة البيانات."
              : "Reviews will be enabled once the reviews table has been added to the database."}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
          <section>
            <p className="label-mono text-gulf/50">
              {isArabic ? "آراء المشترين" : "WHAT BUYERS SAY"}
            </p>
            <h2 className="mt-2 font-display text-2xl text-gulf">
              {isArabic ? "التقييمات والتعليقات" : "Ratings & comments"}
            </h2>

            {reviews.length === 0 ? (
              <p className="mt-5 border-y border-line py-5 text-sm text-gulf/60">
                {isArabic
                  ? "لا توجد تقييمات بعد. كن أول مشترٍ يشارك رأيه."
                  : "No reviews yet. Be the first buyer to share feedback."}
              </p>
            ) : (
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {reviews.map((review) => (
                  <li key={review.id} className="py-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gulf">
                        {review.buyerName || (isArabic ? "مشتري" : "Buyer")}
                      </span>
                      <time
                        dateTime={review.createdAt}
                        className="font-mono text-[11px] text-gulf/45"
                      >
                        {new Date(review.createdAt).toLocaleDateString(
                          isArabic ? "ar-AE" : "en-AE",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </time>
                    </div>
                    <div className="mt-2">
                      <Stars value={review.rating} />
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gulf/75">
                      {review.comment}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="card h-fit p-5 sm:p-6">
            <p className="label-mono text-gulf/50">
              {isArabic ? "شارك تجربتك" : "SHARE YOUR EXPERIENCE"}
            </p>
            <h2 className="mt-2 font-display text-2xl text-gulf">
              {hasExistingReview
                ? (isArabic ? "تعديل تقييمك" : "Update your review")
                : (isArabic ? "اترك تقييماً" : "Leave a review")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gulf/65">
              {isArabic
                ? "اختر عدد النجوم واكتب تعليقاً عن تجربتك مع هذا البائع."
                : "Choose a star rating and leave a comment about your experience with this vendor."}
            </p>

            {!reviewStorageReady ? (
              <p className="mt-5 text-sm text-gulf/60">
                {isArabic ? "نموذج التقييم غير متاح حالياً." : "The review form is not available yet."}
              </p>
            ) : currentUserRole === "buyer" && supabaseConfigured ? (
              <form onSubmit={submitReview} className="mt-5 space-y-4">
                <fieldset>
                  <legend className="label">
                    {isArabic ? "تقييمك" : "Your rating"}
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-1" role="radiogroup" aria-label={isArabic ? "تقييم من نجمة إلى خمس نجوم" : "Rating from one to five stars"}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={isArabic ? `${value} نجوم` : `${value} stars`}
                        onClick={() => setRating(value)}
                        className={`rounded-sm px-1.5 py-1 text-3xl leading-none transition-colors ${value <= rating ? "text-amber-500" : "text-line hover:text-amber-500"}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <label htmlFor="vendor-review-comment" className="label">
                    {isArabic ? "تعليقك" : "Your comment"}
                  </label>
                  <textarea
                    id="vendor-review-comment"
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    rows={5}
                    maxLength={1000}
                    required
                    dir={isArabic ? "rtl" : "auto"}
                    placeholder={isArabic ? "اكتب تجربتك هنا…" : "Tell other buyers about your experience…"}
                    className="input mt-1.5 min-h-32 resize-y"
                  />
                  <p className="mt-1 text-right font-mono text-[10px] text-gulf/45" dir="ltr">
                    {comment.length}/1000
                  </p>
                </div>

                {notice && (
                  <p role="status" className="border border-line bg-paper px-3 py-2 text-sm text-gulf/75">
                    {notice}
                  </p>
                )}

                <button type="submit" disabled={saving} className="btn btn-primary w-full">
                  {saving
                    ? (isArabic ? "جارٍ الحفظ…" : "Saving…")
                    : hasExistingReview
                      ? (isArabic ? "حفظ التعديلات" : "Save changes")
                      : (isArabic ? "إرسال التقييم" : "Submit review")}
                </button>
                <p className="text-[11px] leading-relaxed text-gulf/45">
                  {isArabic
                    ? "يمكنك تعديل تقييمك لاحقاً. يُسمح بتقييم واحد لكل مشترٍ لكل كشك."
                    : "You can edit your review later. Each buyer can leave one review per stall."}
                </p>
              </form>
            ) : currentUserRole === "vendor" || currentUserRole === "super_admin" ? (
              <p className="mt-5 border border-line bg-paper px-3 py-3 text-sm leading-relaxed text-gulf/70">
                {isArabic
                  ? "هذه الصفحة مخصصة لتقييمات المشترين. سجّل الدخول بحساب مشتري لإضافة تقييم."
                  : "This page is for buyer feedback. Sign in with a buyer account to leave a review."}
              </p>
            ) : supabaseConfigured ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm leading-relaxed text-gulf/70">
                  {isArabic
                    ? "سجّل الدخول بحساب مشتري لإضافة تقييم وتعليق."
                    : "Sign in with a buyer account to leave a star rating and comment."}
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(nextPath)}`}
                  className="btn btn-primary block w-full text-center"
                >
                  {isArabic ? "تسجيل الدخول" : "Sign in"}
                </Link>
              </div>
            ) : (
              <p className="mt-5 text-sm text-gulf/60">
                {isArabic
                  ? "يتطلب إرسال التقييمات تفعيل تسجيل الدخول وقاعدة البيانات."
                  : "Submitting reviews requires connected sign-in and database services."}
              </p>
            )}

            {notice && !(currentUserRole === "buyer" && reviewStorageReady) && (
              <p role="status" className="mt-3 text-xs text-gulf/60">{notice}</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

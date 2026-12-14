"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useLanguage } from "@/lib/i18n/language-context";

export function ReviewQrCard({
  stallCode,
  stallName,
}: {
  stallCode: string;
  stallName: string;
}) {
  const { lang } = useLanguage();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    let cancelled = false;
    const reviewUrl = `${window.location.origin}/review/${encodeURIComponent(stallCode)}`;

    QRCode.toDataURL(reviewUrl, {
      errorCorrectionLevel: "H",
      width: 320,
      margin: 2,
      color: {
        dark: "#15343B",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [stallCode]);

  async function copyReviewLink() {
    const url = `${window.location.origin}/review/${encodeURIComponent(stallCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex shrink-0 items-center justify-center self-start rounded-sm border border-line bg-white p-3">
        {qrDataUrl ? (
          // Generated locally with the project's qrcode package.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={lang === "en" ? `QR code for ${stallName} reviews` : `رمز QR لتقييمات ${stallName}`}
            width={168}
            height={168}
            className="h-40 w-40"
          />
        ) : (
          <div className="flex h-40 w-40 items-center justify-center text-center text-xs text-gulf/50">
            {lang === "en" ? "Generating QR code…" : "جارٍ إنشاء رمز QR…"}
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="label-mono text-gulf/50">
          {lang === "en" ? "BUYER FEEDBACK" : "آراء المشترين"}
        </p>
        <h3 className="mt-1 font-display text-2xl text-gulf">
          {lang === "en" ? "Your review QR code" : "رمز QR الخاص بالتقييمات"}
        </h3>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-gulf/70">
          {lang === "en"
            ? "Show this code to buyers after a visit. Scanning it opens the review page for this stall, where signed-in buyers can leave a star rating and comment."
            : "اعرض هذا الرمز على المشترين بعد زيارتهم. عند مسحه ستُفتح صفحة تقييم هذا الكشك ليتمكن المشترون المسجلون من إضافة تقييم وتعليق."}
        </p>
        <p className="mt-3 font-mono text-xs text-gulf/50" dir="ltr">
          /review/{stallCode}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/review/${encodeURIComponent(stallCode)}`}
            className="btn btn-primary btn-sm"
          >
            {lang === "en" ? "Open review page" : "فتح صفحة التقييم"}
          </Link>
          <button
            type="button"
            onClick={() => void copyReviewLink()}
            className="btn btn-ghost btn-sm"
          >
            {copyState === "copied"
              ? lang === "en" ? "Link copied" : "تم نسخ الرابط"
              : lang === "en" ? "Copy link" : "نسخ الرابط"}
          </button>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`bahri-review-${stallCode.toLowerCase()}.png`}
              className="btn btn-ghost btn-sm"
            >
              {lang === "en" ? "Download QR PNG" : "تنزيل رمز QR"}
            </a>
          )}
        </div>
        {copyState === "error" && (
          <p role="status" className="mt-2 text-xs text-terracotta">
            {lang === "en"
              ? "Your browser could not copy the link. Open the review page and copy its address."
              : "تعذر نسخ الرابط. افتح صفحة التقييم وانسخ عنوانها."}
          </p>
        )}
      </div>
    </section>
  );
}

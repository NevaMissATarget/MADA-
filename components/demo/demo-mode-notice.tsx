import { useLanguage } from "@/lib/i18n/language-context";

export function DemoModeNotice({
  className = "",
}: {
  className?: string;
}) {
  const { lang } = useLanguage();
  const message =
    lang === "en"
      ? "DEMO MODE: BAHRI.AI is currently a demonstration prototype. Seller profiles, seafood listings, prices, quantities and availability are illustrative and not connected to live vendors or inventory."
      : "وضع العرض التوضيحي: بحري.ايه آي هو نموذج أولي توضيحي حالياً. ملفات البائعين وقوائم المأكولات البحرية والأسعار والكميات والتوفر هي بيانات افتراضية للتوضيح وليست متصلة ببائعين أو مخزون فعلي.";

  return (
    <div
      role="note"
      className={`rounded-2xl border border-terracotta/45 bg-terracotta/5 px-4 py-3 sm:px-5 ${className}`}
    >
      <p className="label-mono text-terracotta">
        {lang === "en" ? "DEMONSTRATION NOTICE" : "تنبيه توضيحي"}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-gulf/80">{message}</p>
    </div>
  );
}

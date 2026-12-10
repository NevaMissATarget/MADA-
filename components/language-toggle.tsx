"use client";

import { useLanguage } from "@/lib/i18n/language-context";

/**
 * EN ↔ العربية switch. Shows the *other* language's name in its own script,
 * so it reads natively from both sides of the toggle.
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, toggleLang } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={lang === "en" ? "التبديل إلى العربية" : "Switch to English"}
      title={lang === "en" ? "التبديل إلى العربية" : "Switch to English"}
      className={`rounded-[2px] border border-line bg-transparent px-3 py-1.5 text-xs font-medium text-gulf transition-colors hover:border-gulf focus-visible:outline-2 focus-visible:outline-terracotta ${className}`}
    >
      {lang === "en" ? (
        <span className="font-arabic">العربية</span>
      ) : (
        <span className="font-sans tracking-wide">English</span>
      )}
    </button>
  );
}

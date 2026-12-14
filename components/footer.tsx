"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";

export function Footer() {
  const { t, lang } = useLanguage();
  const year = 2026; // static — a footer year is a design constant, not live data

  return (
    <footer className="border-t border-line bg-limestone">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-gulf font-arabic text-base leading-none text-limestone">
              B
            </span>
            <span className="font-display text-lg text-gulf">BAHRI.AI</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-gulf/70">
            {t.footer.blurb}
          </p>
        </div>

        <div className="text-sm text-gulf/70">
          <p className="label-mono mb-2 text-gulf/50">{t.footer.project}</p>
          <p>{t.footer.rights}</p>
          <Link
            href="/terms"
            className="mt-3 inline-flex text-sm text-gulf/70 transition-colors hover:text-terracotta"
          >
            {lang === "ar" ? "شروط الاستخدام" : "Terms of Service"}
          </Link>
        </div>

        <div className="md:text-end">
          <p dir="ltr" className="label-mono text-gulf/60 md:ms-auto md:w-fit">24.1014° N, 53.4856° E</p>
          <p className="mt-1 font-mono text-xs text-gulf/60">UTC+4 · GST</p>
          <p className="mt-4 font-mono text-xs text-gulf/50">
            © {year} BAHRI.AI · Tadweer Hackathon
          </p>
        </div>
      </div>
    </footer>
  );
}

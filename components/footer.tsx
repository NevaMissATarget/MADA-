"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";

export function Footer() {
  const { t, lang } = useLanguage();
  const year = 2026; // static — a footer year is a design constant, not live data

  return (
    <footer className="border-t border-line bg-limestone">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Image
            src="/bahri-logo.webp"
            alt="BAHRI.AI — بحري"
            width={640}
            height={283}
            sizes="160px"
            className="h-14 w-auto rounded-lg object-contain ring-1 ring-black/10"
          />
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
            © {year} BAHRI.AI · Tatweer Hackathon
          </p>
        </div>
      </div>
    </footer>
  );
}

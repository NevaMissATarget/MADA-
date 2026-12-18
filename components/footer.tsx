"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";
import { Wave } from "@/components/ui/aqua";

export function Footer() {
  const { t, lang } = useLanguage();
  const year = 2026; // static — a footer year is a design constant, not live data

  return (
    <footer className="site-footer">
      <Wave from="var(--color-limestone)" to="var(--color-trench)" variant={1} />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-10 pt-4 sm:px-6 md:grid-cols-3">
        <div>
          <Image
            src="/bahri-logo.webp"
            alt="BAHRI.AI — بحري"
            width={640}
            height={283}
            sizes="160px"
            className="h-14 w-auto rounded-2xl object-contain ring-1 ring-white/20"
          />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/75">
            {t.footer.blurb}
          </p>
        </div>

        <div className="text-sm text-white/75">
          <p className="label-mono mb-2 text-white/55">{t.footer.project}</p>
          <p>{t.footer.rights}</p>
          <Link
            href="/terms"
            className="mt-3 inline-flex text-sm text-white/80 underline-offset-4 transition-colors hover:underline"
          >
            {lang === "ar" ? "شروط الاستخدام" : "Terms of Service"}
          </Link>
        </div>

        <div className="md:text-end">
          <p dir="ltr" className="label-mono t���q�^
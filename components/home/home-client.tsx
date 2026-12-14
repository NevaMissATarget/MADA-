"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { HarborMap } from "@/components/map/harbor-map";
import { GstClock } from "@/components/clock";
import { LiveCounter } from "@/components/impact/live-counter";
import type { MarketSnapshot } from "@/lib/market";
import type { ImpactSnapshot } from "@/lib/impact";

const COORDS = "24.1014° N, 53.4856° E";

export function HomePage({
  initial,
  impact,
  isLoggedIn,
}: {
  initial: MarketSnapshot;
  impact: ImpactSnapshot;
  isLoggedIn: boolean;
}) {
  const { t, lang } = useLanguage();
  const [signedIn, setSignedIn] = useState(isLoggedIn);

  useEffect(() => {
    const refreshSession = async () => {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { user: unknown | null };
        setSignedIn(Boolean(data.user));
      } catch {
        // Keep the server-rendered session state if the refresh request fails.
      }
    };

    window.addEventListener("mada:auth-changed", refreshSession);
    return () => window.removeEventListener("mada:auth-changed", refreshSession);
  }, []);

  const pillars = [
    {
      id: "market",
      index: "01",
      title: t.pillars.market.title,
      body: t.pillars.market.body,
      href: "/#market",
    },
    {
      id: "recipes",
      index: "02",
      title: t.recipes.heading,
      body: t.recipes.lede,
      href: "/recipes",
    },
    {
      id: "vendor",
      index: "03",
      title: t.nav.vendor,
      body:
        lang === "en"
          ? "Fishermen drop a quick voice note in Arabic, Urdu, or Malayalam—BAHRI.AI translates it into bilingual menu boards and QR posters."
          : "يسجّل الصياد ملاحظة صوتية بالعربية أو الأردية أو المالايالامية وتتحول فوراً إلى قائمة ثنائية اللغة مع رمز QR.",
      href: "/vendor",
    },
    {
      id: "ledger",
      index: "04",
      title: t.impact.heading,
      body: t.impact.lede,
      href: "/impact",
    },
  ];

  return (
    <>
      {/* ── Compact Editorial Hero ────────────────────────────────────── */}
      <section className="blueprint border-b border-line">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-14">
          <p className="label-mono flex items-center gap-2 text-gulf/60">
            <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
            {t.hero.kicker}
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.06] text-gulf sm:text-5xl lg:text-6xl">
            {t.hero.titleA}
            <br />
            <em className="text-terracotta not-italic">{t.hero.titleB}</em>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-gulf/75">
            {t.hero.lede}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="#market" className="btn btn-primary">
              {t.market.heading} ↓
            </Link>
            <Link href="/recipes" className="btn btn-ghost">
              {t.nav.recipes} →
            </Link>
            {!signedIn && (
              <Link href="/signup" className="btn btn-ghost">
                {t.hero.createAccount}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── Data strip (live facts) ──────────────────────────────────── */}
      <section className="border-b border-line bg-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-line sm:grid-cols-2 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
          <div className="px-4 py-4 sm:px-6">
            <p className="label-mono text-gulf/50">{t.hero.coordsLabel}</p>
            <p dir="ltr" className="mt-1 whitespace-nowrap font-mono text-sm text-gulf">
              {COORDS}
            </p>
          </div>
          <div className="px-4 py-4 sm:px-6">
            <p className="label-mono text-gulf/50">{t.hero.clockLabel}</p>
            <p className="mt-1 text-gulf">
              <GstClock className="text-sm" />
            </p>
          </div>
          <div className="px-4 py-4 sm:px-6">
            <p className="label-mono text-gulf/50">{t.hero.statusLabel}</p>
            <p className="mt-1 font-mono text-sm text-emerald">
              {lang === "en"
                ? `${initial.stalls.filter((s) => s.status !== "closed").length} / ${initial.stalls.length} STALLS OPEN NOW`
                : `${initial.stalls.filter((s) => s.status !== "closed").length} / ${initial.stalls.length} أكشاك مفتوحة الآن`}
            </p>
          </div>
          <div className="px-4 py-4 sm:px-6">
            <LiveCounter initialTotal={impact.total_aed} source={impact.source} />
          </div>
        </div>
      </section>

      {/* ── Live harbor map + directory ──────────────────────────────── */}
      <section id="market" className="scroll-mt-16 border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <p className="label-mono text-gulf/50">{t.market.kicker}</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl text-gulf sm:text-4xl">
              {t.market.heading}
            </h2>
            <Link
              href="/vendor"
              className="label-mono text-terracotta underline-offset-4 hover:underline"
            >
              {t.nav.vendor} →
            </Link>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gulf/70">
            {t.market.subheading}
          </p>
        </div>
        <HarborMap initial={initial} />
      </section>

      {/* ── How BAHRI.AI Works (4 Clean Cards) ───────────────────────────── */}
      <section id="heritage" className="border-b border-line">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <p className="label-mono text-gulf/50">{t.pillars.kicker}</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl text-gulf sm:text-4xl">
            {t.pillars.heading}
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar) => (
              <article
                key={pillar.id}
                id={pillar.id}
                className="card flex flex-col justify-between p-6 scroll-mt-24"
              >
                <div>
                  <span className="font-mono text-xs text-gulf/50">{pillar.index}</span>
                  <h3 className="mt-4 font-display text-2xl leading-snug text-gulf">
                    {pillar.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-gulf/70">
                    {pillar.body}
                  </p>
                </div>
                <Link
                  href={pillar.href}
                  className="label-mono mt-5 text-terracotta underline-offset-4 hover:underline"
                >
                  {lang === "en" ? "Open" : "فتح"} →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

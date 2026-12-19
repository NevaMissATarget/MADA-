"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { HarborMap } from "@/components/map/harbor-map";
import { GstClock } from "@/components/clock";
import type { MarketSnapshot } from "@/lib/market";
import { DhowArt, HeroArt, Pill, Wave } from "@/components/ui/aqua";
import { DemoModeNotice } from "@/components/demo/demo-mode-notice";

const COORDS = "24.1014° N, 53.4856° E";

export function HomePage({
  initial,
  isLoggedIn,
}: {
  initial: MarketSnapshot;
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
      title: lang === "en" ? "AI recipe ideas" : "أفكار وصفات بالذكاء الاصطناعي",
      body: lang === "en"
        ? "Future versions may suggest recipes based on available seafood. AI recipe suggestions are not available in this demonstration."
        : "قد تقترح الإصدارات المستقبلية وصفات بناءً على المأكولات البحرية المتاحة. اقتراحات الوصفات بالذكاء الاصطناعي غير متاحة في هذا العرض.",
      href: "/future-proposals#ai-recipes",
    },
    {
      id: "vendor",
      index: "03",
      title: t.nav.vendor,
      body:
        lang === "en"
          ? "Future proposal: convert fishermen’s voice notes into bilingual catch listings. This workflow is not enabled in the current demonstration."
          : "مقترح مستقبلي: تحويل الملاحظات الصوتية للصيادين إلى قوائم صيد ثنائية اللغة. هذه الخاصية غير مفعّلة في العرض الحالي.",
      href: "/future-proposals#voice-note-translation",
    },
    {
      id: "ledger",
      index: "04",
      title: lang === "en" ? "Community contributions" : "المساهمات المجتمعية",
      body:
        lang === "en"
          ? "Future proposal only. Any contribution programme would require separate approvals and a formal partnership before operation."
          : "مقترح مستقبلي فقط. يتطلب أي برنامج للمساهمات موافقات منفصلة وشراكة رسمية قبل تشغيله.",
      href: "/future-proposals#community-contributions",
    },
  ];

  const ar = lang === "ar";
  const statusText = lang === "en"
    ? "Sample seller profiles"
    : "ملفات بائعين تجريبية";

  return (
    <>
      <section className="bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <DemoModeNotice />
        </div>
      </section>
      {/* ── Hero: deep-sea teal, wave edge ───────────────────────────── */}
      <section className="hero-sea relative overflow-hidden text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-6 lg:pb-20 lg:pt-20">
          <div>
            <Pill>{t.hero.kicker}</Pill>
            <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.08] sm:text-5xl lg:text-6xl">
              {t.hero.titleA}
              <br />
              <span className="text-sun">{t.hero.titleB}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85">
              {t.hero.lede}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="#market" className="btn btn-sea">
                {t.market.heading}
                <span aria-hidden>{ar ? "↙" : "↘"}</span>
              </Link>
              <Link href="/future-proposals#ai-recipes" className="btn btn-glass">
                {ar ? "أفكار تجريبية" : "Demo ideas"}
              </Link>
              {!signedIn && (
                <Link href="/signup" className="btn btn-glass">
                  {t.hero.createAccount}
                </Link>
              )}
            </div>
          </div>
          <HeroArt className="mx-auto w-full max-w-sm drop-shadow-[0_30px_40px_rgba(0,0,0,0.35)] sm:max-w-md lg:max-w-none" />
        </div>
      </section>
      <Wave from="var(--color-abyss)" to="var(--color-limestone)" />

      {/* ── Demonstration directory context ─────────────────────────── */}
      <section className="bg-limestone">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <DhowArt className="mx-auto w-full max-w-xs sm:max-w-sm lg:max-w-md" />
          <div>
            <Pill tone="light">{ar ? "عن الميناء" : "About the port"}</Pill>
            <h2 className="mt-4 max-w-xl text-3xl font-extrabold leading-tight text-gulf sm:text-4xl">
              {ar ? "استكشف سوق المأكولات البحرية في المرفأ" : "Explore Al Mirfa Fish Market"}
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-gulf/75">
              {ar
                ? "دليل تجريبي للمأكولات البحرية يضم ملفات بائعين وقوائم توضيحية فقط."
                : "Demonstration seafood directory."}
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="stat-tile sm:col-span-2">
                <p className="text-xs font-medium text-gulf/60">{t.hero.coordsLabel}</p>
                <p dir="ltr" className="mt-1 whitespace-nowrap font-mono text-sm font-medium text-gulf">
                  {COORDS}
                </p>
              </div>
              <div className="stat-tile">
                <p className="text-xs font-medium text-gulf/60">{t.hero.clockLabel}</p>
                <p className="mt-1 text-gulf">
                  <GstClock className="text-sm" />
                </p>
              </div>
              <div className="stat-tile">
                <p className="text-xs font-medium text-gulf/60">{ar ? "حالة الدليل" : "Directory status"}</p>
                <p className="mt-1 text-sm font-semibold text-emerald">{statusText}</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="#market" className="btn btn-primary">
                {t.market.heading}
                <span aria-hidden>{ar ? "↙" : "↘"}</span>
              </Link>
              <Link href="/vendor" className="btn btn-ghost">
                {t.nav.vendor}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Live harbor map + directory (carries its own heading) ────── */}
      <div className="bg-limestone">
        <HarborMap initial={initial} />
      </div>

      {/* ── How BAHRI.AI works: deep-teal band with white tiles ──────── */}
      <Wave from="var(--color-limestone)" to="var(--color-abyss)" variant={1} />
      <section id="heritage" className="band-deep">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-2 sm:px-6">
          <div className="text-center">
            <Pill>{t.pillars.kicker}</Pill>
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold leading-tight text-white sm:text-4xl">
              {t.pillars.heading}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar) => (
              <article
                key={pillar.id}
                id={pillar.id}
                className="tile flex scroll-mt-24 flex-col justify-between"
              >
                <div>
                  <span className="tile-num">{pillar.index}</span>
                  {pillar.id !== "market" && (
                    <span className="mt-3 block w-fit rounded-full bg-terracotta/10 px-2.5 py-1 text-[11px] font-semibold text-terracotta">
                      {lang === "en" ? "Demo feature for the future" : "ميزة تجريبية للمستقبل"}
                    </span>
                  )}
                  <h3 className="mt-4 text-xl font-bold leading-snug text-gulf">
                    {pillar.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-gulf/70">
                    {pillar.body}
                  </p>
                </div>
                {pillar.id === "recipes" ? (
                  <button
                    type="button"
                    disabled
                    className="btn btn-ghost btn-sm mt-5 self-start cursor-not-allowed opacity-90"
                  >
                    {lang === "en" ? "Coming Soon — AI Recipe Suggestions" : "قريباً — اقتراحات وصفات بالذكاء الاصطناعي"}
                  </button>
                ) : (
                  <Link
                    href={pillar.href}
                    className="btn btn-primary btn-sm mt-5 self-start"
                  >
                    {lang === "en" ? "Open" : "فتح"}
                    <span aria-hidden>{ar ? "←" : "→"}</span>
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

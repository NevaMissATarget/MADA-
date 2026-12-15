"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { HarborMap } from "@/components/map/harbor-map";
import { GstClock } from "@/components/clock";
import type { MarketSnapshot } from "@/lib/market";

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
        ? "Demo idea only. AI-generated seafood recipes are not enabled in this demonstration."
        : "فكرة تجريبية فقط. وصفات المأكولات البحرية المولدة بالذكاء الاصطناعي غير مفعّلة في هذا العرض.",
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
            <Link href="/future-proposals#ai-recipes" className="btn btn-ghost">
              {lang === "en" ? "Demo ideas" : "أفكار تجريبية"} →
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
              {initial.stalls.some((stall) => stall.is_demonstration || stall.code.startsWith("DEMO-"))
                ? (lang === "en" ? `${initial.stalls.length} SAMPLE STALLS` : `${initial.stalls.length} أكشاك تجريبية`)
                : lang === "en"
                  ? `${initial.stalls.filter((s) => s.status !== "closed").length} / ${initial.stalls.length} STALLS MARKED OPEN`
                  : `${initial.stalls.filter((s) => s.status !== "closed").length} / ${initial.stalls.length} أكشاك مسجلة كمفتوحة`}
            </p>
          </div>
          <div className="px-4 py-4 sm:px-6">
            <Link href="/future-proposals" className="group block">
              <p className="label-mono text-gulf/50">{lang === "en" ? "ROADMAP" : "خارطة الطريق"}</p>
              <p className="mt-1 font-mono text-sm text-gulf group-hover:text-terracotta">
                {lang === "en" ? "Future proposals →" : "مقترحات مستقبلية ←"}
              </p>
              <p className="label-mono mt-0.5 text-gulf/40">
                {lang === "en" ? "Not operational in this demo" : "غير مفعّلة في هذا العرض"}
              </p>
            </Link>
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
                  {pillar.id !== "market" && (
                    <span className="mt-3 inline-block border border-terracotta/50 px-2 py-1 label-mono text-[10px] text-terracotta">
                      {lang === "en" ? "DEMO FEATURE FOR FUTURE" : "ميزة تجريبية للمستقبل"}
                    </span>
                  )}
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

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { createRecognizer, isSpeechSupported } from "@/lib/speech";
import { speciesKeyOf, SPECIES } from "@/lib/market-shared";
import { styleMeta, type RecipeSet } from "@/lib/recipes";
import type { Catch } from "@/types/database";

const VOICE_LANGS = ["ar-AE", "ur-PK", "ml-IN", "en"] as const;

/**
 * AI Multi-Cuisine Recipe Studio: voice/text search, three side-by-side
 * cultural columns (Emirates / Indian / Continental) with durations,
 * servings, step-by-step method and an interactive ingredient checklist
 * persisted to localStorage so shoppers can tick as they go.
 */
export function RecipeStudio({
  initialSet,
  initialSource,
  lots,
}: {
  initialSet: RecipeSet;
  initialSource: "ai" | "fallback";
  lots?: Pick<Catch, "species_en" | "species_ar" | "is_vip">[];
}) {
  const { t, lang } = useLanguage();
  const [set, setSet] = useState<RecipeSet>(initialSet);
  const [source, setSource] = useState<"ai" | "fallback">(initialSource);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<(typeof VOICE_LANGS)[number]>(lang === "ar" ? "ar-AE" : "en");
  const [notice, setNotice] = useState<string | null>(null);
  const recognizerRef = useRef<{ stop(): void } | null>(null);

  // Ticked ingredients: "styleKey::index" strings, per fish, persisted.
  const [ticked, setTicked] = useState<Record<string, string[]>>({});
  const fishKey = `${set.fish_en}`.toLowerCase();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`mada.recipe.ticks.${fishKey}`);
      setTicked((prev) => ({ ...prev, [fishKey]: raw ? (JSON.parse(raw) as string[]) : [] }));
    } catch {
      /* first visit */
    }
  }, [fishKey]);

  function toggleTick(style: string, index: number) {
    setTicked((prev) => {
      const key = `${style}::${index}`;
      const current = prev[fishKey] ?? [];
      const next = current.includes(key)
        ? current.filter((k) => k !== key)
        : [...current, key];
      const updated = { ...prev, [fishKey]: next };
      try {
        window.localStorage.setItem(`mada.recipe.ticks.${fishKey}`, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return updated;
    });
  }

  function resetTicks(style: string) {
    setTicked((prev) => {
      const next = (prev[fishKey] ?? []).filter((k) => !k.startsWith(`${style}::`));
      const updated = { ...prev, [fishKey]: next };
      try {
        window.localStorage.setItem(`mada.recipe.ticks.${fishKey}`, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return updated;
    });
  }

  const speechSupported = isSpeechSupported();

  function toggleListening() {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = createRecognizer(voiceLang, {
      onResult: (transcript) => setQuery((current) => (current ? `${current} ${transcript}` : transcript)),
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recognizerRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function runSearch(searchQuery: string, species?: string) {
    setSearching(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(searchQuery ? { query: searchQuery } : { species }),
      });
      if (!res.ok) {
        setNotice("recipe request failed");
        return;
      }
      const json = (await res.json()) as { set?: RecipeSet; source?: "ai" | "fallback"; message?: string };
      if (!json.set || !json.source) {
        setNotice(json.message ?? (lang === "en" ? "No recipes were returned. Please try another search." : "لم يتم العثور على وصفات. حاول البحث مرة أخرى."));
        return;
      }
      setSet(json.set);
      setSource(json.source);
      setQuery(searchQuery);
    } catch {
      setNotice(lang === "en" ? "Could not reach the recipe service. Please try again." : "تعذر الاتصال بخدمة الوصفات. حاول مرة أخرى.");
    } finally {
      setSearching(false);
    }
  }

  const columns = useMemo(() => set.recipes, [set]);

  return (
    <div>
      <header className="mb-8">
        <p className="label-mono flex items-center gap-2 text-gulf/60">
          <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
          {t.recipes.kicker}
        </p>
        <h1 className="mt-3 font-display text-4xl text-gulf sm:text-5xl">
          {t.recipes.heading}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-gulf/75">
          {t.recipes.lede}
        </p>
        <p className="mt-3 max-w-2xl border-s-2 border-terracotta ps-3 text-sm text-gulf/70">
          {lang === "en"
            ? "Why this is here: not sure how to cook an unfamiliar Gulf catch from today's market? Pick any fish or type a dish below for step-by-step Emirati, Indian, and Continental recipes."
            : "لماذا هذا القسم؟ إذا وجدت نوع سمك جديد في السوق ولا تعرف طريقة تحضيره، اختر السمك أو ابحث عن وصفة لتحصل على خطوات الطهي الإماراتية والهندية والعالمية."}
        </p>
      </header>

      {/* Species chips — what the stalls are actually holding */}
      <div className="flex flex-wrap items-center gap-2 border-y border-line bg-paper px-4 py-3">
        <span className="label-mono text-gulf/50">{t.recipes.speciesLabel}</span>
        {SPECIES.map((species) => {
          const active = speciesKeyOf(query || set.fish_en) === species.key;
          return (
            <button
              key={species.key}
              type="button"
              onClick={() => void runSearch("", species.en)}
              aria-pressed={active}
              className={`chip ${active ? "chip-active" : ""}`}
            >
              {lang === "en" ? species.en : species.ar}
            </button>
          );
        })}
        {lots && lots.some((l) => l.is_vip) && (
          <span className="chip chip-terracotta ms-auto">{t.market.filters.vipCatch}</span>
        )}
      </div>

      {/* One-tap cooking preferences; the AI treats these as recipe constraints. */}
      <div className="mt-4 flex flex-wrap gap-2" aria-label={lang === "en" ? "Recipe preferences" : "تفضيلات الوصفات"}>
        {[
          { en: "Under 20 minutes", ar: "أقل من ٢٠ دقيقة", query: "quick meal under 20 minutes" },
          { en: "Grilled", ar: "مشوي", query: "grilled recipe" },
          { en: "Oven baked", ar: "مطهو بالفرن", query: "oven baked recipe" },
          { en: "Low spice", ar: "بهارات خفيفة", query: "mild spices, no chilli" },
          { en: "No dairy", ar: "بدون ألبان", query: "dairy-free recipe" },
          { en: "High protein", ar: "غني بالبروتين", query: "high-protein balanced meal" },
          { en: "Family size", ar: "للعائلة", query: "family meal for 6 people" },
          { en: "Budget friendly", ar: "اقتصادي", query: "budget-friendly ingredients" },
        ].map((option) => (
          <button
            key={option.query}
            type="button"
            disabled={searching}
            onClick={() => void runSearch([set.fish_en, option.query].join(" "))}
            className="chip"
          >
            {lang === "en" ? option.en : option.ar}
          </button>
        ))}
      </div>

      {/* Voice / text search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim().length >= 2) void runSearch(query.trim());
        }}
        className="card mt-6 px-6 py-5"
        noValidate
      >
        <label className="label" htmlFor="recipe-search">
          {t.recipes.searchLabel}
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="recipe-search"
            className="input flex-1"
            placeholder={t.recipes.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label={t.vendor.langLabel}
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value as (typeof VOICE_LANGS)[number])}
            className="input input-auto font-mono text-xs"
          >
            <option value="ar-AE">العربية (ar-AE)</option>
            <option value="ur-PK">اردو (ur-PK)</option>
            <option value="ml-IN">മലയാളം (ml-IN)</option>
            <option value="en">English</option>
          </select>
          <button
            type="button"
            onClick={toggleListening}
            aria-pressed={listening}
            disabled={!speechSupported}
            title={speechSupported ? t.recipes.speak : t.recipes.micUnsupported}
            className={`btn ${listening ? "btn-alert" : "btn-ghost"} ${!speechSupported ? "opacity-40" : ""}`}
          >
            <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-current" />
            {listening ? t.recipes.listening : t.recipes.speak}
          </button>
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="btn btn-primary"
          >
            {searching ? t.recipes.searching : t.recipes.search}
          </button>
        </div>
        {!speechSupported && (
          <p className="label-mono mt-2 text-gulf/50">{t.recipes.micUnsupported}</p>
        )}
        <p className="label-mono mt-3 flex items-center gap-2 text-gulf/60">
          <span
            aria-hidden
            className={`inline-block h-2 w-2 ${source === "ai" ? "bg-emerald" : "border border-line bg-transparent"}`}
          />
          {source === "ai" ? t.recipes.fromAi : t.recipes.curated}
        </p>
      </form>

      {/* Three cultural columns */}
      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {columns.map((recipe) => {
          const meta = styleMeta(recipe.style);
          const checked = ticked[fishKey] ?? [];
          return (
            <article key={recipe.style} className="recipe-column">
              <header className="recipe-column-head">
                <p className="label-mono text-limestone/70">{meta.mono}</p>
                <h3 className="mt-1 font-display text-xl text-limestone">
                  {lang === "en" ? meta.label_en : meta.label_ar}
                </h3>
              </header>
              <div className="px-5 py-5">
                <h4 className="font-display text-2xl leading-tight text-gulf">
                  {lang === "en" ? recipe.title_en : recipe.title_ar}
                </h4>
                <p dir="rtl" className="mt-1 font-arabic text-sm text-gulf/60">
                  {lang === "en" ? recipe.title_ar : recipe.title_en}
                </p>
                <p className="label-mono mt-3 flex gap-4 text-gulf/60" dir="ltr">
                  <span>
                    {recipe.duration_min} {t.recipes.duration.toUpperCase()}
                  </span>
                  <span>
                    ×{recipe.servings} {t.recipes.servings}
                  </span>
                </p>

                {/* Ingredient checklist */}
                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <p className="label-mono text-gulf/50">{t.recipes.ingredients}</p>
                    <button
                      type="button"
                      onClick={() => resetTicks(recipe.style)}
                      className="label-mono text-gulf/50 underline-offset-4 hover:text-terracotta hover:underline"
                    >
                      {t.recipes.checklistReset}
                    </button>
                  </div>
                  <ul className="check-list mt-2">
                    {(lang === "en" ? recipe.ingredients_en : recipe.ingredients_ar).map(
                      (ingredient, i) => {
                        const key = `${recipe.style}::${i}`;
                        const isChecked = checked.includes(key);
                        return (
                          <li key={i}>
                            <label className="check-item">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleTick(recipe.style, i)}
                              />
                              <span
                                dir={lang === "ar" ? "rtl" : undefined}
                                className={isChecked ? "checked" : undefined}
                              >
                                {ingredient}
                              </span>
                            </label>
                          </li>
                        );
                      },
                    )}
                  </ul>
                </div>

                {/* Method */}
                <div className="mt-5">
                  <p className="label-mono text-gulf/50">{t.recipes.steps}</p>
                  <ol className="method-list mt-2">
                    {(lang === "en" ? recipe.steps_en : recipe.steps_ar).map((step, i) => (
                      <li key={i}>
                        <span className="font-mono">{String(i + 1).padStart(2, "0")}</span>
                        <span dir={lang === "ar" ? "rtl" : undefined}>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {(lang === "en" ? recipe.tip_en : recipe.tip_ar) && (
                  <p className="mt-5 border-s-2 border-terracotta bg-paper px-3 py-2 text-xs leading-relaxed text-gulf/70">
                    <span className="label-mono text-terracotta">{t.recipes.tip}: </span>
                    {lang === "en" ? recipe.tip_en : recipe.tip_ar}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

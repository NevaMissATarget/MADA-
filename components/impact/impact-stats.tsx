"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ImpactSnapshot } from "@/lib/impact";
import type { RedCrescentLedgerEntry } from "@/types/database";

/**
 * /impact page client: header, stats grid and recent anonymized ledger
 * entries, streaming via Realtime when Supabase is connected. Buyer
 * identities never appear — only reference, stall/species from the auto
 * note, and the amount.
 */
export function ImpactPageClient({ initial }: { initial: ImpactSnapshot }) {
  const { t } = useLanguage();
  const [snapshot, setSnapshot] = useState(initial);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    const channel = supabase
      .channel("mada-impact-page")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "red_crescent_ledger" },
        (payload) => {
          const row = (payload.new ?? null) as RedCrescentLedgerEntry | null;
          if (!row || row.entry_type !== "donation") return;
          const amount = Number(row.amount_aed ?? 0);
          const auto = (row.notes ?? "").startsWith("Auto:");
          const penalty = (row.notes ?? "").includes("cancellation penalty");
          setSnapshot((current) => ({
            ...current,
            total_aed: Math.round((current.total_aed + amount) * 100) / 100,
            transactions: current.transactions + (auto ? 1 : 0),
            sales: current.sales + (auto && !penalty ? 1 : 0),
            penalties: current.penalties + (auto && penalty ? 1 : 0),
            recent: [
              {
                reference: row.reference,
                amount_aed: amount,
                species: row.species,
                notes: row.notes,
                occurred_at: row.occurred_at,
                is_penalty: penalty,
              },
              ...current.recent,
            ].slice(0, 8),
          }));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const stats = [
    { label: t.impact.totalRaised, value: `${snapshot.total_aed.toFixed(2)} AED`, accent: true },
    { label: t.impact.transactions, value: String(snapshot.transactions) },
    { label: t.impact.completedSales, value: `${snapshot.sales} × 0.50` },
    { label: t.impact.penaltiesCollected, value: `${snapshot.penalties} × 1.00` },
  ];

  return (
    <div>
      <header className="mb-10">
        <p className="label-mono flex items-center gap-2 text-gulf/60">
          <span className="inline-block h-2 w-2 bg-terracotta" aria-hidden />
          {t.impact.kicker}
        </p>
        <h1 className="mt-3 font-display text-4xl text-gulf sm:text-5xl">
          {t.impact.heading}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-gulf/75">
          {t.impact.lede}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card px-5 py-4">
            <p className="label-mono text-gulf/50">{stat.label}</p>
            <p
              dir="ltr"
              className={`mt-2 font-mono text-2xl ${stat.accent ? "text-terracotta" : "text-gulf"}`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <p className="label-mono mt-10 text-gulf/50">{t.impact.recent}</p>
      {snapshot.recent.length === 0 ? (
        <p className="mt-3 text-sm text-gulf/60">{t.impact.empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {snapshot.recent.map((entry) => (
            <li key={entry.reference} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
              <span
                className={`label-mono px-1.5 py-0.5 text-[10px] ${entry.is_penalty ? "bg-terracotta text-white" : "bg-emerald text-white"}`}
              >
                {entry.is_penalty ? t.impact.entryPenalty : t.impact.entrySale}
              </span>
              <span dir="ltr" className="font-mono text-xs text-gulf/60">
                {entry.reference}
              </span>
              <span className="text-sm text-gulf/80">
                {entry.species ?? "—"}
                {entry.notes ? ` · ${entry.notes.replace(/^Auto: /, "")}` : ""}
              </span>
              <span dir="ltr" className="font-mono text-sm text-gulf ms-auto">
                +{entry.amount_aed.toFixed(2)} AED
              </span>
              <span dir="ltr" className="label-mono text-gulf/40">
                {new Date(entry.occurred_at).toISOString().slice(0, 16).replace("T", " ")} UTC
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2">
        <p className="label-mono text-gulf/50">{t.impact.anonymized}</p>
        {snapshot.source === "fallback" && (
          <p className="label-mono text-gulf/50">{t.impact.demoNote}</p>
        )}
        {isSupabaseConfigured && (
          <p className="label-mono flex items-center gap-2 text-emerald">
            <span aria-hidden className="inline-block h-2 w-2 bg-emerald" />
            {t.impact.liveOn}
          </p>
        )}
      </div>
    </div>
  );
}

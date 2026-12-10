"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { RedCrescentLedgerEntry } from "@/types/database";

/**
 * Compact live counter for the home data strip: total AED raised for the
 * Emirates Red Crescent, streaming via Realtime when Supabase is connected.
 */
export function LiveCounter({
  initialTotal,
  source,
}: {
  initialTotal: number;
  source: "supabase" | "fallback";
}) {
  const { t, lang } = useLanguage();
  const [total, setTotal] = useState(initialTotal);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    const channel = supabase
      .channel("mada-impact-counter")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "red_crescent_ledger" },
        (payload) => {
          const row = (payload.new ?? null) as RedCrescentLedgerEntry | null;
          if (row?.entry_type === "donation") {
            setTotal((current) => Math.round((current + Number(row.amount_aed ?? 0)) * 100) / 100);
          }
        },
      )
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Link href="/impact" className="group block">
      <p className="label-mono flex items-center gap-2 text-gulf/50">
        <span
          aria-hidden
          className={`inline-block h-2 w-2 ${isSupabaseConfigured && live ? "bg-emerald" : "border border-line bg-transparent"}`}
        />
        {t.impact.kicker}
      </p>
      <p dir="ltr" className="mt-1 font-mono text-sm text-gulf group-hover:text-terracotta">
        {total.toFixed(2)} AED →
      </p>
      <p className="label-mono mt-0.5 text-gulf/40">
        {source === "supabase" && isSupabaseConfigured ? t.impact.liveOn : t.impact.demoNote}
      </p>
      <span className="sr-only">{lang === "en" ? "Impact ledger" : "سجل الأثر"}</span>
    </Link>
  );
}

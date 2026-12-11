import "server-only";

import type { RedCrescentLedgerEntry } from "@/types/database";
import { createClient } from "@/lib/supabase/server";

/**
 * Emirates Red Crescent impact snapshot for /impact and the live counter
 * widget. Totals aggregate every donation entry in the public ledger;
 * the sale/penalty split parses the "Auto:" notes written by
 * lib/redcrescent.ts (+0.50 per completed sale, +1.00 per penalty).
 */

export interface ImpactSnapshot {
  total_aed: number;
  transactions: number;
  sales: number;
  penalties: number;
  recent: Array<{
    reference: string;
    amount_aed: number;
    species: string | null;
    notes: string | null;
    occurred_at: string;
    is_penalty: boolean;
  }>;
  source: "supabase" | "fallback";
}

const isPenaltyNote = (notes: string | null) =>
  (notes ?? "").includes("cancellation penalty");

const isAutoNote = (notes: string | null) => (notes ?? "").startsWith("Auto:");

export async function getImpactSnapshot(): Promise<ImpactSnapshot> {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("red_crescent_ledger")
        .select("reference, amount_aed, species, notes, occurred_at")
        .eq("entry_type", "donation")
        .order("occurred_at", { ascending: false });

      if (error) {
        console.error("[impact] Supabase ledger query failed:", error.message);
      }

      if (!error && data) {
        const rows = data as Array<
          Pick<RedCrescentLedgerEntry, "reference" | "amount_aed" | "species" | "notes" | "occurred_at">
        >;
        let total = 0;
        let transactions = 0;
        let sales = 0;
        let penalties = 0;
        for (const row of rows) {
          const amount = Number(row.amount_aed ?? 0);
          total += amount;
          if (isAutoNote(row.notes)) {
            transactions += 1;
            if (isPenaltyNote(row.notes)) penalties += 1;
            else sales += 1;
          }
        }
        return {
          total_aed: Math.round(total * 100) / 100,
          transactions,
          sales,
          penalties,
          recent: rows.slice(0, 8).map((row) => ({
            reference: row.reference,
            amount_aed: Number(row.amount_aed ?? 0),
            species: row.species,
            notes: row.notes,
            occurred_at: row.occurred_at,
            is_penalty: isPenaltyNote(row.notes),
          })),
          source: "supabase",
        };
      }
    } catch (err) {
      // fall through to the empty preview snapshot
      console.error("[impact] Supabase ledger request threw:", err);
    }
  }
  return {
    total_aed: 0,
    transactions: 0,
    sales: 0,
    penalties: 0,
    recent: [],
    source: "fallback",
  };
}

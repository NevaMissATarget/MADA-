import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { RedCrescentLedgerEntry } from "@/types/database";
import type { Database } from "@/types/database";
import { SALE_DONATION_AED, PENALTY_DONATION_AED, type EscrowKind } from "@/lib/escrow";

/**
 * Automatic Emirates Red Crescent micro-donations — written to
 * public.red_crescent_ledger on every transaction state change:
 *   +0.50 AED per completed fish sale
 *   +1.00 AED per collected VIP cancellation penalty
 *
 * Rows are system-generated (donor_id null, "RC-AUTO-" reference); the
 * ledger's RLS allows authenticated inserts of donorless rows. A failure to
 * log a donation must never fail the underlying transaction, so callers use
 * `safeInsertAutoDonation` on the happy path.
 */

function autoReference(): string {
  const rand = Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, "0");
  return `RC-AUTO-${new Date().toISOString().slice(0, 10)}-${rand}`;
}

export interface AutoDonationInput {
  kind: EscrowKind;
  stallCode?: string;
  species?: string;
  reservationRef?: string;
}

export function donationAmountFor(kind: EscrowKind): number {
  return kind === "sale" ? SALE_DONATION_AED : PENALTY_DONATION_AED;
}

export function donationNotesFor({
  kind,
  stallCode,
  species,
  reservationRef,
}: AutoDonationInput): string {
  if (kind === "sale") {
    return `Auto: +${SALE_DONATION_AED.toFixed(2)} AED from completed fish sale${
      stallCode ? ` (${stallCode})` : ""
    }${species ? ` · ${species}` : ""}`;
  }
  return `Auto: +${PENALTY_DONATION_AED.toFixed(2)} AED from collected VIP cancellation penalty${
    reservationRef ? ` (${reservationRef})` : ""
  }`;
}

/** Inserts the auto-donation ledger row; returns the created entry. */
export async function insertAutoDonation(
  supabase: SupabaseClient<Database>,
  input: AutoDonationInput,
): Promise<RedCrescentLedgerEntry> {
  const { data, error } = await supabase
    .from("red_crescent_ledger")
    .insert({
      entry_type: "donation",
      donor_id: null,
      beneficiary: "Emirates Red Crescent — Al Mirfa community fund",
      amount_aed: donationAmountFor(input.kind),
      weight_kg: null,
      species: input.species ?? null,
      reference: autoReference(),
      occurred_at: new Date().toISOString(),
      notes: donationNotesFor(input),
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as RedCrescentLedgerEntry;
}

/** Same, but swallows failures so donations never block the transaction. */
export async function safeInsertAutoDonation(
  supabase: SupabaseClient<Database>,
  input: AutoDonationInput,
): Promise<RedCrescentLedgerEntry | null> {
  try {
    return await insertAutoDonation(supabase, input);
  } catch {
    return null;
  }
}

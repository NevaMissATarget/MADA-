import { z } from "zod";

/**
 * Escrow rules for VIP catch lots — shared by the reserve route, the buyer
 * UI and the vendor console so every surface quotes the same numbers.
 *
 * Policy: a reserved lot must be picked up within PICKUP_WINDOW_MINUTES.
 * A late cancellation or a no-show charges PENALTY_RATE of the total fish
 * price; the collected penalty is credited to the fisherman's payout balance.
 * The Emirates Red Crescent receives +SALE_DONATION_AED per completed sale
 * and +PENALTY_DONATION_AED per collected penalty (written automatically to
 * public.red_crescent_ledger).
 */

export const PICKUP_WINDOW_MINUTES = 30;
export const PENALTY_RATE = 0.5;
export const SALE_DONATION_AED = 0.5;
export const PENALTY_DONATION_AED = 1;

export type EscrowKind = "sale" | "penalty";

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Escrow total for a lot: quantity × price per kg, 2 decimals. */
export function escrowTotal(quantityKg: number, pricePerKgAed: number): number {
  return round2(quantityKg * pricePerKgAed);
}

/** 50% cancellation penalty — charged on late cancel / no-show. */
export function escrowPenalty(totalPriceAed: number): number {
  return round2(totalPriceAed * PENALTY_RATE);
}

/** Pickup deadline for a reservation made at `from` (default: now). */
export function pickupDeadline(from: Date = new Date()): Date {
  return new Date(from.getTime() + PICKUP_WINDOW_MINUTES * 60_000);
}

/** Human-readable escrow reference, e.g. "VLR-7F3A2C". */
export function escrowReference(): string {
  const hex = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .toUpperCase()
    .padStart(6, "0");
  return `VLR-${hex}`;
}

/* ── Route contracts ─────────────────────────────────────────────────────── */

export const ReserveSchema = z.object({
  catch_id: z.string().uuid("invalid catch id"),
  buyer_name: z.string().trim().min(2, "buyer name too short").max(80),
  buyer_phone: z
    .string()
    .trim()
    .min(7)
    .max(24)
    .regex(/^[+\d][\d\s-]{6,23}$/, "phone must be digits with optional + and spaces"),
});

export const LifecycleSchema = z.object({
  action: z.enum(["complete", "cancel", "no_show"]),
  reference: z.string().trim().min(4).max(16),
});

export const AlertSchema = z.object({
  stall_id: z.string().uuid("invalid stall id"),
  species_en: z.string().trim().min(1).max(80),
  species_ar: z.string().trim().min(1).max(80),
  price_aed: z.number().nonnegative().max(10_000),
  contacts: z
    .array(z.string().trim().min(5).max(40))
    .min(1, "no VIP contacts saved")
    .max(20, "too many contacts"),
});

export const RecipeRequestSchema = z.object({
  species: z.string().trim().min(1).max(60).optional(),
  query: z.string().trim().min(2).max(200).optional(),
  lang: z.enum(["en", "ar"]).default("en"),
});

/** wa.me deep link for a logged notification (digits only). */
export function whatsappLink(contact: string, message: string): string {
  const digits = contact.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

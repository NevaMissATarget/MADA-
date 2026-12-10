import { NextResponse } from "next/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { tryAdminClient } from "@/lib/supabase/admin";
import {
  LifecycleSchema,
  ReserveSchema,
  escrowPenalty,
  escrowReference,
  escrowTotal,
  pickupDeadline,
} from "@/lib/escrow";
import { safeInsertAutoDonation } from "@/lib/redcrescent";
import type { Database } from "@/types/database";
import type { Catch, Stall, VipLotReservation } from "@/types/database";

/**
 * VIP lot escrow — protected server-side route.
 *
 * POST  reserve a VIP catch lot: atomically flips the catch
 *       available → reserved, books a 30-minute pickup window and records
 *       the escrowed total (kg × AED/kg).
 * PATCH escrow lifecycle:
 *       complete   → lot picked up; fisherman paid the full total; catch sold;
 *                    +0.50 AED auto-donation to the Emirates Red Crescent.
 *       cancel     → inside the window: released, no penalty. After the
 *                    deadline: late cancel → 50% penalty charged.
 *       no_show    → 50% of the total charged and credited to the fisherman's
 *                    payout balance; +1.00 AED auto-donation; lot re-listed.
 *
 * Auth: required whenever Supabase is configured (buyers reserve under their
 * account, vendors settle escrow). Without Supabase the route runs in demo
 * mode and returns the same computed payload with source "fallback" so the
 * UI stays fully demonstrable — persistence is then client-side.
 */

export const runtime = "nodejs";

const configured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function simulatedReservation(input: {
  catch_id: string;
  buyer_name: string;
  buyer_phone: string;
  total: number;
}): VipLotReservation {
  const now = new Date();
  return {
    id: `demo-${now.getTime()}`,
    reference: escrowReference(),
    catch_id: input.catch_id,
    stall_id: "demo-stall",
    buyer_id: null,
    buyer_name: input.buyer_name,
    buyer_phone: input.buyer_phone,
    total_price_aed: input.total,
    penalty_aed: 0,
    pickup_deadline: pickupDeadline(now).toISOString(),
    status: "reserved",
    notes: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
}

/** System effects (catch flips) need the service-role client. */
async function flipCatch(
  admin: SupabaseClient<Database> | null,
  caller: SupabaseClient<Database>,
  catchId: string,
  status: "available" | "reserved" | "sold",
  requirePrev?: "available",
): Promise<boolean> {
  const client = admin ?? caller;
  let query = client.from("catches").update({ status });
  if (requirePrev) query = query.eq("status", requirePrev);
  const { error } = await query.eq("id", catchId);
  return !error;
}

/* ── POST — reserve a VIP lot ──────────────────────────────────────────────── */

export async function POST(request: Request) {
  let body: z.infer<typeof ReserveSchema>;
  try {
    body = ReserveSchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((i) => i.message).join(", ")
        : "invalid JSON body";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }

  const { getActiveUser } = await import("@/lib/auth-session");
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return NextResponse.json(
      { error: "unauthenticated", message: "Sign in with Email OTP or Google to reserve a VIP lot." },
      { status: 401 },
    );
  }
  if (!configured() || activeUser.authMethod !== "supabase") {
    return NextResponse.json({
      reservation: simulatedReservation({
        catch_id: body.catch_id,
        buyer_name: body.buyer_name,
        buyer_phone: body.buyer_phone,
        total: 0,
      }),
      source: "fallback",
    });
  }

  const { supabase, user } = await requireUser();
  if (!user) {
    return NextResponse.json(
      { error: "unauthenticated", message: "Sign in to reserve a VIP lot." },
      { status: 401 },
    );
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        error: "service_unavailable",
        message: "SUPABASE_SERVICE_ROLE_KEY missing — escrow flips need it server-side.",
      },
      { status: 503 },
    );
  }

  const { data: catchRow } = await supabase
    .from("catches")
    .select("*")
    .eq("id", body.catch_id)
    .single();
  const lot = catchRow as Catch | null;

  if (!lot) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (!lot.is_vip) {
    return NextResponse.json(
      { error: "not_vip", message: "Only VIP lots are escrow-reserved." },
      { status: 422 },
    );
  }
  if (lot.status !== "available") {
    return NextResponse.json(
      { error: "unavailable", message: "This lot is no longer available." },
      { status: 409 },
    );
  }

  // Atomic flip available → reserved (buyers cannot update catches directly;
  // this protected route is the only writer and re-checks the status).
  const { error: flipError } = await admin
    .from("catches")
    .update({ status: "reserved" })
    .eq("id", body.catch_id)
    .eq("status", "available");
  if (flipError) {
    return NextResponse.json(
      { error: "unavailable", message: "This lot was just reserved." },
      { status: 409 },
    );
  }

  const total = escrowTotal(lot.quantity_kg, lot.price_per_kg_aed);
  const deadline = pickupDeadline();

  // Two attempts in the unlikely event of a reference collision.
  let reservation: VipLotReservation | null = null;
  let insertError: string | null = null;
  for (let attempt = 0; attempt < 2 && !reservation; attempt++) {
    const { data, error } = await supabase
      .from("vip_lot_reservations")
      .insert({
        reference: escrowReference(),
        catch_id: lot.id,
        stall_id: lot.stall_id,
        buyer_id: user.id,
        buyer_name: body.buyer_name,
        buyer_phone: body.buyer_phone,
        total_price_aed: total,
        penalty_aed: 0,
        pickup_deadline: deadline.toISOString(),
        status: "reserved",
      })
      .select()
      .single();
    if (error) {
      insertError = error.message;
      if (!error.message.includes("duplicate key")) break;
    } else {
      reservation = data as VipLotReservation;
    }
  }

  if (!reservation) {
    // Roll the flip back so the lot stays tradeable.
    await admin.from("catches").update({ status: "available" }).eq("id", body.catch_id);
    return NextResponse.json(
      { error: "insert_failed", message: insertError ?? "could not book escrow" },
      { status: 500 },
    );
  }

  return NextResponse.json({
    reservation,
    lot: { ...lot, status: "reserved" },
    source: "supabase",
  });
}

/* ── PATCH — escrow lifecycle ──────────────────────────────────────────────── */

export async function PATCH(request: Request) {
  let body: z.infer<typeof LifecycleSchema>;
  try {
    body = LifecycleSchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((i) => i.message).join(", ")
        : "invalid JSON body";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }

  const { getActiveUser: getPatchUser } = await import("@/lib/auth-session");
  const patchUser = await getPatchUser();
  if (!patchUser) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  if (!configured() || patchUser.authMethod !== "supabase") {
    // Demo mode: echo the state machine so the client applies it locally.
    return NextResponse.json({
      action: body.action,
      reference: body.reference,
      source: "fallback",
    });
  }

  const { supabase, user } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  const admin = tryAdminClient();

  const { data: resRow } = await supabase
    .from("vip_lot_reservations")
    .select("*")
    .eq("reference", body.reference)
    .single();
  const reservation = resRow as VipLotReservation | null;

  if (!reservation) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const { data: stallRow } = await supabase
    .from("stalls")
    .select("*")
    .eq("id", reservation.stall_id)
    .single();
  const stall = stallRow as Stall | null;
  const isVendor = stall?.vendor_id === user.id;
  const isBuyer = reservation.buyer_id === user.id;

  if (body.action === "cancel" && !isBuyer && !isVendor) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (body.action !== "cancel" && !isVendor) {
    return NextResponse.json(
      { error: "forbidden", message: "Only the stall vendor can settle escrow." },
      { status: 403 },
    );
  }
  if (reservation.status !== "reserved") {
    return NextResponse.json(
      { error: "settled", message: "This escrow is already settled." },
      { status: 409 },
    );
  }

  const late = Date.now() > new Date(reservation.pickup_deadline).getTime();
  const penalty = escrowPenalty(reservation.total_price_aed);

  let status: VipLotReservation["status"];
  let chargedPenalty = 0;
  let catchStatus: "sold" | "available";
  let donationKind: "sale" | "penalty" | null = null;

  if (body.action === "complete") {
    status = "completed";
    catchStatus = "sold";
    donationKind = "sale";
  } else if (body.action === "no_show" || (body.action === "cancel" && late)) {
    // No-show or late cancel: 50% penalty credited to the fisherman.
    status = "no_show_penalty";
    chargedPenalty = penalty;
    catchStatus = "available";
    donationKind = "penalty";
  } else {
    status = "cancelled";
    catchStatus = "available";
  }

  const { data: updated, error: updateError } = await supabase
    .from("vip_lot_reservations")
    .update({ status, penalty_aed: chargedPenalty })
    .eq("id", reservation.id)
    .select()
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: "update_failed", message: updateError?.message ?? "update failed" },
      { status: 500 },
    );
  }

  // Release / sell the underlying lot (admin first; RLS covers vendors).
  const flipOk = await flipCatch(admin, supabase, reservation.catch_id, catchStatus);

  // Auto-donation to the Emirates Red Crescent (never blocks the transaction).
  let donation: { amount_aed: number; reference: string } | null = null;
  if (donationKind) {
    const row = await safeInsertAutoDonation(supabase, {
      kind: donationKind,
      stallCode: stall?.code,
      reservationRef: reservation.reference,
    });
    donation = row
      ? { amount_aed: row.amount_aed ?? 0, reference: row.reference }
      : null;
  }

  return NextResponse.json({
    reservation: updated as VipLotReservation,
    charged_penalty_aed: chargedPenalty,
    donation,
    late,
    flip_ok: flipOk,
    source: "supabase",
  });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeInsertAutoDonation } from "@/lib/redcrescent";
import type { Catch, Stall } from "@/types/database";

/**
 * Completed fish sale — protected server-side route used by the vendor
 * console's "Mark sold" action. Flips the catch to sold and automatically
 * logs the +0.50 AED Emirates Red Crescent donation that belongs to every
 * completed fish sale. RLS keeps the flip vendor-owned; the donation row is
 * donorless (system-generated) which the ledger insert policy allows.
 */

export const runtime = "nodejs";

const configured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

const CompleteSchema = z.object({
  catch_id: z.string().uuid("invalid catch id"),
});

export async function POST(request: Request) {
  let body: z.infer<typeof CompleteSchema>;
  try {
    body = CompleteSchema.parse(await request.json());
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
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  if (activeUser.role !== "vendor" && activeUser.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!configured() || activeUser.authMethod !== "supabase") {
    return NextResponse.json({ source: "fallback" });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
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

  const { data: stallRow } = await supabase
    .from("stalls")
    .select("*")
    .eq("id", lot.stall_id)
    .single();
  const stall = stallRow as Stall | null;

  if (stall?.vendor_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { error } = await supabase
    .from("catches")
    .update({ status: "sold" })
    .eq("id", lot.id);

  if (error) {
    return NextResponse.json(
      { error: "update_failed", message: error.message },
      { status: 500 },
    );
  }

  const donation = await safeInsertAutoDonation(supabase, {
    kind: "sale",
    stallCode: stall?.code,
    species: lot.species_en,
  });

  return NextResponse.json({
    sold: true,
    donation: donation
      ? { amount_aed: donation.amount_aed ?? 0, reference: donation.reference }
      : null,
    source: "supabase",
  });
}

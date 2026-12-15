import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const ConfirmSchema = z.object({ id: z.string().uuid() }).strict();

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (!user || user.role !== "vendor" || user.authMethod !== "supabase") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof ConfirmSchema>;
  try {
    body = ConfirmSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const admin = tryAdminClient();
  if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });

  const { data: current, error: lookupError } = await admin
    .from("stalls")
    .select("id,hours_en,hours_ar")
    .eq("id", body.id)
    .eq("vendor_id", user.id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({ error: "hours_confirmation_failed" }, { status: 500 });
  }
  if (!current) return NextResponse.json({ error: "stall_not_found" }, { status: 404 });
  if (!current.hours_en?.trim() || !current.hours_ar?.trim()) {
    return NextResponse.json({ error: "hours_required", message: "Save opening hours in both languages first." }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("stalls")
    .update({ hours_confirmed_at: now, hours_confirmed_by: user.id })
    .eq("id", body.id)
    .eq("vendor_id", user.id)
    .eq("hours_en", current.hours_en)
    .eq("hours_ar", current.hours_ar)
    .select("id,hours_en,hours_ar,hours_confirmed_at")
    .single();

  if (error) {
    return NextResponse.json({
      error: "confirmation_migration_required",
      message: "Apply migration-006-vendor-approval-photos.sql before confirming hours.",
    }, { status: 503 });
  }
  return NextResponse.json({ ok: true, stall: data });
}

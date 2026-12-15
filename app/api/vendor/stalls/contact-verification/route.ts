import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const RequestSchema = z.object({ id: z.string().uuid() }).strict();

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (!user || user.role !== "vendor" || user.authMethod !== "supabase") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }

  const { data: stall, error: lookupError } = await admin
    .from("stalls")
    .select("id,phone,contact_verification_status")
    .eq("id", body.id)
    .eq("vendor_id", user.id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({
      error: "verification_migration_required",
      message: "Apply migration-006-vendor-approval-photos.sql before requesting verification.",
    }, { status: 503 });
  }
  if (!stall) return NextResponse.json({ error: "stall_not_found" }, { status: 404 });
  if (!stall.phone?.trim()) {
    return NextResponse.json({ error: "phone_required", message: "Save a phone or WhatsApp number first." }, { status: 400 });
  }
  if (stall.contact_verification_status === "pending") {
    return NextResponse.json({ error: "already_pending" }, { status: 409 });
  }
  if (stall.contact_verification_status === "approved") {
    return NextResponse.json({ error: "already_approved" }, { status: 409 });
  }

  const { data, error } = await admin
    .from("stalls")
    .update({
      contact_verification_status: "pending",
      contact_verification_requested_at: new Date().toISOString(),
      contact_verified_at: null,
      contact_review_note: null,
    })
    .eq("id", stall.id)
    .eq("vendor_id", user.id)
    .select("id,contact_verification_status,contact_verification_requested_at")
    .single();

  if (error) {
    return NextResponse.json({ error: "verification_request_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, stall: data });
}

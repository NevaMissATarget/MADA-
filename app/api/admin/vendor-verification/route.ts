import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const ReviewSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional(),
}).strict();

export async function GET() {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = tryAdminClient();
  if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });

  const { data, error } = await admin
    .from("stalls")
    .select("id,code,name_en,name_ar,zone,phone,contact_verification_status,contact_verification_requested_at")
    .eq("contact_verification_status", "pending")
    .order("contact_verification_requested_at", { ascending: true });

  if (error) {
    return NextResponse.json({
      error: "verification_migration_required",
      message: "Apply migration-006-vendor-approval-photos.sql to enable contact review.",
    }, { status: 503 });
  }
  return NextResponse.json({ requests: data ?? [] });
}

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof ReviewSchema>;
  try {
    body = ReviewSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const admin = tryAdminClient();
  if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });

  const { data: current, error: lookupError } = await admin
    .from("stalls")
    .select("id,phone,contact_verification_status")
    .eq("id", body.id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({ error: "verification_migration_required" }, { status: 503 });
  }
  if (!current || current.contact_verification_status !== "pending") {
    return NextResponse.json({ error: "request_not_pending" }, { status: 409 });
  }
  if (body.decision === "approve" && !current.phone?.trim()) {
    return NextResponse.json({ error: "phone_required" }, { status: 400 });
  }

  const approved = body.decision === "approve";
  const { data, error } = await admin
    .from("stalls")
    .update({
      contact_verification_status: approved ? "approved" : "rejected",
      contact_verified_at: approved ? new Date().toISOString() : null,
      contact_review_note: body.note || null,
    })
    .eq("id", body.id)
    .eq("contact_verification_status", "pending")
    .select("id,code,name_en,phone,contact_verification_status,contact_verified_at,contact_review_note")
    .maybeSingle();

  if (error) return NextResponse.json({ error: "review_failed" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "request_not_pending" }, { status: 409 });
  return NextResponse.json({ ok: true, stall: data });
}

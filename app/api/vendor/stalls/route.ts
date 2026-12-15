import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";
import { isGoogleMapsUrl } from "@/lib/market-shared";
import type { Stall } from "@/types/database";

export const runtime = "nodejs";

const CreateStallSchema = z.object({
  code: z.string().trim().min(2).max(16),
  name_en: z.string().trim().min(2).max(120),
  name_ar: z.string().trim().min(1).max(120),
  zone: z.string().trim().min(1).max(16).default("A1"),
  latitude: z.number().min(23).max(26).default(24.1014),
  longitude: z.number().min(52).max(55).default(53.4856),
  phone: z.string().trim().max(32).optional(),
  maps_url: z.string().trim().max(2048).refine(isGoogleMapsUrl, "A valid Google Maps URL is required").nullable().optional(),
  hours_en: z.string().trim().max(80).optional(),
  hours_ar: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (!user || (user.role !== "vendor" && user.role !== "super_admin")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof CreateStallSchema>;
  try {
    body = CreateStallSchema.parse(await request.json());
  } catch (err) {
    const msg =
      err instanceof z.ZodError
        ? err.issues.map((i) => i.message).join(", ")
        : "Invalid payload";
    return NextResponse.json({ error: "bad_request", message: msg }, { status: 400 });
  }

  const { data, error } = await admin
    .from("stalls")
    .insert({
      code: body.code.toUpperCase(),
      name_en: body.name_en,
      name_ar: body.name_ar,
      zone: body.zone.toUpperCase(),
      vendor_id: user.role === "vendor" ? user.id : null,
      latitude: body.latitude,
      longitude: body.longitude,
      status: "open",
      phone: body.phone || null,
      maps_url: body.maps_url || null,
      hours_en: body.hours_en || "06:00–14:00 · Sat–Thu",
      hours_ar: body.hours_ar || "06:00–14:00 · السبت–الخميس",
      vip_alert_active: false,
    })
    .select("id,code,name_en,name_ar,zone,vendor_id,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_contacts,vip_alert_active,vip_alert_at,services,created_at,updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: "db_error", message: error.message }, { status: 400 });
  }
  return NextResponse.json({ stall: data });
}


const UpdateVendorStallSchema = z.object({
  id: z.string().uuid(),
  name_en: z.string().trim().min(2).max(120).optional(),
  name_ar: z.string().trim().min(1).max(120).optional(),
  hours_en: z.string().trim().max(80).optional(),
  hours_ar: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  maps_url: z.string().trim().max(2048)
    .refine(isGoogleMapsUrl, "A valid Google Maps URL is required").nullable().optional(),
  status: z.enum(["open", "closed"]).optional(),
  vip_alert_active: z.boolean().optional(),
  vip_alert_at: z.string().datetime().nullable().optional(),
}).strict().refine((value) => Object.keys(value).some((key) => key !== "id"),
  "At least one stall update must be provided");

export async function PATCH(request: Request) {
  const user = await getActiveUser();
  if (!user || user.role !== "vendor") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof UpdateVendorStallSchema>;
  try {
    body = UpdateVendorStallSchema.parse(await request.json());
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? err.issues.map((issue) => issue.message).join(", ")
        : "Invalid payload";
    return NextResponse.json(
      { error: "bad_request", message },
      { status: 400 },
    );
  }

  const { id, ...updates } = body;
  const { data: existing, error: existingError } = await admin
    .from("stalls")
    .select("id,phone,hours_en,hours_ar")
    .eq("id", id)
    .eq("vendor_id", user.id)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json({ error: "stall_lookup_failed" }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "stall_not_found" }, { status: 404 });
  }

  // Detect whether migration 006 is installed. Until it is, keep profile
  // edits working against the legacy columns and simply omit verification
  // metadata that does not yet exist.
  const { error: verificationColumnsError } = await admin
    .from("stalls")
    .select("contact_verification_status")
    .eq("id", id)
    .maybeSingle();
  const hasVerificationColumns = !verificationColumnsError;

  const phoneChanged = Object.prototype.hasOwnProperty.call(updates, "phone") &&
    (updates.phone ?? null) !== (existing.phone ?? null);
  const hoursChanged =
    (updates.hours_en !== undefined && updates.hours_en !== existing.hours_en) ||
    (updates.hours_ar !== undefined && updates.hours_ar !== existing.hours_ar);

  const payload: Partial<Stall> = { ...updates };
  if (hasVerificationColumns && phoneChanged) {
    Object.assign(payload, {
      contact_verification_status: "unsubmitted",
      contact_verification_requested_at: null,
      contact_verified_at: null,
      contact_review_note: null,
    });
  }
  if (hasVerificationColumns && hoursChanged) {
    Object.assign(payload, {
      hours_confirmed_at: null,
      hours_confirmed_by: null,
    });
  }

  const { data, error } = await admin
    .from("stalls")
    .update(payload)
    .eq("id", id)
    .eq("vendor_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "stall_update_failed" },
      { status: 500 },
    );
  }
  if (!data) {
    // Same response for a missing stall and a stall owned by somebody else.
    return NextResponse.json({ error: "stall_not_found" }, { status: 404 });
  }

  return NextResponse.json({ stall: data });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";
import { isGoogleMapsUrl } from "@/lib/market-shared";

export const runtime = "nodejs";

const STALL_RESPONSE_COLUMNS = "id,code,name_en,name_ar,zone,vendor_id,latitude,longitude,maps_url,status,quota_kg_daily,phone,hours_en,hours_ar,vip_alert_active,vip_alert_at,services,created_at,updated_at";

const ServiceSchema = z.object({
  id: z.string().min(1).max(64),
  name_en: z.string().trim().min(1).max(80),
  name_ar: z.string().trim().max(80).default(""),
  price_aed: z.number().min(0).max(5000),
  unit: z.enum(["per_kg", "flat"]),
});

const CreateStallSchema = z.object({
  code: z.string().trim().min(2).max(16),
  name_en: z.string().trim().min(2).max(120),
  name_ar: z.string().trim().min(2).max(120),
  zone: z.string().trim().min(1).max(16),
  latitude: z.number().min(23).max(26).default(24.1014),
  longitude: z.number().min(52).max(55).default(53.4856),
  phone: z.string().trim().max(32).optional(),
  maps_url: z.string().trim().max(2048).refine(isGoogleMapsUrl, "A valid Google Maps URL is required").nullable().optional(),
  hours_en: z.string().trim().max(80).optional(),
  hours_ar: z.string().trim().max(80).optional(),
  vip_alert_at: z.string().nullable().optional(),
  services: z.array(ServiceSchema).max(20).optional(),
});

const PatchStallSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "closed", "auction"]).optional(),
  vip_alert_active: z.boolean().optional(),
  name_en: z.string().trim().min(2).max(120).optional(),
  name_ar: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(32).optional(),
  maps_url: z.string().trim().max(2048).refine(isGoogleMapsUrl, "A valid Google Maps URL is required").nullable().optional(),
  hours_en: z.string().trim().max(80).optional(),
  hours_ar: z.string().trim().max(80).optional(),
  vip_contacts: z.string().trim().max(500).nullable().optional(),
  services: z.array(ServiceSchema).max(20).optional(),
});

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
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
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("stalls")
    .insert({
      code: body.code.toUpperCase(),
      name_en: body.name_en,
      name_ar: body.name_ar,
      zone: body.zone.toUpperCase(),
      latitude: body.latitude,
      longitude: body.longitude,
      status: "open",
      phone: body.phone ?? null,
      maps_url: body.maps_url ?? null,
      hours_en: body.hours_en ?? "06:00–14:00 · Daily",
      hours_ar: body.hours_ar ?? "06:00–14:00 · يوميًا",
      services: body.services ?? [],
    })
    .select(STALL_RESPONSE_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, stall: data });
}

export async function PATCH(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof PatchStallSchema>;
  try {
    body = PatchStallSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { id, ...updates } = body;
  const payload = {
    ...updates,
    ...(typeof updates.vip_alert_active === "boolean"
      ? {
          vip_alert_at: updates.vip_alert_active
            ? new Date().toISOString()
            : null,
        }
      : {}),
  };

  const { data, error } = await admin
    .from("stalls")
    .update(payload)
    .eq("id", id)
    .select(STALL_RESPONSE_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, stall: data });
}

export async function DELETE(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "missing_id" }, { status: 400 });
  }

  const { error } = await admin.from("stalls").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}

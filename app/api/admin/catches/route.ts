import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const CreateCatchSchema = z.object({
  stall_id: z.string().uuid(),
  species_en: z.string().trim().min(1).max(80),
  species_ar: z.string().trim().min(1).max(80),
  quantity_kg: z.number().positive().max(10000),
  price_per_kg_aed: z.number().positive().max(5000),
  grade: z.enum(["A", "B"]).default("A"),
  auction_slot: z.string().trim().max(40).default("morning catch"),
  notes_en: z.string().trim().max(240).optional(),
  notes_ar: z.string().trim().max(240).optional(),
  is_vip: z.boolean().default(false),
});

const PatchCatchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["available", "reserved", "sold"]).optional(),
  quantity_kg: z.number().positive().optional(),
  price_per_kg_aed: z.number().positive().optional(),
  is_vip: z.boolean().optional(),
});

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof CreateCatchSchema>;
  try {
    body = CreateCatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("catches")
    .insert({
      stall_id: body.stall_id,
      species_en: body.species_en,
      species_ar: body.species_ar,
      quantity_kg: body.quantity_kg,
      price_per_kg_aed: body.price_per_kg_aed,
      grade: body.grade,
      caught_on: new Date().toISOString().slice(0, 10),
      auction_slot: body.auction_slot,
      notes_en: body.notes_en ?? null,
      notes_ar: body.notes_ar ?? null,
      is_vip: body.is_vip,
      status: "available",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, catchRow: data });
}

export async function PATCH(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof PatchCatchSchema>;
  try {
    body = PatchCatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const { id, ...updates } = body;
  const { data, error } = await admin
    .from("catches")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, catchRow: data });
}

export async function DELETE(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = createAdminClient();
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

  const { error } = await admin.from("catches").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "db_error", message: error.message },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}

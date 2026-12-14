import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AlertSchema, whatsappLink, PICKUP_WINDOW_MINUTES } from "@/lib/escrow";
import type { Stall, VipNotification } from "@/types/database";

/**
 * VIP smart-routing alert — fires when a vendor triggers "VIP Alert" in the
 * vendor hub. Logs one priority notification per saved VIP/restaurant contact
 * (public.vip_notifications) and returns ready-to-send wa.me deep links so
 * the dispatch is one tap per contact. Vendor ownership is enforced both by
 * explicit check and by the notifications insert RLS policy.
 */

export const runtime = "nodejs";

const configured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

function alertMessage(input: {
  stallName: string;
  stallCode: string;
  speciesEn: string;
  speciesAr: string;
  price: number;
  lang: "en" | "ar";
}): string {
  if (input.lang === "ar") {
    return `تنبيه VIP من ${input.stallName} (${input.stallCode}): وصل ${input.speciesAr} بسعر ${input.price.toFixed(
      2,
    )} درهم/كغ. نافذة الأولوية ${PICKUP_WINDOW_MINUTES} دقيقة — الحجز عبر BAHRI.AI.`;
  }
  return `VIP ALERT from ${input.stallName} (${input.stallCode}): ${input.speciesEn} just landed at ${input.price.toFixed(
    2,
  )} AED/kg. Priority window ${PICKUP_WINDOW_MINUTES} minutes — reserve via BAHRI.AI.`;
}

export async function POST(request: Request) {
  let body: z.infer<typeof AlertSchema> & { lang?: "en" | "ar" };
  try {
    const raw = (await request.json()) as Record<string, unknown>;
    body = { ...AlertSchema.parse(raw), lang: raw.lang === "ar" ? "ar" : "en" };
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((i) => i.message).join(", ")
        : "invalid JSON body";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }

  const message = alertMessage({
    stallName: "your stall",
    stallCode: "",
    speciesEn: body.species_en,
    speciesAr: body.species_ar,
    price: body.price_aed,
    lang: body.lang ?? "en",
  });

  const { getActiveUser } = await import("@/lib/auth-session");
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  if (activeUser.role !== "vendor" && activeUser.role !== "super_admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!configured() || activeUser.authMethod !== "supabase") {
    return NextResponse.json({
      notifications: body.contacts.map((contact, i) => ({
        id: `demo-${Date.now()}-${i}`,
        contact,
        channel: "whatsapp" as const,
        message,
        link: whatsappLink(contact, message),
      })),
      source: "fallback",
    });
  }

  const { supabase, user } = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  // Vendor must own the stall.
  const { data: stallRow } = await supabase
    .from("stalls")
    .select("*")
    .eq("id", body.stall_id)
    .single();
  const stall = stallRow as Stall | null;

  if (!stall) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (stall.vendor_id !== user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const fullMessage = alertMessage({
    stallName: stall.name_en,
    stallCode: stall.code,
    speciesEn: body.species_en,
    speciesAr: body.species_ar,
    price: body.price_aed,
    lang: body.lang ?? "en",
  });

  const rows = body.contacts.map((contact) => ({
    stall_id: stall.id,
    contact,
    channel: "whatsapp" as const,
    message: fullMessage,
  }));

  const { data, error } = await supabase
    .from("vip_notifications")
    .insert(rows)
    .select();

  if (error || !data) {
    return NextResponse.json(
      { error: "insert_failed", message: error?.message ?? "insert failed" },
      { status: 500 },
    );
  }

  const notifications = (data as VipNotification[]).map((n) => ({
    id: n.id,
    contact: n.contact,
    channel: n.channel,
    message: n.message,
    link: whatsappLink(n.contact, n.message),
  }));

  return NextResponse.json({ notifications, source: "supabase" });
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

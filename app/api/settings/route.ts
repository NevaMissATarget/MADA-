import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUser, SESSION_COOKIE, SESSION_COOKIE_OPTIONS, createSessionToken } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";
import { cookies } from "next/headers";

export const runtime = "nodejs";

const SettingsPatchSchema = z
  .object({
    full_name: z.string().trim().min(1).max(120).optional(),
    locale: z.enum(["en", "ar"]).optional(),
  })
  .strict()
  .refine(
    (value) => value.full_name !== undefined || value.locale !== undefined,
    "At least one setting must be provided",
  );

const VENDOR_STALL_COLUMNS =
  "id,code,name_en,name_ar,hours_en,hours_ar,phone,maps_url";

export async function GET() {
  const user = await getActiveUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json({
      profile: { full_name: user.fullName, locale: "en" },
      stall: null,
    });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("full_name,locale")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return NextResponse.json(
      { error: "settings_unavailable" },
      { status: 500 },
    );
  }

  let stall = null;
  if (user.role === "vendor") {
    const { data, error } = await admin
      .from("stalls")
      .select(VENDOR_STALL_COLUMNS)
      .eq("vendor_id", user.id)
      .order("code", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "vendor_settings_unavailable" },
        { status: 500 },
      );
    }
    stall = data;
  }

  return NextResponse.json({
    profile: {
      full_name: profile?.full_name ?? user.fullName,
      locale: profile?.locale === "ar" ? "ar" : "en",
    },
    stall,
  });
}

export async function PATCH(request: Request) {
  const user = await getActiveUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof SettingsPatchSchema>;
  try {
    body = SettingsPatchSchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((issue) => issue.message).join(", ")
        : "Invalid settings payload";
    return NextResponse.json(
      { error: "bad_request", message },
      { status: 400 },
    );
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "settings_unavailable" },
      { status: 503 },
    );
  }

  const updates: { full_name?: string; locale?: "en" | "ar" } = {};
  if (body.full_name !== undefined) updates.full_name = body.full_name;
  if (body.locale !== undefined) updates.locale = body.locale;

  const { data: profile, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("full_name,locale")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "settings_save_failed" },
      { status: 500 },
    );
  }

  // A signed local OTP session uses its own profile snapshot for the navbar.
  // Refresh that signed cookie when the editable display name changes.
  const response = NextResponse.json({
    ok: true,
    profile: {
      full_name: profile?.full_name ?? body.full_name ?? user.fullName,
      locale: profile?.locale === "ar" ? "ar" : body.locale ?? "en",
    },
  });

  if (body.full_name !== undefined) {
    const cookieStore = await cookies();
    if (cookieStore.get(SESSION_COOKIE)?.value) {
      response.cookies.set(
        SESSION_COOKIE,
        createSessionToken({
          ...user,
          fullName: body.full_name,
        }),
        SESSION_COOKIE_OPTIONS,
      );
    }
  }

  if (!profile) {
    // Never create a profile or alter roles from this endpoint.
    return NextResponse.json(
      { error: "profile_not_found" },
      { status: 404 },
    );
  }

  return response;
}

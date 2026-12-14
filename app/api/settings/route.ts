import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import {
  createSessionToken,
  getActiveUser,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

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

function updatedLocalUser(
  user: NonNullable<Awaited<ReturnType<typeof getActiveUser>>>,
  updates: { full_name?: string; locale?: "en" | "ar" },
) {
  return {
    ...user,
    ...(updates.full_name !== undefined ? { fullName: updates.full_name } : {}),
    ...(updates.locale !== undefined ? { locale: updates.locale } : {}),
  };
}

async function attachUpdatedLocalSession(
  response: NextResponse,
  user: NonNullable<Awaited<ReturnType<typeof getActiveUser>>>,
  updates: { full_name?: string; locale?: "en" | "ar" },
) {
  const cookieStore = await cookies();
  if (cookieStore.get(SESSION_COOKIE)?.value) {
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken(updatedLocalUser(user, updates)),
      SESSION_COOKIE_OPTIONS,
    );
  }
  return response;
}

export async function GET() {
  const user = await getActiveUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = tryAdminClient();
  if (!admin) {
    return NextResponse.json({
      profile: {
        full_name: user.fullName,
        locale: user.locale ?? null,
      },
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
      locale:
        profile?.locale === "ar"
          ? "ar"
          : profile?.locale === "en"
            ? "en"
            : user.locale ?? null,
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
    if (user.authMethod !== "supabase") {
      const localResponse = NextResponse.json({
        ok: true,
        profile: {
          full_name: body.full_name ?? user.fullName,
          locale: body.locale ?? user.locale ?? null,
        },
      });
      return attachUpdatedLocalSession(localResponse, user, body);
    }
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

  if (!profile && user.authMethod !== "supabase") {
    // Email-OTP/admin cookie sessions may not have an auth-backed profile row.
    // Their signed session can still retain the edits without creating a row
    // or changing the account's role.
    const localResponse = NextResponse.json({
      ok: true,
      profile: {
        full_name: body.full_name ?? user.fullName,
        locale: body.locale ?? user.locale ?? null,
      },
    });
    return attachUpdatedLocalSession(localResponse, user, body);
  }

  if (!profile) {
    return NextResponse.json(
      { error: "profile_not_found" },
      { status: 404 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    profile: {
      full_name: profile.full_name ?? user.fullName,
      locale: profile.locale === "ar" ? "ar" : "en",
    },
  });

  return attachUpdatedLocalSession(response, user, body);
}

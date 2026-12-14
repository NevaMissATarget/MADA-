import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getActiveUser,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const SwitchRoleSchema = z.object({
  role: z.enum(["buyer", "vendor"]),
}).strict();

/**
 * Switches the signed-in account's active role.
 *
 * Profile role changes are deliberately performed server-side with the
 * service client: ordinary users cannot update profiles.role through the
 * Supabase client grants. Vendor permissions remain limited by stall
 * ownership checks; switching to vendor does not assign or claim a stall.
 */
export async function POST(request: Request) {
  const user = await getActiveUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (user.role !== "buyer" && user.role !== "vendor") {
    return NextResponse.json({ error: "role_not_switchable" }, { status: 403 });
  }

  let body: z.infer<typeof SwitchRoleSchema>;
  try {
    body = SwitchRoleSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (body.role === user.role) {
    return NextResponse.json({ ok: true, role: user.role });
  }

  if (user.authMethod === "supabase") {
    const admin = tryAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: "role_switch_unavailable" },
        { status: 503 },
      );
    }

    const { data, error } = await admin
      .from("profiles")
      .update({ role: body.role })
      .eq("id", user.id)
      .eq("role", user.role)
      .select("id,role")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "role_switch_failed" },
        { status: 500 },
      );
    }
    if (!data) {
      return NextResponse.json(
        { error: "profile_not_found_or_changed" },
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: true, role: data.role });
  }

  if (user.authMethod === "otp") {
    const cookieStore = await cookies();
    if (!cookieStore.get(SESSION_COOKIE)?.value) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const updatedUser = { ...user, role: body.role };
    const response = NextResponse.json({ ok: true, role: body.role });
    response.cookies.set(
      SESSION_COOKIE,
      createSessionToken(updatedUser),
      SESSION_COOKIE_OPTIONS,
    );
    return response;
  }

  return NextResponse.json({ error: "role_not_switchable" }, { status: 403 });
}

import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * OAuth / email-confirmation return point.
 * Exchanges the PKCE `code` for a session (cookies set server-side),
 * ensures a `profiles` row exists for the signed-in user, and redirects
 * safely to `next` (handling Vercel `x-forwarded-host` proxies).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseOrigin =
    !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      // Ensure a profile row exists for Google OAuth users
      const admin = createAdminClient();
      const db = admin ?? supabase;
      const fullName =
        (data.user.user_metadata?.full_name as string | undefined) ??
        (data.user.user_metadata?.name as string | undefined) ??
        data.user.email?.split("@")[0] ??
        "Member";
      const role =
        data.user.user_metadata?.role === "vendor" ? "vendor" : "buyer";

      await db
        .from("profiles")
        .upsert(
          {
            id: data.user.id,
            full_name: fullName,
            role,
          },
          { onConflict: "id", ignoreDuplicates: true },
        )
        .then(() => {});

      return NextResponse.redirect(`${baseOrigin}${next}`);
    }
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=auth_callback`);
}

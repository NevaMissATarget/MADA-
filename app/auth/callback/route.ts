import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * OAuth / email-confirmation / magic-link return point.
 * Supports both PKCE `?code=...` and `?token_hash=...&type=...`,
 * ensures a `profiles` row exists for the signed-in user, and redirects
 * safely to `next` (handling Vercel `x-forwarded-host` proxies).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const rawNext = searchParams.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const rawSignupRole = searchParams.get("signup_role");
  const signupRole =
    rawSignupRole === "buyer" || rawSignupRole === "vendor"
      ? rawSignupRole
      : null;

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseOrigin =
    !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  const supabase = await createClient();
  let user = null;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      user = data.user;
    }
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error && data.user) {
      user = data.user;
    }
  }

  if (user) {
    // OAuth does not accept arbitrary user metadata at sign-in. Carry the
    // buyer/vendor selection through the callback, but only apply it to a
    // freshly-created Google account. Existing users keep their saved role.
    if (code && signupRole && user.app_metadata?.provider === "google") {
      const createdAt = Date.parse(user.created_at);
      const accountAgeMs = Date.now() - createdAt;
      const isNewAccount =
        Number.isFinite(createdAt) && accountAgeMs >= 0 && accountAgeMs < 10 * 60 * 1000;

      if (isNewAccount) {
        const fullName =
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : typeof user.user_metadata?.name === "string"
              ? user.user_metadata.name
              : user.email?.split("@")[0] ?? "Member";

        try {
          const admin = createAdminClient();
          const { error: profileError } = await admin
            .from("profiles")
            .upsert(
              { id: user.id, full_name: fullName, role: signupRole },
              { onConflict: "id" },
            );

          if (profileError) {
            console.error("Could not save the selected Google signup role:", profileError.message);
            return NextResponse.redirect(`${baseOrigin}/login?error=role_setup`);
          }
        } catch (error) {
          console.error("Could not save the selected Google signup role.", error);
          return NextResponse.redirect(`${baseOrigin}/login?error=role_setup`);
        }
      }
    }

    return NextResponse.redirect(`${baseOrigin}${next}`);
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=auth_callback`);
}

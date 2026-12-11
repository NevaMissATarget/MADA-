import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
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
    // The database trigger creates the profile during Auth user creation.
    // Never upsert role data from user_metadata here: client-editable metadata
    // must not become an authorization source.
    return NextResponse.redirect(`${baseOrigin}${next}`);
  }

  return NextResponse.redirect(`${baseOrigin}/login?error=auth_callback`);
}

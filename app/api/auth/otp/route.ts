import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  OTP_COOKIE,
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  createOtpToken,
  createSessionToken,
  readOtpToken,
  type ActiveUser,
} from "@/lib/auth-session";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SendOtpSchema = z.object({
  action: z.literal("send"),
  email: z.string().trim().email("Enter a valid email address"),
  fullName: z.string().trim().min(1).max(80).optional(),
  role: z.enum(["buyer", "vendor"]).default("buyer"),
});

const VerifyOtpSchema = z.object({
  action: z.literal("verify"),
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6,8}$/, "Enter the verification code from your email"),
});

const BodySchema = z.discriminatedUnion("action", [
  SendOtpSchema,
  VerifyOtpSchema,
]);

function resolveOrigin(request: Request): string {
  const originHeader = request.headers.get("origin");
  if (originHeader && originHeader.startsWith("http")) return originHeader;
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) return `https://${forwardedHost}`;
  const host = request.headers.get("host");
  if (host) {
    const proto = host.includes("localhost") ? "http" : "https";
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://mada-lovat.vercel.app";
}

export async function POST(request: Request) {
  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((i) => i.message).join(", ")
        : "Invalid request";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  if (body.action === "send") {
    const email = body.email.toLowerCase();
    const fullName = body.fullName?.trim() || email.split("@")[0] || "Member";

    if (supabaseConfigured) {
      const supabase = await createClient();
      const siteOrigin = resolveOrigin(request);
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${siteOrigin}/auth/callback?next=/`,
          data: { full_name: fullName, role: body.role },
        },
      });
      if (error) {
        return NextResponse.json(
          { error: "otp_send_failed", message: error.message },
          { status: 400 },
        );
      }
      return NextResponse.json({
        ok: true,
        mode: "supabase",
        message: "Verification email sent. Enter the code or click the sign-in link in your email.",
      });
    }

    // Standalone / local OTP challenge when Supabase email provider isn't wired yet.
    const code = String(crypto.randomInt(100000, 999999));
    const challengeToken = createOtpToken({
      email,
      code,
      fullName,
      role: body.role,
    });

    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error: "email_provider_required",
          message: "Connect Supabase Auth to send 6-digit verification emails.",
        },
        { status: 503 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      mode: "local",
      previewCode: code,
      message: "Development verification code generated.",
    });
    response.cookies.set(OTP_COOKIE, challengeToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 600,
    });
    return response;
  }

  // action === "verify"
  const email = body.email.toLowerCase();

  if (supabaseConfigured) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: body.code,
      type: "email",
    });
    if (error || !data.user) {
      return NextResponse.json(
        {
          error: "invalid_otp",
          message: error?.message ?? "Invalid or expired verification code.",
        },
        { status: 401 },
      );
    }
    return NextResponse.json({
      ok: true,
      mode: "supabase",
      user: {
        id: data.user.id,
        email: data.user.email ?? email,
        fullName:
          (data.user.user_metadata?.full_name as string | undefined) ?? email,
        role:
          data.user.user_metadata?.role === "vendor" ? "vendor" : "buyer",
        authMethod: "supabase",
      },
    });
  }

  const cookieStore = await cookies();
  const challenge = readOtpToken(cookieStore.get(OTP_COOKIE)?.value);
  if (!challenge || challenge.email !== email || challenge.code !== body.code) {
    return NextResponse.json(
      { error: "invalid_otp", message: "Invalid or expired verification code." },
      { status: 401 },
    );
  }

  const user: ActiveUser = {
    id: `otp-${crypto.createHash("sha256").update(email).digest("hex").slice(0, 12)}`,
    email,
    fullName: challenge.fullName,
    role: challenge.role,
    authMethod: "otp",
  };

  const sessionToken = createSessionToken(user);
  const response = NextResponse.json({ ok: true, mode: "local", user });
  response.cookies.set(SESSION_COOKIE, sessionToken, SESSION_COOKIE_OPTIONS);
  response.cookies.delete(OTP_COOKIE);
  return response;
}

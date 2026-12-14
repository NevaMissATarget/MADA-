import crypto from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type SessionRole = "buyer" | "vendor" | "super_admin";

export interface ActiveUser {
  id: string;
  email: string;
  fullName: string;
  locale?: "en" | "ar";
  role: SessionRole;
  authMethod: "supabase" | "otp" | "admin";
  viewMode?: "guest" | "vendor";
}

export const SESSION_COOKIE = "mada_session";
export const OTP_COOKIE = "mada_otp_challenge";
export const ADMIN_VIEW_COOKIE = "mada_admin_view";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

function secretKey(): string {
  const secret = process.env.SESSION_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (secret) return secret;
  // Never sign sessions with a publicly known string in production.
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET (or SUPABASE_SERVICE_ROLE_KEY) must be set.");
  }
  return "mada-local-dev-only-secret";
}

function signPayload(data: unknown): string {
  const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", secretKey())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyPayload<T>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac("sha256", secretKey())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T & {
      exp?: number;
    };
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createSessionToken(user: ActiveUser): string {
  return signPayload({
    ...user,
    exp: Date.now() + THIRTY_DAYS_SECONDS * 1000,
  });
}

export function readSessionToken(token: string | undefined): ActiveUser | null {
  return verifyPayload<ActiveUser>(token);
}

export interface OtpChallenge {
  email: string;
  code: string;
  fullName: string;
  role: "buyer" | "vendor";
  exp: number;
}

export function createOtpToken(challenge: Omit<OtpChallenge, "exp">): string {
  return signPayload({
    ...challenge,
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  });
}

export function readOtpToken(token: string | undefined): OtpChallenge | null {
  return verifyPayload<OtpChallenge>(token);
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: THIRTY_DAYS_SECONDS,
};

/**
 * Server-side unified user resolver. Checks:
 * 1) Persistent signed `mada_session` cookie (mzkb super_admin or Email OTP user)
 * 2) Supabase Auth user (when Supabase is connected)
 */
export async function getActiveUser(): Promise<ActiveUser | null> {
  const cookieStore = await cookies();
  const localToken = cookieStore.get(SESSION_COOKIE)?.value;
  const localUser = readSessionToken(localToken);
  if (localUser) {
    if (localUser.role === "super_admin") {
      const requestedMode = cookieStore.get(ADMIN_VIEW_COOKIE)?.value;
      return { ...localUser, viewMode: requestedMode === "vendor" ? "vendor" : "guest" };
    }
    return localUser;
  }

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  if (!configured) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();
    const profile = profileData as unknown as
      | { full_name: string | null; role: string }
      | null;

    const role: SessionRole =
      profile?.role === "vendor" ? "vendor" : "buyer";

    return {
      id: user.id,
      email: user.email ?? "",
      fullName:
        profile?.full_name ??
        (user.user_metadata?.full_name as string | undefined) ??
        user.email ??
        "Member",
      role,
      authMethod: "supabase",
    };
  } catch {
    return null;
  }
}

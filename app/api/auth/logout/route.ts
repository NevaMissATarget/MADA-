import { NextResponse } from "next/server";
import { ADMIN_VIEW_COOKIE, OTP_COOKIE, SESSION_COOKIE } from "@/lib/auth-session";

export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(OTP_COOKIE);
  response.cookies.delete(ADMIN_VIEW_COOKIE);
  return response;
}

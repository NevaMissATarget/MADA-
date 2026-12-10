import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth-session";

export const runtime = "nodejs";

export async function GET() {
  const user = await getActiveUser();
  return NextResponse.json({ user });
}

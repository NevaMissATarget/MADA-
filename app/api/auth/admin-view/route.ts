import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_VIEW_COOKIE, getActiveUser } from "@/lib/auth-session";

export const runtime = "nodejs";

const BodySchema = z.object({
  mode: z.enum(["guest", "vendor"]),
});

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (user?.role !== "super_admin" || user.authMethod !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true, mode: body.mode });
  response.cookies.set(ADMIN_VIEW_COOKIE, body.mode, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  createSessionToken,
  type ActiveUser,
} from "@/lib/auth-session";

export const runtime = "nodejs";

const AdminLoginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  let body: z.infer<typeof AdminLoginSchema>;
  try {
    body = AdminLoginSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "bad_request", message: "Username and password are required." },
      { status: 400 },
    );
  }

  const expectedUser = process.env.ADMIN_USERNAME ?? "mzkb";
  const expectedPass = process.env.ADMIN_PASSWORD ?? "Pessimist";

  const valid =
    safeEqual(body.username, expectedUser) &&
    safeEqual(body.password, expectedPass);

  if (!valid) {
    return NextResponse.json(
      { error: "invalid_credentials", message: "Invalid credentials." },
      { status: 401 },
    );
  }

  const adminUser: ActiveUser = {
    id: "admin-supervisor",
    email: "supervisor@mada.ae",
    fullName: "Port Supervisor",
    role: "super_admin",
    authMethod: "admin",
  };

  const token = createSessionToken(adminUser);
  const response = NextResponse.json({ ok: true, user: adminUser });
  response.cookies.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
  return response;
}

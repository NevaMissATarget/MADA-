import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    {
      error: "future_proposal",
      message: "VIP alert routing and live auction notifications are future proposals and are not active in this demonstration.",
    },
    { status: 410 },
  );
}

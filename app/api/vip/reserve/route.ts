import { NextResponse } from "next/server";

export const runtime = "nodejs";

function notActive() {
  return NextResponse.json(
    {
      error: "future_proposal",
      message: "VIP majlis reservations, escrow, and cancellation penalties are future proposals and are not active in this demonstration.",
    },
    { status: 410 },
  );
}

export async function POST() {
  return notActive();
}

export async function PATCH() {
  return notActive();
}

import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    {
      error: "future_proposal",
      message: "AI voice-note catch translation is a future proposal and is not active in this demonstration. Vendors can use the manual seafood listing form.",
    },
    { status: 410 },
  );
}

import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** AI recipe generation is intentionally disabled in the public demonstration. */
export async function POST() {
  return NextResponse.json(
    {
      error: "future_proposal",
      message: "AI recipe generation is a demo idea and is not active in this demonstration.",
    },
    { status: 410 },
  );
}

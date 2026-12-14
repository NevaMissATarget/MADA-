import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ReviewSchema = z.object({
  stallId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000),
});

export async function POST(request: Request) {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  if (!configured) {
    return NextResponse.json(
      { code: "reviews_unavailable" },
      { status: 503 },
    );
  }

  let body: z.infer<typeof ReviewSchema>;
  try {
    body = ReviewSchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((issue) => issue.message).join(", ")
        : "Invalid review payload";
    return NextResponse.json(
      { code: "invalid_payload", message },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ code: "not_signed_in" }, { status: 401 });
  }

  // The role is read from the protected profile row, never from user_metadata.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "buyer") {
    return NextResponse.json({ code: "buyer_only" }, { status: 403 });
  }

  const { data: stall, error: stallError } = await supabase
    .from("stalls")
    .select("id")
    .eq("id", body.stallId)
    .maybeSingle();

  if (stallError || !stall) {
    return NextResponse.json({ code: "stall_not_found" }, { status: 404 });
  }

  const { data: existing, error: lookupError } = await supabase
    .from("vendor_reviews")
    .select("id")
    .eq("stall_id", body.stallId)
    .eq("buyer_id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("[reviews] Could not look up the buyer's existing review:", lookupError.message);
    return NextResponse.json({ code: "reviews_unavailable" }, { status: 503 });
  }

  const write = existing
    ? await supabase
        .from("vendor_reviews")
        .update({
          rating: body.rating,
          comment: body.comment,
        })
        .eq("id", existing.id)
        .select("id,rating,comment,created_at,updated_at")
        .single()
    : await supabase
        .from("vendor_reviews")
        .insert({
          stall_id: body.stallId,
          buyer_id: user.id,
          rating: body.rating,
          comment: body.comment,
        })
        .select("id,rating,comment,created_at,updated_at")
        .single();

  if (write.error || !write.data) {
    // A unique constraint prevents duplicate reviews if two tabs submit at
    // exactly the same time. Ask the buyer to refresh rather than losing data.
    console.error("[reviews] Could not save the buyer's review:", write.error?.message);
    return NextResponse.json(
      { code: write.error?.code === "23505" ? "review_conflict" : "save_failed" },
      { status: write.error?.code === "23505" ? 409 : 500 },
    );
  }

  return NextResponse.json({ ok: true, review: write.data });
}

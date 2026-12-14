import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ReviewSchema = z.object({
  stallId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000),
});

export async function GET(request: Request) {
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

  const stallId = new URL(request.url).searchParams.get("stallId");
  const parsedStallId = z.string().uuid().safeParse(stallId);
  if (!parsedStallId.success) {
    return NextResponse.json({ code: "invalid_stall" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: stall, error: stallError } = await supabase
      .from("stalls")
      .select("id,vendor_id,name_en,name_ar")
      .eq("id", parsedStallId.data)
      .maybeSingle();

    if (stallError || !stall) {
      return NextResponse.json({ code: "stall_not_found" }, { status: 404 });
    }

    // Seller identity is independent of the reviews table, so it remains
    // visible even before the optional review migration is applied.
    let sellerName: string | null = null;
    if (stall.vendor_id) {
      const { data: sellerProfile, error: sellerError } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", stall.vendor_id)
        .maybeSingle();
      if (sellerError) {
        console.error("[reviews] Could not load seller name:", sellerError.message);
      } else {
        sellerName = sellerProfile?.full_name?.trim() || null;
      }
    }

    const sellerDetails = {
      sellerName,
      stallNameEn: stall.name_en,
      stallNameAr: stall.name_ar,
    };

    const { data: rows, error: reviewsError, count } = await supabase
      .from("vendor_reviews")
      .select("id,buyer_id,rating,comment,created_at", { count: "exact" })
      .eq("stall_id", stall.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (reviewsError) {
      console.error("[reviews] Could not load seller review summary:", reviewsError.message);
      return NextResponse.json({
        ...sellerDetails,
        reviewStorageReady: false,
        averageRating: 0,
        reviewCount: 0,
        reviews: [],
      });
    }

    const reviewRows = rows ?? [];
    const reviewerIds = [...new Set(reviewRows.map((review) => review.buyer_id))];
    let namesByBuyer = new Map<string, string | null>();

    if (reviewerIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id,full_name")
        .in("id", reviewerIds);

      if (profilesError) {
        console.error("[reviews] Could not load reviewer names:", profilesError.message);
      } else {
        namesByBuyer = new Map(
          (profiles ?? []).map((profile) => [profile.id, profile.full_name]),
        );
      }
    }

    const averageRating = reviewRows.length
      ? Number(
          (
            reviewRows.reduce((sum, review) => sum + review.rating, 0) /
            reviewRows.length
          ).toFixed(1),
        )
      : 0;

    return NextResponse.json({
      ...sellerDetails,
      reviewStorageReady: true,
      averageRating,
      reviewCount: count ?? reviewRows.length,
      reviews: reviewRows.slice(0, 3).map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        buyerName: namesByBuyer.get(review.buyer_id)?.trim() || null,
        createdAt: review.created_at,
      })),
    });
  } catch (error) {
    console.error("[reviews] Seller review summary failed:", error);
    return NextResponse.json(
      { code: "reviews_unavailable" },
      { status: 503 },
    );
  }
}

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

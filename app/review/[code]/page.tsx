import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActiveUser } from "@/lib/auth-session";
import { getStallByCode } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";
import { ReviewPageClient, type ReviewListItem } from "@/components/reviews/review-page-client";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  const { stall } = await getStallByCode(decodeURIComponent(code));
  return {
    title: stall ? `Reviews · ${stall.name_en}` : "Vendor reviews",
    description: stall
      ? `Buyer ratings and comments for ${stall.name_en} at Al Mirfa Fish Market.`
      : "Buyer ratings and comments for Al Mirfa Fish Market vendors.",
  };
}

export default async function VendorReviewPage({ params }: PageProps) {
  const { code } = await params;
  const { stall } = await getStallByCode(decodeURIComponent(code));
  if (!stall) notFound();

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const activeUser = configured ? await getActiveUser() : null;

  let reviewStorageReady = false;
  let reviewRows: Array<{
    id: string;
    buyer_id: string;
    rating: number;
    comment: string;
    created_at: string;
    updated_at: string;
  }> = [];
  let namesByBuyer = new Map<string, string | null>();

  if (configured) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("vendor_reviews")
        .select("id,buyer_id,rating,comment,created_at,updated_at")
        .eq("stall_id", stall.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        console.error("[reviews] Review table is not available:", error.message);
      } else {
        reviewStorageReady = true;
        reviewRows = data ?? [];
        const buyerIds = [...new Set(reviewRows.map((review) => review.buyer_id))];

        if (buyerIds.length > 0) {
          const { data: profiles, error: profilesError } = await supabase
            .from("profiles")
            .select("id,full_name")
            .in("id", buyerIds);

          if (profilesError) {
            console.error("[reviews] Could not load reviewer display names:", profilesError.message);
          } else {
            namesByBuyer = new Map(
              (profiles ?? []).map((profile) => [
                profile.id,
                profile.full_name,
              ]),
            );
          }
        }
      }
    } catch (error) {
      console.error("[reviews] Could not load reviews:", error);
    }
  }

  const reviews: ReviewListItem[] = reviewRows.map((review) => ({
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    buyerName: namesByBuyer.get(review.buyer_id)?.trim() || null,
    createdAt: review.created_at,
    updatedAt: review.updated_at,
  }));

  const ownReviewRow = activeUser
    ? reviewRows.find((review) => review.buyer_id === activeUser.id)
    : undefined;
  const ownReview = ownReviewRow
    ? reviews.find((review) => review.id === ownReviewRow.id) ?? null
    : null;
  const averageRating = reviews.length
    ? Number(
        (
          reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        ).toFixed(1),
      )
    : 0;

  return (
    <ReviewPageClient
      stall={{
        id: stall.id,
        code: stall.code,
        nameEn: stall.name_en,
        nameAr: stall.name_ar,
        zone: stall.zone,
      }}
      reviews={reviews}
      averageRating={averageRating}
      currentUserRole={activeUser?.role ?? null}
      currentReview={ownReview}
      reviewStorageReady={reviewStorageReady}
      supabaseConfigured={configured}
    />
  );
}

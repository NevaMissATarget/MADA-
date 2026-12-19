import { NextResponse } from "next/server";
import { z } from "zod";
import {
  formatEnquiryReference,
  getEnquiryContext,
} from "@/lib/enquiries/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateEnquirySchema = z.object({
  stallId: z.string().uuid(),
  catchId: z.string().uuid(),
  message: z.string().trim().min(10).max(2000),
});

type ListingSnapshot = {
  catchId: string;
  speciesEn: string;
  speciesAr: string;
  quantityKg: number;
  pricePerKgAed: number;
  grade: string;
};

export async function GET() {
  const context = await getEnquiryContext();
  if (!context.ok) return context.response;

  const query = context.user.role === "vendor"
    ? context.db
        .from("enquiries")
        .select("id,reference_number,buyer_id,vendor_id,stall_id,catch_id,listing_snapshot,status,created_at,updated_at")
        .eq("vendor_id", context.user.id)
        .order("created_at", { ascending: false })
        .limit(100)
    : context.db
        .from("enquiries")
        .select("id,reference_number,buyer_id,vendor_id,stall_id,catch_id,listing_snapshot,status,created_at,updated_at")
        .eq("buyer_id", context.user.id)
        .order("created_at", { ascending: false })
        .limit(100);

  const { data: rows, error } = await query;
  if (error) {
    console.error("[enquiries] List failed:", error.message);
    return NextResponse.json(
      { code: "enquiries_load_failed", message: "Could not load your enquiry history." },
      { status: 503 },
    );
  }

  const ids = (rows ?? []).map((row) => row.id);
  if (ids.length === 0) return NextResponse.json({ enquiries: [] });

  const stallIds = [...new Set((rows ?? []).map((row) => row.stall_id))];
  const buyerIds = [...new Set((rows ?? []).map((row) => row.buyer_id))];

  const [messagesResult, stallsResult, buyersResult] = await Promise.all([
    context.db
      .from("enquiry_messages")
      .select("id,enquiry_id,author_id,author_role,body,created_at")
      .in("enquiry_id", ids)
      .order("created_at", { ascending: true }),
    context.db
      .from("stalls")
      .select("id,code,name_en,name_ar")
      .in("id", stallIds),
    context.user.role === "vendor"
      ? context.db
          .from("profiles")
          .select("id,full_name")
          .in("id", buyerIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (messagesResult.error || stallsResult.error || buyersResult.error) {
    console.error(
      "[enquiries] Related data load failed:",
      messagesResult.error?.message ?? stallsResult.error?.message ?? buyersResult.error?.message,
    );
    return NextResponse.json(
      { code: "enquiries_load_failed", message: "Could not load enquiry conversations." },
      { status: 503 },
    );
  }

  const stallsById = new Map((stallsResult.data ?? []).map((stall) => [stall.id, stall]));
  const buyersById = new Map((buyersResult.data ?? []).map((buyer) => [buyer.id, buyer.full_name]));
  const messagesByEnquiry = new Map<string, Array<{
    id: string;
    author_id: string | null;
    author_role: "buyer" | "vendor";
    body: string;
    created_at: string;
  }>>();

  for (const message of messagesResult.data ?? []) {
    const existing = messagesByEnquiry.get(message.enquiry_id) ?? [];
    existing.push({
      id: message.id,
      author_id: message.author_id,
      author_role: message.author_role as "buyer" | "vendor",
      body: message.body,
      created_at: message.created_at,
    });
    messagesByEnquiry.set(message.enquiry_id, existing);
  }

  return NextResponse.json({
    enquiries: (rows ?? []).map((row) => ({
      id: row.id,
      reference: formatEnquiryReference(row),
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
      listing: row.listing_snapshot as ListingSnapshot,
      stall: stallsById.get(row.stall_id) ?? null,
      buyerName: context.user.role === "vendor"
        ? buyersById.get(row.buyer_id) || "Buyer"
        : null,
      messages: messagesByEnquiry.get(row.id) ?? [],
    })),
  });
}

export async function POST(request: Request) {
  const context = await getEnquiryContext();
  if (!context.ok) return context.response;
  if (context.user.role !== "buyer") {
    return NextResponse.json(
      { code: "buyer_only", message: "Switch to a buyer account to contact a seller." },
      { status: 403 },
    );
  }

  let body: z.infer<typeof CreateEnquirySchema>;
  try {
    body = CreateEnquirySchema.parse(await request.json());
  } catch (error) {
    const message = error instanceof z.ZodError
      ? error.issues.map((issue) => issue.message).join(", ")
      : "Invalid enquiry details.";
    return NextResponse.json(
      { code: "invalid_enquiry", message },
      { status: 400 },
    );
  }

  const { data: stall, error: stallError } = await context.db
    .from("stalls")
    .select("id,vendor_id,status,is_demonstration")
    .eq("id", body.stallId)
    .maybeSingle();

  if (stallError) {
    console.error("[enquiries] Stall lookup failed:", stallError.message);
    return NextResponse.json(
      { code: "enquiries_unavailable", message: "Could not verify this seller right now." },
      { status: 503 },
    );
  }
  if (
    !stall ||
    !stall.vendor_id ||
    stall.status !== "open" ||
    stall.is_demonstration
  ) {
    return NextResponse.json(
      { code: "seller_unavailable", message: "This stall is not currently accepting enquiries." },
      { status: 409 },
    );
  }
  if (stall.vendor_id === context.user.id) {
    return NextResponse.json(
      { code: "own_stall", message: "You cannot send an enquiry to your own stall." },
      { status: 400 },
    );
  }

  const { data: vendorProfile, error: vendorError } = await context.db
    .from("profiles")
    .select("id,role")
    .eq("id", stall.vendor_id)
    .maybeSingle();

  if (vendorError || vendorProfile?.role !== "vendor") {
    return NextResponse.json(
      { code: "seller_unavailable", message: "The vendor account for this stall is not active." },
      { status: 409 },
    );
  }

  const { data: catchRow, error: catchError } = await context.db
    .from("catches")
    .select("id,stall_id,species_en,species_ar,quantity_kg,price_per_kg_aed,grade,status")
    .eq("id", body.catchId)
    .eq("stall_id", stall.id)
    .maybeSingle();

  if (catchError) {
    console.error("[enquiries] Listing lookup failed:", catchError.message);
    return NextResponse.json(
      { code: "enquiries_unavailable", message: "Could not verify this seafood listing right now." },
      { status: 503 },
    );
  }
  if (!catchRow || catchRow.status !== "available" || Number(catchRow.quantity_kg) <= 0) {
    return NextResponse.json(
      { code: "listing_unavailable", message: "This seafood listing is no longer available." },
      { status: 409 },
    );
  }

  const listingSnapshot: ListingSnapshot = {
    catchId: catchRow.id,
    speciesEn: catchRow.species_en,
    speciesAr: catchRow.species_ar,
    quantityKg: Number(catchRow.quantity_kg),
    pricePerKgAed: Number(catchRow.price_per_kg_aed),
    grade: catchRow.grade,
  };

  const { data: enquiry, error: insertError } = await context.db
    .from("enquiries")
    .insert({
      buyer_id: context.user.id,
      vendor_id: stall.vendor_id,
      stall_id: stall.id,
      catch_id: catchRow.id,
      listing_snapshot: listingSnapshot,
      initial_message: body.message,
    })
    .select("id,reference_number,status,created_at")
    .single();

  if (insertError || !enquiry) {
    console.error("[enquiries] Create failed:", insertError?.message);
    return NextResponse.json(
      {
        code: "enquiry_save_failed",
        message: "Your enquiry could not be saved. Please try again.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      enquiry: {
        id: enquiry.id,
        reference: formatEnquiryReference(enquiry),
        status: enquiry.status,
        created_at: enquiry.created_at,
      },
    },
    { status: 201 },
  );
}

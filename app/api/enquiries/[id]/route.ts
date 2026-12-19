import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnquiryContext } from "@/lib/enquiries/server";

export const runtime = "nodejs";

const StatusSchema = z.object({
  status: z.enum(["in_progress", "closed"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const context = await getEnquiryContext();
  if (!context.ok) return context.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ code: "invalid_enquiry", message: "Invalid enquiry reference." }, { status: 400 });
  }

  let body: z.infer<typeof StatusSchema>;
  try {
    body = StatusSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ code: "invalid_status", message: "Choose a valid enquiry status." }, { status: 400 });
  }

  const { data: enquiry, error: enquiryError } = await context.db
    .from("enquiries")
    .select("id,buyer_id,vendor_id,status")
    .eq("id", id)
    .maybeSingle();

  if (enquiryError) {
    return NextResponse.json({ code: "enquiries_unavailable", message: "Could not update this enquiry." }, { status: 503 });
  }
  if (!enquiry) {
    return NextResponse.json({ code: "enquiry_not_found", message: "Enquiry not found." }, { status: 404 });
  }

  const isBuyer = context.user.role === "buyer" && enquiry.buyer_id === context.user.id;
  const isVendor = context.user.role === "vendor" && enquiry.vendor_id === context.user.id;
  if (!isBuyer && !isVendor) {
    return NextResponse.json({ code: "forbidden", message: "You do not have access to this enquiry." }, { status: 403 });
  }
  if (enquiry.status === "closed") {
    return NextResponse.json({ code: "enquiry_closed", message: "This enquiry is already closed." }, { status: 409 });
  }
  if (body.status === "in_progress" && !isVendor) {
    return NextResponse.json({ code: "vendor_only", message: "Only the assigned vendor can mark an enquiry in progress." }, { status: 403 });
  }

  const { data: updated, error: updateError } = await context.db
    .from("enquiries")
    .update({ status: body.status })
    .eq("id", enquiry.id)
    .select("id,status,updated_at")
    .single();

  if (updateError || !updated) {
    console.error("[enquiries] Status update failed:", updateError?.message);
    return NextResponse.json(
      { code: "status_update_failed", message: "The enquiry status could not be updated." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, status: updated.status, updated_at: updated.updated_at });
}

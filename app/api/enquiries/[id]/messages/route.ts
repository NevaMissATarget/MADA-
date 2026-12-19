import { NextResponse } from "next/server";
import { z } from "zod";
import { getEnquiryContext } from "@/lib/enquiries/server";

export const runtime = "nodejs";

const ReplySchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const context = await getEnquiryContext();
  if (!context.ok) return context.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ code: "invalid_enquiry", message: "Invalid enquiry reference." }, { status: 400 });
  }

  let body: z.infer<typeof ReplySchema>;
  try {
    body = ReplySchema.parse(await request.json());
  } catch (error) {
    const message = error instanceof z.ZodError
      ? error.issues.map((issue) => issue.message).join(", ")
      : "Invalid message.";
    return NextResponse.json({ code: "invalid_message", message }, { status: 400 });
  }

  const { data: enquiry, error: enquiryError } = await context.db
    .from("enquiries")
    .select("id,buyer_id,vendor_id,status")
    .eq("id", id)
    .maybeSingle();

  if (enquiryError) {
    return NextResponse.json({ code: "enquiries_unavailable", message: "Could not open this enquiry." }, { status: 503 });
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
    return NextResponse.json({ code: "enquiry_closed", message: "This enquiry is closed and can no longer receive messages." }, { status: 409 });
  }

  const { data: message, error: messageError } = await context.db.rpc(
    "create_enquiry_message",
    {
      p_enquiry_id: enquiry.id,
      p_author_id: context.user.id,
      p_author_role: context.user.role,
      p_body: body.body,
    },
  );

  if (messageError || !message) {
    console.error("[enquiries] Reply transaction failed:", messageError?.message);
    const isClosed = messageError?.message.includes("enquiry_closed");
    const isForbidden = messageError?.code === "42501";
    return NextResponse.json(
      {
        code: isClosed ? "enquiry_closed" : isForbidden ? "forbidden" : "message_save_failed",
        message: isClosed
          ? "This enquiry is closed and can no longer receive messages."
          : isForbidden
            ? "You do not have access to this enquiry."
            : "Your reply could not be saved. Please try again.",
      },
      { status: isClosed ? 409 : isForbidden ? 403 : 503 },
    );
  }

  const nextStatus = isVendor
    ? "responded"
    : enquiry.status === "responded"
      ? "in_progress"
      : enquiry.status;

  return NextResponse.json({
    ok: true,
    status: nextStatus,
    message,
  });
}

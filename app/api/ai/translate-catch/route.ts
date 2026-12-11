import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CATCH_SYSTEM_PROMPT,
  ParsedCatchSchema,
  extractJson,
} from "@/lib/catch-parser";
import { callAiChat, hasAnyAiKey } from "@/lib/ai-provider";

/**
 * Catch parser — turns a vendor's voice/text note (Arabic `ar-AE`, Urdu
 * `ur-PK`, Malayalam `ml-IN` or English) into clean structured JSON via
 * GEMINI_API_KEY, GROQ_API_KEY, or ZAI_API_KEY, validated with zod.
 */

export const runtime = "nodejs";

const BodySchema = z.object({
  note: z.string().trim().min(2, "note too short").max(600, "note too long"),
  lang: z.enum(["ar-AE", "ur-PK", "ml-IN", "en"]).default("ar-AE"),
});

export async function POST(request: Request) {
  const { getActiveUser } = await import("@/lib/auth-session");
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  if (!hasAnyAiKey()) {
    return NextResponse.json(
      {
        error: "missing_key",
        message:
          "No AI API key configured on the server. Add GEMINI_API_KEY, GROQ_API_KEY, or ZAI_API_KEY in Vercel Environment Variables.",
      },
      { status: 503 },
    );
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const raw = await request.json();
    body = BodySchema.parse(raw);
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues.map((i) => i.message).join(", ")
        : "invalid JSON body";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }

  let content: string;
  try {
    const result = await callAiChat({
      system: CATCH_SYSTEM_PROMPT,
      temperature: 0.3,
      user: `Vendor note (language: ${body.lang}):\n"""\n${body.note}\n"""`,
    });
    content = result.content;
  } catch (error) {
    const message = error instanceof Error ? error.message : "upstream error";
    return NextResponse.json(
      { error: "upstream_error", message },
      { status: 502 },
    );
  }

  try {
    const parsed = ParsedCatchSchema.parse(extractJson(content));
    return NextResponse.json({ parsed });
  } catch (error) {
    const message = error instanceof Error ? error.message : "validation failed";
    return NextResponse.json(
      { error: "parse_failed", message, raw: content.slice(0, 500) },
      { status: 422 },
    );
  }
}

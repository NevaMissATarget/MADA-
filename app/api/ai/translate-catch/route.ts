import { NextResponse } from "next/server";
import { OpenAI } from "openai";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  CATCH_SYSTEM_PROMPT,
  ParsedCatchSchema,
  extractJson,
} from "@/lib/catch-parser";

/**
 * Catch parser — turns a vendor's voice/text note (Arabic `ar-AE`, Urdu
 * `ur-PK`, Malayalam `ml-IN` or English) into clean structured JSON via the
 * Z.ai GLM endpoint (OpenAI-compatible), validated with zod.
 *
 * The route never persists anything itself: the client publishes the
 * validated payload into `catches` through Supabase with RLS enforced.
 * `ZAI_API_KEY` is read server-side only — it never reaches the browser.
 */

export const runtime = "nodejs";

const BASE_URL = "https://api.z.ai/api/paas/v4/";
const MODEL = "glm-4.7-flash";
const TEMPERATURE = 0.3;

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

  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "missing_key",
        message:
          "ZAI_API_KEY is not set on the server. Add it to .env.local (never NEXT_PUBLIC_) and restart.",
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

  const openai = new OpenAI({ apiKey, baseURL: BASE_URL });

  let content: string;
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      temperature: TEMPERATURE,
      messages: [
        { role: "system", content: CATCH_SYSTEM_PROMPT },
        {
          role: "user",
          content: `Vendor note (language: ${body.lang}):\n"""\n${body.note}\n"""`,
        },
      ],
    });
    content = completion.choices[0]?.message?.content ?? "";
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

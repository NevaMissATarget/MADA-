import { OpenAI } from "openai";

/**
 * Unified server-side AI chat helper.
 * Supports free-tier providers in priority order so BAHRI.AI never depends on a
 * single API vendor:
 *   1. GEMINI_API_KEY (Google AI Studio — free tier, gemini-2.5-flash)
 *   2. GROQ_API_KEY   (Groq — free tier, llama-3.3-70b-versatile)
 *   3. ZAI_API_KEY    (Z.ai — glm-4.7-flash)
 */

interface ProviderConfig {
  name: "gemini" | "groq" | "zai";
  apiKey: string;
  baseURL: string;
  model: string;
}

function getConfiguredProviders(): ProviderConfig[] {
  const providers: ProviderConfig[] = [];
  if (process.env.GEMINI_API_KEY) {
    providers.push({
      name: "gemini",
      apiKey: process.env.GEMINI_API_KEY,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      model: "gemini-2.5-flash",
    });
  }
  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: "groq",
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
    });
  }
  if (process.env.ZAI_API_KEY) {
    providers.push({
      name: "zai",
      apiKey: process.env.ZAI_API_KEY,
      baseURL: "https://api.z.ai/api/paas/v4/",
      model: "glm-4.7-flash",
    });
  }
  return providers;
}

export function hasAnyAiKey(): boolean {
  return getConfiguredProviders().length > 0;
}

export async function callAiChat({
  system,
  user,
  temperature = 0.4,
}: {
  system: string;
  user: string;
  temperature?: number;
}): Promise<{ content: string; provider: string }> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    throw new Error("missing_key");
  }

  let lastError: unknown = null;
  for (const p of providers) {
    try {
      const openai = new OpenAI({ apiKey: p.apiKey, baseURL: p.baseURL });
      const completion = await openai.chat.completions.create({
        model: p.model,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      });
      const content = completion.choices[0]?.message?.content ?? "";
      if (content.trim()) {
        return { content, provider: p.name };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("upstream_error");
}

import "server-only";
import { ApiError, FinishReason, GoogleGenAI, type Content } from "@google/genai";
import type { z } from "zod";

/** Backup provider: used when the Claude key is missing or rejected. */
export function geminiAvailable(): boolean {
  return !!process.env.GEMINI_API_KEY?.trim();
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.8-flash";
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY?.trim() });
  return client;
}

export class GeminiError extends Error {}

function extractJson(text: string): unknown {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const start = t.search(/[{[]/);
  const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (start === -1 || end === -1) throw new Error("No JSON object in reply");
  return JSON.parse(t.slice(start, end + 1));
}

type CallOpts<S extends z.ZodTypeAny> = {
  /** Stable prefix (preamble + brief): sent as the system instruction. */
  system: string;
  /** Task-specific instructions + inputs. */
  task: string;
  schema: S;
  maxTokens?: number;
};

/**
 * One Gemini call that must return JSON matching `schema`.
 * On a parse/validation failure, asks once more with the error; a second failure throws.
 */
export async function callGeminiJSON<S extends z.ZodTypeAny>(opts: CallOpts<S>): Promise<z.infer<S>> {
  const ai = getClient();
  const contents: Content[] = [{ role: "user", parts: [{ text: opts.task }] }];
  let lastErr = "";

  for (let attempt = 0; attempt < 2; attempt++) {
    let resp;
    try {
      resp = await ai.models.generateContent({
        model: geminiModel(),
        contents,
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          maxOutputTokens: opts.maxTokens ?? 16000,
        },
      });
    } catch (e) {
      if (e instanceof ApiError) {
        // Log only Google's machine-readable reason code, never the message.
        const reason = e.message.match(/"reason":\s*"([A-Z_]+)"/)?.[1] ?? "unknown";
        console.error("[gemini]", e.status, reason);
        if (e.status === 400 && /API key/i.test(e.message)) throw new GeminiError("Gemini API key was rejected.");
        if (e.status === 401 || e.status === 403) throw new GeminiError("Gemini API key was rejected.");
        if (e.status === 429) throw new GeminiError("Rate limited by the Gemini API. Try again shortly.");
        throw new GeminiError(`Gemini API error ${e.status}.`);
      }
      if (e instanceof TypeError && /header/i.test(e.message)) {
        throw new GeminiError("GEMINI_API_KEY is malformed: it must be one key on one line, with no spaces.");
      }
      throw new GeminiError("Could not reach the Gemini API.");
    }

    const finish = resp.candidates?.[0]?.finishReason;
    if (finish === FinishReason.SAFETY || resp.promptFeedback?.blockReason) {
      throw new GeminiError("Gemini declined this request.");
    }
    const text = resp.text ?? "";

    try {
      if (finish === FinishReason.MAX_TOKENS) throw new Error("Reply was cut off (max tokens)");
      const parsed = opts.schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
      lastErr = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    } catch (e) {
      lastErr = (e as Error).message;
    }

    // Retry once: keep the model's reply and ask for valid JSON.
    contents.push({ role: "model", parts: [{ text: text || "(empty)" }] });
    contents.push({
      role: "user",
      parts: [{ text: `Return valid JSON only, matching the schema. Problems with your last reply: ${lastErr}` }],
    });
  }
  throw new GeminiError(`The model's reply did not match the schema after a retry (${lastErr}).`);
}

import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { callGeminiJSON, GeminiError, geminiAvailable } from "./gemini";

// Set when Anthropic rejects the configured key; the server then switches to Gemini or labelled mock output.
const state = globalThis as unknown as { __sblKeyRejected?: boolean };

export type MockReason = "forced" | "no_key" | "key_rejected" | null;
export type Provider = "claude" | "gemini" | null;

const hasClaudeKey = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

/** Which model provider serves requests: Claude first, Gemini when Claude's key is missing or rejected. */
export function activeProvider(): Provider {
  if (process.env.MOCK_CLAUDE === "1") return null;
  if (hasClaudeKey() && !state.__sblKeyRejected) return "claude";
  if (geminiAvailable()) return "gemini";
  return null;
}

export function mockReason(): MockReason {
  if (process.env.MOCK_CLAUDE === "1") return "forced";
  if (activeProvider()) return null;
  return hasClaudeKey() ? "key_rejected" : "no_key";
}

/** Mock mode: forced, or no working provider. Lets the demo run offline. */
export function isMock(): boolean {
  return mockReason() !== null;
}

/** Log only the key's non-secret shape, to diagnose bad pastes. Never logs the key. */
function logKeyShape() {
  const k = process.env.ANTHROPIC_API_KEY ?? "";
  const prefix = k.startsWith("sk-ant-") ? k.slice(0, Math.min(13, k.indexOf("-", 7) + 1 || 13)) : k.slice(0, 3);
  console.error("[claude] key shape", {
    length: k.length,
    prefix,
    whitespace: /\s/.test(k),
    quotes: /["']/.test(k),
    containsVarName: k.includes("ANTHROPIC_API_KEY"),
  });
}

export class KeyRejectedError extends Error {}

export function modelName(): string {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  // Explicit base URL so a stray ANTHROPIC_BASE_URL in the shell can't redirect requests.
  client ??= new Anthropic({ baseURL: process.env.SBL_ANTHROPIC_BASE_URL || "https://api.anthropic.com" });
  return client;
}

// Models that take output_config.effort / server-side refusal fallbacks.
const SUPPORTS_EFFORT = /^claude-(sonnet-5|opus-5|haiku-5|fable-5|mythos-5|opus-4-[5-8]|sonnet-4-6)/;
const SUPPORTS_FALLBACK = /^claude-(sonnet-5-5|opus-5(-5)?|fable-5-[12])$/;

export class ClaudeError extends Error {}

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
  /** Stable prefix (preamble + brief). Cached. */
  system: string;
  /** Task-specific instructions + inputs. */
  task: string;
  schema: S;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
};

/**
 * One Claude call that must return JSON matching `schema`.
 * On a parse/validation failure, asks once more with the error; a second failure throws.
 */
export async function callJSON<S extends z.ZodTypeAny>(opts: CallOpts<S>): Promise<z.infer<S>> {
  if (activeProvider() === "gemini") return viaGemini(opts);
  const model = modelName();
  const c = getClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const messages: any[] = [{ role: "user", content: opts.task }];
  let lastErr = "";

  for (let attempt = 0; attempt < 2; attempt++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any = {
      model,
      max_tokens: opts.maxTokens ?? 8000,
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      messages,
    };
    if (SUPPORTS_EFFORT.test(model)) params.output_config = { effort: opts.effort ?? "medium" };

    let resp;
    try {
      resp = SUPPORTS_FALLBACK.test(model)
        ? await c.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
        : await c.messages.create(params);
    } catch (e) {
      // Log only status + error type, never the message or headers.
      if (e instanceof Anthropic.APIError) console.error("[claude]", e.status, (e.error as { error?: { type?: string } })?.error?.type ?? "unknown");
      if (e instanceof Anthropic.AuthenticationError) {
        logKeyShape();
        state.__sblKeyRejected = true;
        if (geminiAvailable()) return viaGemini(opts);
        throw new KeyRejectedError("Anthropic API key was rejected.");
      }
      if (e instanceof Anthropic.RateLimitError) throw new ClaudeError("Rate limited by the Anthropic API. Try again shortly.");
      if (e instanceof Anthropic.APIError) throw new ClaudeError(`Anthropic API error ${e.status ?? ""}: ${e.message}`);
      throw e;
    }

    if (resp.stop_reason === "refusal") throw new ClaudeError("Claude declined this request.");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const text = (resp.content as any[])
      .filter((b) => b.type === "text")
      .map((b) => b.text as string)
      .join("");

    try {
      if (resp.stop_reason === "max_tokens") throw new Error("Reply was cut off (max_tokens)");
      const parsed = opts.schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
      lastErr = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    } catch (e) {
      lastErr = (e as Error).message;
    }

    // Retry once: keep the full assistant turn (thinking blocks included) and ask for valid JSON.
    messages.push({ role: "assistant", content: resp.content });
    messages.push({
      role: "user",
      content: `Return valid JSON only, matching the schema. Problems with your last reply: ${lastErr}`,
    });
  }
  throw new ClaudeError(`Claude's reply did not match the schema after a retry (${lastErr}).`);
}

async function viaGemini<S extends z.ZodTypeAny>(opts: CallOpts<S>): Promise<z.infer<S>> {
  try {
    return await callGeminiJSON({ system: opts.system, task: opts.task, schema: opts.schema, maxTokens: opts.maxTokens });
  } catch (e) {
    if (e instanceof GeminiError) throw new ClaudeError(e.message);
    throw e;
  }
}

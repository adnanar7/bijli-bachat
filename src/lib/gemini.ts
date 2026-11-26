/**
 * Server-side Gemini wrapper. NEVER import from client code.
 * - Reads GEMINI_API_KEY and model names from env.
 * - JSON mode + response JSON schema, zod validation.
 * - Model fallback chain: if the primary model is overloaded (503), errors, times
 *   out or returns invalid output, the request moves on to the next fallback model
 *   (up to 3) within the same overall time budget.
 * - Never throws raw errors; never logs image data, prompts or responses.
 */
import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig, type Part } from "@google/genai";
import type { z } from "zod";
import type { ApiErrorCode, ApiResult } from "./schemas";

/** Most accurate stable Flash model: used first for reading photos. */
export const DEFAULT_MODEL = "gemini-3.8-flash";
/** Fast, widely available model: first photo fallback and explanation wording. */
export const DEFAULT_FAST_MODEL = "gemini-3.5-flash-lite";
/** Extra fallback for photos when the first two are both busy. */
export const DEFAULT_EXTRA_FALLBACK = "gemini-3.1-flash-lite";

const env = (k: string) => process.env[k]?.trim() || undefined;

export function geminiModel(): string {
  return env("GEMINI_MODEL") ?? DEFAULT_MODEL;
}
/** Comma-separated list in GEMINI_FALLBACK_MODEL; tried in order after the primary. */
export function geminiFallbackModels(): string[] {
  const list = (env("GEMINI_FALLBACK_MODEL") ?? `${DEFAULT_FAST_MODEL},${DEFAULT_EXTRA_FALLBACK}`)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return list.slice(0, 3);
}
export function geminiTextModel(): string {
  return env("GEMINI_TEXT_MODEL") ?? DEFAULT_FAST_MODEL;
}

let client: GoogleGenAI | null = null;
let clientKey: string | undefined;
function getClient(): GoogleGenAI | null {
  const apiKey = env("GEMINI_API_KEY");
  if (!apiKey) return null;
  if (!client || clientKey !== apiKey) {
    client = new GoogleGenAI({ apiKey });
    clientKey = apiKey;
  }
  return client;
}

/**
 * Thinking level per model: Gemini 2.x uses budgets (leave default); "lite" models
 * support MINIMAL; full Flash 3.x models reject MINIMAL, so they get LOW.
 */
export function thinkingFor(model: string, wanted: "minimal" | "low"): GenerateContentConfig["thinkingConfig"] {
  if (/^gemini-2/.test(model)) return undefined;
  if (wanted === "minimal" && /lite/.test(model)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  return { thinkingLevel: ThinkingLevel.LOW };
}

class Timeout extends Error {}

function withDeadline<T>(p: Promise<T>, ms: number, ctrl: AbortController): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<T>((_, rej) => {
      timer = setTimeout(() => {
        ctrl.abort();
        rej(new Timeout());
      }, ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Share of the total budget the primary model may use before we switch to the fallback. */
export const PRIMARY_BUDGET_SHARE = 0.6;

/**
 * Structured extraction. `parts` = prompt parts (e.g. inline image + text).
 * Attempts: primary model, then each fallback model in turn (on any failure).
 */
export async function generateJson<S extends z.ZodType>(opts: {
  system: string;
  parts: Part[];
  jsonSchema: unknown;
  schema: S;
  timeoutMs: number;
  temperature?: number;
}): Promise<ApiResult<z.infer<S>>> {
  const ai = getClient();
  if (!ai) return { ok: false, error: "not_configured" };
  const chain = [...new Set([geminiModel(), ...geminiFallbackModels()])];
  const deadline = Date.now() + opts.timeoutMs;
  let lastError: ApiErrorCode = "ai_unavailable";

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    const remaining = deadline - Date.now();
    if (remaining <= 500) return { ok: false, error: lastError === "ai_unavailable" ? "timeout" : lastError };
    const isLast = i === chain.length - 1;
    // Primary gets most of the budget; each fallback gets a share of what is left.
    const budget = isLast
      ? remaining
      : i === 0
        ? Math.max(1000, Math.floor(opts.timeoutMs * PRIMARY_BUDGET_SHARE))
        : Math.max(1000, Math.floor(remaining * 0.6));
    const ctrl = new AbortController();
    try {
      const res = await withDeadline(
        ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: opts.parts }],
          config: {
            temperature: opts.temperature ?? 0,
            thinkingConfig: thinkingFor(model, "low"),
            systemInstruction: opts.system,
            responseMimeType: "application/json",
            responseJsonSchema: opts.jsonSchema,
            abortSignal: ctrl.signal,
          },
        }),
        Math.min(budget, remaining),
        ctrl,
      );
      const text = res?.text;
      if (!text) {
        lastError = "unreadable";
        continue;
      }
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        lastError = "invalid_ai_output";
        continue;
      }
      const parsed = opts.schema.safeParse(json);
      if (parsed.success) return { ok: true, data: parsed.data };
      lastError = "invalid_ai_output";
    } catch (e) {
      // Overloaded / quota / network / timeout: move on to the fallback model.
      lastError = e instanceof Timeout ? "timeout" : "ai_unavailable";
      // API error text only (status/reason) — never the image, prompt or model output.
      const detail = e instanceof Error && !(e instanceof Timeout) ? `: ${e.message.replace(/\s+/g, " ").slice(0, 220)}` : "";
      console.warn(`gemini: ${model} failed (${lastError})${detail}`);
    }
  }
  return { ok: false, error: lastError };
}

/** Plain-text generation (wording only), on the fast model. Returns null on any failure/timeout. */
export async function generateText(opts: { system: string; prompt: string; timeoutMs: number; temperature?: number }): Promise<string | null> {
  const ai = getClient();
  if (!ai) return null;
  const model = geminiTextModel();
  const ctrl = new AbortController();
  try {
    const res = await withDeadline(
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
        config: {
          temperature: opts.temperature ?? 0.3,
          thinkingConfig: thinkingFor(model, "minimal"),
          systemInstruction: opts.system,
          maxOutputTokens: 2048,
          abortSignal: ctrl.signal,
        },
      }),
      opts.timeoutMs,
      ctrl,
    );
    return res?.text?.trim() || null;
  } catch {
    return null;
  }
}

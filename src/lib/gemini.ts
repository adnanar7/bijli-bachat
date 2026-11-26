/**
 * Server-side Gemini wrapper. NEVER import from client code.
 * - Reads GEMINI_API_KEY / GEMINI_MODEL from env.
 * - JSON mode + response JSON schema, zod validation, one retry on bad output.
 * - Hard timeout; never throws raw errors; never logs image data or responses.
 */
import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig, type Part } from "@google/genai";
import type { z } from "zod";
import type { ApiErrorCode, ApiResult } from "./schemas";

export const DEFAULT_MODEL = "gemini-3.8-flash";

export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

function baseConfig(model: string, temperature: number): GenerateContentConfig {
  const cfg: GenerateContentConfig = { temperature };
  // Gemini 3.x: keep thinking low for fast OCR/wording. (2.x models use budgets; leave default.)
  if (!/^gemini-2/.test(model)) cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  return cfg;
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

/**
 * Structured extraction. `parts` = prompt parts (e.g. inline image + text).
 * Retries once if the output fails JSON parsing or zod validation.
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
  const model = geminiModel();
  const deadline = Date.now() + opts.timeoutMs;
  let lastError: ApiErrorCode = "invalid_ai_output";

  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 500) return { ok: false, error: "timeout" };
    const ctrl = new AbortController();
    try {
      const res = await withDeadline(
        ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: opts.parts }],
          config: {
            ...baseConfig(model, opts.temperature ?? 0),
            systemInstruction: opts.system,
            responseMimeType: "application/json",
            responseJsonSchema: opts.jsonSchema,
            abortSignal: ctrl.signal,
          },
        }),
        remaining,
        ctrl,
      );
      const text = res.text;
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
      if (e instanceof Timeout) return { ok: false, error: "timeout" };
      // Network / quota / safety errors: no retry, no details leaked.
      console.warn("gemini: request failed", e instanceof Error ? e.name : "unknown");
      return { ok: false, error: "ai_unavailable" };
    }
  }
  return { ok: false, error: lastError };
}

/** Plain-text generation (used for wording only). Returns null on any failure/timeout. */
export async function generateText(opts: { system: string; prompt: string; timeoutMs: number; temperature?: number }): Promise<string | null> {
  const ai = getClient();
  if (!ai) return null;
  const model = geminiModel();
  const ctrl = new AbortController();
  try {
    const res = await withDeadline(
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
        config: {
          ...baseConfig(model, opts.temperature ?? 0.3),
          systemInstruction: opts.system,
          maxOutputTokens: 2048,
          abortSignal: ctrl.signal,
        },
      }),
      opts.timeoutMs,
      ctrl,
    );
    return res.text?.trim() || null;
  } catch {
    return null;
  }
}

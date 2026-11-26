/**
 * Shared safeguards for the photo-reading routes:
 * size limit, type check, per-IP rate limit, no logging/storage of the image,
 * typed errors only (never raw exceptions to the client).
 * The image bytes live only in this request's memory and are dropped after the call.
 */
import type { ApiErrorCode, ApiResult } from "./schemas";
import { clientIp, rateLimit } from "./rateLimit";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

const STATUS: Record<ApiErrorCode, number> = {
  bad_request: 400,
  too_large: 413,
  unsupported_type: 415,
  rate_limited: 429,
  timeout: 504,
  ai_unavailable: 502,
  unreadable: 422,
  invalid_ai_output: 502,
  not_configured: 503,
};

export function jsonResult<T>(r: ApiResult<T>, extraHeaders: Record<string, string> = {}): Response {
  return Response.json(r, {
    status: r.ok ? 200 : STATUS[r.error],
    headers: { "Cache-Control": "no-store", ...extraHeaders },
  });
}

export async function handleImageRoute<T>(
  req: Request,
  opts: { routeKey: string; perMinute: number; run: (base64: string, mimeType: string) => Promise<ApiResult<T>> },
): Promise<Response> {
  try {
    const rl = rateLimit(`${opts.routeKey}:${clientIp(req)}`, opts.perMinute, 60_000);
    if (!rl.ok) return jsonResult({ ok: false, error: "rate_limited" }, { "Retry-After": String(rl.retryAfterS) });

    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > MAX_IMAGE_BYTES + 64 * 1024) return jsonResult({ ok: false, error: "too_large" });

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return jsonResult({ ok: false, error: "bad_request" });
    }
    const file = form.get("image");
    if (!(file instanceof Blob) || file.size === 0) return jsonResult({ ok: false, error: "bad_request" });
    if (file.size > MAX_IMAGE_BYTES) return jsonResult({ ok: false, error: "too_large" });
    const mime = file.type || "image/jpeg";
    if (!ALLOWED.has(mime)) return jsonResult({ ok: false, error: "unsupported_type" });

    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const result = await opts.run(base64, mime);
    return jsonResult(result);
  } catch {
    // Never leak internals; never log the image.
    return jsonResult({ ok: false, error: "ai_unavailable" });
  }
}

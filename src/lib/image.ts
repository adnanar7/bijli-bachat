"use client";

/**
 * Client-side image compression with a native canvas (no library):
 * longest side ≤ 1600 px, JPEG quality 0.8. Also strips EXIF metadata
 * (GPS etc.) as a side effect of re-encoding.
 */
export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.8;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function compressImage(file: Blob): Promise<Blob> {
  const src = await loadBitmap(file);
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  ctx.drawImage(src, 0, 0, cw, ch);
  if ("close" in src) src.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", JPEG_QUALITY));
  canvas.width = canvas.height = 0; // free memory
  if (!blob) throw new Error("encode_failed");
  return blob;
}

const API_ERRORS = [
  "bad_request",
  "too_large",
  "unsupported_type",
  "rate_limited",
  "timeout",
  "ai_unavailable",
  "unreadable",
  "invalid_ai_output",
  "not_configured",
] as const;

/** Map any error code to a known, translated message key. */
export function apiErrorKey(code: string): `api.${(typeof API_ERRORS)[number]}` {
  return (API_ERRORS as readonly string[]).includes(code)
    ? (`api.${code}` as `api.${(typeof API_ERRORS)[number]}`)
    : "api.ai_unavailable";
}

/** POST an image to one of our API routes; returns the typed JSON result. */
export async function postImage<T>(url: string, image: Blob, timeoutMs: number): Promise<
  { ok: true; data: T } | { ok: false; error: string }
> {
  if (image.size > MAX_UPLOAD_BYTES) return { ok: false, error: "too_large" };
  const form = new FormData();
  form.append("image", image, "photo.jpg");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "POST", body: form, signal: ctrl.signal });
    const json = (await res.json().catch(() => null)) as { ok: boolean; data?: T; error?: string } | null;
    if (json && json.ok && json.data !== undefined) return { ok: true, data: json.data };
    return { ok: false, error: json?.error ?? (res.status === 429 ? "rate_limited" : "ai_unavailable") };
  } catch (e) {
    return { ok: false, error: e instanceof DOMException && e.name === "AbortError" ? "timeout" : "ai_unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

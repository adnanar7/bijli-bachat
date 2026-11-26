/**
 * Tiny in-memory sliding-window rate limiter, per key (IP + route).
 * Best-effort only: each serverless instance has its own memory.
 */
const hits = new Map<string, number[]>();
let lastSweep = 0;

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfterS: number } {
  if (now - lastSweep > windowMs) {
    for (const [k, v] of hits) if (v.every((t) => now - t > windowMs)) hits.delete(k);
    lastSweep = now;
  }
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return { ok: false, retryAfterS: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true, retryAfterS: 0 };
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Test helper. */
export function _resetRateLimit() {
  hits.clear();
  lastSweep = 0;
}

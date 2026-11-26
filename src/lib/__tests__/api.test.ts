import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { _resetRateLimit, rateLimit } from "../rateLimit";
import { handleImageRoute, MAX_IMAGE_BYTES } from "../imageRoute";
import { ExtractedBillSchema, MeterReadSchema } from "../schemas";

// Mock the Gemini SDK so no network is used.
const generateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  ThinkingLevel: { LOW: "LOW", MINIMAL: "MINIMAL" },
}));

const fieldNull = { value: null, confidence: 0 };
const validBill = {
  disco: { value: "LESCO", confidence: 0.95 },
  billingMonth: { value: "NOV 26", confidence: 0.9 },
  previousReading: { value: 1000, confidence: 0.9 },
  currentReading: { value: 1150, confidence: 0.9 },
  readingDate: { value: "07-11-26", confidence: 0.9 },
  previousReadingDate: fieldNull,
  unitsConsumed: { value: 150, confidence: 0.97 },
  sanctionedLoadKw: { value: 1, confidence: 0.6 },
  tariffCategory: { value: "A-1 Protected", confidence: 0.85 },
  isProtected: { value: true, confidence: 0.85 },
  energyCharge: { value: 1704.5, confidence: 0.9 },
  fixedCharge: { value: 300, confidence: 0.9 },
  taxesAndSurcharges: { value: [{ label: "GST", amount: 340 }], confidence: 0.8 },
  totalAmount: { value: 2344.5, confidence: 0.95 },
  dueDate: { value: "20-11-26", confidence: 0.9 },
};

function formReq(blob: Blob | null, headers: Record<string, string> = {}) {
  const fd = new FormData();
  if (blob) fd.append("image", blob, "a.jpg");
  return new Request("http://x/api/extract", { method: "POST", body: fd, headers: { "x-forwarded-for": "1.2.3.4", ...headers } });
}
const jpeg = (size = 100) => new Blob([new Uint8Array(size)], { type: "image/jpeg" });

describe("rateLimit", () => {
  beforeEach(() => _resetRateLimit());
  it("allows up to the limit per window, per key", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("a", 3, 60_000, 1000 + i).ok).toBe(true);
    expect(rateLimit("a", 3, 60_000, 1010).ok).toBe(false);
    expect(rateLimit("b", 3, 60_000, 1010).ok).toBe(true);
    expect(rateLimit("a", 3, 60_000, 62_000).ok).toBe(true); // window slid
  });
});

describe("schemas", () => {
  it("accepts a valid extraction and strips any PII-like extra fields", () => {
    const withPii = { ...validBill, customerName: { value: "X", confidence: 1 }, cnic: "123" };
    const r = ExtractedBillSchema.safeParse(withPii);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).not.toHaveProperty("customerName");
      expect(r.data).not.toHaveProperty("cnic");
    }
  });
  it("rejects malformed output", () => {
    expect(ExtractedBillSchema.safeParse({ ...validBill, unitsConsumed: { value: "150", confidence: 1 } }).success).toBe(false);
    expect(ExtractedBillSchema.safeParse({ ...validBill, unitsConsumed: { value: 150, confidence: 1.5 } }).success).toBe(false);
    expect(MeterReadSchema.safeParse({ reading: 123, confidence: 0.9, meterType: "smart" }).success).toBe(false);
    expect(MeterReadSchema.safeParse({ reading: null, confidence: 0, meterType: "unknown" }).success).toBe(true);
  });
});

describe("handleImageRoute safeguards", () => {
  beforeEach(() => _resetRateLimit());
  const ok = async () => ({ ok: true as const, data: { hello: 1 } });

  it("rejects a missing image", async () => {
    const res = await handleImageRoute(formReq(null), { routeKey: "t", perMinute: 5, run: ok });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, error: "bad_request" });
  });
  it("rejects images over 4 MB", async () => {
    const res = await handleImageRoute(formReq(jpeg(MAX_IMAGE_BYTES + 1)), { routeKey: "t", perMinute: 5, run: ok });
    expect((await res.json()).error).toBe("too_large");
  });
  it("rejects non-images", async () => {
    const res = await handleImageRoute(formReq(new Blob(["x"], { type: "text/plain" })), { routeKey: "t", perMinute: 5, run: ok });
    expect((await res.json()).error).toBe("unsupported_type");
  });
  it("rate limits per IP", async () => {
    const opts = { routeKey: "t", perMinute: 2, run: ok };
    expect((await handleImageRoute(formReq(jpeg()), opts)).status).toBe(200);
    expect((await handleImageRoute(formReq(jpeg()), opts)).status).toBe(200);
    const third = await handleImageRoute(formReq(jpeg()), opts);
    expect(third.status).toBe(429);
    expect(third.headers.get("Retry-After")).toBeTruthy();
  });
  it("never throws raw errors to the client", async () => {
    const res = await handleImageRoute(formReq(jpeg()), {
      routeKey: "t",
      perMinute: 5,
      run: async () => {
        throw new Error("secret internal detail");
      },
    });
    const body = await res.text();
    expect(body).not.toContain("secret");
    expect(JSON.parse(body)).toEqual({ ok: false, error: "ai_unavailable" });
  });
});

describe("generateJson", () => {
  const env = { ...process.env };
  beforeEach(() => {
    generateContent.mockReset();
    process.env.GEMINI_API_KEY = "test-key";
  });
  afterEach(() => {
    process.env = { ...env };
  });

  it("returns validated data", async () => {
    const { generateJson } = await import("../gemini");
    generateContent.mockResolvedValueOnce({ text: JSON.stringify({ reading: 4521, confidence: 0.92, meterType: "digital" }) });
    const r = await generateJson({ system: "s", parts: [{ text: "x" }], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 2000 });
    expect(r).toEqual({ ok: true, data: { reading: 4521, confidence: 0.92, meterType: "digital" } });
  });
  it("retries once on invalid output, then succeeds", async () => {
    const { generateJson } = await import("../gemini");
    generateContent
      .mockResolvedValueOnce({ text: "not json" })
      .mockResolvedValueOnce({ text: JSON.stringify({ reading: null, confidence: 0.1, meterType: "unknown" }) });
    const r = await generateJson({ system: "s", parts: [{ text: "x" }], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 2000 });
    expect(r.ok).toBe(true);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });
  it("gives a typed error after every model returns bad output", async () => {
    const { generateJson } = await import("../gemini");
    generateContent.mockResolvedValue({ text: JSON.stringify({ reading: "abc" }) });
    const r = await generateJson({ system: "s", parts: [{ text: "x" }], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 5000 });
    expect(r).toEqual({ ok: false, error: "invalid_ai_output" });
    expect(generateContent).toHaveBeenCalledTimes(3); // primary + 2 fallbacks
  });
  it("falls back to the second model when the primary is overloaded", async () => {
    const { generateJson, DEFAULT_MODEL, DEFAULT_FAST_MODEL } = await import("../gemini");
    generateContent
      .mockRejectedValueOnce(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'))
      .mockResolvedValueOnce({ text: JSON.stringify({ reading: 812, confidence: 0.9, meterType: "analog" }) });
    const r = await generateJson({ system: "s", parts: [{ text: "x" }], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 2000 });
    expect(r).toEqual({ ok: true, data: { reading: 812, confidence: 0.9, meterType: "analog" } });
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual([DEFAULT_MODEL, DEFAULT_FAST_MODEL]);
  });
  it("uses a valid thinking level per model", async () => {
    const { thinkingFor } = await import("../gemini");
    expect(thinkingFor("gemini-3.5-flash-lite", "minimal")).toEqual({ thinkingLevel: "MINIMAL" });
    expect(thinkingFor("gemini-3.8-flash", "minimal")).toEqual({ thinkingLevel: "LOW" }); // MINIMAL unsupported
    expect(thinkingFor("gemini-2.5-flash", "low")).toBeUndefined();
  });
  it("maps SDK failures and timeouts to typed errors", async () => {
    const { generateJson } = await import("../gemini");
    generateContent.mockRejectedValue(new Error("quota"));
    expect(await generateJson({ system: "s", parts: [], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 2000 })).toEqual({
      ok: false,
      error: "ai_unavailable",
    });
    generateContent.mockImplementationOnce(() => new Promise(() => {}));
    expect(await generateJson({ system: "s", parts: [], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 700 })).toEqual({
      ok: false,
      error: "timeout",
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  ThinkingLevel: { LOW: "LOW", MINIMAL: "MINIMAL" },
}));

const input = {
  units: 214,
  verdict: "Crossed",
  category: "protected",
  billTotal: 7432,
  cliffOneMonth: 3945,
  cliffSixMonths: 23671,
  unitsLeft: 0,
  lockMonths: 6,
  language: "en",
};

const call = async (body: unknown) => {
  const { POST } = await import("@/app/api/explain/route");
  const res = await POST(
    new Request("http://x/api/explain", { method: "POST", body: JSON.stringify(body), headers: { "x-forwarded-for": "9.9.9.9" } }),
  );
  return { status: res.status, json: await res.json() };
};

describe("/api/explain", () => {
  beforeEach(() => {
    generateContent.mockReset();
    process.env.GEMINI_API_KEY = "k";
  });

  it("returns AI wording when every number is allowed", async () => {
    generateContent.mockResolvedValueOnce({
      text: "You used 214 units, over the 200 limit. Staying at 200 would have saved about Rs 3,945. As per reports, higher rates may last 6 months, so check with your DISCO.",
    });
    const { json } = await call(input);
    expect(json.data.source).toBe("ai");
  });

  it("falls back to the template when the AI invents a number", async () => {
    generateContent.mockResolvedValueOnce({ text: "You used 214 units, which is 14 over the limit. You will pay Rs 11,377." });
    const { json } = await call(input);
    expect(json.data.source).toBe("template");
    expect(json.data.text).toContain("214");
  });

  it("falls back on SDK error or timeout", async () => {
    generateContent.mockRejectedValueOnce(new Error("boom"));
    expect((await call(input)).json.data.source).toBe("template");
  });

  it("rejects invalid input", async () => {
    expect((await call({ ...input, units: -1 })).status).toBe(400);
    expect((await call({ ...input, verdict: "Maybe" })).status).toBe(400);
  });
});

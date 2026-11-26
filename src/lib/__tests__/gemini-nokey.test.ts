import { describe, expect, it } from "vitest";
import { generateJson, generateText } from "../gemini";
import { MeterReadSchema } from "../schemas";

describe("without GEMINI_API_KEY", () => {
  it("returns not_configured / null instead of throwing", async () => {
    delete process.env.GEMINI_API_KEY;
    expect(await generateJson({ system: "s", parts: [], jsonSchema: {}, schema: MeterReadSchema, timeoutMs: 1000 })).toEqual({
      ok: false,
      error: "not_configured",
    });
    expect(await generateText({ system: "s", prompt: "p", timeoutMs: 1000 })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { checkNumbers, extractNumbers, guardExplanation, hasNumberWords, languageOk, normalizeDigits } from "../numberGuard";
import { allowedNumbers, templateExplanation } from "@/lib/explainTemplate";
import type { ExplainInput } from "@/lib/schemas";

const input: ExplainInput = {
  units: 192,
  verdict: "Warning",
  category: "protected",
  billTotal: 3010,
  cliffOneMonth: 3378,
  cliffSixMonths: 20271,
  unitsLeft: 8,
  lockMonths: 6,
  language: "ur",
};
const allowed = allowedNumbers(input);

describe("normalizeDigits / extractNumbers", () => {
  it("converts Urdu and Arabic-Indic digits to Western", () => {
    expect(normalizeDigits("۱۹۲ یونٹ")).toBe("192 یونٹ");
    expect(normalizeDigits("٣٬٣٧٨٫٥")).toBe("3,378.5");
  });
  it("extracts numbers with thousands separators and decimals", () => {
    expect(extractNumbers("Rs 3,378 and 20,271, plus 6 months and 12.5")).toEqual([3378, 20271, 6, 12.5]);
    expect(extractNumbers("۳٬۳۷۸ روپے")).toEqual([3378]);
    expect(extractNumbers("no numbers")).toEqual([]);
  });
});

describe("checkNumbers", () => {
  it("passes text that only uses allowed numbers", () => {
    expect(checkNumbers("You used 192 units, 8 left before 200. Going over could cost Rs 3,378.", allowed).ok).toBe(true);
    expect(checkNumbers("آپ نے ۱۹۲ یونٹ استعمال کیے۔", allowed).ok).toBe(true);
  });
  it("rejects any invented or computed number", () => {
    const r = checkNumbers("You used 192 units. That's Rs 15.7 per unit.", allowed);
    expect(r.ok).toBe(false);
    expect(r.offending).toEqual([15.7]);
    expect(checkNumbers("Bill could rise to Rs 6,388.", allowed).ok).toBe(false); // 3010 + 3378, computed
    expect(checkNumbers("آپ نے ۱۹۳ یونٹ استعمال کیے۔", allowed).ok).toBe(false);
  });
  it("accepts whole-number rounding of an allowed decimal", () => {
    expect(checkNumbers("about Rs 3378", [3377.6]).ok).toBe(true);
    expect(checkNumbers("about Rs 3377.6", [3377.6]).ok).toBe(true);
    expect(checkNumbers("about Rs 3370", [3377.6]).ok).toBe(false);
  });
  it("rejects spelled-out numbers that would bypass digit checks", () => {
    expect(hasNumberWords("about two hundred units")).toBe(true);
    expect(hasNumberWords("تقریباً تین ہزار روپے")).toBe(true);
    expect(hasNumberWords("50 percent more")).toBe(true);
    expect(checkNumbers("You saved half your bill", allowed).ok).toBe(false);
    expect(hasNumberWords("You are close to the limit.")).toBe(false);
    expect(hasNumberWords("دو سو یونٹ")).toBe(true);
  });
  it("does not flag ordinary Urdu words that contain number substrings", () => {
    // اچھی contains چھ, ساتھ contains سات, دستیاب contains دس, سوچ contains سو
    expect(hasNumberWords("اچھی بات ہے، گھر والوں کے ساتھ مل کر سوچیں۔ بجلی دستیاب ہے۔")).toBe(false);
    expect(hasNumberWords("someone often")).toBe(false);
  });
});

describe("guardExplanation", () => {
  const fallback = templateExplanation(input);
  it("falls back to the template on a bad number", () => {
    expect(guardExplanation("Your bill will be Rs 9,999.", allowed, fallback)).toMatchObject({ text: fallback, source: "template", reason: "numbers" });
  });
  it("falls back on empty / missing output", () => {
    expect(guardExplanation(null, allowed, fallback).source).toBe("template");
    expect(guardExplanation("  ", allowed, fallback).source).toBe("template");
  });
  it("returns normalized AI text when it passes", () => {
    const r = guardExplanation("آپ نے ۱۹۲ یونٹ استعمال کیے، 200 سے صرف 8 کم۔", allowed, fallback);
    expect(r).toEqual({ text: "آپ نے 192 یونٹ استعمال کیے، 200 سے صرف 8 کم۔", source: "ai" });
  });
  it("rejects wrong-language or mixed-language output", () => {
    const en = "You used 192 units, 8 left before 200.";
    const ur = "آپ نے 192 یونٹ استعمال کیے، 200 سے صرف 8 کم۔";
    expect(guardExplanation(en, allowed, fallback, "en").source).toBe("ai");
    expect(guardExplanation(ur, allowed, fallback, "ur").source).toBe("ai");
    expect(guardExplanation(`${en}\n\n${ur}`, allowed, fallback, "en").source).toBe("template"); // appended translation
    expect(guardExplanation(en, allowed, fallback, "ur").source).toBe("template");
    expect(guardExplanation(`${ur} You used 192 units, only 8 are left before the limit of 200 units.`, allowed, fallback, "ur").source).toBe("template");
    expect(languageOk("آپ کا بل Rs 3,010 ہے، اپنی DISCO سے تصدیق کریں۔", "ur")).toBe(true);
  });
  it("the deterministic templates always pass their own guard (every verdict, both languages)", () => {
    for (const verdict of ["Safe", "Warning", "Crossed", "LockedOut"] as const) {
      for (const language of ["ur", "en"] as const) {
        const i = { ...input, verdict, language };
        const t = templateExplanation(i);
        expect(checkNumbers(t, allowedNumbers(i)), `${verdict}/${language}: ${t}`).toMatchObject({ ok: true });
        expect(languageOk(t, language), `${verdict}/${language} language`).toBe(true);
      }
    }
  });
});

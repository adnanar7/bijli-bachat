import { describe, expect, it } from "vitest";
import { buildSample, SAMPLE_IDS } from "@/data/samples";
import { analyzeBill } from "@/lib/billModel";
import { checkBill } from "../sanity";
import { ConfirmedBillSchema } from "@/lib/schemas";

const today = "2026-11-26";
const expected = { safe: "Safe", warning: "Warning", crossed: "Crossed", lockedout: "LockedOut" } as const;

describe("sample bills", () => {
  for (const id of SAMPLE_IDS) {
    it(`${id} is valid, consistent and has the intended verdict`, () => {
      const b = buildSample(id, today);
      expect(ConfirmedBillSchema.safeParse(b).success).toBe(true);
      const a = analyzeBill(b);
      expect(a.verdict).toBe(expected[id]);
      // Engine-generated → our calc must match the "printed" sample exactly.
      expect(a.compare.overall).toBe("match");
      expect(checkBill({ ...b, taxes: b.taxes.map((x) => x.amount) })).toEqual([]);
    });
  }
  it("uses the required unit counts", () => {
    expect(SAMPLE_IDS.map((id) => buildSample(id, today).unitsConsumed)).toEqual([120, 192, 214, 165]);
  });
});

import { describe, expect, it } from "vitest";
import { compareWithPrinted, computeEnergy, computeFixed } from "../tariff";
import { isFilled, realBills } from "./realBills.fixtures";

const allFilled = realBills.length > 0 && realBills.every(isFilled);

// Skipped until the owner fills realBills.fixtures.ts from real bills.
describe.skipIf(!allFilled)("engine vs real printed bills", () => {
  for (const f of realBills) {
    it(`${f.label}: energy and fixed match within Rs 5`, () => {
      const units = f.units!;
      const cat = f.category!;
      const energy = computeEnergy(units, cat);
      const fixed = computeFixed(units, cat, f.sanctionedLoadKw!);
      const r = compareWithPrinted({ energy, fixed }, { energy: f.printedEnergy, fixed: f.printedFixed });
      expect(r.lines[0].status, `energy computed ${energy} vs printed ${f.printedEnergy}`).toBe("match");
      expect(r.lines[1].status, `fixed computed ${fixed} vs printed ${f.printedFixed}`).toBe("match");
    });
  }
});

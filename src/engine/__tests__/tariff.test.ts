import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  cliffCost,
  compareWithPrinted,
  computeBill,
  computeEnergy,
  computeFixed,
  effectiveCategory,
  energyBreakdown,
  makeConfig,
  taxRatioFromBill,
  verdict,
  type Category,
} from "../tariff";

// Expected values are hand-computed from the slab tables in tariff.config.json.
// Protected 1-100 @10.54, 101-200 @13.01.
// Non-protected 1-100 @22.44, 101-200 @28.91, 201-300 @33.10, 301-400 @38.00,
// 401-500 @40.42, 501-600 @42.84, 601-700 @45.27, 701+ @47.69.
const BOUNDARIES = [0, 1, 100, 101, 199, 200, 201, 300, 301, 700, 701] as const;

const incremental: Record<Category, Record<number, number>> = {
  protected: {
    0: 0,
    1: 10.54,
    100: 1054,
    101: 1067.01,
    199: 2341.99,
    200: 2355,
    // > 200 → protection lost, billed at non-protected rates
    201: 5168.1,
    300: 8445,
    301: 8483,
    700: 25098,
    701: 25145.69,
  },
  non_protected: {
    0: 0,
    1: 22.44,
    100: 2244,
    101: 2272.91,
    199: 5106.09,
    200: 5135,
    201: 5168.1,
    300: 8445,
    301: 8483,
    700: 25098,
    701: 25145.69,
  },
};

const allUnits: Record<Category, Record<number, number>> = {
  protected: {
    0: 0,
    1: 10.54,
    100: 1054,
    101: 1314.01,
    199: 2588.99,
    200: 2602,
    201: 6653.1,
    300: 9930,
    301: 11438,
    700: 31689,
    701: 33430.69,
  },
  non_protected: {
    0: 0,
    1: 22.44,
    100: 2244,
    101: 2919.91,
    199: 5753.09,
    200: 5782,
    201: 6653.1,
    300: 9930,
    301: 11438,
    700: 31689,
    701: 33430.69,
  },
};

describe("config", () => {
  it("has the documented defaults", () => {
    expect(DEFAULT_CONFIG.slabMode).toBe("incremental");
    expect(DEFAULT_CONFIG.nonProtectedSlabMode).toBe("all_units_at_slab_rate");
    expect(DEFAULT_CONFIG.fixedChargeBasis).toBe("per_kw");
    expect(DEFAULT_CONFIG.protectedLimit).toBe(200);
    expect(DEFAULT_CONFIG.lockMonths).toBe(6);
    expect(DEFAULT_CONFIG.warnAt).toBe(180);
    expect(DEFAULT_CONFIG.safetyLine).toBe(195);
  });
});

describe("computeEnergy — incremental", () => {
  const cfg = makeConfig({ slabMode: "incremental", nonProtectedSlabMode: "incremental" });
  for (const cat of ["protected", "non_protected"] as const) {
    for (const u of BOUNDARIES) {
      it(`${cat} @ ${u} units`, () => {
        expect(computeEnergy(u, cat, cfg)).toBeCloseTo(incremental[cat][u], 2);
      });
    }
  }
  it("breakdown lines sum to the total", () => {
    const lines = energyBreakdown(350, "non_protected", cfg);
    expect(lines.map((l) => l.units)).toEqual([100, 100, 100, 50]);
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBeCloseTo(computeEnergy(350, "non_protected", cfg), 2);
  });
});

describe("computeEnergy — all_units_at_slab_rate", () => {
  const cfg = makeConfig({ slabMode: "all_units_at_slab_rate", nonProtectedSlabMode: "all_units_at_slab_rate" });
  for (const cat of ["protected", "non_protected"] as const) {
    for (const u of BOUNDARIES) {
      it(`${cat} @ ${u} units`, () => {
        expect(computeEnergy(u, cat, cfg)).toBeCloseTo(allUnits[cat][u], 2);
      });
    }
  }
});

describe("energy is non-decreasing in units", () => {
  for (const mode of ["incremental", "all_units_at_slab_rate"] as const) {
    it(mode, () => {
      const cfg = makeConfig({ slabMode: mode, nonProtectedSlabMode: mode });
      for (const cat of ["protected", "non_protected"] as const) {
        let prev = -1;
        for (let u = 0; u <= 800; u++) {
          const e = computeEnergy(u, cat, cfg);
          expect(e).toBeGreaterThanOrEqual(prev);
          prev = e;
        }
      }
    });
  }
});

describe("effectiveCategory", () => {
  it("200 stays protected, 201 loses protection", () => {
    expect(effectiveCategory(200, "protected")).toBe("protected");
    expect(effectiveCategory(201, "protected")).toBe("non_protected");
    expect(effectiveCategory(50, "non_protected")).toBe("non_protected");
  });
});

describe("computeFixed — flat_by_bracket", () => {
  const cfg = makeConfig({ fixedChargeBasis: "flat_by_bracket" });
  const cases: Array<[Category, number, number]> = [
    ["protected", 0, 200],
    ["protected", 100, 200],
    ["protected", 101, 300],
    ["protected", 200, 300],
    ["protected", 201, 350], // lost protection → non-protected ≤300 bracket
    ["non_protected", 1, 275],
    ["non_protected", 100, 275],
    ["non_protected", 101, 300],
    ["non_protected", 200, 300],
    ["non_protected", 201, 350],
    ["non_protected", 300, 350],
    ["non_protected", 301, 350], // placeholder bracket
  ];
  for (const [cat, u, exp] of cases) {
    it(`${cat} @ ${u} → ${exp}`, () => expect(computeFixed(u, cat, 3, cfg)).toBe(exp));
  }
  it("ignores load (even invalid) in flat mode", () => {
    expect(computeFixed(150, "protected", 0, cfg)).toBe(300);
  });
});

describe("computeFixed — per_kw", () => {
  const cfg = makeConfig({ fixedChargeBasis: "per_kw" });
  it("multiplies bracket amount by sanctioned load", () => {
    expect(computeFixed(100, "protected", 1, cfg)).toBe(200);
    expect(computeFixed(100, "protected", 2, cfg)).toBe(400);
    expect(computeFixed(150, "protected", 1.5, cfg)).toBe(450);
    expect(computeFixed(250, "non_protected", 2, cfg)).toBe(700);
  });
  it("rejects a missing / zero / negative load", () => {
    expect(() => computeFixed(100, "protected", 0, cfg)).toThrow(RangeError);
    expect(() => computeFixed(100, "protected", -1, cfg)).toThrow(RangeError);
    expect(() => computeFixed(100, "protected", Number.NaN, cfg)).toThrow(RangeError);
  });
});

describe("input validation", () => {
  it("rejects negative or non-finite units", () => {
    expect(() => computeEnergy(-1, "protected")).toThrow(RangeError);
    expect(() => computeEnergy(Number.POSITIVE_INFINITY, "protected")).toThrow(RangeError);
    expect(() => verdict(Number.NaN, "protected")).toThrow(RangeError);
  });
});

describe("computeBill", () => {
  const cfg = makeConfig({ slabMode: "incremental", nonProtectedSlabMode: "incremental", fixedChargeBasis: "per_kw" });
  it("adds energy + fixed with no taxes when ratio is 0", () => {
    const b = computeBill({ units: 200, category: "protected", sanctionedLoadKw: 1, taxRatio: 0 }, cfg);
    expect(b.energy).toBeCloseTo(2355, 2);
    expect(b.fixed).toBe(300);
    expect(b.total).toBeCloseTo(2655, 2);
    expect(b.lostProtection).toBe(false);
  });
  it("approximates taxes from the ratio", () => {
    const b = computeBill({ units: 100, category: "protected", sanctionedLoadKw: 1, taxRatio: 0.25 }, cfg);
    // base = 1054 + 200 = 1254; taxes = 313.5
    expect(b.base).toBeCloseTo(1254, 2);
    expect(b.taxesApprox).toBeCloseTo(313.5, 2);
    expect(b.total).toBeCloseTo(1567.5, 2);
  });
  it("flags lost protection at 201", () => {
    const b = computeBill({ units: 201, category: "protected", sanctionedLoadKw: 1, taxRatio: 0 }, cfg);
    expect(b.lostProtection).toBe(true);
    expect(b.effectiveCategory).toBe("non_protected");
    expect(b.total).toBeCloseTo(5168.1 + 350, 2);
  });
  it("treats invalid tax ratios as 0", () => {
    const b = computeBill({ units: 50, category: "protected", sanctionedLoadKw: 1, taxRatio: -0.3 }, cfg);
    expect(b.taxesApprox).toBe(0);
  });
});

describe("taxRatioFromBill", () => {
  it("derives the ratio", () => {
    expect(taxRatioFromBill({ energy: 1000, fixed: 200, total: 1500 })).toBeCloseTo(0.25, 6);
  });
  it("returns null with missing data and clamps negatives", () => {
    expect(taxRatioFromBill({ energy: null, fixed: 200, total: 1500 })).toBeNull();
    expect(taxRatioFromBill({ energy: 0, fixed: 0, total: 10 })).toBeNull();
    expect(taxRatioFromBill({ energy: 1000, fixed: 200, total: 1000 })).toBe(0);
  });
});

describe("cliffCost", () => {
  const cfg = makeConfig({ slabMode: "incremental", nonProtectedSlabMode: "incremental", fixedChargeBasis: "per_kw" });
  it("is positive at 201 with hand-checked values", () => {
    const c = cliffCost({ unitsActual: 201, sanctionedLoadKw: 1, taxRatio: 0 }, cfg);
    expect(c.billProtectedAt200).toBeCloseTo(2655, 2);
    expect(c.billNonProtectedAtActual).toBeCloseTo(5518.1, 2);
    expect(c.oneMonthCliff).toBeCloseTo(2863.1, 2);
    expect(c.lockCost6Months).toBeCloseTo(2863.1 * 6, 2);
    expect(c.oneMonthCliff).toBeGreaterThan(0);
  });
  for (const mode of ["incremental", "all_units_at_slab_rate"] as const) {
    for (const basis of ["flat_by_bracket", "per_kw"] as const) {
      it(`is monotonic non-decreasing in units (${mode}, ${basis})`, () => {
        const c2 = makeConfig({ slabMode: mode, nonProtectedSlabMode: mode, fixedChargeBasis: basis });
        let prev = -Infinity;
        for (let u = 201; u <= 800; u++) {
          const c = cliffCost({ unitsActual: u, sanctionedLoadKw: 2, taxRatio: 0.2 }, c2);
          expect(c.oneMonthCliff).toBeGreaterThan(0);
          expect(c.oneMonthCliff).toBeGreaterThanOrEqual(prev);
          prev = c.oneMonthCliff;
        }
      });
    }
  }
  it("scales with the tax ratio", () => {
    const a = cliffCost({ unitsActual: 220, sanctionedLoadKw: 1, taxRatio: 0 }, cfg);
    const b = cliffCost({ unitsActual: 220, sanctionedLoadKw: 1, taxRatio: 0.3 }, cfg);
    expect(b.oneMonthCliff).toBeCloseTo(a.oneMonthCliff * 1.3, 1);
  });
});

describe("verdict", () => {
  const cases: Array<[number, Category, string]> = [
    [0, "protected", "Safe"],
    [179, "protected", "Safe"],
    [180, "protected", "Warning"],
    [199, "protected", "Warning"],
    [200, "protected", "Warning"],
    [201, "protected", "Crossed"],
    [500, "protected", "Crossed"],
    [0, "non_protected", "LockedOut"],
    [150, "non_protected", "LockedOut"],
    [200, "non_protected", "LockedOut"],
    [201, "non_protected", "Crossed"],
  ];
  for (const [u, cat, exp] of cases) {
    it(`${u} ${cat} → ${exp}`, () => expect(verdict(u, cat)).toBe(exp));
  }
});

describe("compareWithPrinted", () => {
  it("matches within tolerance", () => {
    const r = compareWithPrinted({ energy: 2355, fixed: 300 }, { energy: 2352, fixed: 300, taxesTotal: 500, total: 3157 });
    expect(r.overall).toBe("match");
    expect(r.lines.map((l) => l.status)).toEqual(["match", "match", "match"]);
  });
  it("flags a mismatch beyond tolerance", () => {
    const r = compareWithPrinted({ energy: 2355, fixed: 300 }, { energy: 2300, fixed: 300 });
    expect(r.overall).toBe("mismatch");
    expect(r.lines[0]).toMatchObject({ status: "mismatch", diff: 55 });
    expect(r.lines[2].status).toBe("missing");
  });
  it("is unknown when nothing printed", () => {
    expect(compareWithPrinted({ energy: 1, fixed: 1 }, {}).overall).toBe("unknown");
  });
  it("respects a custom tolerance", () => {
    expect(compareWithPrinted({ energy: 100, fixed: 0 }, { energy: 108 }, 10).overall).toBe("match");
    expect(compareWithPrinted({ energy: 100, fixed: 0 }, { energy: 108 }).overall).toBe("mismatch");
  });
});

import { describe, expect, it } from "vitest";
import { daysUntilExceeds, project, type ProjectionInput, type Projection } from "../projection";

const base: Omit<ProjectionInput, "readings"> = {
  prevReading: 10_000,
  prevDate: "2026-11-01",
  nextDate: "2026-12-01", // 30-day cycle
  category: "protected",
  sanctionedLoadKw: 1,
  taxRatio: 0,
  today: "2026-11-16",
};

function ok(input: ProjectionInput): Projection {
  const r = project(input);
  if (!r.ok) throw new Error("expected ok, got " + r.errors.join(","));
  return r;
}

describe("project — one reading (±15 %)", () => {
  // 15 days elapsed, 90 units → 6/day; 15 days remain.
  const p = ok({ ...base, readings: [{ date: "2026-11-16", reading: 10_090 }] });
  it("computes elapsed / remaining / so far", () => {
    expect(p.unitsSoFar).toBe(90);
    expect(p.daysElapsed).toBe(15);
    expect(p.daysRemaining).toBe(15);
    expect(p.cycleDays).toBe(30);
  });
  it("projects a ±15 % range around the average rate", () => {
    expect(p.rate!.expected).toBeCloseTo(6, 6);
    expect(p.projected.expected).toBeCloseTo(180, 6);
    expect(p.projected.low).toBeCloseTo(90 + 5.1 * 15, 6); // 166.5
    expect(p.projected.high).toBeCloseTo(90 + 6.9 * 15, 6); // 193.5
    expect(p.warnings).toContain("single_reading");
  });
  it("gives daily budgets to 195 and 200", () => {
    expect(p.unitsLeftSafety).toBe(105);
    expect(p.dailyBudgetSafety).toBeCloseTo(7, 6);
    expect(p.dailyBudgetHard).toBeCloseTo(110 / 15, 6);
  });
  it("uses the HIGH end for the verdict", () => {
    expect(p.projectedVerdict).toBe("Warning"); // 193.5
    expect(p.expectedCrossingDate).toBeNull();
  });
  it("prices the projection through the engine", () => {
    expect(p.billExpected.units).toBeCloseTo(180, 6);
    expect(p.cliff.unitsActual).toBe(201);
    expect(p.cliff.oneMonthCliff).toBeGreaterThan(0);
  });
});

describe("project — multiple readings use recent segment rates", () => {
  // segments: 11-01→11-06: 50 u / 5 d = 10/d ; 11-06→11-11: 20/5 = 4/d ; 11-11→11-16: 30/5 = 6/d
  const p = ok({
    ...base,
    readings: [
      { date: "2026-11-11", reading: 10_070 },
      { date: "2026-11-06", reading: 10_050 }, // unsorted on purpose
      { date: "2026-11-16", reading: 10_100 },
    ],
  });
  it("low/high come from min/max of recent segments", () => {
    expect(p.rate!.low).toBeCloseTo(4, 6);
    expect(p.rate!.high).toBeCloseTo(10, 6);
    expect(p.rate!.expected).toBeCloseTo(100 / 15, 6);
    expect(p.projected.low).toBeCloseTo(160, 6);
    expect(p.projected.high).toBeCloseTo(250, 6);
    expect(p.warnings).not.toContain("single_reading");
  });
  it("finds crossing dates", () => {
    // expected 6.667/d: need >100 more → floor(100/6.667)+1 = 16 days → beyond 15 remaining
    expect(p.expectedCrossingDate).toBeNull();
    // high 10/d → floor(100/10)+1 = 11 days after 11-16
    expect(p.earliestCrossingDate).toBe("2026-11-27");
    expect(p.projectedVerdict).toBe("Crossed");
  });
});

describe("project — crossing date at expected rate", () => {
  it("reports when the expected projection exceeds 200", () => {
    // 10 days, 100 units → 10/d; 20 days remain → expected 300
    const p = ok({ ...base, today: "2026-11-11", readings: [{ date: "2026-11-11", reading: 10_100 }] });
    expect(p.projected.expected).toBeCloseTo(300, 6);
    expect(p.expectedCrossingDate).toBe("2026-11-22"); // floor(100/10)+1 = 11 days
  });
});

describe("project — edge cases", () => {
  it("zero days elapsed: no rate, no crash", () => {
    const p = ok({ ...base, today: "2026-11-01", readings: [{ date: "2026-11-01", reading: 10_005 }] });
    expect(p.rate).toBeNull();
    expect(p.warnings).toContain("zero_days");
    expect(p.projected).toEqual({ low: 5, expected: 5, high: 5 });
    expect(p.dailyBudgetSafety).toBeCloseTo(190 / 30, 6);
  });
  it("reading lower than previous → error (typo or meter reset)", () => {
    const r = project({ ...base, readings: [{ date: "2026-11-10", reading: 9_990 }] });
    expect(r).toEqual({ ok: false, errors: ["reading_below_previous"] });
  });
  it("decreasing readings → error", () => {
    const r = project({
      ...base,
      readings: [
        { date: "2026-11-05", reading: 10_050 },
        { date: "2026-11-10", reading: 10_040 },
      ],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toContain("readings_decreasing");
  });
  it("future-dated reading → error", () => {
    const r = project({ ...base, readings: [{ date: "2026-11-20", reading: 10_050 }] });
    expect(r.ok === false && r.errors).toEqual(["future_reading"]);
  });
  it("reading before the cycle → error", () => {
    const r = project({ ...base, readings: [{ date: "2026-10-30", reading: 10_050 }] });
    expect(r.ok === false && r.errors).toContain("reading_before_cycle");
  });
  it("no readings / bad dates → error", () => {
    expect(project({ ...base, readings: [] })).toEqual({ ok: false, errors: ["no_readings"] });
    expect(project({ ...base, nextDate: "2026-10-01", readings: [] })).toEqual({ ok: false, errors: ["next_before_prev"] });
    expect(project({ ...base, prevDate: "nope", readings: [] })).toEqual({ ok: false, errors: ["invalid_dates"] });
  });
  it("already over 200", () => {
    const p = ok({ ...base, readings: [{ date: "2026-11-16", reading: 10_210 }] });
    expect(p.alreadyCrossed).toBe(true);
    expect(p.warnings).toContain("already_crossed");
    expect(p.dailyBudgetSafety).toBe(0);
    expect(p.expectedCrossingDate).toBeNull();
    expect(p.projectedVerdict).toBe("Crossed");
    expect(p.billExpected.lostProtection).toBe(true);
  });
  it("cycle longer than 35 days → warning", () => {
    const p = ok({ ...base, nextDate: "2026-12-08", readings: [{ date: "2026-11-16", reading: 10_090 }] });
    expect(p.cycleDays).toBe(37);
    expect(p.warnings).toContain("long_cycle");
  });
  it("reading after the expected next date → no days remain", () => {
    const p = ok({ ...base, nextDate: "2026-11-10", today: "2026-11-16", readings: [{ date: "2026-11-16", reading: 10_090 }] });
    expect(p.daysRemaining).toBe(0);
    expect(p.warnings).toContain("past_next_date");
    expect(p.dailyBudgetSafety).toBeNull();
    expect(p.projected.expected).toBe(90);
  });
  it("non-protected households still get a verdict (LockedOut until > 200)", () => {
    const p = ok({ ...base, category: "non_protected", readings: [{ date: "2026-11-16", reading: 10_050 }] });
    expect(p.projectedVerdict).toBe("LockedOut");
  });
});

describe("daysUntilExceeds", () => {
  it("is the first day strictly above the limit", () => {
    expect(daysUntilExceeds(190, 5, 200)).toBe(3); // 195, 200, 205
    expect(daysUntilExceeds(190, 3, 200)).toBe(4); // 193,196,199,202
    expect(daysUntilExceeds(201, 5, 200)).toBe(0);
    expect(daysUntilExceeds(100, 0, 200)).toBeNull();
  });
});

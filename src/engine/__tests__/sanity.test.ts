import { describe, expect, it } from "vitest";
import { categoryFromText, checkBill, checkMeterReading, hasBlocking } from "../sanity";
import { addDays, daysBetween, parseDateLoose } from "../dates";

const good = {
  previousReading: 1000,
  currentReading: 1150,
  unitsConsumed: 150,
  sanctionedLoadKw: 1,
  energyCharge: 1704.5,
  fixedCharge: 300,
  taxes: [400],
  totalAmount: 2404.5,
  isProtected: true,
  tariffCategory: "Residential Protected",
  readingDate: "2026-11-07",
  previousReadingDate: "2026-10-08",
  dueDate: "2026-11-20",
};

const codes = (b: Parameters<typeof checkBill>[0]) => checkBill(b).map((i) => i.code);

describe("checkBill", () => {
  it("passes a consistent bill", () => {
    expect(checkBill(good)).toEqual([]);
  });
  it("flags readings that don't add up to units", () => {
    const issues = checkBill({ ...good, unitsConsumed: 160 });
    expect(issues[0]).toMatchObject({ code: "readings_units_mismatch", data: { diff: 150, units: 160 } });
  });
  it("flags current < previous", () => {
    expect(codes({ ...good, currentReading: 900 })).toContain("reading_order");
  });
  it("warns when energy + fixed + taxes is far from total", () => {
    const issues = checkBill({ ...good, totalAmount: 3000 });
    expect(issues.map((i) => i.code)).toEqual(["total_mismatch"]);
    expect(issues[0].severity).toBe("warning");
  });
  it("tolerates small rounding in the total", () => {
    expect(codes({ ...good, totalAmount: 2410 })).not.toContain("total_mismatch");
  });
  it("flags category text that disagrees with isProtected", () => {
    expect(codes({ ...good, tariffCategory: "Non-Protected" })).toContain("category_conflict");
    expect(codes({ ...good, isProtected: false, tariffCategory: "Un-protected" })).not.toContain("category_conflict");
  });
  it("flags unparseable and out-of-order dates", () => {
    expect(codes({ ...good, dueDate: "sometime" })).toContain("date_invalid");
    expect(codes({ ...good, previousReadingDate: "2026-11-09" })).toContain("date_order");
    expect(codes({ ...good, dueDate: "20-Nov-26" })).not.toContain("date_invalid");
  });
  it("blocks on missing required fields", () => {
    const issues = checkBill({ ...good, unitsConsumed: null, sanctionedLoadKw: 0, isProtected: null });
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(["units_missing", "load_missing", "category_missing"]));
    expect(hasBlocking(issues)).toBe(true);
    expect(hasBlocking(checkBill({ ...good, totalAmount: 9999 }))).toBe(false);
  });
});

describe("categoryFromText", () => {
  it("reads protected / non-protected / unknown", () => {
    expect(categoryFromText("A-1 Protected")).toBe(true);
    expect(categoryFromText("NON-PROTECTED")).toBe(false);
    expect(categoryFromText("Unprotected")).toBe(false);
    expect(categoryFromText("Residential")).toBeNull();
    expect(categoryFromText(null)).toBeNull();
  });
});

describe("checkMeterReading", () => {
  const base = { previousReading: 5000, previousDate: "2026-11-01", today: "2026-11-15" };
  it("accepts a sensible reading", () => {
    expect(checkMeterReading({ ...base, reading: 5080, date: "2026-11-15" })).toEqual([]);
  });
  it("rejects a reading below the previous one", () => {
    expect(checkMeterReading({ ...base, reading: 4990, date: "2026-11-15" }).map((i) => i.code)).toContain("below_previous");
  });
  it("rejects 40+ units per day", () => {
    const r = checkMeterReading({ ...base, reading: 5000 + 14 * 40, date: "2026-11-15" });
    expect(r.map((i) => i.code)).toContain("rate_too_high");
    expect(checkMeterReading({ ...base, reading: 5000 + 14 * 39, date: "2026-11-15" })).toEqual([]);
  });
  it("rejects future dates and dates before the cycle", () => {
    expect(checkMeterReading({ ...base, reading: 5010, date: "2026-11-16" }).map((i) => i.code)).toContain("future_date");
    expect(checkMeterReading({ ...base, reading: 5010, date: "2026-10-30" }).map((i) => i.code)).toContain("before_cycle");
  });
  it("handles same-day readings without dividing by zero", () => {
    expect(checkMeterReading({ ...base, reading: 5010, date: "2026-11-01" })).toEqual([]);
    expect(checkMeterReading({ ...base, reading: 5050, date: "2026-11-01" }).map((i) => i.code)).toContain("rate_too_high");
  });
  it("rejects a missing reading", () => {
    expect(checkMeterReading({ ...base, reading: null, date: "2026-11-15" }).map((i) => i.code)).toEqual(["reading_missing"]);
  });
});

describe("dates", () => {
  it("parses common bill formats", () => {
    expect(parseDateLoose("2026-11-07")).toBe("2026-11-07");
    expect(parseDateLoose("07-11-2026")).toBe("2026-11-07");
    expect(parseDateLoose("07/11/26")).toBe("2026-11-07");
    expect(parseDateLoose("07-Nov-26")).toBe("2026-11-07");
    expect(parseDateLoose("7 November 2026")).toBe("2026-11-07");
    expect(parseDateLoose("Nov 7, 2026")).toBe("2026-11-07");
    expect(parseDateLoose("31-02-2026")).toBeNull();
    expect(parseDateLoose("garbage")).toBeNull();
  });
  it("does day math", () => {
    expect(daysBetween("2026-10-08", "2026-11-07")).toBe(30);
    expect(addDays("2026-12-20", 30)).toBe("2027-01-19");
  });
});

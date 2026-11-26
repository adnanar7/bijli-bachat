import { describe, expect, it } from "vitest";
import { calibrate, generatePlan, unitsPerMonth, whatIfDeltaPerDay, type Appliance } from "../appliances";
import { computeBill } from "../tariff";
import { defaultAppliances } from "@/data/appliances";
import { project } from "../projection";

const mk = (p: Partial<Appliance> & Pick<Appliance, "id" | "watts" | "hoursPerDay">): Appliance => ({
  kind: "custom",
  count: 1,
  duty: 1,
  essential: false,
  ...p,
});

const billFor = (u: number) => computeBill({ units: u, category: "protected", sanctionedLoadKw: 1, taxRatio: 0 }).total;

describe("unitsPerMonth", () => {
  it("watts × hours × 30 / 1000, with count and duty", () => {
    expect(unitsPerMonth(mk({ id: "m", watts: 750, hoursPerDay: 1 }))).toBeCloseTo(22.5, 6);
    expect(unitsPerMonth(mk({ id: "f", watts: 150, hoursPerDay: 24, duty: 0.4 }))).toBeCloseTo(43.2, 6);
    expect(unitsPerMonth(mk({ id: "fans", watts: 75, hoursPerDay: 10, count: 3 }))).toBeCloseTo(67.5, 6);
    expect(unitsPerMonth(mk({ id: "x", watts: 100, hoursPerDay: 30 }))).toBeCloseTo(72, 6); // hours clamp to 24
  });
  it("default presets match the brief", () => {
    const d = Object.fromEntries(defaultAppliances().map((a) => [a.id, a]));
    expect(d.motor.watts).toBe(750);
    expect(d.ac.watts).toBe(1500);
    expect(d.fridge).toMatchObject({ watts: 150, hoursPerDay: 24, duty: 0.4, essential: true });
    expect(d.fans.watts).toBe(75);
    expect(d.iron.watts).toBe(1000);
    expect(d.geyser.watts).toBe(1500);
  });
});

describe("calibrate", () => {
  const apps = [mk({ id: "a", watts: 1000, hoursPerDay: 2 }), mk({ id: "b", watts: 500, hoursPerDay: 2 })]; // 60 + 30 = 90
  it("below the bill: shows other loads, does NOT scale up", () => {
    const c = calibrate(apps, 150);
    expect(c.scale).toBe(1);
    expect(c.tooHigh).toBe(false);
    expect(c.otherLoads).toBeCloseTo(60, 6);
    expect(c.perAppliance.a).toBeCloseTo(60, 6);
  });
  it("above the bill: scales down proportionally and flags it", () => {
    const c = calibrate(apps, 45);
    expect(c.tooHigh).toBe(true);
    expect(c.scale).toBeCloseTo(0.5, 6);
    expect(c.otherLoads).toBe(0);
    expect(c.perAppliance.a + c.perAppliance.b).toBeCloseTo(45, 6);
  });
});

describe("whatIfDeltaPerDay", () => {
  it("reflects hour changes (scaled)", () => {
    const apps = [mk({ id: "ac", watts: 1500, hoursPerDay: 4 })];
    expect(whatIfDeltaPerDay(apps, { ac: 3 }, 1)).toBeCloseTo(-1.5, 6);
    expect(whatIfDeltaPerDay(apps, { ac: 5 }, 0.5)).toBeCloseTo(0.75, 6);
    expect(whatIfDeltaPerDay(apps, {}, 1)).toBe(0);
  });
  it("feeds the projection engine", () => {
    const base = {
      prevReading: 0,
      prevDate: "2026-11-01",
      nextDate: "2026-12-01",
      readings: [{ date: "2026-11-16", reading: 105 }],
      category: "protected" as const,
      sanctionedLoadKw: 1,
      taxRatio: 0,
      today: "2026-11-16",
    };
    const before = project(base);
    const after = project({ ...base, rateAdjustPerDay: -1.5 });
    if (!before.ok || !after.ok) throw new Error("projection failed");
    expect(before.projected.expected).toBeCloseTo(210, 6);
    expect(after.projected.expected).toBeCloseTo(210 - 1.5 * 15, 6);
    expect(before.expectedCrossingDate).not.toBeNull();
    expect(after.expectedCrossingDate).toBeNull();
  });
});

describe("generatePlan", () => {
  const apps: Appliance[] = [
    mk({ id: "motor", kind: "motor", watts: 750, hoursPerDay: 1 }),
    mk({ id: "ac", kind: "ac", watts: 1500, hoursPerDay: 4 }),
    mk({ id: "fridge", kind: "fridge", watts: 150, hoursPerDay: 24, duty: 0.4, essential: true }),
    mk({ id: "fans", kind: "fans", watts: 75, hoursPerDay: 10, count: 3 }),
  ];

  it("no plan needed when already under target", () => {
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 190, days: 30, target: 195, billFor });
    expect(p).toMatchObject({ needed: 0, reached: true, lines: [] });
  });

  it("cuts the highest units-per-minute appliance first, in 15-minute steps", () => {
    // needed 10 units over 30 days. AC: 1.5 kWh/h → 0.75 units per 15-min step per day ×30 = 11.25 units
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 205, days: 30, target: 195, billFor });
    expect(p.reached).toBe(true);
    expect(p.lines).toHaveLength(1);
    expect(p.lines[0]).toMatchObject({ id: "ac", minutesPerDay: 15 });
    expect(p.lines[0].units).toBeCloseTo(11.25, 6);
  });

  it("never cuts essential appliances", () => {
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 400, days: 30, target: 195, billFor });
    expect(p.lines.map((l) => l.id)).not.toContain("fridge");
  });

  it("respects the 50 % cap and says honestly when the target is out of reach", () => {
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 400, days: 30, target: 195, billFor });
    expect(p.reached).toBe(false);
    const ac = p.lines.find((l) => l.id === "ac")!;
    expect(ac.minutesPerDay).toBe(120); // half of 4 h
    expect(p.lines.every((l) => l.minutesPerDay % 15 === 0)).toBe(true);
  });

  it("Rs saved comes from re-pricing the bill, so avoiding the cliff shows the big saving", () => {
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 205, days: 30, target: 195, billFor });
    const expected = billFor(205) - billFor(205 - 11.25);
    expect(p.lines[0].rs).toBeCloseTo(expected, 2);
    expect(p.rsTotal).toBeCloseTo(expected, 2);
    // Way bigger than a per-unit saving because protection is regained.
    expect(p.rsTotal).toBeGreaterThan(11.25 * 40);
  });

  it("scales with remaining days (mid-month)", () => {
    const p = generatePlan({ appliances: apps, scale: 1, projectedUnits: 205, days: 10, target: 195, billFor });
    // per 15-min step over 10 days: 0.375 × 10 = 3.75 units → need 3 steps (45 min)
    expect(p.lines[0]).toMatchObject({ id: "ac", minutesPerDay: 45 });
    expect(p.reached).toBe(true);
  });
});

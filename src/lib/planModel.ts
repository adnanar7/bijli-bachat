/** Glue for the Plan screen: picks the baseline and prices via the engine. No math of its own. */
import { computeBill, DEFAULT_CONFIG } from "@/engine/tariff";
import { calibrate, DAYS_PER_MONTH, generatePlan, whatIfDeltaPerDay, type Appliance } from "@/engine/appliances";
import { project, type Projection } from "@/engine/projection";
import type { ConfirmedBill } from "./schemas";
import type { TrackerState } from "./store";
import { trackerContext, type TrackerContext } from "./trackerModel";

export interface Baseline {
  source: "projection" | "bill";
  /** Cautious (high-end) units at the end of the period. */
  units: number;
  days: number;
  projection: Projection | null;
}

export function planBaseline(bill: ConfirmedBill, tracker: TrackerState | null, today: string): Baseline {
  if (tracker && tracker.readings.length) {
    const ctx = trackerContext(bill);
    const p = project({ ...tracker, readings: tracker.readings, ...ctx, today });
    if (p.ok && p.rate && p.daysRemaining > 0) {
      return { source: "projection", units: p.projected.high, days: p.daysRemaining, projection: p };
    }
  }
  return { source: "bill", units: bill.unitsConsumed, days: DAYS_PER_MONTH, projection: null };
}

export function billPricer(ctx: TrackerContext) {
  return (units: number) =>
    computeBill({ units: Math.max(0, units), category: ctx.category, sanctionedLoadKw: ctx.sanctionedLoadKw, taxRatio: ctx.taxRatio }).total;
}

export function buildPlan(bill: ConfirmedBill, tracker: TrackerState | null, appliances: Appliance[], today: string) {
  const ctx = trackerContext(bill);
  const baseline = planBaseline(bill, tracker, today);
  const cal = calibrate(appliances, bill.unitsConsumed);
  const billFor = billPricer(ctx);
  const plan = generatePlan({
    appliances,
    scale: cal.scale,
    projectedUnits: baseline.units,
    days: baseline.days,
    target: DEFAULT_CONFIG.safetyLine,
    billFor,
  });
  return { ctx, baseline, cal, plan, billFor };
}

/** Live what-if through the engine. */
export function whatIf(
  bill: ConfirmedBill,
  tracker: TrackerState | null,
  appliances: Appliance[],
  hours: Record<string, number>,
  scale: number,
  baseline: Baseline,
  today: string,
) {
  const ctx = trackerContext(bill);
  const delta = whatIfDeltaPerDay(appliances, hours, scale);
  if (baseline.source === "projection" && tracker) {
    const p = project({ ...tracker, ...ctx, today, rateAdjustPerDay: delta });
    if (p.ok) {
      return { units: p.projected.high, expected: p.projected.expected, crossing: p.expectedCrossingDate, earliest: p.earliestCrossingDate, bill: p.billHigh.total, verdict: p.projectedVerdict };
    }
  }
  const units = Math.max(0, bill.unitsConsumed + delta * DAYS_PER_MONTH);
  const b = computeBill({ units, category: ctx.category, sanctionedLoadKw: ctx.sanctionedLoadKw, taxRatio: ctx.taxRatio });
  return { units, expected: units, crossing: null, earliest: null, bill: b.total, verdict: null };
}

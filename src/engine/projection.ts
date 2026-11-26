/**
 * Mid-month projection. Pure, deterministic, tested.
 * Everything produced here is a PROJECTION and must be labeled as such in the UI.
 */
import { addDays, daysBetween, isISODate } from "./dates";
import {
  DEFAULT_CONFIG,
  cliffCost,
  computeBill,
  verdict,
  type BillCalc,
  type Category,
  type CliffCost,
  type TariffConfig,
  type Verdict,
} from "./tariff";

export interface ReadingPoint {
  date: string; // ISO
  reading: number;
}

export interface ProjectionInput {
  prevReading: number;
  prevDate: string;
  nextDate: string;
  readings: ReadingPoint[];
  category: Category;
  sanctionedLoadKw: number;
  taxRatio: number;
  today: string;
  /** What-if: units/day added to (or removed from) every rate, e.g. from appliance sliders. */
  rateAdjustPerDay?: number;
}

export type ProjectionError =
  | "invalid_dates"
  | "next_before_prev"
  | "no_readings"
  | "reading_below_previous"
  | "readings_decreasing"
  | "future_reading"
  | "reading_before_cycle";

export type ProjectionWarning = "long_cycle" | "zero_days" | "already_crossed" | "past_next_date" | "single_reading";

export interface Range {
  low: number;
  expected: number;
  high: number;
}

export interface Projection {
  ok: true;
  warnings: ProjectionWarning[];
  lastDate: string;
  lastReading: number;
  unitsSoFar: number;
  daysElapsed: number;
  daysRemaining: number;
  cycleDays: number;
  /** Units per day; null when no time has passed yet. */
  rate: Range | null;
  projected: Range;
  unitsLeftSafety: number;
  unitsLeftHard: number;
  /** Max units/day to stay at or under the safety line (195); null if no days remain. */
  dailyBudgetSafety: number | null;
  /** Max units/day to stay at or under the hard line (200). */
  dailyBudgetHard: number | null;
  alreadyCrossed: boolean;
  /** Date units first exceed the limit at the expected rate (null if not within the cycle). */
  expectedCrossingDate: string | null;
  /** Same at the high rate — the earliest plausible crossing. */
  earliestCrossingDate: string | null;
  /** Verdict using the HIGH end of the range (cautious). */
  projectedVerdict: Verdict;
  billExpected: BillCalc;
  billHigh: BillCalc;
  /** Cliff at max(high, limit+1) units. */
  cliff: CliffCost;
}

export type ProjectionResult = Projection | { ok: false; errors: ProjectionError[] };

export const SINGLE_READING_SPREAD = 0.15;
export const RECENT_SEGMENTS = 3;
export const LONG_CYCLE_DAYS = 35;

/** First day (≥1) on which cumulative units exceed `limit`, or null. */
export function daysUntilExceeds(unitsSoFar: number, ratePerDay: number, limit: number): number | null {
  if (unitsSoFar > limit) return 0;
  if (!(ratePerDay > 0)) return null;
  return Math.floor((limit - unitsSoFar) / ratePerDay) + 1;
}

export function project(input: ProjectionInput, cfg: TariffConfig = DEFAULT_CONFIG): ProjectionResult {
  const { prevReading, prevDate, nextDate, today, category, sanctionedLoadKw, taxRatio } = input;
  const errors: ProjectionError[] = [];

  if (!isISODate(prevDate) || !isISODate(nextDate) || !isISODate(today)) return { ok: false, errors: ["invalid_dates"] };
  if (daysBetween(prevDate, nextDate) <= 0) return { ok: false, errors: ["next_before_prev"] };

  const readings = [...input.readings].sort((a, b) => (a.date === b.date ? a.reading - b.reading : a.date < b.date ? -1 : 1));
  if (readings.length === 0) return { ok: false, errors: ["no_readings"] };

  for (const r of readings) {
    if (!isISODate(r.date)) errors.push("invalid_dates");
    else {
      if (daysBetween(today, r.date) > 0) errors.push("future_reading");
      if (daysBetween(prevDate, r.date) < 0) errors.push("reading_before_cycle");
    }
    if (r.reading < prevReading) errors.push("reading_below_previous");
  }
  for (let i = 1; i < readings.length; i++) {
    if (readings[i].reading < readings[i - 1].reading) errors.push("readings_decreasing");
  }
  if (errors.length) return { ok: false, errors: [...new Set(errors)] };

  const warnings: ProjectionWarning[] = [];
  const last = readings[readings.length - 1];
  const cycleDays = daysBetween(prevDate, nextDate);
  if (cycleDays > LONG_CYCLE_DAYS) warnings.push("long_cycle");

  const unitsSoFar = last.reading - prevReading;
  const daysElapsed = daysBetween(prevDate, last.date);
  const rawRemaining = daysBetween(last.date, nextDate);
  if (rawRemaining < 0) warnings.push("past_next_date");
  const daysRemaining = Math.max(0, rawRemaining);
  const limit = cfg.protectedLimit;
  const alreadyCrossed = unitsSoFar > limit;
  if (alreadyCrossed) warnings.push("already_crossed");

  const adj = input.rateAdjustPerDay ?? 0;
  let rate: Range | null = null;
  if (daysElapsed <= 0) {
    warnings.push("zero_days");
  } else {
    const expected = unitsSoFar / daysElapsed;
    // Segment rates between consecutive points (bill reading → readings).
    const points: ReadingPoint[] = [{ date: prevDate, reading: prevReading }, ...readings];
    const segRates: number[] = [];
    for (let i = 1; i < points.length; i++) {
      const d = daysBetween(points[i - 1].date, points[i].date);
      if (d > 0) segRates.push((points[i].reading - points[i - 1].reading) / d);
    }
    const recent = segRates.slice(-RECENT_SEGMENTS);
    if (recent.length >= 2) {
      rate = { low: Math.min(...recent, expected), expected, high: Math.max(...recent, expected) };
    } else {
      warnings.push("single_reading");
      rate = { low: expected * (1 - SINGLE_READING_SPREAD), expected, high: expected * (1 + SINGLE_READING_SPREAD) };
    }
  }
  if (rate && adj !== 0) {
    const a = (r: number) => Math.max(0, r + adj);
    rate = { low: a(rate.low), expected: a(rate.expected), high: a(rate.high) };
  }

  const proj = (r: number) => unitsSoFar + r * daysRemaining;
  const projected: Range = rate
    ? { low: proj(rate.low), expected: proj(rate.expected), high: proj(rate.high) }
    : { low: unitsSoFar, expected: unitsSoFar, high: unitsSoFar };

  const unitsLeftSafety = cfg.safetyLine - unitsSoFar;
  const unitsLeftHard = limit - unitsSoFar;
  const budget = (left: number) => (daysRemaining > 0 ? Math.max(0, left) / daysRemaining : null);

  const crossingDate = (r: number | undefined) => {
    if (alreadyCrossed || r === undefined) return null;
    const d = daysUntilExceeds(unitsSoFar, r, limit);
    return d !== null && d <= daysRemaining ? addDays(last.date, d) : null;
  };

  const bill = (units: number) => computeBill({ units, category, sanctionedLoadKw, taxRatio }, cfg);

  return {
    ok: true,
    warnings,
    lastDate: last.date,
    lastReading: last.reading,
    unitsSoFar,
    daysElapsed,
    daysRemaining,
    cycleDays,
    rate,
    projected,
    unitsLeftSafety,
    unitsLeftHard,
    dailyBudgetSafety: budget(unitsLeftSafety),
    dailyBudgetHard: budget(unitsLeftHard),
    alreadyCrossed,
    expectedCrossingDate: crossingDate(rate?.expected),
    earliestCrossingDate: crossingDate(rate?.high),
    projectedVerdict: verdict(Math.max(0, projected.high), category, cfg),
    billExpected: bill(projected.expected),
    billHigh: bill(projected.high),
    cliff: cliffCost({ unitsActual: Math.max(projected.high, limit + 1), sanctionedLoadKw, taxRatio }, cfg),
  };
}

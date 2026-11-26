/**
 * Appliance usage model, calibration and the reduction plan. Pure functions.
 * Units per month = watts × count × hours/day × duty × 30 / 1000
 */
export type ApplianceKind = "motor" | "ac" | "fridge" | "fans" | "iron" | "geyser" | "custom";

export interface Appliance {
  id: string;
  kind: ApplianceKind;
  /** Only for custom appliances (user-typed). */
  name?: string;
  watts: number;
  hoursPerDay: number;
  count: number;
  /** Fraction of "on" time actually drawing full power (fridge compressor ≈ 0.4). */
  duty: number;
  /** Essential appliances are never cut by the plan. */
  essential: boolean;
}

export const DAYS_PER_MONTH = 30;

type Load = Pick<Appliance, "watts" | "count" | "duty">;

/** Units (kWh) per hour of use for this entry. */
export function unitsPerHour(a: Load): number {
  return (Math.max(0, a.watts) * Math.max(0, a.count) * Math.max(0, a.duty)) / 1000;
}

/** kWh (units) per day for one appliance entry. */
export function unitsPerDay(a: Load & Pick<Appliance, "hoursPerDay">): number {
  return unitsPerHour(a) * Math.max(0, Math.min(24, a.hoursPerDay));
}

export function unitsPerMonth(a: Load & Pick<Appliance, "hoursPerDay">): number {
  return unitsPerDay(a) * DAYS_PER_MONTH;
}

export interface Calibration {
  /** Sum of raw estimates (units/month). */
  estimate: number;
  billUnits: number;
  /** 1 when the estimate ≤ bill; < 1 when we scaled appliances down. */
  scale: number;
  /** Units/month not explained by listed appliances (never negative). */
  otherLoads: number;
  /** True when the user's hours add up to more than the bill. */
  tooHigh: boolean;
  /** Calibrated units/month per appliance id. */
  perAppliance: Record<string, number>;
}

/**
 * Below the bill → show the gap as "other loads", do NOT scale up.
 * Above the bill → scale everything down proportionally and flag it.
 */
export function calibrate(appliances: Appliance[], billUnits: number): Calibration {
  const raw = appliances.map((a) => [a.id, unitsPerMonth(a)] as const);
  const estimate = raw.reduce((s, [, u]) => s + u, 0);
  const tooHigh = billUnits > 0 && estimate > billUnits;
  const scale = tooHigh ? billUnits / estimate : 1;
  return {
    estimate,
    billUnits,
    scale,
    otherLoads: Math.max(0, billUnits - estimate),
    tooHigh,
    perAppliance: Object.fromEntries(raw.map(([id, u]) => [id, u * scale])),
  };
}

/**
 * What-if: change in units/day if appliance hours change from `usual` to `whatIf`
 * (calibration scale applied). Negative = saving.
 */
export function whatIfDeltaPerDay(usual: Appliance[], whatIfHours: Record<string, number>, scale: number): number {
  return usual.reduce((s, a) => {
    const h = whatIfHours[a.id];
    if (h === undefined) return s;
    const clamped = Math.max(0, Math.min(24, h));
    return s + (clamped - a.hoursPerDay) * unitsPerHour(a) * scale;
  }, 0);
}

export interface PlanLine {
  id: string;
  minutesPerDay: number;
  /** Units saved over the plan period. */
  units: number;
  /** Rs saved, from recomputing the bill with and without this cut (engine). */
  rs: number;
}

export interface Plan {
  needed: number;
  saved: number;
  reached: boolean;
  lines: PlanLine[];
  finalUnits: number;
  rsTotal: number;
  days: number;
}

export const PLAN_STEP_MIN = 15;
/** Assumption: never ask to cut more than half of an appliance's usual daily time. */
export const MAX_CUT_FRACTION = 0.5;

/**
 * Greedy plan: cut 15-minute steps from the appliance that saves the most units
 * per minute (skipping essentials), until projected units ≤ target or limits are hit.
 * `billFor(units)` MUST be the engine (computeBill(...).total); Rs saved is always
 * bill(before) − bill(after), so a cut that avoids the cliff shows the big saving.
 */
export function generatePlan(opts: {
  appliances: Appliance[];
  scale: number;
  projectedUnits: number;
  days: number;
  target: number;
  billFor: (units: number) => number;
  stepMin?: number;
  maxCutFraction?: number;
}): Plan {
  const { appliances, scale, projectedUnits, days, target, billFor } = opts;
  const step = opts.stepMin ?? PLAN_STEP_MIN;
  const maxFrac = opts.maxCutFraction ?? MAX_CUT_FRACTION;
  const needed = Math.max(0, projectedUnits - target);
  const empty: Plan = { needed, saved: 0, reached: needed === 0, lines: [], finalUnits: projectedUnits, rsTotal: 0, days };
  if (needed === 0 || days <= 0) return empty;

  // Units saved per minute of daily reduction, over the whole period.
  const ranked = appliances
    .filter((a) => !a.essential && a.hoursPerDay > 0)
    .map((a) => ({
      a,
      perMin: (unitsPerHour(a) * scale * days) / 60,
      maxMin: Math.floor((a.hoursPerDay * 60 * maxFrac) / step) * step,
    }))
    .filter((x) => x.perMin > 0 && x.maxMin >= step)
    .sort((x, y) => y.perMin - x.perMin);

  const cut = new Map<string, number>();
  let saved = 0;
  for (const x of ranked) {
    while (saved < needed && (cut.get(x.a.id) ?? 0) + step <= x.maxMin) {
      cut.set(x.a.id, (cut.get(x.a.id) ?? 0) + step);
      saved += x.perMin * step;
    }
    if (saved >= needed) break;
  }

  let running = projectedUnits;
  const lines: PlanLine[] = [];
  for (const x of ranked) {
    const m = cut.get(x.a.id);
    if (!m) continue;
    const units = x.perMin * m;
    const before = billFor(Math.max(0, running));
    running -= units;
    const after = billFor(Math.max(0, running));
    lines.push({ id: x.a.id, minutesPerDay: m, units, rs: Math.max(0, before - after) });
  }
  const finalUnits = Math.max(0, projectedUnits - saved);
  return {
    needed,
    saved,
    reached: saved >= needed - 1e-9,
    lines,
    finalUnits,
    rsTotal: Math.max(0, billFor(projectedUnits) - billFor(finalUnits)),
    days,
  };
}

/**
 * Appliance usage model. Pure functions.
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

/** kWh (units) per day for one appliance entry. */
export function unitsPerDay(a: Pick<Appliance, "watts" | "count" | "hoursPerDay" | "duty">): number {
  const w = Math.max(0, a.watts) * Math.max(0, a.count) * Math.max(0, a.duty);
  return (w * Math.max(0, Math.min(24, a.hoursPerDay))) / 1000;
}

export function unitsPerMonth(a: Pick<Appliance, "watts" | "count" | "hoursPerDay" | "duty">): number {
  return unitsPerDay(a) * DAYS_PER_MONTH;
}

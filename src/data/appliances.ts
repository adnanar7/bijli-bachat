import type { Appliance, ApplianceKind } from "@/engine/appliances";

/** Approximate wattage presets (editable by the user). Hours are starting guesses. */
export const PRESETS: Record<Exclude<ApplianceKind, "custom">, Omit<Appliance, "id">> = {
  motor: { kind: "motor", watts: 750, hoursPerDay: 1, count: 1, duty: 1, essential: false },
  ac: { kind: "ac", watts: 1500, hoursPerDay: 0, count: 1, duty: 1, essential: false },
  fridge: { kind: "fridge", watts: 150, hoursPerDay: 24, count: 1, duty: 0.4, essential: true },
  fans: { kind: "fans", watts: 75, hoursPerDay: 10, count: 3, duty: 1, essential: false },
  iron: { kind: "iron", watts: 1000, hoursPerDay: 0.25, count: 1, duty: 1, essential: false },
  geyser: { kind: "geyser", watts: 1500, hoursPerDay: 0, count: 1, duty: 1, essential: false },
};

export function defaultAppliances(): Appliance[] {
  return (Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((k) => ({ ...PRESETS[k], id: k }));
}

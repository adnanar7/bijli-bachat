/**
 * Protected-status rules from the past-months usage table printed on a bill.
 * Pure functions, no I/O. Rule (as per reports; verified on two IESCO bills, Oct 2026):
 * a bill is protected when each of the previous `lockMonths` months was at or under the limit.
 */
import { DEFAULT_CONFIG, type TariffConfig } from "./tariff";

export interface UsageMonth {
  /** Month label as printed, e.g. "Sep 26". */
  month: string;
  units: number;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Sep 26" / "SEP-2026" / "Sept 26" → 202609; null when unreadable. */
export function monthKey(label: string): number | null {
  const m = label.trim().toLowerCase().match(/^([a-z]{3})[a-z]*[\s\-/.']*(\d{2}|\d{4})$/);
  if (!m) return null;
  const mi = MONTHS.indexOf(m[1]);
  if (mi < 0) return null;
  const y = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  return y * 100 + mi + 1;
}

/** Oldest first. Keeps the printed order when any label can't be read as a month. */
export function sortUsage(rows: UsageMonth[]): UsageMonth[] {
  const keys = rows.map((r) => monthKey(r.month));
  if (keys.some((k) => k === null)) return rows;
  return rows.map((r, i) => ({ r, k: keys[i]! })).sort((a, b) => a.k - b.k).map((x) => x.r);
}

/**
 * Protected status of the bill these months come before (oldest first).
 * null when fewer than `lockMonths` months are known.
 */
export function protectedFromHistory(units: number[], cfg: TariffConfig = DEFAULT_CONFIG): boolean | null {
  if (units.length < cfg.lockMonths) return null;
  return units.slice(-cfg.lockMonths).every((u) => u <= cfg.protectedLimit);
}

export interface ProtectionOutlook {
  /** Months in a row (ending with the latest) at or under the limit. */
  streak: number;
  /** More months at or under the limit needed before bills are protected again (0 = already there). */
  monthsToProtected: number;
  lockMonths: number;
}

/**
 * From a usage series (oldest first, the latest bill last). null when the answer depends on months
 * we can't see: the series is shorter than `lockMonths` and has no month over the limit.
 */
export function protectionOutlook(units: number[], cfg: TariffConfig = DEFAULT_CONFIG): ProtectionOutlook | null {
  let streak = 0;
  for (let i = units.length - 1; i >= 0 && units[i] <= cfg.protectedLimit; i--) streak++;
  if (streak === units.length && units.length < cfg.lockMonths) return null;
  return { streak, monthsToProtected: Math.max(0, cfg.lockMonths - streak), lockMonths: cfg.lockMonths };
}

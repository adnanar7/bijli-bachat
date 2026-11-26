/**
 * Code-based sanity checks on bill fields and meter readings.
 * Pure functions. Shown on the Confirm screen / meter confirm field.
 *  - "error"   blocks confirming until fixed
 *  - "warning" is shown, but the user may still confirm
 */
import { daysBetween, isISODate, parseDateLoose } from "./dates";
import { round2 } from "./tariff";

export type Severity = "error" | "warning";

export type BillIssueCode =
  | "units_missing"
  | "load_missing"
  | "category_missing"
  | "readings_units_mismatch"
  | "reading_order"
  | "total_mismatch"
  | "category_conflict"
  | "date_invalid"
  | "date_order"
  | "units_unusual";

export interface SanityIssue<C extends string = string> {
  code: C;
  severity: Severity;
  fields: string[];
  /** Numbers for the message template (all from the user's own input). */
  data?: Record<string, number | string>;
}

export interface BillSanityInput {
  previousReading?: number | null;
  currentReading?: number | null;
  unitsConsumed?: number | null;
  sanctionedLoadKw?: number | null;
  energyCharge?: number | null;
  fixedCharge?: number | null;
  taxes?: Array<number | null | undefined>;
  totalAmount?: number | null;
  isProtected?: boolean | null;
  tariffCategory?: string | null;
  readingDate?: string | null;
  previousReadingDate?: string | null;
  dueDate?: string | null;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Read protected status from printed category text.
 * true = protected, false = non-protected, null = can't tell.
 */
export function categoryFromText(text: string | null | undefined): boolean | null {
  if (!text) return null;
  const t = text.toLowerCase().replace(/[-_]/g, " ");
  if (/\b(non|un)\s*protected\b/.test(t) || /غیر\s*محفوظ/.test(text)) return false;
  if (/\bprotected\b/.test(t) || /محفوظ/.test(text)) return true;
  return null;
}

/** Tolerance for "energy + fixed + taxes ≈ total": Rs 10 or 1 %, whichever is larger. */
export function totalTolerance(total: number) {
  return Math.max(10, Math.abs(total) * 0.01);
}

export function checkBill(b: BillSanityInput): SanityIssue<BillIssueCode>[] {
  const issues: SanityIssue<BillIssueCode>[] = [];

  if (!isNum(b.unitsConsumed) || b.unitsConsumed < 0) {
    issues.push({ code: "units_missing", severity: "error", fields: ["unitsConsumed"] });
  } else if (b.unitsConsumed > 2000) {
    issues.push({ code: "units_unusual", severity: "warning", fields: ["unitsConsumed"] });
  }
  if (!isNum(b.sanctionedLoadKw) || b.sanctionedLoadKw <= 0) {
    issues.push({ code: "load_missing", severity: "error", fields: ["sanctionedLoadKw"] });
  }
  if (b.isProtected !== true && b.isProtected !== false) {
    issues.push({ code: "category_missing", severity: "error", fields: ["isProtected"] });
  }

  if (isNum(b.previousReading) && isNum(b.currentReading)) {
    if (b.currentReading < b.previousReading) {
      issues.push({ code: "reading_order", severity: "warning", fields: ["previousReading", "currentReading"] });
    } else if (isNum(b.unitsConsumed)) {
      const diff = round2(b.currentReading - b.previousReading);
      if (Math.abs(diff - b.unitsConsumed) > 0.5) {
        issues.push({
          code: "readings_units_mismatch",
          severity: "warning",
          fields: ["previousReading", "currentReading", "unitsConsumed"],
          data: { diff, units: b.unitsConsumed },
        });
      }
    }
  }

  if (isNum(b.energyCharge) && isNum(b.fixedCharge) && isNum(b.totalAmount)) {
    const taxes = (b.taxes ?? []).filter(isNum).reduce((s, x) => s + x, 0);
    const sum = round2(b.energyCharge + b.fixedCharge + taxes);
    if (Math.abs(sum - b.totalAmount) > totalTolerance(b.totalAmount)) {
      issues.push({
        code: "total_mismatch",
        severity: "warning",
        fields: ["energyCharge", "fixedCharge", "taxesAndSurcharges", "totalAmount"],
        data: { sum, total: b.totalAmount },
      });
    }
  }

  const fromText = categoryFromText(b.tariffCategory);
  if (fromText !== null && (b.isProtected === true || b.isProtected === false) && fromText !== b.isProtected) {
    issues.push({ code: "category_conflict", severity: "warning", fields: ["isProtected", "tariffCategory"] });
  }

  const dateFields = ["readingDate", "previousReadingDate", "dueDate"] as const;
  for (const f of dateFields) {
    const v = b[f];
    if (v != null && v !== "" && !isISODate(v) && parseDateLoose(v) === null) {
      issues.push({ code: "date_invalid", severity: "warning", fields: [f] });
    }
  }
  const rd = parseDateLoose(b.readingDate);
  const pd = parseDateLoose(b.previousReadingDate);
  if (rd && pd && daysBetween(pd, rd) <= 0) {
    issues.push({ code: "date_order", severity: "warning", fields: ["previousReadingDate", "readingDate"] });
  }

  return issues;
}

export type MeterIssueCode = "reading_missing" | "below_previous" | "future_date" | "before_cycle" | "rate_too_high";

export const MAX_UNITS_PER_DAY = 40;

/** Sanity checks for a new meter reading before it's accepted. All are blocking. */
export function checkMeterReading(input: {
  previousReading: number;
  previousDate: string;
  reading: number | null | undefined;
  date: string;
  today: string;
}): SanityIssue<MeterIssueCode>[] {
  const { previousReading, previousDate, reading, date, today } = input;
  const issues: SanityIssue<MeterIssueCode>[] = [];
  if (!isNum(reading) || reading < 0) {
    return [{ code: "reading_missing", severity: "error", fields: ["reading"] }];
  }
  if (reading < previousReading) {
    issues.push({ code: "below_previous", severity: "error", fields: ["reading"], data: { previous: previousReading } });
  }
  if (isISODate(date) && isISODate(today) && daysBetween(today, date) > 0) {
    issues.push({ code: "future_date", severity: "error", fields: ["date"] });
  }
  if (isISODate(date) && isISODate(previousDate) && daysBetween(previousDate, date) < 0) {
    issues.push({ code: "before_cycle", severity: "error", fields: ["date"] });
  }
  if (reading >= previousReading && isISODate(date) && isISODate(previousDate)) {
    const days = Math.max(1, daysBetween(previousDate, date));
    const perDay = (reading - previousReading) / days;
    if (perDay >= MAX_UNITS_PER_DAY) {
      issues.push({
        code: "rate_too_high",
        severity: "error",
        fields: ["reading"],
        data: { perDay: Math.round(perDay), max: MAX_UNITS_PER_DAY },
      });
    }
  }
  return issues;
}

export const hasBlocking = (issues: SanityIssue[]) => issues.some((i) => i.severity === "error");

/** Glue: store state → projection engine input. No math of its own. */
import { project, type ProjectionResult } from "@/engine/projection";
import { DEFAULT_CONFIG, taxRatioFromBill, type Category } from "@/engine/tariff";
import type { ConfirmedBill } from "./schemas";
import type { MeterReading, TrackerState } from "./store";
import { categoryOf } from "./billModel";

export interface TrackerContext {
  category: Category;
  sanctionedLoadKw: number;
  taxRatio: number;
}

export function trackerContext(bill: ConfirmedBill | null): TrackerContext {
  if (!bill) return { category: "protected", sanctionedLoadKw: 1, taxRatio: 0 };
  return {
    category: categoryOf(bill),
    sanctionedLoadKw: bill.sanctionedLoadKw,
    taxRatio: taxRatioFromBill({ energy: bill.energyCharge, fixed: bill.fixedCharge, total: bill.totalAmount }) ?? 0,
  };
}

export function runProjection(tracker: TrackerState, ctx: TrackerContext, today: string): ProjectionResult {
  return project(
    {
      prevReading: tracker.prevReading,
      prevDate: tracker.prevDate,
      nextDate: tracker.nextDate,
      readings: tracker.readings.map((r) => ({ date: r.date, reading: r.reading })),
      category: ctx.category,
      sanctionedLoadKw: ctx.sanctionedLoadKw,
      taxRatio: ctx.taxRatio,
      today,
    },
    DEFAULT_CONFIG,
  );
}

/** Reference point for checking a new reading: latest reading on/before `date`, else the bill reading. */
export function referenceFor(tracker: TrackerState, date: string): { reading: number; date: string } {
  const before = tracker.readings.filter((r: MeterReading) => r.date <= date);
  const last = before[before.length - 1];
  return last ? { reading: last.reading, date: last.date } : { reading: tracker.prevReading, date: tracker.prevDate };
}

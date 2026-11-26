import type { Category } from "../tariff";

/**
 * Real-bill fixtures for validating the engine against printed bills.
 *
 * TODO(owner): fill these from REAL bills (only these numbers; never names,
 * addresses, CNIC or reference numbers). Leave a field null if not printed.
 * The test in realBills.test.ts stays skipped until every fixture is filled.
 * DO NOT invent values.
 */
export interface RealBillFixture {
  label: string;
  units: number | null;
  category: Category | null;
  sanctionedLoadKw: number | null;
  printedEnergy: number | null;
  printedFixed: number | null;
  printedTotal: number | null;
}

export const realBills: RealBillFixture[] = [
  // TODO: fill from real bill #1
  { label: "bill-1", units: null, category: null, sanctionedLoadKw: null, printedEnergy: null, printedFixed: null, printedTotal: null },
  // TODO: fill from real bill #2
  { label: "bill-2", units: null, category: null, sanctionedLoadKw: null, printedEnergy: null, printedFixed: null, printedTotal: null },
  // TODO: fill from real bill #3
  { label: "bill-3", units: null, category: null, sanctionedLoadKw: null, printedEnergy: null, printedFixed: null, printedTotal: null },
];

export function isFilled(f: RealBillFixture): boolean {
  return f.units != null && f.category != null && f.sanctionedLoadKw != null && f.printedEnergy != null && f.printedFixed != null;
}

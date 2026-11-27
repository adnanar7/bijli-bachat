import type { Category } from "../tariff";

/**
 * Real-bill fixtures for validating the engine against printed bills.
 *
 * Filled from REAL bills (only these numbers; never names, addresses, CNIC,
 * consumer IDs or reference numbers). Leave a field null if not printed.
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
  // IESCO, bill month Oct 2026, tariff A-1a(01), protected, load 1 kW.
  // Printed: "10.5400 X 100", "13.0100 X 20", "300 X 1". printedTotal = payable within due date.
  { label: "iesco-oct26-protected-120", units: 120, category: "protected", sanctionedLoadKw: 1, printedEnergy: 1314.2, printedFixed: 300, printedTotal: 2291 },
  // IESCO, bill month Oct 2026, tariff A-1a(01), non-protected, load 1 kW.
  // Printed: "33.1000 X 254" (all units at one rate), "350 X 1".
  { label: "iesco-oct26-nonprotected-254", units: 254, category: "non_protected", sanctionedLoadKw: 1, printedEnergy: 8407.4, printedFixed: 350, printedTotal: 12091 },
];

export function isFilled(f: RealBillFixture): boolean {
  return f.units != null && f.category != null && f.sanctionedLoadKw != null && f.printedEnergy != null && f.printedFixed != null;
}

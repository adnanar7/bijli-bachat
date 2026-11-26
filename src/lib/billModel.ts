/**
 * Glue between a user-confirmed bill and the engine. Contains NO tariff math of
 * its own — every Rs figure comes from src/engine.
 */
import {
  DEFAULT_CONFIG,
  cliffCost,
  compareWithPrinted,
  computeBill,
  energyBreakdown,
  round2,
  taxRatioFromBill,
  verdict,
  type Category,
  type TariffConfig,
} from "@/engine/tariff";
import type { ConfirmedBill, ExplainInput } from "./schemas";
import type { Lang } from "@/i18n";

export const categoryOf = (bill: Pick<ConfirmedBill, "isProtected">): Category =>
  bill.isProtected ? "protected" : "non_protected";

export function sumTaxes(bill: Pick<ConfirmedBill, "taxes">): number | null {
  return bill.taxes.length ? round2(bill.taxes.reduce((s, t) => s + t.amount, 0)) : null;
}

export function analyzeBill(bill: ConfirmedBill, cfg: TariffConfig = DEFAULT_CONFIG) {
  const category = categoryOf(bill);
  const units = bill.unitsConsumed;
  const load = bill.sanctionedLoadKw;

  const computed = computeBill({ units, category, sanctionedLoadKw: load, taxRatio: 0 }, cfg);
  const breakdown = energyBreakdown(units, category, cfg);
  const taxesPrinted = sumTaxes(bill);

  // Tax ratio from the user's own printed bill (approximate); 0 if unknown.
  const ratio = taxRatioFromBill({ energy: bill.energyCharge, fixed: bill.fixedCharge, total: bill.totalAmount });
  const taxRatio = ratio ?? 0;
  const taxRatioKnown = ratio !== null;

  const v = verdict(units, category, cfg);
  // For bills at or under the limit, show what crossing by just 1 unit would cost.
  const cliffUnits = Math.max(units, cfg.protectedLimit + 1);
  const cliff = cliffCost({ unitsActual: cliffUnits, sanctionedLoadKw: load, taxRatio }, cfg);
  // For locked-out households: monthly gap at exactly the limit, non-protected vs protected.
  const lockedGapAtLimit = round2(
    computeBill({ units: cfg.protectedLimit, category: "non_protected", sanctionedLoadKw: load, taxRatio }, cfg).total -
      cliff.billProtectedAt200,
  );

  const compare = compareWithPrinted(
    { energy: computed.energy, fixed: computed.fixed },
    {
      energy: bill.energyCharge,
      fixed: bill.fixedCharge,
      taxesTotal:
        taxesPrinted ??
        (bill.totalAmount != null && bill.energyCharge != null && bill.fixedCharge != null
          ? round2(bill.totalAmount - bill.energyCharge - bill.fixedCharge)
          : null),
      total: bill.totalAmount,
    },
  );

  const unitsLeft = Math.max(0, cfg.protectedLimit - units);
  // Bill total shown: printed if available (user-confirmed), else engine estimate (approximate).
  const billTotal = bill.totalAmount ?? computed.total;
  const billTotalIsApprox = bill.totalAmount == null;

  return {
    category,
    units,
    load,
    computed,
    breakdown,
    taxesPrinted,
    taxRatio,
    taxRatioKnown,
    verdict: v,
    cliff,
    cliffUnits,
    lockedGapAtLimit,
    compare,
    unitsLeft,
    billTotal,
    billTotalIsApprox,
    cfg,
  };
}
export type BillAnalysis = ReturnType<typeof analyzeBill>;

/** The ONLY data sent to /api/explain: engine output, never raw bill data. */
export function explainInputFrom(a: BillAnalysis, language: Lang): ExplainInput {
  return {
    units: a.units,
    verdict: a.verdict,
    category: a.category,
    billTotal: Math.round(a.billTotal),
    cliffOneMonth: Math.max(0, Math.round(a.cliff.oneMonthCliff)),
    cliffSixMonths: Math.max(0, Math.round(a.cliff.lockCost6Months)),
    unitsLeft: Math.round(a.unitsLeft),
    lockMonths: a.cfg.lockMonths,
    language,
  };
}

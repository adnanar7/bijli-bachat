/**
 * Deterministic explanation templates (layer a). Always available; the fallback
 * whenever the AI polish fails, times out, or fails the number guard.
 * Pure — used by both the client and /api/explain.
 */
import { translate } from "@/i18n/translate";
import { DEFAULT_CONFIG } from "@/engine/tariff";
import type { ExplainInput } from "./schemas";
import { fmtInt, hashString } from "./format";

export function templateExplanation(input: ExplainInput): string {
  return translate(input.language, `explain.${input.verdict}`, {
    units: fmtInt(input.units),
    left: fmtInt(input.unitsLeft),
    one: fmtInt(input.cliffOneMonth),
    six: fmtInt(input.cliffSixMonths),
    months: input.lockMonths,
    total: fmtInt(input.billTotal),
  });
}

/**
 * The ONLY numbers the AI may use: the engine outputs we pass it, plus the
 * fixed rule numbers (200 limit, "1 unit" over, the lock months).
 */
export function allowedNumbers(input: ExplainInput): number[] {
  return [
    input.units,
    input.unitsLeft,
    input.billTotal,
    input.cliffOneMonth,
    input.cliffSixMonths,
    input.lockMonths,
    DEFAULT_CONFIG.protectedLimit,
    1,
  ];
}

/** Cache key: hash of the input numbers + language. */
export function explainCacheKey(input: ExplainInput): string {
  return (
    "ex-" +
    hashString(
      [input.language, input.verdict, input.category, input.units, input.unitsLeft, input.billTotal, input.cliffOneMonth, input.cliffSixMonths, input.lockMonths].join("|"),
    )
  );
}

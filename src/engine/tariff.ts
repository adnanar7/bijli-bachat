/**
 * Deterministic tariff engine. Pure functions, no side effects, no I/O.
 * THE ONLY place money is calculated. The LLM never computes numbers.
 *
 * Taxes (GST, duties, FPA, QTA…) are NOT modeled. For hypothetical bills they
 * are approximated with the user's own bill ratio:
 *   taxRatio = (total - energy - fixed) / (energy + fixed)
 */
import raw from "./tariff.config.json";

export type Category = "protected" | "non_protected";
export type SlabMode = "incremental" | "all_units_at_slab_rate";
export type FixedBasis = "flat_by_bracket" | "per_kw";
export type Verdict = "Safe" | "Warning" | "Crossed" | "LockedOut";

export interface Slab {
  from: number;
  to: number | null; // null = no upper bound
  rate: number;
}
export interface FixedBracket {
  upTo: number | null; // null = no upper bound
  amount: number;
}
export interface CategoryTariff {
  energySlabs: Slab[];
  fixedCharges: FixedBracket[];
}
export interface TariffConfig {
  effectiveFrom: string;
  /** Protected households. */
  slabMode: SlabMode;
  /** Non-protected households (and protected ones that crossed the limit). */
  nonProtectedSlabMode: SlabMode;
  fixedChargeBasis: FixedBasis;
  protectedLimit: number;
  lockMonths: number;
  warnAt: number;
  safetyLine: number;
  protected: CategoryTariff;
  nonProtected: CategoryTariff;
}

function loadConfig(): TariffConfig {
  const strip = (t: { energySlabs: Slab[]; fixedCharges: FixedBracket[] }): CategoryTariff => ({
    energySlabs: t.energySlabs.map(({ from, to, rate }) => ({ from, to, rate })),
    fixedCharges: t.fixedCharges.map(({ upTo, amount }) => ({ upTo, amount })),
  });
  return {
    effectiveFrom: raw.effectiveFrom.value,
    slabMode: raw.slabMode.value as SlabMode,
    nonProtectedSlabMode: raw.nonProtectedSlabMode.value as SlabMode,
    fixedChargeBasis: raw.fixedChargeBasis.value as FixedBasis,
    protectedLimit: raw.protectedLimit.value,
    lockMonths: raw.lockMonths.value,
    warnAt: raw.warnAt.value,
    safetyLine: raw.safetyLine.value,
    protected: strip(raw.protected),
    nonProtected: strip(raw.nonProtected),
  };
}

export const DEFAULT_CONFIG: TariffConfig = loadConfig();

/** Copy of the default config with overrides (used by tests and config switches). */
export function makeConfig(overrides: Partial<TariffConfig> = {}): TariffConfig {
  return { ...DEFAULT_CONFIG, ...overrides };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

function assertUnits(units: number) {
  if (!Number.isFinite(units) || units < 0) throw new RangeError(`Invalid units: ${units}`);
}

/**
 * A "protected" household that consumes more than the limit loses protection
 * for that month and is billed at non-protected rates (this is "the cliff").
 */
export function effectiveCategory(units: number, category: Category, cfg = DEFAULT_CONFIG): Category {
  return category === "protected" && units > cfg.protectedLimit ? "non_protected" : category;
}

function tariffFor(category: Category, cfg: TariffConfig): CategoryTariff {
  return category === "protected" ? cfg.protected : cfg.nonProtected;
}

export interface EnergyLine {
  from: number;
  to: number | null;
  units: number;
  rate: number;
  amount: number;
}

/** Per-slab breakdown of the energy charge. */
export function energyBreakdown(units: number, category: Category, cfg = DEFAULT_CONFIG): EnergyLine[] {
  assertUnits(units);
  if (units === 0) return [];
  const eff = effectiveCategory(units, category, cfg);
  const slabs = tariffFor(eff, cfg).energySlabs;
  const mode = eff === "protected" ? cfg.slabMode : cfg.nonProtectedSlabMode;

  if (mode === "all_units_at_slab_rate") {
    const slab = slabs.find((s) => s.to === null || units <= s.to) ?? slabs[slabs.length - 1];
    return [{ from: slab.from, to: slab.to, units, rate: slab.rate, amount: round2(units * slab.rate) }];
  }

  const lines: EnergyLine[] = [];
  for (const s of slabs) {
    const lower = s.from - 1;
    const upper = s.to ?? Infinity;
    const inSlab = Math.min(Math.max(units - lower, 0), upper - lower);
    if (inSlab <= 0) break;
    lines.push({ from: s.from, to: s.to, units: inSlab, rate: s.rate, amount: round2(inSlab * s.rate) });
  }
  return lines;
}

/** Energy charge in Rs (before taxes). */
export function computeEnergy(units: number, category: Category, cfg = DEFAULT_CONFIG): number {
  return round2(energyBreakdown(units, category, cfg).reduce((sum, l) => sum + l.amount, 0));
}

/** Fixed charge in Rs. Bracket chosen by units; multiplied by kW when basis is per_kw. */
export function computeFixed(
  units: number,
  category: Category,
  sanctionedLoadKw: number,
  cfg = DEFAULT_CONFIG,
): number {
  assertUnits(units);
  const brackets = tariffFor(effectiveCategory(units, category, cfg), cfg).fixedCharges;
  const b = brackets.find((x) => x.upTo === null || units <= x.upTo) ?? brackets[brackets.length - 1];
  if (cfg.fixedChargeBasis === "per_kw") {
    if (!Number.isFinite(sanctionedLoadKw) || sanctionedLoadKw <= 0) {
      throw new RangeError(`Invalid sanctioned load: ${sanctionedLoadKw}`);
    }
    return round2(b.amount * sanctionedLoadKw);
  }
  return round2(b.amount);
}

export interface BillInput {
  units: number;
  category: Category;
  sanctionedLoadKw: number;
  /** From the user's own bill; 0 when unknown. Taxes derived from it are APPROXIMATE. */
  taxRatio: number;
}

export interface BillCalc {
  units: number;
  category: Category;
  effectiveCategory: Category;
  lostProtection: boolean;
  energy: number;
  fixed: number;
  /** energy + fixed */
  base: number;
  /** Approximate: base × taxRatio. */
  taxesApprox: number;
  /** Approximate when taxRatio > 0. */
  total: number;
  taxRatio: number;
}

export function computeBill(input: BillInput, cfg = DEFAULT_CONFIG): BillCalc {
  const { units, category, sanctionedLoadKw } = input;
  const taxRatio = Number.isFinite(input.taxRatio) && input.taxRatio > 0 ? input.taxRatio : 0;
  const eff = effectiveCategory(units, category, cfg);
  const energy = computeEnergy(units, category, cfg);
  const fixed = computeFixed(units, category, sanctionedLoadKw, cfg);
  const base = round2(energy + fixed);
  const taxesApprox = round2(base * taxRatio);
  return {
    units,
    category,
    effectiveCategory: eff,
    lostProtection: category === "protected" && eff === "non_protected",
    energy,
    fixed,
    base,
    taxesApprox,
    total: round2(base + taxesApprox),
    taxRatio,
  };
}

/**
 * Tax ratio from the user's own printed bill. Returns null when it can't be derived.
 * Negative results (e.g. subsidies/adjustments larger than taxes) are clamped to 0.
 */
export function taxRatioFromBill(b: {
  energy: number | null | undefined;
  fixed: number | null | undefined;
  total: number | null | undefined;
}): number | null {
  const { energy, fixed, total } = b;
  if (energy == null || fixed == null || total == null) return null;
  const base = energy + fixed;
  if (!(base > 0)) return null;
  return Math.max(0, (total - base) / base);
}

export interface CliffCost {
  unitsActual: number;
  billProtectedAt200: number;
  billNonProtectedAtActual: number;
  /** Extra cost this month vs. staying at exactly the protected limit. */
  oneMonthCliff: number;
  /**
   * Extra cost over the lock period IF the six-month rule applies, assuming the
   * household keeps using about the same units at non-protected rates each month.
   * = lockMonths × oneMonthCliff. Label as "if the rule applies; check with your DISCO".
   */
  lockCost6Months: number;
  lockMonths: number;
}

export function cliffCost(
  input: { unitsActual: number; sanctionedLoadKw: number; taxRatio: number },
  cfg = DEFAULT_CONFIG,
): CliffCost {
  const { unitsActual, sanctionedLoadKw, taxRatio } = input;
  const atLimit = computeBill(
    { units: cfg.protectedLimit, category: "protected", sanctionedLoadKw, taxRatio },
    cfg,
  ).total;
  const atActual = computeBill(
    { units: unitsActual, category: "non_protected", sanctionedLoadKw, taxRatio },
    cfg,
  ).total;
  const oneMonthCliff = round2(atActual - atLimit);
  return {
    unitsActual,
    billProtectedAt200: atLimit,
    billNonProtectedAtActual: atActual,
    oneMonthCliff,
    lockCost6Months: round2(oneMonthCliff * cfg.lockMonths),
    lockMonths: cfg.lockMonths,
  };
}

/**
 * Verdict for a bill / projection.
 *  - Crossed   : units > protectedLimit (201+). Takes precedence.
 *  - LockedOut : bill category already non-protected and units ≤ limit.
 *  - Warning   : warnAt ≤ units ≤ limit (180–200).
 *  - Safe      : units < warnAt.
 * 200 is protected; 201 is crossed.
 */
export function verdict(units: number, category: Category, cfg = DEFAULT_CONFIG): Verdict {
  assertUnits(units);
  if (units > cfg.protectedLimit) return "Crossed";
  if (category === "non_protected") return "LockedOut";
  if (units >= cfg.warnAt) return "Warning";
  return "Safe";
}

export type LineStatus = "match" | "mismatch" | "missing";
export interface CompareLine {
  key: "energy" | "fixed" | "total";
  computed: number | null;
  printed: number | null;
  diff: number | null;
  status: LineStatus;
}
export interface CompareResult {
  lines: CompareLine[];
  overall: "match" | "mismatch" | "unknown";
  tolerance: number;
}

/**
 * Compare engine output with the printed bill, line by line.
 * Total is checked as computed energy + computed fixed + PRINTED taxes vs printed total.
 */
export function compareWithPrinted(
  computed: { energy: number; fixed: number },
  printed: {
    energy?: number | null;
    fixed?: number | null;
    taxesTotal?: number | null;
    total?: number | null;
  },
  tolerance = 5,
): CompareResult {
  const line = (key: CompareLine["key"], c: number | null, p: number | null | undefined): CompareLine => {
    if (c == null || p == null) return { key, computed: c, printed: p ?? null, diff: null, status: "missing" };
    const diff = round2(c - p);
    return { key, computed: c, printed: p, diff, status: Math.abs(diff) <= tolerance ? "match" : "mismatch" };
  };
  const computedTotal =
    printed.taxesTotal != null ? round2(computed.energy + computed.fixed + printed.taxesTotal) : null;
  const lines = [
    line("energy", computed.energy, printed.energy),
    line("fixed", computed.fixed, printed.fixed),
    line("total", computedTotal, printed.total),
  ];
  const compared = lines.filter((l) => l.status !== "missing");
  const overall = compared.length === 0 ? "unknown" : compared.some((l) => l.status === "mismatch") ? "mismatch" : "match";
  return { lines, overall, tolerance };
}

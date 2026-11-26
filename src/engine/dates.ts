/** Pure date helpers on ISO YYYY-MM-DD strings (UTC math, no time zones). */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(s: unknown): s is string {
  if (typeof s !== "string") return false;
  const m = ISO.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function toUTC(iso: string): number {
  const m = ISO.exec(iso);
  if (!m) throw new RangeError(`Invalid ISO date: ${iso}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(toUTC(iso) + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Parse common bill date formats to ISO. Returns null when unparseable.
 * Accepts: 2026-11-07, 07-11-2026, 07/11/2026, 07.11.26, 07-Nov-26, 07 Nov 2026, Nov 07, 2026.
 * Numeric day/month order is assumed DD-MM (Pakistani bills).
 */
export function parseDateLoose(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.trim().replace(/,/g, " ").replace(/\s+/g, " ");
  if (isISODate(s)) return s;

  const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  const build = (y: number, m: number, d: number) => {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return isISODate(iso) ? iso : null;
  };

  let m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2}|\d{4})$/.exec(s);
  if (m) return build(year(m[3]), +m[2], +m[1]);

  m = /^(\d{1,2})[-/. ]([A-Za-z]{3,9})[-/. ](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase().slice(0, m[2].toLowerCase().startsWith("sept") ? 4 : 3)];
    return mo ? build(year(m[3]), mo, +m[1]) : null;
  }

  m = /^([A-Za-z]{3,9}) (\d{1,2}) (\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
    return mo ? build(+m[3], mo, +m[2]) : null;
  }
  return null;
}

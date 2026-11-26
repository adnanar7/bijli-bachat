import type { Lang } from "@/i18n/translate";

// Western digits everywhere (en-US grouping), regardless of UI language.
const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const oneDec = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export const fmtInt = (n: number) => intFmt.format(Math.round(n));
export const fmt1 = (n: number) => oneDec.format(n);

/** "Rs 2,655" — rupees rounded to whole numbers for display. */
export function fmtRs(n: number, lang: Lang): string {
  const v = fmtInt(n);
  return lang === "ur" ? `${v} روپے` : `Rs ${v}`;
}

/** Per-unit rate with paise: "Rs 22.44". */
export function fmtRate(n: number, lang: Lang): string {
  const v = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return lang === "ur" ? `${v} روپے` : `Rs ${v}`;
}

export function fmtUnits(n: number, lang: Lang, decimals = false): string {
  const v = decimals ? fmt1(n) : fmtInt(n);
  return lang === "ur" ? `${v} یونٹ` : `${v} units`;
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_UR = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];

/** ISO date (YYYY-MM-DD) → "26 Nov 2026" / "26 نومبر 2026". */
export function fmtDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  const months = lang === "ur" ? MONTHS_UR : MONTHS_EN;
  return `${Number(d)} ${months[Number(mo) - 1]} ${y}`;
}

/** Today's date as ISO YYYY-MM-DD in the user's local time zone. */
export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Small stable hash (djb2) for cache keys. */
export function hashString(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

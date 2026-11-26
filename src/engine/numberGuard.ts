/**
 * Number guard for AI-written text. Enforces the core principle: the LLM may
 * only REPEAT numbers we gave it — never add, change or compute one.
 *
 * - Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic / Urdu (۰-۹) digits to Western.
 * - Extracts every numeric token (handles 1,234 and 12.5 and ٫ ٬ separators).
 * - Every token must match an allowed number (exact, or its whole-number rounding).
 * - Spelled-out quantities ("two hundred", "ہزار", "percent") are rejected outright,
 *   because they would slip past digit matching.
 */

const ARABIC_INDIC = 0x0660; // ٠
const EXT_ARABIC_INDIC = 0x06f0; // ۰

export function normalizeDigits(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c >= ARABIC_INDIC && c <= ARABIC_INDIC + 9) out += String(c - ARABIC_INDIC);
    else if (c >= EXT_ARABIC_INDIC && c <= EXT_ARABIC_INDIC + 9) out += String(c - EXT_ARABIC_INDIC);
    else if (ch === "٫") out += "."; // Arabic decimal separator
    else if (ch === "٬") out += ","; // Arabic thousands separator
    else out += ch;
  }
  return out;
}

const NUM_RE = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;

export function extractNumbers(text: string): number[] {
  const norm = normalizeDigits(text);
  return (norm.match(NUM_RE) ?? []).map((t) => Number(t.replace(/,/g, "")));
}

// Number words that could smuggle in an unchecked quantity.
const EN_WORDS =
  /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|lakh|lac|million|crore|percent|half|double|twice|triple)\b/i;
// Urdu: unambiguous number words only (ایک/دو are too common as ordinary words).
// Whole-word match via Unicode letter lookarounds (\b doesn't work for Arabic script),
// so e.g. "اچھی" (good) doesn't match "چھ" and "ساتھ" (with) doesn't match "سات".
const UR_WORDS =
  /(?<!\p{L})(ہزار|لاکھ|کروڑ|فیصد|آدھا|آدھے|دگنا|دوگنا|تین|چار|پانچ|چھے|چھ|سات|آٹھ|دس|بیس|تیس|چالیس|پچاس|سو)(?!\p{L})/u;

export function hasNumberWords(text: string): boolean {
  return EN_WORDS.test(text) || UR_WORDS.test(text);
}

function matches(n: number, allowed: number[]): boolean {
  return allowed.some((a) => n === a || n === Math.round(a) || Math.abs(n - a) < 1e-9);
}

export interface GuardResult {
  ok: boolean;
  /** Numbers that were not in the allowed set. */
  offending: number[];
  numberWords: boolean;
}

export function checkNumbers(text: string, allowed: number[]): GuardResult {
  const offending = extractNumbers(text).filter((n) => !matches(n, allowed));
  const numberWords = hasNumberWords(text);
  return { ok: offending.length === 0 && !numberWords, offending, numberWords };
}

const ARABIC_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const LATIN_LETTER = /[A-Za-z]/g;

/**
 * The text must be in the requested language only (models sometimes append a
 * translation). English: no Arabic-script letters. Urdu: more Arabic-script than
 * Latin letters (a few Latin tokens like "Rs" or "DISCO" are fine).
 */
export function languageOk(text: string, lang: "ur" | "en"): boolean {
  const arabic = (text.match(ARABIC_SCRIPT) ?? []).length;
  const latin = (text.match(LATIN_LETTER) ?? []).length;
  if (lang === "en") return arabic === 0;
  return arabic > 0 && arabic > latin;
}

/**
 * Returns the AI text (digits normalized to Western) if it passes, else the fallback.
 * Rejected: empty / very long output, wrong or mixed language, any number not in
 * the allowed set, any spelled-out number.
 */
export function guardExplanation(
  aiText: string | null | undefined,
  allowed: number[],
  fallback: string,
  lang?: "ur" | "en",
): { text: string; source: "ai" | "template"; reason?: GuardReason } {
  const reject = (reason: GuardReason) => ({ text: fallback, source: "template" as const, reason });
  if (!aiText) return reject("empty");
  const text = normalizeDigits(aiText).trim();
  if (text.length < 10 || text.length > 700) return reject("length");
  if (lang && !languageOk(text, lang)) return reject("language");
  const check = checkNumbers(text, allowed);
  if (check.numberWords) return reject("number_words");
  if (!check.ok) return reject("numbers");
  return { text, source: "ai" };
}

export type GuardReason = "empty" | "length" | "language" | "number_words" | "numbers";

// Pure translation helpers — safe to import from server code (route handlers).
import { ur, type DictKey } from "./ur";
import { en } from "./en";

export type Lang = "ur" | "en";
export const LANG_STORAGE_KEY = "bb-lang";
export type TVars = Record<string, string | number>;

const dicts = { ur, en } as const;

export function translate(lang: Lang, key: DictKey, vars?: TVars): string {
  let s: string = dicts[lang][key] ?? dicts.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
}

export function dirOf(lang: Lang): "rtl" | "ltr" {
  return lang === "ur" ? "rtl" : "ltr";
}

export type { DictKey };

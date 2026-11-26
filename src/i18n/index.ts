"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { ur, type DictKey } from "./ur";
import { en } from "./en";

export type Lang = "ur" | "en";
export const LANG_STORAGE_KEY = "bb-lang";

const dicts = { ur, en } as const;

interface LangState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggle: () => void;
}

export const useLangStore = create<LangState>()(
  persist(
    (set, get) => ({
      lang: "ur",
      setLang: (lang) => set({ lang }),
      toggle: () => set({ lang: get().lang === "ur" ? "en" : "ur" }),
    }),
    {
      name: LANG_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated manually after mount (see <Hydrator/>) so the server HTML
      // and the first client render match.
      skipHydration: true,
    },
  ),
);

export type TVars = Record<string, string | number>;

export function translate(lang: Lang, key: DictKey, vars?: TVars): string {
  let s: string = dicts[lang][key] ?? dicts.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
}

/** Translation hook. `t(key, vars)` returns the string in the current language. */
export function useT() {
  const lang = useLangStore((s) => s.lang);
  const t = (key: DictKey, vars?: TVars) => translate(lang, key, vars);
  return { t, lang };
}

export function dirOf(lang: Lang): "rtl" | "ltr" {
  return lang === "ur" ? "rtl" : "ltr";
}

export type { DictKey };

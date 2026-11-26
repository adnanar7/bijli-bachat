"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { LANG_STORAGE_KEY, translate, type Lang, type TVars, type DictKey } from "./translate";

export { translate, dirOf, LANG_STORAGE_KEY } from "./translate";
export type { Lang, TVars, DictKey } from "./translate";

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

/** Translation hook. `t(key, vars)` returns the string in the current language. */
export function useT() {
  const lang = useLangStore((s) => s.lang);
  const t = (key: DictKey, vars?: TVars) => translate(lang, key, vars);
  return { t, lang };
}

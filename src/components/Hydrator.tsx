"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { dirOf, useLangStore } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { startCloud } from "@/lib/cloud";

const useHydratedStore = create<{ hydrated: boolean }>(() => ({ hydrated: false }));

/** True once all localStorage-backed stores have been loaded on the client. */
export function useHydrated() {
  return useHydratedStore((s) => s.hydrated);
}

const WELCOMED_KEY = "bb-welcomed";
/** Pages a first-time visitor may open without passing /welcome. */
const OPEN_PATHS = ["/welcome", "/login", "/signup", "/sample", "/about"];

export const markWelcomed = () => localStorage.setItem(WELCOMED_KEY, "1");

export function Hydrator() {
  const lang = useLangStore((s) => s.lang);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await useLangStore.persist.rehydrate();
      await useAppStore.persist.rehydrate();
      // Optional ?lang=en|ur override (shareable links, demos).
      const q = new URLSearchParams(window.location.search).get("lang");
      if (q === "en" || q === "ur") useLangStore.getState().setLang(q);
      if (!cancelled) useHydratedStore.setState({ hydrated: true });
      startCloud();
      // First visit (no data, never signed in, never chose): show the welcome screen first.
      const { bill, history } = useAppStore.getState();
      const firstVisit = !localStorage.getItem(WELCOMED_KEY) && !localStorage.getItem("bb-cloud") && !bill && history.length === 0;
      if (!cancelled && firstVisit && !OPEN_PATHS.includes(window.location.pathname))
        router.replace("/welcome" + window.location.search);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang;
    el.dir = dirOf(lang);
  }, [lang]);

  return null;
}

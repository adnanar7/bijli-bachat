"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { dirOf, useLangStore } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { shouldShowWelcome, startCloud } from "@/lib/cloud";

const useHydratedStore = create<{ hydrated: boolean }>(() => ({ hydrated: false }));

/** True once all localStorage-backed stores have been loaded on the client. */
export function useHydrated() {
  return useHydratedStore((s) => s.hydrated);
}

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
      if (!cancelled && shouldShowWelcome(window.location.pathname)) router.replace("/welcome" + window.location.search);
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

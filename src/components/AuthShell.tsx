"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useLangStore, useT } from "@/i18n";
import { IconBolt, IconGlobe, IconShield } from "./icons";

/**
 * Full-page layout for /welcome, /login and /signup: brand panel + form, no app navigation.
 * Fixed overlay because the root layout's content wrapper adds width limits and padding.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  const toggle = useLangStore((s) => s.toggle);
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-paper lg:grid lg:grid-cols-2">
      <aside className="relative flex flex-col gap-4 overflow-hidden bg-brand-700 px-6 pb-8 pt-5 text-white lg:sticky lg:top-0 lg:h-dvh lg:justify-between lg:p-12">
        <div className="flex items-center justify-between gap-2">
          <Link href="/welcome" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-lime text-brand-700">
              <IconBolt size={22} />
            </span>
            <span className="display text-xl">{t("app.name")}</span>
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label={t("lang.toggleLabel")}
            className="flex min-h-12 items-center gap-2 rounded-full border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10"
          >
            <IconGlobe size={18} />
            <span lang={lang === "ur" ? "en" : "ur"}>{t("lang.toggle")}</span>
          </button>
        </div>
        <div className="flex max-w-lg flex-col gap-3">
          <h2 className="text-2xl lg:text-5xl">{t("app.tagline")}</h2>
          <p className="text-white/85 lg:text-lg">{t("app.sub")}</p>
        </div>
        <p className="hidden max-w-sm items-start gap-2 text-sm text-white/80 lg:flex">
          <IconShield size={18} className="mt-0.5 shrink-0" /> {t("landing.privacy")}
        </p>
        <span
          aria-hidden
          className="num absolute -bottom-10 -end-10 hidden size-56 place-items-center rounded-full bg-lime text-6xl font-black text-brand-700 lg:grid"
        >
          200
        </span>
      </aside>

      <div className="flex flex-col px-4 lg:min-h-dvh lg:px-12">
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 py-6 lg:justify-center">{children}</main>
      </div>
    </div>
  );
}

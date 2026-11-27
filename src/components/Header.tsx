"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AUTH_PATHS } from "./nav";
import { useLangStore, useT } from "@/i18n";
import { IconBolt, IconGlobe, IconInfo } from "./icons";
import { AccountLink } from "./AccountLink";

/** Phone / tablet header. On desktop the sidebar carries the logo and language switch. */
export function Header() {
  const { t, lang } = useT();
  const toggle = useLangStore((s) => s.toggle);
  const path = usePathname();
  if (AUTH_PATHS.includes(path)) return null;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur lg:hidden">
      <div className="mx-auto flex min-h-16 max-w-2xl flex-wrap items-center justify-between gap-x-2 px-4 py-1">
        <Link href="/" className="flex min-h-12 items-center gap-2 text-brand-700">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-700 text-lime">
            <IconBolt size={20} />
          </span>
          <span className="display text-lg">{t("app.name")}</span>
        </Link>
        <div className="flex items-center gap-1">
          <AccountLink className="grid size-12 place-items-center rounded-full text-brand-700 hover:bg-brand-50" />
          <Link
            href="/about"
            aria-label={t("nav.about")}
            className="grid size-12 place-items-center rounded-full text-brand-700 hover:bg-brand-50"
          >
            <IconInfo size={22} />
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label={t("lang.toggleLabel")}
            className="flex min-h-12 items-center gap-2 rounded-full bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <IconGlobe size={18} />
            <span lang={lang === "ur" ? "en" : "ur"}>{t("lang.toggle")}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

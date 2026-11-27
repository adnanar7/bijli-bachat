"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLangStore, useT } from "@/i18n";
import { AUTH_PATHS, EXTRA_NAV, MAIN_NAV, isActive } from "./nav";
import { IconBolt, IconGlobe, IconShield } from "./icons";
import { AccountLink } from "./AccountLink";

/** Desktop navigation (≥ lg). Sits on the start edge, so it flips sides in Urdu. */
export function Sidebar() {
  const { t, lang } = useT();
  const path = usePathname();
  const toggle = useLangStore((s) => s.toggle);

  const item = ({ href, key, Icon }: (typeof MAIN_NAV)[number] | (typeof EXTRA_NAV)[number]) => {
    const active = isActive(path, href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors ${
            active ? "bg-lime text-ink" : "text-white/85 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Icon size={22} />
          {t(key)}
        </Link>
      </li>
    );
  };

  if (AUTH_PATHS.includes(path)) return null;
  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-6 bg-brand-700 p-5 text-white lg:flex">
      <Link href="/" className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-lime text-brand-700">
          <IconBolt size={24} />
        </span>
        <span className="display text-xl">{t("app.name")}</span>
      </Link>

      <nav aria-label={t("nav.main")} className="flex flex-1 flex-col gap-6">
        <ul className="flex flex-col gap-1">{MAIN_NAV.map(item)}</ul>
        <ul className="flex flex-col gap-1 border-t border-white/15 pt-4">{EXTRA_NAV.map(item)}</ul>
      </nav>

      <AccountLink
        showLabel
        className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/40 font-semibold text-white hover:bg-white/10"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={t("lang.toggleLabel")}
        className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-white font-semibold text-brand-700 hover:bg-lime hover:text-ink"
      >
        <IconGlobe size={18} />
        <span lang={lang === "ur" ? "en" : "ur"}>{t("lang.toggle")}</span>
      </button>
      <p className="flex items-start gap-2 text-xs text-white/80">
        <IconShield size={16} className="mt-0.5 shrink-0" /> {t("landing.privacy")}
      </p>
    </aside>
  );
}

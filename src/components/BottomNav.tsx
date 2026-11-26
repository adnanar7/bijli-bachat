"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n";
import { IconDoc, IconGauge, IconList } from "./icons";

const ITEMS = [
  { href: "/bill", key: "nav.bill", Icon: IconDoc },
  { href: "/tracker", key: "nav.tracker", Icon: IconGauge },
  { href: "/plan", key: "nav.plan", Icon: IconList },
] as const;

export function BottomNav() {
  const { t } = useT();
  const path = usePathname();
  if (path === "/") return null;
  return (
    <nav
      aria-label={t("nav.main")}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur"
    >
      <ul className="mx-auto grid min-h-[4.5rem] max-w-md grid-cols-3">
        {ITEMS.map(({ href, key, Icon }) => {
          const active = path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-brand-700" : "text-muted"
                }`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? "bg-brand-100" : ""}`}>
                  <Icon size={20} />
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

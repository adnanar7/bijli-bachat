"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n";
import { AUTH_PATHS, MAIN_NAV, isActive } from "./nav";

/** Phone / tablet navigation. Hidden on desktop, where the sidebar takes over. */
export function BottomNav() {
  const { t } = useT();
  const path = usePathname();
  if (AUTH_PATHS.includes(path)) return null;
  return (
    <nav
      aria-label={t("nav.main")}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid min-h-[4.5rem] max-w-2xl grid-cols-4">
        {MAIN_NAV.map(({ href, key, Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-brand-700" : "text-muted"
                }`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? "bg-lime text-ink" : ""}`}>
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

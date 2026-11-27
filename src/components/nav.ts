import { IconDoc, IconGauge, IconHistory, IconHome, IconInfo, IconList } from "./icons";

/** Main destinations (bottom nav on phones, sidebar on desktop). */
export const MAIN_NAV = [
  { href: "/", key: "nav.home", Icon: IconHome },
  { href: "/bill", key: "nav.bill", Icon: IconDoc },
  { href: "/tracker", key: "nav.tracker", Icon: IconGauge },
  { href: "/plan", key: "nav.plan", Icon: IconList },
] as const;

/** Extra destinations (sidebar on desktop; header/links on phones). */
export const EXTRA_NAV = [
  { href: "/history", key: "history.title", Icon: IconHistory },
  { href: "/about", key: "nav.about", Icon: IconInfo },
] as const;

/** Sign-in screens: full-page, without the app's navigation. */
export const AUTH_PATHS = ["/welcome", "/login", "/signup"];

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

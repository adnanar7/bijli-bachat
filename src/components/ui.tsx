"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "lime" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 disabled:bg-brand-200 disabled:text-brand-900",
  lime: "bg-lime text-ink hover:bg-lime-deep",
  secondary: "bg-card text-brand-700 border-2 border-brand-700/25 hover:border-brand-700",
  ghost: "bg-transparent text-brand-700 underline-offset-4 hover:underline",
  danger: "bg-card text-danger border-2 border-danger/30 hover:border-danger",
};

const btnBase =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold transition-colors disabled:cursor-not-allowed";

export function Button({
  variant = "primary",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${btnBase} ${variants[variant]} ${className}`} {...rest} />;
}

export function LinkButton({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`${btnBase} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-[1.75rem] border border-line bg-card p-5 lg:p-6 ${className}`}>{children}</section>;
}

/**
 * Primary action area: sticky above the bottom nav on phones; a normal inline
 * row of buttons on desktop (spans both columns of two-column pages).
 */
export function StickyAction({ children, withNav = true }: { children: ReactNode; withNav?: boolean }) {
  return (
    <div
      className={`sticky z-20 -mx-4 mt-6 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:static lg:col-span-full lg:mx-0 lg:mt-2 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none ${
        withNav ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-safe"
      }`}
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:[&>*]:w-auto lg:[&>*]:min-w-56">{children}</div>
    </div>
  );
}

/** Small pill label for approximate / projected / sample values. */
export function Tag({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warn" | "brand" }) {
  const tones = {
    muted: "bg-paper text-muted border-line",
    warn: "bg-warn-bg text-warn border-warn-line",
    brand: "bg-brand-50 text-brand-700 border-brand-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** Western-digit number, isolated so it reads correctly inside RTL text. */
export function Num({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <bdi className={`num ${className}`}>{children}</bdi>;
}

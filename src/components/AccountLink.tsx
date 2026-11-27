"use client";

import Link from "next/link";
import { useT } from "@/i18n";
import { cloudConfigured, useCloudStore } from "@/lib/cloud";
import { IconUser } from "./icons";

/** "Sign in" when signed out, the account (About page) when signed in. Hidden if cloud backup is not configured. */
export function AccountLink({ className, showLabel }: { className: string; showLabel?: boolean }) {
  const { t } = useT();
  const email = useCloudStore((s) => s.email);
  if (!cloudConfigured()) return null;
  const label = email ? t("auth.account") : t("auth.signinBtn");
  return (
    <Link href={email ? "/about" : "/login"} aria-label={showLabel ? undefined : label} className={className}>
      <IconUser size={22} />
      {showLabel && label}
    </Link>
  );
}

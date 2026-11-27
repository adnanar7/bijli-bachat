"use client";

import { useT } from "@/i18n";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";

export default function Page() {
  const { t } = useT();
  return (
    <AuthShell>
      <h1 className="text-3xl text-ink">{t("auth.signinTitle")}</h1>
      <p className="text-muted">{t("auth.signinSub")}</p>
      <AuthForm mode="signin" />
    </AuthShell>
  );
}

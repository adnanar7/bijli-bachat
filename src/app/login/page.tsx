"use client";

import { useT } from "@/i18n";
import { AuthForm } from "@/components/AuthForm";

export default function Page() {
  const { t } = useT();
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 py-6 lg:py-10">
      <h1 className="text-3xl text-ink">{t("auth.signinTitle")}</h1>
      <p className="text-muted">{t("auth.signinSub")}</p>
      <AuthForm mode="signin" />
    </main>
  );
}

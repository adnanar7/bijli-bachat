"use client";

import { useT } from "@/i18n";
import { LinkButton } from "@/components/ui";

export default function NotFound() {
  const { t } = useT();
  return (
    <main className="flex flex-col gap-4 py-12 text-center">
      <h1 className="text-2xl font-bold">{t("notFound.title")}</h1>
      <LinkButton href="/">{t("common.home")}</LinkButton>
    </main>
  );
}

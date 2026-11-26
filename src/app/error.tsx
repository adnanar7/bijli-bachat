"use client";

import { useEffect } from "react";
import { useT } from "@/i18n";
import { Button, LinkButton } from "@/components/ui";
import { IconAlert } from "@/components/icons";

export default function ErrorBoundary({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useT();
  useEffect(() => {
    // Log only the message, never user data.
    console.error(error instanceof Error ? error.message : "Unknown error");
  }, [error]);
  return (
    <main className="flex flex-col items-center gap-4 py-12 text-center">
      <IconAlert size={48} className="text-warn" />
      <h1 className="text-2xl font-bold">{t("error.title")}</h1>
      <p className="text-muted">{t("error.body")}</p>
      <Button onClick={() => retry()}>{t("common.tryAgain")}</Button>
      <LinkButton href="/" variant="secondary">
        {t("common.home")}
      </LinkButton>
    </main>
  );
}

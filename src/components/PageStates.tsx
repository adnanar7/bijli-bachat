"use client";

import { useT } from "@/i18n";
import { LinkButton } from "./ui";
import { IconCamera, IconDoc, IconPencil } from "./icons";

/** Skeleton shown until localStorage state is loaded — never a blank screen. */
export function PageSkeleton() {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-4 py-6" aria-busy="true">
      <span className="sr-only">{t("common.loading")}</span>
      <div className="skeleton h-8 w-2/3" />
      <div className="skeleton h-48 w-full" />
      <div className="skeleton h-24 w-full" />
    </div>
  );
}

/** Empty state for screens that need a bill first. */
export function NeedBill({ title, body }: { title?: string; body?: string }) {
  const { t } = useT();
  return (
    <main className="flex flex-col gap-4 py-8">
      <h1 className="text-2xl font-bold text-brand-800">{title ?? t("bill.empty")}</h1>
      <p className="text-muted">{body ?? t("bill.emptyBody")}</p>
      <LinkButton href="/scan">
        <IconCamera /> {t("landing.scan")}
      </LinkButton>
      <LinkButton href="/sample" variant="secondary">
        <IconDoc /> {t("landing.sample")}
      </LinkButton>
      <LinkButton href="/manual" variant="secondary">
        <IconPencil /> {t("landing.manual")}
      </LinkButton>
    </main>
  );
}

"use client";

import { useT } from "@/i18n";
import { LinkButton } from "@/components/ui";
import { IconCamera, IconDoc, IconHistory, IconPencil, IconShield } from "@/components/icons";
import { useHydrated } from "@/components/Hydrator";
import { useAppStore } from "@/lib/store";

export default function Landing() {
  const { t } = useT();
  const hydrated = useHydrated();
  const hasBill = useAppStore((s) => s.bill !== null);
  return (
    <main className="flex flex-col gap-6 py-8">
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold leading-tight text-brand-800">{t("app.tagline")}</h1>
        <p className="text-base text-muted">{t("app.sub")}</p>
      </section>

      <ol className="flex flex-col gap-2 rounded-3xl border border-line bg-card p-5 text-sm">
        {(["landing.how1", "landing.how2", "landing.how3"] as const).map((k, i) => (
          <li key={k} className="flex items-center gap-3">
            <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 font-bold text-brand-700">
              {i + 1}
            </span>
            <span>{t(k)}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3">
        {hydrated && hasBill && (
          <LinkButton href="/bill">
            <IconHistory /> {t("landing.continue")}
          </LinkButton>
        )}
        <LinkButton href="/scan" variant={hydrated && hasBill ? "secondary" : "primary"}>
          <IconCamera /> {t("landing.scan")}
        </LinkButton>
        <LinkButton href="/sample" variant="secondary">
          <IconDoc /> {t("landing.sample")}
        </LinkButton>
        <LinkButton href="/manual" variant="secondary">
          <IconPencil /> {t("landing.manual")}
        </LinkButton>
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
        <IconShield className="mt-1 shrink-0" size={20} />
        <span>{t("landing.privacy")}</span>
      </p>
    </main>
  );
}

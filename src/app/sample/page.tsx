"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useHydrated } from "@/components/Hydrator";
import { useT } from "@/i18n";
import { buildSample, SAMPLE_IDS, type SampleId } from "@/data/samples";
import { useAppStore } from "@/lib/store";
import { todayISO, fmtInt } from "@/lib/format";
import { verdict } from "@/engine/tariff";
import { VerdictBadge } from "@/components/Verdict";
import { Tag } from "@/components/ui";
import { toast } from "@/components/Toaster";

/** Sample bills: built locally by the engine. Zero network calls. */
export default function SamplePage() {
  const { t } = useT();
  const router = useRouter();
  const confirmBill = useAppStore((s) => s.confirmBill);
  const today = todayISO();

  const pick = (id: SampleId) => {
    confirmBill(buildSample(id, today));
    toast(t("toast.sampleLoaded"), "success");
    router.push("/bill");
  };

  // Demo deep link: /sample?id=warning loads that sample directly.
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated) return;
    const id = new URLSearchParams(window.location.search).get("id") as SampleId | null;
    if (id && SAMPLE_IDS.includes(id)) {
      confirmBill(buildSample(id, todayISO()));
      router.replace("/bill");
    }
  }, [hydrated, confirmBill, router]);

  return (
    <main className="flex flex-col gap-4 py-6 lg:max-w-3xl lg:py-8">
      <h1 className="text-3xl text-ink lg:text-4xl">{t("sample.title")}</h1>
      <p className="text-muted">{t("sample.desc")}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SAMPLE_IDS.map((id) => {
          const b = buildSample(id, today);
          const v = verdict(b.unitsConsumed, b.isProtected ? "protected" : "non_protected");
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => pick(id)}
                className="flex w-full flex-col items-start gap-2 rounded-3xl border-2 border-line bg-card p-4 text-start hover:border-brand-500"
              >
                <span className="flex w-full flex-wrap items-center justify-between gap-2">
                  <span className="text-lg font-bold">{t(`sample.${id}`)}</span>
                  <VerdictBadge verdict={v} size="sm" />
                </span>
                <span className="text-sm text-muted">
                  <bdi className="num">{fmtInt(b.unitsConsumed)}</bdi> {t("common.units")} · <bdi>{b.disco}</bdi>
                </span>
                <Tag tone="warn">{t("common.sampleBadge")}</Tag>
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

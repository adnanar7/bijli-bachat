"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { analyzeBill, explainInputFrom } from "@/lib/billModel";
import { fmtInt } from "@/lib/format";
import { Gauge } from "@/components/Gauge";
import { VerdictBadge } from "@/components/Verdict";
import { Breakdown, CliffCard, Money } from "@/components/BillParts";
import { Explanation } from "@/components/Explanation";
import { ProtectionCard } from "@/components/ProtectionCard";
import { NeedBill, PageSkeleton } from "@/components/PageStates";
import { StepIndicator } from "@/components/StepIndicator";
import { Button, Card, LinkButton, Num, StickyAction, Tag } from "@/components/ui";
import { IconCheck, IconGauge, IconHistory, IconPencil } from "@/components/icons";
import { toast } from "@/components/Toaster";

export default function BillPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const hydrated = useHydrated();
  const bill = useAppStore((s) => s.bill);
  const history = useAppStore((s) => s.history);
  const saveToHistory = useAppStore((s) => s.saveToHistory);
  const setDraft = useAppStore((s) => s.setDraft);
  const [justSaved, setJustSaved] = useState(false);

  const a = useMemo(() => (bill ? analyzeBill(bill) : null), [bill]);

  if (!hydrated) return <PageSkeleton />;
  if (!bill || !a) return <NeedBill />;

  const saved = justSaved || history.some((h) => h.billId === bill.id);
  const isSample = bill.source === "sample";

  return (
    <main className="flex flex-col gap-4 py-4 lg:gap-6 lg:py-8">
      <StepIndicator step={3} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl text-ink lg:text-4xl">
          {bill.billingMonth ? t("bill.monthOf", { month: bill.billingMonth }) : t("bill.title")}
        </h1>
        {isSample && <Tag tone="warn">{t("common.sampleBadge")}</Tag>}
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex flex-col gap-4 lg:gap-6">
      <Card className="flex flex-col items-center gap-3">
        <Gauge value={a.units} label={t("bill.gaugeLabel", { units: fmtInt(a.units) })} />
        <div className="-mt-2 flex flex-col items-center">
          <Num className="text-5xl font-extrabold text-ink">{fmtInt(a.units)}</Num>
          <span className="text-sm text-muted">{t("bill.unitsUsed")}</span>
        </div>
        <div className="w-full">
          <VerdictBadge verdict={a.verdict} />
        </div>
        <div className="tiles w-full text-center">
          <div className="rounded-2xl bg-paper p-3">
            <p className="text-xs text-muted">{t("bill.unitsLeft")}</p>
            <Num className="text-2xl font-bold">{fmtInt(a.unitsLeft)}</Num>
          </div>
          <div className="rounded-2xl bg-paper p-3">
            <p className="text-xs text-muted">{t("bill.total")}</p>
            <Money value={a.billTotal} className="text-2xl font-bold" />
            {a.billTotalIsApprox && (
              <span className="block">
                <Tag>{t("common.approx")}</Tag>
              </span>
            )}
          </div>
        </div>
      </Card>

      <CliffCard a={a} />
      <ProtectionCard bill={bill} />
      </div>
      <div className="flex flex-col gap-4 lg:gap-6">
      <Explanation input={explainInputFrom(a, lang)} offline={isSample} />
      <Breakdown a={a} bill={bill} />

      <Button
        variant="ghost"
        onClick={() => {
          setDraft({ source: "manual", extracted: null, editing: bill });
          router.push("/confirm");
        }}
      >
        <IconPencil size={18} /> {t("bill.edit")}
      </Button>
      <LinkButton href="/history" variant="ghost">
        <IconHistory size={18} /> {t("history.link")}
      </LinkButton>
      </div>
      </div>

      <StickyAction>
        <LinkButton href="/tracker">
          <IconGauge /> {t("bill.toTracker")}
        </LinkButton>
        <Button
          variant="secondary"
          disabled={saved}
          onClick={() => {
            if (saveToHistory()) {
              setJustSaved(true);
              toast(t("bill.saved"), "success");
            }
          }}
        >
          {saved ? (
            <>
              <IconCheck size={18} /> {t("bill.saved")}
            </>
          ) : (
            t("bill.save")
          )}
        </Button>
      </StickyAction>
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { BillForm } from "@/components/BillForm";
import { NeedBill, PageSkeleton } from "@/components/PageStates";
import { StepIndicator } from "@/components/StepIndicator";
import { toast } from "@/components/Toaster";
import { Tag } from "@/components/ui";

export default function ConfirmPage() {
  const { t } = useT();
  const router = useRouter();
  const hydrated = useHydrated();
  const draft = useAppStore((s) => s.draft);
  const confirmBill = useAppStore((s) => s.confirmBill);

  if (!hydrated) return <PageSkeleton />;
  if (!draft) return <NeedBill title={t("confirm.noDraft")} />;

  const manual = !draft.extracted && !draft.editing;
  return (
    <main className="flex flex-col gap-4 py-4 lg:max-w-3xl lg:py-8">
      <StepIndicator step={2} />
      <h1 className="text-3xl text-ink lg:text-4xl">{manual ? t("confirm.manualTitle") : t("confirm.title")}</h1>
      {draft.editing?.source === "sample" && <Tag tone="warn">{t("common.sampleBadge")}</Tag>}
      <p className="text-muted">{manual ? t("confirm.manualDesc") : t("confirm.desc")}</p>
      <BillForm
        // Remount when the draft changes so the form re-initializes.
        key={draft.editing?.id ?? (draft.extracted ? "scan" : "manual")}
        extracted={draft.extracted}
        editing={draft.editing}
        source={draft.editing?.source ?? draft.source}
        onConfirm={(bill) => {
          confirmBill(bill);
          toast(t("toast.confirmed"), "success");
          router.push("/bill");
        }}
      />
    </main>
  );
}

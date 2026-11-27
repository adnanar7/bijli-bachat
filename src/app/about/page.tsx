"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { useAppStore } from "@/lib/store";
import raw from "@/engine/tariff.config.json";
import { fmtDate } from "@/lib/format";
import { Button, Card, LinkButton, Num, Tag } from "@/components/ui";
import { IconHistory, IconInfo, IconShield } from "@/components/icons";
import { toast } from "@/components/Toaster";
import { AccountCard } from "@/components/AccountCard";
import { signOutCloud } from "@/lib/cloud";

type RawSlab = { from: number; to: number | null; rate: number; verified: boolean; placeholder?: boolean };
type RawFixed = { upTo: number | null; amount: number; verified: boolean; placeholder?: boolean };

export default function AboutPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const resetAll = useAppStore((s) => s.resetAll);

  const mode = (m: string) => (m === "incremental" ? t("about.slabModeIncremental") : t("about.slabModeAll"));
  const slabs = (title: string, list: RawSlab[]) => (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 divide-y divide-line text-sm">
        {list.map((s) => (
          <li key={s.from} className="flex items-center justify-between gap-2 py-1.5">
            <span>
              {s.to === null ? t("about.slabOpen", { from: s.from - 1 }) : t("about.slab", { from: s.from, to: s.to })}{" "}
              {s.placeholder && <Tag tone="warn">{t("about.placeholder")}</Tag>}
              {s.verified && <Tag tone="brand">{t("about.checked")}</Tag>}
            </span>
            <Num>Rs {s.rate.toFixed(2)}</Num>
          </li>
        ))}
      </ul>
    </div>
  );
  const fixed = (title: string, list: RawFixed[]) => (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 divide-y divide-line text-sm">
        {list.map((f, i) => (
          <li key={i} className="flex items-center justify-between gap-2 py-1.5">
            <span>
              {f.upTo === null ? t("about.slabOpen", { from: list[i - 1]?.upTo ?? 0 }) : t("about.upTo", { to: f.upTo })}{" "}
              {f.placeholder && <Tag tone="warn">{t("about.placeholder")}</Tag>}
              {f.verified && <Tag tone="brand">{t("about.checked")}</Tag>}
            </span>
            <Num>Rs {f.amount}</Num>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <main className="flex flex-col gap-4 py-6 lg:max-w-3xl lg:py-8">
      <h1 className="text-3xl text-ink lg:text-4xl">{t("about.title")}</h1>
      <Card>
        <p className="flex items-start gap-2">
          <IconInfo className="mt-1 shrink-0 text-brand-700" /> {t("about.p1")}
        </p>
      </Card>

      <Card>
        <h2 className="flex items-center gap-2 text-lg font-bold text-brand-800">
          <IconShield /> {t("about.privacyTitle")}
        </h2>
        <p className="mt-2">{t("about.privacy")}</p>
      </Card>

      <AccountCard />

      <Card>
        <h2 className="text-lg font-bold text-brand-800">{t("about.limitsTitle")}</h2>
        <ul className="mt-2 list-disc ps-6">
          {(["about.limits1", "about.limits2", "about.limits3", "about.limits4", "about.limits5"] as const).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">{t("about.disclaimer")}</p>
      </Card>

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold text-brand-800">{t("about.ratesTitle")}</h2>
          <p className="text-sm text-muted">{t("about.effective", { date: fmtDate(raw.effectiveFrom.value, lang) })}</p>
          <p className="text-sm text-muted">
            {t("history.protected")}: {mode(raw.slabMode.value)} · {t("history.nonProtected")}: {mode(raw.nonProtectedSlabMode.value)} ·{" "}
            {t("about.fixedTitle")}: {raw.fixedChargeBasis.value === "per_kw" ? t("about.perKw") : t("about.flat")}
          </p>
        </div>
        {slabs(t("history.protected"), raw.protected.energySlabs)}
        {slabs(t("history.nonProtected"), raw.nonProtected.energySlabs)}
        {fixed(`${t("about.fixedTitle")} · ${t("history.protected")}`, raw.protected.fixedCharges)}
        {fixed(`${t("about.fixedTitle")} · ${t("history.nonProtected")}`, raw.nonProtected.fixedCharges)}
      </Card>

      <LinkButton href="/history" variant="secondary">
        <IconHistory /> {t("history.link")}
      </LinkButton>
      <Button
        variant="danger"
        onClick={async () => {
          if (!window.confirm(t("about.confirmClear"))) return;
          // Sign out first so the emptied device is not uploaded over the cloud copy.
          await signOutCloud();
          resetAll();
          toast(t("about.cleared"), "success");
          router.push("/");
        }}
      >
        {t("about.clear")}
      </Button>
    </main>
  );
}

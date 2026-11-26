"use client";

import type { Verdict } from "@/engine/tariff";
import { useT } from "@/i18n";
import { IconAlert, IconCheck, IconLock, IconX } from "./icons";

export const VERDICT_STYLE: Record<Verdict, { cls: string; Icon: typeof IconCheck }> = {
  Safe: { cls: "bg-safe-bg text-safe border-safe/40", Icon: IconCheck },
  Warning: { cls: "bg-warn-bg text-warn border-warn-line", Icon: IconAlert },
  Crossed: { cls: "bg-danger-bg text-danger border-danger/40", Icon: IconX },
  LockedOut: { cls: "bg-locked-bg text-locked border-locked/40", Icon: IconLock },
};

/** Verdict is never color alone: color + icon + text label (+ subtitle). */
export function VerdictBadge({ verdict, size = "lg", projected = false }: { verdict: Verdict; size?: "lg" | "sm"; projected?: boolean }) {
  const { t } = useT();
  const { cls, Icon } = VERDICT_STYLE[verdict];
  if (size === "sm") {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-bold ${cls}`}>
        <Icon size={16} /> {t(`verdict.${verdict}`)}
      </span>
    );
  }
  return (
    <div role="status" className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 ${cls}`}>
      <Icon size={32} className="shrink-0" />
      <div className="flex flex-col">
        <span className="text-xl font-bold">
          {t(`verdict.${verdict}`)}
          {projected && <span className="ms-2 text-xs font-medium opacity-80">({t("common.projection")})</span>}
        </span>
        <span className="text-sm">{t(projected ? `verdict.${verdict}.proj` : `verdict.${verdict}.sub`)}</span>
      </div>
    </div>
  );
}

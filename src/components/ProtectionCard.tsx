"use client";

import { useT } from "@/i18n";
import type { ConfirmedBill } from "@/lib/schemas";
import { protectionOutlook } from "@/engine/protection";
import { Card } from "./ui";
import { IconShield } from "./icons";

/** Protected streak / "protected again in N months", from the bill's printed past months. */
export function ProtectionCard({ bill }: { bill: ConfirmedBill }) {
  const { t } = useT();
  const o = protectionOutlook([...bill.usageHistory.map((u) => u.units), bill.unitsConsumed]);
  if (!o) return null;

  const regaining = !bill.isProtected || o.monthsToProtected > 0;
  const [title, body] = !regaining
    ? [t("protect.streakTitle"), t("protect.streakBody", { streak: o.streak })]
    : o.monthsToProtected === 0
      ? [t("protect.nextTitle"), t("protect.nextBody", { months: o.lockMonths })]
      : o.monthsToProtected === 1
        ? [t("protect.inTitleOne"), t("protect.inBodyOne")]
        : [t("protect.inTitle", { n: o.monthsToProtected }), t("protect.inBody", { n: o.monthsToProtected })];
  const filled = Math.min(o.streak, o.lockMonths);

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-brand-800">
        <IconShield /> {title}
      </h2>
      <ol className="flex gap-1.5" aria-label={t("protect.dots", { filled, total: o.lockMonths })}>
        {Array.from({ length: o.lockMonths }, (_, i) => (
          <li key={i} className={`h-3 flex-1 rounded-full ${i < filled ? "bg-safe" : "bg-line"}`} />
        ))}
      </ol>
      <p className="text-sm">{body}</p>
      {regaining && <p className="text-xs text-muted">{t("protect.note")}</p>}
    </Card>
  );
}

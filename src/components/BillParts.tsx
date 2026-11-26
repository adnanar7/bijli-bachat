"use client";

import { useT } from "@/i18n";
import type { BillAnalysis } from "@/lib/billModel";
import type { ConfirmedBill } from "@/lib/schemas";
import { fmtInt, fmtRate, fmtRs } from "@/lib/format";
import { Card, Num, Tag } from "./ui";
import { IconAlert, IconCheck, IconInfo, IconLock } from "./icons";
import type { CompareLine } from "@/engine/tariff";

export function Money({ value, className = "" }: { value: number; className?: string }) {
  const { lang } = useT();
  return <Num className={className}>{fmtRs(value, lang)}</Num>;
}

/** "Staying at 200 saves you Rs X this month; up to Rs Y over six months if the rule applies." */
export function CliffCard({ a }: { a: BillAnalysis }) {
  const { t } = useT();
  const months = a.cliff.lockMonths;

  if (a.verdict === "LockedOut") {
    return (
      <Card className="border-locked/30">
        <h2 className="flex items-center gap-2 text-lg font-bold text-locked">
          <IconLock size={22} /> {t("bill.cliff.lockedTitle")}
        </h2>
        <p className="mt-2 text-base">{t("bill.cliff.lockedBody", { months })}</p>
        <p className="mt-3 text-sm text-muted">{t("bill.cliff.lockedExtra")}</p>
        <Money value={a.lockedGapAtLimit} className="block text-2xl font-bold text-locked" />
        <Tag>{t("common.approx")}</Tag>
      </Card>
    );
  }

  const crossed = a.verdict === "Crossed";
  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-800">{t("bill.cliff.title")}</h2>
      <p className="mt-1 text-sm text-muted">{crossed ? t("bill.cliff.crossedBody") : t("bill.cliff.safeBody")}</p>
      <div className="tiles mt-4">
        <div className="rounded-2xl bg-danger-bg p-3">
          <p className="text-xs font-semibold text-danger">{t("bill.cliff.month")}</p>
          <Money value={a.cliff.oneMonthCliff} className="block text-2xl font-bold text-danger" />
        </div>
        <div className="rounded-2xl bg-paper p-3">
          <p className="text-xs font-semibold text-muted">{t("bill.cliff.six", { months })}</p>
          <Money value={a.cliff.lockCost6Months} className="block text-2xl font-bold text-ink" />
          <Tag tone="warn">{t("bill.cliff.sixTag")}</Tag>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        {t("bill.cliff.basis", { units: fmtInt(a.cliffUnits) })}
        {!a.taxRatioKnown && <> · {t("common.approx")}</>}
      </p>
      <p className="mt-2 flex items-start gap-2 rounded-xl bg-warn-bg p-3 text-sm text-warn">
        <IconInfo size={18} className="mt-1 shrink-0" />
        <span>{t("bill.cliff.sixNote", { months })}</span>
      </p>
    </Card>
  );
}

function StatusIcon({ status }: { status: CompareLine["status"] }) {
  if (status === "match") return <IconCheck size={18} className="text-safe" aria-label="match" />;
  if (status === "mismatch") return <IconAlert size={18} className="text-warn" aria-label="mismatch" />;
  return null;
}

export function Breakdown({ a, bill }: { a: BillAnalysis; bill: ConfirmedBill }) {
  const { t, lang } = useT();
  const line = (k: "energy" | "fixed" | "total") => a.compare.lines.find((l) => l.key === k)!;
  const overall = a.compare.overall;

  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-800">{t("bill.breakdown")}</h2>

      <div
        role="status"
        className={`mt-3 flex items-start gap-2 rounded-xl p-3 text-sm ${
          overall === "match" ? "bg-safe-bg text-safe" : overall === "mismatch" ? "bg-warn-bg text-warn" : "bg-paper text-muted"
        }`}
      >
        {overall === "match" ? <IconCheck size={20} className="mt-0.5 shrink-0" /> : <IconInfo size={20} className="mt-0.5 shrink-0" />}
        <div>
          <p className="font-semibold">
            {overall === "match" ? t("bill.match") : overall === "mismatch" ? t("bill.mismatch") : t("bill.unknown")}
          </p>
          {overall === "mismatch" && <p className="mt-1">{t("bill.mismatchHelp")}</p>}
        </div>
      </div>

      {a.computed.lostProtection && (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-danger">
          <IconAlert size={18} /> {t("bill.lostProtection")}
        </p>
      )}

      <div className="relative -mx-1 mt-3 overflow-x-auto px-1">
      <table className="w-full min-w-[18rem] text-sm">
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="py-2 text-start font-medium"></th>
            <th scope="col" className="py-2 text-end font-medium">{t("bill.ourCalc")}</th>
            <th scope="col" className="py-2 text-end font-medium">{t("bill.printed")}</th>
            <th scope="col" className="w-6"><span className="sr-only">✓</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {(["energy", "fixed"] as const).map((k) => {
            const l = line(k);
            return (
              <tr key={k}>
                <th scope="row" className="py-2 text-start font-medium">
                  {t(k === "energy" ? "bill.energy" : "bill.fixed")}
                  {k === "energy" && (
                    <ul className="mt-1 text-xs font-normal text-muted">
                      {a.breakdown.map((b) => (
                        <li key={b.from}>
                          {t("bill.slabLine", { units: fmtInt(b.units), rate: fmtRate(b.rate, lang) })}
                        </li>
                      ))}
                    </ul>
                  )}
                </th>
                <td className="py-2 text-end align-top">
                  <Num>{fmtInt(l.computed ?? 0)}</Num>
                </td>
                <td className="py-2 text-end align-top">{l.printed != null ? <Num>{fmtInt(l.printed)}</Num> : "—"}</td>
                <td className="py-2 ps-1 align-top"><StatusIcon status={l.status} /></td>
              </tr>
            );
          })}
          {bill.taxes.map((tx, i) => (
            <tr key={i}>
              <th scope="row" className="py-2 text-start font-normal">
                <bdi>{tx.label}</bdi> <Tag>{t("bill.taxesFromBill")}</Tag>
              </th>
              <td className="py-2 text-end text-muted">—</td>
              <td className="py-2 text-end"><Num>{fmtInt(tx.amount)}</Num></td>
              <td />
            </tr>
          ))}
          <tr className="font-bold">
            <th scope="row" className="py-3 text-start">{t("bill.total")}</th>
            <td className="py-3 text-end">{line("total").computed != null ? <Num>{fmtInt(line("total").computed!)}</Num> : "—"}</td>
            <td className="py-3 text-end">{bill.totalAmount != null ? <Num>{fmtInt(bill.totalAmount)}</Num> : "—"}</td>
            <td className="py-3 ps-1"><StatusIcon status={line("total").status} /></td>
          </tr>
        </tbody>
      </table>
      </div>
    </Card>
  );
}

"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useT, type DictKey } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { NeedBill, PageSkeleton } from "@/components/PageStates";
import { StepIndicator } from "@/components/StepIndicator";
import { Button, Card, LinkButton, Num, Tag } from "@/components/ui";
import { Money } from "@/components/BillParts";
import { VerdictBadge } from "@/components/Verdict";
import { buildPlan, whatIf } from "@/lib/planModel";
import { fmt1, fmtDate, fmtInt, fmtRs, todayISO, uid } from "@/lib/format";
import { verdict as verdictOf } from "@/engine/tariff";
import { calibrate, unitsPerMonth, type Appliance } from "@/engine/appliances";
import { IconAlert, IconCheck, IconGauge, IconInfo, IconPlus, IconTrash } from "@/components/icons";
import { parseNum } from "@/components/BillForm";

function useApplianceName() {
  const { t } = useT();
  return (a: Appliance) => (a.kind === "custom" ? a.name || t("appl.custom") : t(`appl.${a.kind}` as DictKey));
}

export default function PlanPage() {
  const { t, lang } = useT();
  const hydrated = useHydrated();
  const bill = useAppStore((s) => s.bill);
  const tracker = useAppStore((s) => s.tracker);
  const appliances = useAppStore((s) => s.appliances);
  const setFlowDone = useAppStore((s) => s.setFlowDone);
  const nameOf = useApplianceName();
  const today = todayISO();
  const [hours, setHours] = useState<Record<string, number>>({});

  // Reaching the Plan completes the first-time flow (hides the step indicator next time).
  useEffect(() => {
    if (hydrated) return () => setFlowDone(true);
  }, [hydrated, setFlowDone]);

  const model = useMemo(
    () => (bill ? buildPlan(bill, tracker, appliances, today) : null),
    [bill, tracker, appliances, today],
  );

  if (!hydrated) return <PageSkeleton />;
  if (!bill || !model) return <NeedBill />;

  const { baseline, cal, plan, ctx } = model;
  const period = baseline.source === "projection" ? t("plan.periodCycle") : t("plan.periodMonth");
  const wi = whatIf(bill, tracker, appliances, hours, cal.scale, baseline, today);
  const wiVerdict = wi.verdict ?? verdictOf(Math.max(0, wi.units), ctx.category);

  const applyPlan = () => {
    const next: Record<string, number> = {};
    for (const l of plan.lines) {
      const a = appliances.find((x) => x.id === l.id);
      if (a) next[a.id] = Math.max(0, a.hoursPerDay - l.minutesPerDay / 60);
    }
    setHours(next);
    document.getElementById("whatif")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="flex flex-col gap-4 py-4 lg:gap-6 lg:py-8">
      <StepIndicator step={5} />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-3xl text-ink lg:text-4xl">{t("plan.title")}</h1>
        {bill.source === "sample" && <Tag tone="warn">{t("common.sampleBadge")}</Tag>}
      </div>
      <p className="text-sm text-muted">
        {baseline.source === "projection"
          ? t("plan.basisProjection", { units: fmtInt(baseline.units) })
          : t("plan.basisBill", { units: fmtInt(baseline.units) })}{" "}
        <Tag tone="brand">{t("common.projection")}</Tag>
      </p>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      {/* The plan */}
      <Card className="flex flex-col gap-3">
        {plan.needed <= 0 ? (
          <p className="flex items-center gap-2 font-semibold text-safe">
            <IconCheck /> {t("plan.noNeed")}
          </p>
        ) : (
          <>
            <p className="font-semibold">{t("plan.needed", { units: fmtInt(Math.ceil(plan.needed)) })}</p>
            {plan.lines.length === 0 ? (
              <p className="text-sm text-muted">{t("plan.noAppliances")}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {plan.lines.map((l) => {
                  const a = appliances.find((x) => x.id === l.id)!;
                  return (
                    <li key={l.id} className="rounded-2xl bg-brand-50 p-3">
                      <p className="font-bold text-brand-800 first-letter:uppercase">
                        {t("plan.line", {
                          name: nameOf(a),
                          duration:
                            l.minutesPerDay < 60
                              ? t("dur.min", { m: l.minutesPerDay })
                              : l.minutesPerDay % 60 === 0
                                ? t("dur.h", { h: l.minutesPerDay / 60 })
                                : t("dur.hm", { h: Math.floor(l.minutesPerDay / 60), m: l.minutesPerDay % 60 }),
                        })}
                      </p>
                      <p className="text-sm text-muted">
                        {t("plan.lineDetail", { units: fmt1(l.units), period, rs: fmtRs(l.rs, lang) })}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
            {plan.lines.length > 0 && (
              <>
                <div className="flex items-center justify-between rounded-2xl bg-safe-bg p-3 text-safe">
                  <span className="font-semibold">{t("plan.total")}</span>
                  <span className="text-end">
                    <Money value={plan.rsTotal} className="text-xl font-bold" /> <Tag>{t("common.approx")}</Tag>
                  </span>
                </div>
                <p
                  className={`flex items-start gap-2 text-sm ${plan.reached ? "text-safe" : "rounded-xl bg-warn-bg p-3 text-warn"}`}
                >
                  {plan.reached ? <IconCheck size={18} className="mt-1 shrink-0" /> : <IconAlert size={18} className="mt-1 shrink-0" />}
                  {plan.reached
                    ? t("plan.reached", { units: fmtInt(plan.finalUnits) })
                    : t("plan.unreachable", { units: fmtInt(Math.ceil(plan.needed - plan.saved)) })}
                </p>
                <Button variant="secondary" onClick={applyPlan}>
                  {t("plan.apply")}
                </Button>
              </>
            )}
          </>
        )}
        {baseline.source === "bill" && (
          <LinkButton href="/tracker" variant="ghost">
            <IconGauge size={18} /> {t("plan.toTracker")}
          </LinkButton>
        )}
      </Card>

      {/* What-if sliders */}
      <Card className="flex scroll-mt-20 flex-col gap-4">
        <div id="whatif" className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-brand-800">{t("whatif.title")}</h2>
          {Object.keys(hours).length > 0 && (
            <button type="button" className="min-h-12 px-2 text-sm font-semibold text-brand-700 underline" onClick={() => setHours({})}>
              {t("whatif.reset")}
            </button>
          )}
        </div>
        <p className="text-sm text-muted">{t("whatif.desc")}</p>
        <div className="sticky top-16 z-10 lg:top-4 -mx-2 tiles rounded-2xl border border-line bg-card/95 p-2 backdrop-blur" aria-live="polite">
          <div className="rounded-xl bg-paper p-2 text-center">
            <p className="text-xs text-muted">{t("whatif.units")}</p>
            <Num className="text-2xl font-extrabold">{fmtInt(wi.units)}</Num>
          </div>
          <div className="rounded-xl bg-paper p-2 text-center">
            <p className="text-xs text-muted">{t("whatif.bill")}</p>
            <Money value={wi.bill} className="text-2xl font-extrabold" />
          </div>
          <div className="tile-full">
            <VerdictBadge verdict={wiVerdict} size="sm" />{" "}
            {baseline.source === "projection" && (
              <span className="text-xs text-muted">
                {wi.crossing
                  ? t("tracker.crossing", { date: fmtDate(wi.crossing, lang) })
                  : wi.earliest
                    ? t("tracker.crossingEarliest", { date: fmtDate(wi.earliest, lang) })
                    : t("tracker.noCrossing")}
              </span>
            )}
          </div>
        </div>
        {appliances.map((a) => (
          <Slider
            key={a.id}
            label={nameOf(a)}
            value={hours[a.id] ?? a.hoursPerDay}
            usual={a.hoursPerDay}
            onChange={(v) => setHours((h) => ({ ...h, [a.id]: v }))}
          />
        ))}
      </Card>

      </div>

      <ApplianceList />
    </main>
  );
}

function Slider({ label, value, usual, onChange }: { label: string; value: number; usual: number; onChange: (v: number) => void }) {
  const { t } = useT();
  const id = useId();
  const changed = Math.abs(value - usual) > 1e-9;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-center justify-between text-sm font-semibold first-letter:uppercase">
        <span className="first-letter:uppercase">{label}</span>
        <span className={changed ? "text-brand-700" : "text-muted"}>
          {t("whatif.hours", { h: fmt1(value) })}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={24}
        step={0.25}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-12 w-full accent-brand-700"
      />
    </div>
  );
}

function ApplianceList() {
  const { t } = useT();
  const bill = useAppStore((s) => s.bill)!;
  const appliances = useAppStore((s) => s.appliances);
  const updateAppliance = useAppStore((s) => s.updateAppliance);
  const addAppliance = useAppStore((s) => s.addAppliance);
  const removeAppliance = useAppStore((s) => s.removeAppliance);
  const nameOf = useApplianceName();
  const cal = useMemo(() => calibrate(appliances, bill.unitsConsumed), [appliances, bill.unitsConsumed]);

  const num = (s: string, fallback: number) => {
    const n = parseNum(s);
    return n == null || n < 0 ? fallback : n;
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-brand-800">{t("appl.title")}</h2>
      <p className="text-sm text-muted">{t("appl.desc")}</p>
      {cal.tooHigh && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-warn-bg p-3 text-sm text-warn">
          <IconInfo size={18} className="mt-1 shrink-0" /> {t("appl.tooHigh")}
        </p>
      )}
      <UsageBars
        rows={[
          ...appliances.map((a) => ({ key: a.id, name: nameOf(a), units: cal.perAppliance[a.id] ?? 0 })),
          { key: "other", name: t("appl.other"), units: cal.otherLoads },
        ]}
      />
      <ul className="flex flex-col divide-y divide-line">
        {appliances.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 py-3">
            <div className="flex items-center justify-between gap-2">
              {a.kind === "custom" ? (
                <input
                  aria-label={t("appl.customName")}
                  placeholder={t("appl.customName")}
                  maxLength={30}
                  className="h-12 min-w-0 flex-1 rounded-xl border-2 border-line bg-card px-3 font-semibold"
                  defaultValue={a.name}
                  onBlur={(e) => updateAppliance(a.id, { name: e.target.value.trim() })}
                />
              ) : (
                <span className="font-bold first-letter:uppercase">{nameOf(a)}</span>
              )}
              <span className="text-sm text-muted">
                {t("appl.perMonth", { units: fmt1(unitsPerMonth(a) * cal.scale) })}
              </span>
            </div>
            <div className="tiles tiles-3">
              <NumInput label={t("appl.hours")} value={a.hoursPerDay} onCommit={(v) => updateAppliance(a.id, { hoursPerDay: Math.min(24, num(v, a.hoursPerDay)) })} />
              <NumInput label={t("appl.watts")} value={a.watts} onCommit={(v) => updateAppliance(a.id, { watts: Math.min(10000, num(v, a.watts)) })} />
              <NumInput label={t("appl.count")} value={a.count} onCommit={(v) => updateAppliance(a.id, { count: Math.min(50, Math.round(num(v, a.count))) })} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-12 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5 accent-brand-700"
                  checked={a.essential}
                  onChange={(e) => updateAppliance(a.id, { essential: e.target.checked })}
                />
                {t("appl.essential")}
              </label>
              {a.kind === "custom" && (
                <button
                  type="button"
                  aria-label={t("appl.remove")}
                  onClick={() => removeAppliance(a.id)}
                  className="grid size-12 place-items-center rounded-xl text-danger hover:bg-danger-bg"
                >
                  <IconTrash size={20} />
                </button>
              )}
            </div>
          </li>
        ))}
        <li className="flex items-center justify-between py-3 text-sm">
          <span>{t("appl.other")}</span>
          <span className="text-muted">{t("appl.perMonth", { units: fmt1(cal.otherLoads) })}</span>
        </li>
      </ul>
      <Button
        variant="secondary"
        onClick={() => addAppliance({ id: uid(), kind: "custom", name: "", watts: 100, hoursPerDay: 1, count: 1, duty: 1, essential: false })}
      >
        <IconPlus size={18} /> {t("appl.addCustom")}
      </Button>
    </Card>
  );
}

function NumInput({ label, value, onCommit }: { label: string; value: number; onCommit: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-muted">
        {label}
      </label>
      <input
        id={id}
        key={value}
        inputMode="decimal"
        className="num h-12 w-full rounded-xl border-2 border-line bg-card px-2 text-base"
        defaultValue={String(value)}
        onBlur={(e) => onCommit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </div>
  );
}

/** "Who uses the most": calibrated units per month, biggest first, as a share of the bill. */
function UsageBars({ rows }: { rows: { key: string; name: string; units: number }[] }) {
  const { t } = useT();
  const shown = rows.filter((r) => r.units >= 0.5).sort((a, b) => b.units - a.units);
  const total = shown.reduce((s, r) => s + r.units, 0);
  if (total <= 0) return null;
  return (
    <section aria-labelledby="usage-bars-h" className="rounded-2xl bg-paper p-4">
      <h3 id="usage-bars-h" className="font-bold">{t("appl.whoTitle")}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {shown.map((r, i) => {
          const pct = Math.round((r.units / total) * 100);
          return (
            <li key={r.key} className="flex flex-col gap-1 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-semibold first-letter:uppercase">{r.name}</span>
                <span className="num text-muted">
                  {t("appl.perMonth", { units: fmt1(r.units) })} · {pct}%
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-line" aria-hidden>
                <div className={`h-full rounded-full ${i === 0 ? "bg-brand-700" : "bg-brand-200"}`} style={{ width: `${Math.max(pct, 2)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">{t("appl.whoNote")}</p>
    </section>
  );
}

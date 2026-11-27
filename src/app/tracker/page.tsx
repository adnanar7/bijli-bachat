"use client";

import { useId, useState } from "react";
import { useT, type DictKey } from "@/i18n";
import { useAppStore, type TrackerState } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { NeedBill, PageSkeleton } from "@/components/PageStates";
import { StepIndicator } from "@/components/StepIndicator";
import { Button, Card, LinkButton, Num, StickyAction, Tag } from "@/components/ui";
import { VerdictBadge } from "@/components/Verdict";
import { Money } from "@/components/BillParts";
import { ProgressBar } from "@/components/tracker/ProgressBar";
import { MeterReadingInput } from "@/components/tracker/MeterReadingInput";
import { ReminderCard } from "@/components/tracker/ReminderCard";
import { runProjection, trackerContext } from "@/lib/trackerModel";
import { fmt1, fmtDate, fmtInt, todayISO } from "@/lib/format";
import { addDays, isISODate } from "@/engine/dates";
import { parseNum } from "@/components/BillForm";
import { IconAlert, IconCalendar, IconCamera, IconInfo, IconList, IconTrash, IconX } from "@/components/icons";
import { toast } from "@/components/Toaster";
import type { Projection } from "@/engine/projection";

export default function TrackerPage() {
  const { t } = useT();
  const hydrated = useHydrated();
  const bill = useAppStore((s) => s.bill);
  const tracker = useAppStore((s) => s.tracker);
  const addReading = useAppStore((s) => s.addReading);

  if (!hydrated) return <PageSkeleton />;
  if (!bill) return <NeedBill />;

  return (
    <main className="flex flex-col gap-4 py-4 lg:gap-6 lg:py-8">
      <StepIndicator step={4} />
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-3xl text-ink lg:text-4xl">{t("tracker.title")}</h1>
        <Tag tone="brand">{t("common.projection")}</Tag>
        {bill.source === "sample" && <Tag tone="warn">{t("common.sampleBadge")}</Tag>}
      </div>
      <p className="text-muted">{t("tracker.desc")}</p>

      {!tracker ? (
        <TrackerSetup billId={bill.id} />
      ) : (
        <>
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-6">
            <div className="flex flex-col gap-4 lg:gap-6">
              <Results tracker={tracker} />
            </div>
            <div className="flex flex-col gap-4 lg:gap-6">
              <MeterReadingInput
                tracker={tracker}
                onAdd={(r) => {
                  addReading(r);
                  toast(t("tracker.added"), "success");
                }}
              />
              <ReadingsList tracker={tracker} />
              <ReminderCard tracker={tracker} />
              <CycleSettings tracker={tracker} />
            </div>
          </div>
          <StickyAction>
            <LinkButton href="/plan">
              <IconList /> {t("tracker.toPlan")}
            </LinkButton>
          </StickyAction>
        </>
      )}
    </main>
  );
}

function Results({ tracker }: { tracker: TrackerState }) {
  const { t, lang } = useT();
  const bill = useAppStore((s) => s.bill);
  const ctx = trackerContext(bill);
  const res = runProjection(tracker, ctx, todayISO());

  if (!res.ok) {
    if (res.errors.includes("no_readings")) {
      return (
        <Card className="flex items-start gap-3 bg-brand-50">
          <IconCamera className="mt-1 shrink-0 text-brand-700" />
          <div>
            <h2 className="text-lg font-bold text-brand-800">{t("tracker.emptyTitle")}</h2>
            <p className="text-sm text-muted">{t("tracker.emptyBody")}</p>
          </div>
        </Card>
      );
    }
    return (
      <div role="alert" className="rounded-2xl border-2 border-danger/40 bg-danger-bg p-4 text-danger">
        <p className="flex items-center gap-2 font-bold">
          <IconX size={20} /> {t("sanity.bannerTitle")}
        </p>
        <ul className="mt-1 list-disc ps-6 text-sm">
          {res.errors.map((e) => (
            <li key={e}>{t(`tracker.e.${e}` as DictKey)}</li>
          ))}
        </ul>
      </div>
    );
  }

  const p: Projection = res;
  const unitsLeft = Math.max(0, p.unitsLeftSafety);
  return (
    <>
      <Card className="flex flex-col gap-4">
        <div className="tiles text-center">
          <div className="rounded-2xl bg-brand-50 p-3">
            <p className="text-sm font-semibold text-brand-800">{t("tracker.unitsLeft")}</p>
            <Num className="block text-5xl font-extrabold text-brand-800">{fmtInt(unitsLeft)}</Num>
            <p className="text-xs text-muted">{t("tracker.unitsLeftSub")}</p>
          </div>
          <div className="rounded-2xl bg-brand-50 p-3">
            <p className="text-sm font-semibold text-brand-800">{t("tracker.dailyBudget")}</p>
            {p.dailyBudgetSafety !== null ? (
              <>
                <Num className="block text-5xl font-extrabold text-brand-800">{fmt1(p.dailyBudgetSafety)}</Num>
                <p className="text-xs text-muted">{t("tracker.dailyBudgetSub", { days: p.daysRemaining })}</p>
              </>
            ) : (
              <p className="mt-3 text-sm font-semibold text-muted">{t("tracker.noDaysLeft")}</p>
            )}
          </div>
        </div>
        {p.dailyBudgetHard !== null && (
          <p className="text-center text-sm text-muted">
            {t("tracker.hardLine", { left: fmtInt(Math.max(0, p.unitsLeftHard)), budget: fmt1(p.dailyBudgetHard) })}
          </p>
        )}

        <ProgressBar now={p.unitsSoFar} low={p.projected.low} high={p.projected.high} />
        <p className="text-sm">{t("tracker.soFar", { units: fmtInt(p.unitsSoFar), days: p.daysElapsed })}</p>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-brand-800">{t("tracker.projected")}</h2>
          <Tag tone="brand">{t("common.projection")}</Tag>
        </div>
        <p className="text-3xl font-extrabold">
          {t("tracker.range", { low: fmtInt(p.projected.low), high: fmtInt(p.projected.high) })}
        </p>
        <p className="text-sm text-muted">{t("tracker.likely", { expected: fmtInt(p.projected.expected) })}</p>
        <VerdictBadge verdict={p.projectedVerdict} projected />

        {!p.alreadyCrossed && (
          <p className="flex items-start gap-2 text-base font-semibold">
            <IconCalendar size={20} className="mt-1 shrink-0" />
            <span>
              {p.expectedCrossingDate
                ? t("tracker.crossing", { date: fmtDate(p.expectedCrossingDate, lang) })
                : t("tracker.noCrossing")}{" "}
              {p.earliestCrossingDate && p.earliestCrossingDate !== p.expectedCrossingDate && (
                <span className="font-normal text-muted">{t("tracker.crossingEarliest", { date: fmtDate(p.earliestCrossingDate, lang) })}</span>
              )}
            </span>
          </p>
        )}

        <div className="tiles">
          <div className="rounded-2xl bg-paper p-3">
            <p className="text-xs text-muted">{t("tracker.projectedBill")}</p>
            <Money value={p.billExpected.total} className="block text-xl font-bold" />
            <Tag>{t("common.approx")}</Tag>
          </div>
          {ctx.category === "protected" && (
            <div className="rounded-2xl bg-danger-bg p-3">
              <p className="text-xs text-danger">{t("tracker.cliffIfCross")}</p>
              <Money value={p.cliff.oneMonthCliff} className="block text-xl font-bold text-danger" />
              <Tag>{t("common.approx")}</Tag>
            </div>
          )}
        </div>
      </Card>

      {p.warnings.length > 0 && (
        <ul className="flex flex-col gap-2">
          {p.warnings.map((w) => (
            <li
              key={w}
              className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                w === "already_crossed" ? "bg-danger-bg text-danger" : "bg-warn-bg text-warn"
              }`}
            >
              {w === "single_reading" ? <IconInfo size={18} className="mt-1 shrink-0" /> : <IconAlert size={18} className="mt-1 shrink-0" />}
              {t(`tracker.w.${w}` as DictKey)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ReadingsList({ tracker }: { tracker: TrackerState }) {
  const { t, lang } = useT();
  const removeReading = useAppStore((s) => s.removeReading);
  if (tracker.readings.length === 0) return null;
  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-800">{t("tracker.readingsTitle")}</h2>
      <ul className="mt-2 divide-y divide-line">
        {[...tracker.readings].reverse().map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 py-2">
            <div className="flex flex-col">
              <span className="flex items-center gap-2">
                <Num className="text-lg font-bold">{fmtInt(r.reading)}</Num>
                {r.source === "photo" && <IconCamera size={16} className="text-muted" aria-label={t("tracker.photo")} />}
              </span>
              <span className="text-xs text-muted">
                {fmtDate(r.date, lang)} · {t("tracker.sinceBill", { units: fmtInt(r.reading - tracker.prevReading) })}
              </span>
            </div>
            <button
              type="button"
              aria-label={t("tracker.removeReading")}
              onClick={() => removeReading(r.id)}
              className="grid size-12 place-items-center rounded-xl text-danger hover:bg-danger-bg"
            >
              <IconTrash size={20} />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function CycleSettings({ tracker }: { tracker: TrackerState }) {
  const { t, lang } = useT();
  const updateTracker = useAppStore((s) => s.updateTracker);
  const id = useId();
  return (
    <details className="rounded-3xl border border-line bg-card p-5">
      <summary className="flex min-h-12 cursor-pointer list-none flex-col justify-center">
        <span className="font-bold text-brand-800">{t("tracker.cycle")}</span>
        <span className="text-xs text-muted">
          {t("tracker.cycleSummary", {
            reading: fmtInt(tracker.prevReading),
            date: fmtDate(tracker.prevDate, lang),
            next: fmtDate(tracker.nextDate, lang),
          })}
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <label htmlFor={`${id}-pr`} className="text-sm font-semibold">
          {t("tracker.prevReading")}
        </label>
        <input
          id={`${id}-pr`}
          inputMode="numeric"
          className="num -mt-2 h-12 rounded-xl border-2 border-line bg-card px-3"
          defaultValue={tracker.prevReading}
          onBlur={(e) => {
            const n = parseNum(e.target.value);
            if (n != null && n >= 0) updateTracker({ prevReading: n });
          }}
        />
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t("tracker.prevDate")}
          <input
            type="date"
            className="num h-12 rounded-xl border-2 border-line bg-card px-3 font-normal"
            value={tracker.prevDate}
            onChange={(e) => isISODate(e.target.value) && updateTracker({ prevDate: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t("tracker.nextDate")}
          <input
            type="date"
            className="num h-12 rounded-xl border-2 border-line bg-card px-3 font-normal"
            value={tracker.nextDate}
            onChange={(e) => isISODate(e.target.value) && updateTracker({ nextDate: e.target.value })}
          />
          <span className="text-xs font-normal text-muted">{t("tracker.nextDateHelp")}</span>
        </label>
      </div>
    </details>
  );
}

function TrackerSetup({ billId }: { billId: string }) {
  const { t } = useT();
  const setupTracker = useAppStore((s) => s.setupTracker);
  const [reading, setReading] = useState("");
  const [date, setDate] = useState(addDays(todayISO(), -10));
  const n = parseNum(reading);
  const valid = n != null && n >= 0 && isISODate(date) && date <= todayISO();
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-brand-800">{t("tracker.setupTitle")}</h2>
      <p className="text-sm text-muted">{t("tracker.setupBody")}</p>
      <label className="flex flex-col gap-1 font-semibold">
        {t("tracker.prevReading")}
        <input
          inputMode="numeric"
          className="num h-14 rounded-xl border-2 border-line bg-card px-3 text-2xl"
          value={reading}
          onChange={(e) => setReading(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 font-semibold">
        {t("tracker.prevDate")}
        <input
          type="date"
          max={todayISO()}
          className="num h-12 rounded-xl border-2 border-line bg-card px-3 font-normal"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <Button
        disabled={!valid}
        onClick={() => valid && setupTracker({ billId, prevReading: n!, prevDate: date, nextDate: addDays(date, 30) })}
      >
        {t("tracker.start")}
      </Button>
    </Card>
  );
}

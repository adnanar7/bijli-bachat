"use client";

import { useMemo } from "react";
import { useT, type DictKey } from "@/i18n";
import { LinkButton, Num, Tag } from "@/components/ui";
import {
  IconAlert,
  IconCalendar,
  IconCamera,
  IconCheck,
  IconDoc,
  IconGauge,
  IconHistory,
  IconList,
  IconLock,
  IconPencil,
  IconPlug,
  IconShield,
  IconSparkle,
  IconSpeaker,
  IconTarget,
} from "@/components/icons";
import { useHydrated } from "@/components/Hydrator";
import { useAppStore } from "@/lib/store";
import { VerdictBadge } from "@/components/Verdict";
import { Money } from "@/components/BillParts";
import { analyzeBill } from "@/lib/billModel";
import { computeBill, DEFAULT_CONFIG } from "@/engine/tariff";
import { fmtInt, todayISO } from "@/lib/format";
import { reminderWindow } from "@/lib/reminder";
import { ReminderCard } from "@/components/tracker/ReminderCard";

const HOW = [
  { t: "dash.how1.t", b: "dash.how1.b", Icon: IconCamera },
  { t: "dash.how2.t", b: "dash.how2.b", Icon: IconCheck },
  { t: "dash.how3.t", b: "dash.how3.b", Icon: IconGauge },
  { t: "dash.how4.t", b: "dash.how4.b", Icon: IconList },
] as const;

const FEATURES = [
  { t: "dash.f1.t", b: "dash.f1.b", Icon: IconDoc },
  { t: "dash.f2.t", b: "dash.f2.b", Icon: IconAlert },
  { t: "dash.f3.t", b: "dash.f3.b", Icon: IconGauge },
  { t: "dash.f4.t", b: "dash.f4.b", Icon: IconTarget },
  { t: "dash.f5.t", b: "dash.f5.b", Icon: IconList },
  { t: "dash.f6.t", b: "dash.f6.b", Icon: IconSpeaker },
  { t: "dash.f7.t", b: "dash.f7.b", Icon: IconShield },
  { t: "dash.f8.t", b: "dash.f8.b", Icon: IconCheck },
  { t: "dash.f9.t", b: "dash.f9.b", Icon: IconHistory },
  { t: "dash.f10.t", b: "dash.f10.b", Icon: IconLock },
  { t: "dash.f11.t", b: "dash.f11.b", Icon: IconPlug },
  { t: "dash.f12.t", b: "dash.f12.b", Icon: IconSparkle },
] as const;

const FAQ = [
  ["dash.q1", "dash.a1"],
  ["dash.q2", "dash.a2"],
  ["dash.q3", "dash.a3"],
  ["dash.q4", "dash.a4"],
  ["dash.q5", "dash.a5"],
] as const;

export default function Dashboard() {
  const { t } = useT();
  const hydrated = useHydrated();
  const bill = useAppStore((s) => s.bill);
  const tracker = useAppStore((s) => s.tracker);
  const canRemind = hydrated && tracker != null && reminderWindow(todayISO(), tracker.nextDate) != null;
  const analysis = useMemo(() => (bill ? analyzeBill(bill) : null), [bill]);

  // "Why 200 matters" example — computed by the engine, never hard-coded.
  const example = useMemo(() => {
    const limit = DEFAULT_CONFIG.protectedLimit;
    const at = (units: number) => computeBill({ units, category: "protected", sanctionedLoadKw: 1, taxRatio: 0 }).total;
    const a = at(limit);
    const b = at(limit + 1);
    return { a, b, jump: b - a };
  }, []);

  return (
    <main className="flex flex-col gap-10 py-6 lg:gap-14 lg:py-10">
      {/* HERO */}
      <section className="relative overflow-hidden rounded-[2rem] bg-lime p-6 sm:p-8 lg:p-12">
        <div
          aria-hidden
          className="absolute -end-6 -top-6 grid size-32 place-items-center rounded-full bg-brand-700 sm:size-40 lg:end-10 lg:top-10 lg:size-48"
        >
          <span className="num grid size-16 place-items-center rounded-full bg-lime text-2xl font-black text-brand-700 sm:size-20 sm:text-3xl lg:size-24 lg:text-4xl">
            200
          </span>
        </div>
        <div className="relative flex max-w-2xl flex-col gap-4 xl:max-w-[calc(100%-15rem)]">
          <span className="w-fit rounded-full bg-ink px-3 py-1 text-sm font-semibold text-lime">{t("dash.kicker")}</span>
          <h1 className="pe-24 text-4xl leading-[1.05] text-ink sm:pe-36 sm:text-5xl lg:pe-48 lg:text-6xl xl:pe-0">{t("app.tagline")}</h1>
          <p className="max-w-xl text-lg text-ink/80">{t("app.sub")}</p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <LinkButton href="/scan" className="sm:w-auto">
              <IconCamera /> {t("landing.scan")}
            </LinkButton>
            <LinkButton href="/sample" variant="secondary" className="border-transparent sm:w-auto">
              <IconDoc /> {t("landing.sample")}
            </LinkButton>
            <LinkButton href="/manual" variant="ghost" className="text-ink sm:w-auto">
              <IconPencil size={18} /> {t("landing.manual")}
            </LinkButton>
          </div>
          <p className="flex items-start gap-2 text-sm text-ink/75">
            <IconShield size={18} className="mt-0.5 shrink-0" /> {t("landing.privacy")}
          </p>
        </div>
      </section>

      {/* RETURNING USER: STATUS */}
      {hydrated && bill && analysis && (
        <section aria-labelledby="status-h" className="rounded-[2rem] bg-brand-700 p-6 text-white lg:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="status-h" className="text-xl font-bold">
              {t("dash.status.title")}
              {bill.billingMonth && <span className="ms-2 font-normal text-white/80">· <bdi>{bill.billingMonth}</bdi></span>}
            </h2>
            {bill.source === "sample" && <span className="rounded-full bg-lime px-3 py-0.5 text-xs font-semibold text-ink">{t("common.sampleBadge")}</span>}
          </div>
          <div className="tiles mt-4">
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-sm text-white/80">{t("dash.status.units")}</p>
              <Num className="text-4xl font-black">{fmtInt(analysis.units)}</Num>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-sm text-white/80">{t("dash.status.left")}</p>
              <Num className="text-4xl font-black">{fmtInt(analysis.unitsLeft)}</Num>
            </div>
            <div className="rounded-2xl bg-white p-2">
              <VerdictBadge verdict={analysis.verdict} />
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <LinkButton href="/bill" variant="lime" className="sm:w-auto">
              <IconDoc /> {t("dash.status.seeBill")}
            </LinkButton>
            <LinkButton href="/tracker" variant="secondary" className="border-transparent sm:w-auto">
              <IconGauge /> {t("dash.status.checkMeter")}
            </LinkButton>
          </div>
        </section>
      )}

      {/* HOW IT WORKS */}
      <section aria-labelledby="how-h" className="flex flex-col gap-5">
        <div>
          <h2 id="how-h" className="display text-3xl text-ink lg:text-4xl">{t("dash.how.title")}</h2>
          <p className="mt-1 text-muted">{t("dash.how.sub")}</p>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW.map(({ t: title, b, Icon }, i) => (
            <li key={title} className="flex flex-col gap-3 rounded-[1.75rem] border border-line bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="num grid size-11 place-items-center rounded-full bg-brand-700 text-lg font-black text-lime">
                  {i + 1}
                </span>
                <Icon size={28} className="text-brand-700" />
              </div>
              <h3 className="text-lg font-bold">{t(title)}</h3>
              <p className="text-sm text-muted">{t(b)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* METER-READING REMINDER */}
      <section
        aria-labelledby="rem-h"
        className="grid gap-5 rounded-[2rem] border border-line bg-card p-6 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:p-10"
      >
        <div className="flex flex-col gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-lime text-brand-700">
            <IconCalendar size={26} />
          </span>
          <h2 id="rem-h" className="display text-3xl text-ink lg:text-4xl">{t("dash.rem.title")}</h2>
          <p className="text-muted lg:text-lg">{t("dash.rem.body")}</p>
        </div>
        {canRemind ? (
          <ReminderCard tracker={tracker!} />
        ) : (
          <LinkButton href={hydrated && bill ? "/tracker" : "/sample"} className="lg:w-auto">
            <IconCalendar /> {t("dash.rem.cta")}
          </LinkButton>
        )}
      </section>

      {/* WHY 200 MATTERS */}
      <section aria-labelledby="why-h" className="grid gap-5 rounded-[2rem] bg-brand-700 p-6 text-white lg:grid-cols-2 lg:items-center lg:p-10">
        <div className="flex flex-col gap-3">
          <h2 id="why-h" className="display text-3xl lg:text-4xl">{t("dash.why.title")}</h2>
          <p className="text-lg text-white/90">{t("dash.why.body")}</p>
          <p className="text-sm text-white/75">{t("bill.cliff.sixNote", { months: DEFAULT_CONFIG.lockMonths })}</p>
        </div>
        <div className="flex flex-col gap-3">
          <div className="tiles">
            <div className="rounded-2xl bg-white p-4 text-ink">
              <p className="text-sm font-semibold text-safe">✓ {t("dash.why.at200")}</p>
              <Money value={example.a} className="text-2xl font-black" />
            </div>
            <div className="rounded-2xl bg-white p-4 text-ink">
              <p className="text-sm font-semibold text-danger">✗ {t("dash.why.at201")}</p>
              <Money value={example.b} className="text-2xl font-black" />
            </div>
          </div>
          <div className="rounded-2xl bg-lime p-4 text-ink">
            <p className="text-sm font-semibold">{t("dash.why.jump")}</p>
            <Money value={example.jump} className="text-3xl font-black" />
          </div>
          <p className="text-xs text-white/75">
            {t("dash.why.note")} <Tag tone="muted">{t("common.approx")}</Tag>
          </p>
        </div>
      </section>

      {/* FEATURES */}
      <section aria-labelledby="feat-h" className="flex flex-col gap-5">
        <h2 id="feat-h" className="display text-3xl text-ink lg:text-4xl">{t("dash.feat.title")}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ t: title, b, Icon }, i) => (
            <li
              key={title}
              className={`flex flex-col gap-2 rounded-[1.75rem] p-5 ${i % 3 === 0 ? "bg-lime text-ink" : "border border-line bg-card"}`}
            >
              <span className={`grid size-11 place-items-center rounded-2xl ${i % 3 === 0 ? "bg-ink text-lime" : "bg-brand-50 text-brand-700"}`}>
                <Icon size={24} />
              </span>
              <h3 className="text-lg font-bold">{t(title)}</h3>
              <p className={`text-sm ${i % 3 === 0 ? "text-ink/80" : "text-muted"}`}>{t(b)}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-h" className="flex flex-col gap-4">
        <h2 id="faq-h" className="display text-3xl text-ink lg:text-4xl">{t("dash.faq.title")}</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-[1.5rem] border border-line bg-card px-5 open:bg-lime-soft">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                {t(q as DictKey)}
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-700 text-white transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-4 text-muted">{t(a as DictKey)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="flex flex-col items-start gap-4 rounded-[2rem] bg-ink p-6 text-white lg:flex-row lg:items-center lg:justify-between lg:p-10">
        <h2 className="display text-2xl text-lime lg:text-3xl">{t("dash.cta.title")}</h2>
        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
          <LinkButton href="/scan" variant="lime" className="sm:w-auto">
            <IconCamera /> {t("landing.scan")}
          </LinkButton>
          <LinkButton href="/sample" variant="secondary" className="border-transparent sm:w-auto">
            <IconDoc /> {t("landing.sample")}
          </LinkButton>
        </div>
      </section>
    </main>
  );
}

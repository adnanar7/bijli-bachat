"use client";

import { useId, useMemo, useState } from "react";
import { useT, type DictKey } from "@/i18n";
import type { ConfirmedBill, ExtractedBill } from "@/lib/schemas";
import { ConfirmedBillSchema } from "@/lib/schemas";
import { categoryFromText, checkBill, hasBlocking, type SanityIssue } from "@/engine/sanity";
import { isISODate, parseDateLoose } from "@/engine/dates";
import { protectedFromHistory, sortUsage, type UsageMonth } from "@/engine/protection";
import { fmtInt, todayISO, uid } from "@/lib/format";
import { Button, Card, StickyAction } from "./ui";
import { IconAlert, IconCheck, IconPlus, IconTrash, IconX } from "./icons";

export const LOW_CONFIDENCE = 0.8;

type NumKey =
  | "unitsConsumed"
  | "sanctionedLoadKw"
  | "previousReading"
  | "currentReading"
  | "energyCharge"
  | "fixedCharge"
  | "totalAmount";
type DateKey = "readingDate" | "previousReadingDate" | "dueDate";
type TextKey = "disco" | "billingMonth" | "tariffCategory";

interface FormState {
  num: Record<NumKey, string>;
  date: Record<DateKey, string>;
  text: Record<TextKey, string>;
  isProtected: boolean | null;
  taxes: Array<{ key: string; label: string; amount: string }>;
  /** Past months from the bill's history table (read-only here), oldest first. */
  usage: UsageMonth[];
}

const NUM_KEYS: NumKey[] = ["unitsConsumed", "sanctionedLoadKw", "previousReading", "currentReading", "energyCharge", "fixedCharge", "totalAmount"];
const DATE_KEYS: DateKey[] = ["readingDate", "previousReadingDate", "dueDate"];
const TEXT_KEYS: TextKey[] = ["disco", "billingMonth", "tariffCategory"];

export function parseNum(s: string): number | null {
  const v = s.replace(/[,\s]/g, "").replace(/^Rs\.?/i, "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const str = (n: number | null | undefined) => (n == null ? "" : String(n));

function initialState(extracted: ExtractedBill | null, editing: ConfirmedBill | undefined, manual: boolean): FormState {
  if (editing) {
    return {
      num: {
        unitsConsumed: str(editing.unitsConsumed),
        sanctionedLoadKw: str(editing.sanctionedLoadKw),
        previousReading: str(editing.previousReading),
        currentReading: str(editing.currentReading),
        energyCharge: str(editing.energyCharge),
        fixedCharge: str(editing.fixedCharge),
        totalAmount: str(editing.totalAmount),
      },
      date: {
        readingDate: editing.readingDate ?? "",
        previousReadingDate: editing.previousReadingDate ?? "",
        dueDate: editing.dueDate ?? "",
      },
      text: { disco: editing.disco ?? "", billingMonth: editing.billingMonth ?? "", tariffCategory: editing.tariffCategory ?? "" },
      isProtected: editing.isProtected,
      taxes: editing.taxes.map((x) => ({ key: uid(), label: x.label, amount: str(x.amount) })),
      usage: editing.usageHistory,
    };
  }
  const e = extracted;
  const num = Object.fromEntries(NUM_KEYS.map((k) => [k, str(e?.[k].value as number | null | undefined)])) as Record<NumKey, string>;
  if (manual && !num.sanctionedLoadKw) num.sanctionedLoadKw = "1";
  const date = Object.fromEntries(DATE_KEYS.map((k) => [k, parseDateLoose(e?.[k].value ?? null) ?? ""])) as Record<DateKey, string>;
  if (manual && !date.readingDate) date.readingDate = todayISO();
  const text = Object.fromEntries(TEXT_KEYS.map((k) => [k, e?.[k].value ?? ""])) as Record<TextKey, string>;
  const usage = sortUsage(e?.usageHistory?.value ?? []);
  // Printed "Protected" wins; else the bill's own last 6 months; else the tariff text.
  const isProtected =
    e?.isProtected.value ??
    protectedFromHistory(usage.map((u) => u.units)) ??
    categoryFromText(e?.tariffCategory.value) ??
    null;
  const taxes = (e?.taxesAndSurcharges.value ?? []).map((x) => ({ key: uid(), label: x.label, amount: str(x.amount) }));
  return { num, date, text, isProtected, taxes, usage };
}

export function BillForm({
  extracted,
  editing,
  source,
  onConfirm,
}: {
  extracted: ExtractedBill | null;
  editing?: ConfirmedBill;
  source: "scan" | "manual" | "sample";
  onConfirm: (bill: ConfirmedBill) => void;
}) {
  const { t } = useT();
  const manual = !extracted && !editing;
  const [f, setF] = useState<FormState>(() => initialState(extracted, editing, manual));
  const [triedSubmit, setTriedSubmit] = useState(false);

  const values = useMemo(
    () => ({
      ...Object.fromEntries(NUM_KEYS.map((k) => [k, parseNum(f.num[k])])),
      ...Object.fromEntries(DATE_KEYS.map((k) => [k, f.date[k] || null])),
      tariffCategory: f.text.tariffCategory || null,
      isProtected: f.isProtected,
      taxes: f.taxes.map((x) => parseNum(x.amount)),
    }),
    [f],
  ) as Parameters<typeof checkBill>[0];

  const issues = checkBill(values);
  const fromHistory = protectedFromHistory(f.usage.map((u) => u.units));
  const blocking = hasBlocking(issues);
  const fieldSeverity = (k: string) => {
    const rel = issues.filter((i) => i.fields.includes(k));
    if (rel.some((i) => i.severity === "error")) return triedSubmit ? "error" : null;
    return rel.length ? "warning" : null;
  };
  const conf = (k: keyof ExtractedBill): number | null => (extracted?.[k]?.confidence ?? null);
  const lowConf = (k: keyof ExtractedBill) => {
    const c = conf(k);
    return c !== null && c < LOW_CONFIDENCE;
  };

  const setNum = (k: NumKey, v: string) => setF((s) => ({ ...s, num: { ...s.num, [k]: v } }));
  const setDate = (k: DateKey, v: string) => setF((s) => ({ ...s, date: { ...s.date, [k]: v } }));
  const setText = (k: TextKey, v: string) => setF((s) => ({ ...s, text: { ...s.text, [k]: v } }));

  const submit = () => {
    setTriedSubmit(true);
    if (blocking) return;
    const v = values as Record<string, unknown>;
    const bill: ConfirmedBill = {
      id: editing?.id ?? uid(),
      createdAt: editing?.createdAt ?? new Date().toISOString(),
      source: editing?.source ?? (source === "sample" ? "manual" : source),
      sampleId: editing?.sampleId,
      disco: f.text.disco.trim() || null,
      billingMonth: f.text.billingMonth.trim() || null,
      previousReading: v.previousReading as number | null,
      currentReading: v.currentReading as number | null,
      readingDate: isISODate(f.date.readingDate) ? f.date.readingDate : null,
      previousReadingDate: isISODate(f.date.previousReadingDate) ? f.date.previousReadingDate : null,
      dueDate: isISODate(f.date.dueDate) ? f.date.dueDate : null,
      unitsConsumed: v.unitsConsumed as number,
      sanctionedLoadKw: v.sanctionedLoadKw as number,
      isProtected: f.isProtected as boolean,
      tariffCategory: f.text.tariffCategory.trim() || null,
      energyCharge: v.energyCharge as number | null,
      fixedCharge: v.fixedCharge as number | null,
      taxes: f.taxes
        .map((x) => ({ label: x.label.trim() || t("bill.taxes"), amount: parseNum(x.amount) }))
        .filter((x): x is { label: string; amount: number } => x.amount !== null),
      totalAmount: v.totalAmount as number | null,
      usageHistory: f.usage,
    };
    const parsed = ConfirmedBillSchema.safeParse(bill);
    if (parsed.success) onConfirm(parsed.data);
  };

  const numField = (k: NumKey, opts: { required?: boolean; help?: DictKey; big?: boolean; step?: string } = {}) => (
    <Field
      key={k}
      label={t(`field.${k}` as DictKey)}
      required={opts.required}
      help={opts.help ? t(opts.help) : undefined}
      lowConfidence={lowConf(k)}
      severity={fieldSeverity(k)}
    >
      {(id, describedBy) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={fieldSeverity(k) === "error" || undefined}
          inputMode="decimal"
          autoComplete="off"
          className={`num w-full rounded-xl border-2 bg-card px-3 text-start ${opts.big ? "h-14 text-2xl font-bold" : "h-12 text-lg"} ${borderFor(fieldSeverity(k), lowConf(k))}`}
          value={f.num[k]}
          onChange={(e) => setNum(k, e.target.value)}
        />
      )}
    </Field>
  );

  const dateField = (k: DateKey) => (
    <Field key={k} label={t(`field.${k}` as DictKey)} lowConfidence={lowConf(k)} severity={fieldSeverity(k)}>
      {(id, describedBy) => (
        <input
          id={id}
          type="date"
          aria-describedby={describedBy}
          className={`num h-12 w-full rounded-xl border-2 bg-card px-3 ${borderFor(fieldSeverity(k), lowConf(k))}`}
          value={f.date[k]}
          onChange={(e) => setDate(k, e.target.value)}
        />
      )}
    </Field>
  );

  const textField = (k: TextKey) => (
    <Field key={k} label={t(`field.${k}` as DictKey)} lowConfidence={lowConf(k)} severity={fieldSeverity(k)}>
      {(id, describedBy) => (
        <input
          id={id}
          aria-describedby={describedBy}
          autoComplete="off"
          maxLength={60}
          className={`h-12 w-full rounded-xl border-2 bg-card px-3 ${borderFor(fieldSeverity(k), lowConf(k))}`}
          value={f.text[k]}
          onChange={(e) => setText(k, e.target.value)}
        />
      )}
    </Field>
  );

  const shownIssues = issues.filter((i) => i.severity === "warning" || triedSubmit);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
    >
      <SanityBanner issues={shownIssues} />

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand-800">{t("confirm.sectionUsage")}</h2>
        {numField("unitsConsumed", { required: true, big: true })}
        <fieldset aria-describedby="isProtected-help">
          <legend className="mb-1 font-semibold">
            {t("field.isProtected")} <span aria-hidden className="text-danger">*</span>
            {lowConf("isProtected") && <PleaseCheck />}
          </legend>
          <p id="isProtected-help" className="mb-2 text-xs text-muted">
            {fromHistory === null
              ? t("field.isProtected.help")
              : t(fromHistory ? "field.isProtected.historyYes" : "field.isProtected.historyNo", { months: f.usage.length })}
          </p>
          <div className="tiles">
            {([true, false] as const).map((v) => (
              <label
                key={String(v)}
                className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-2 text-center text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand-500 ${
                  f.isProtected === v ? "border-brand-700 bg-brand-50 text-brand-800" : `bg-card ${borderFor(fieldSeverity("isProtected"), lowConf("isProtected"))}`
                }`}
              >
                <input
                  type="radio"
                  name="isProtected"
                  className="sr-only"
                  checked={f.isProtected === v}
                  onChange={() => setF((s) => ({ ...s, isProtected: v }))}
                />
                {f.isProtected === v && <IconCheck size={18} />}
                {t(v ? "field.protectedYes" : "field.protectedNo")}
              </label>
            ))}
          </div>
        </fieldset>
        {f.usage.length > 0 && <UsageChips usage={f.usage} />}
        {numField("sanctionedLoadKw", { required: true, help: "field.sanctionedLoadKw.help" })}
        <div className="tiles">
          {numField("previousReading")}
          {numField("currentReading")}
        </div>
        <div className="tiles">
          {dateField("previousReadingDate")}
          {dateField("readingDate")}
        </div>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand-800">{t("confirm.sectionMoney")}</h2>
        {numField("energyCharge")}
        {numField("fixedCharge")}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">
            {t("field.taxes")}
            {lowConf("taxesAndSurcharges") && <PleaseCheck />}
          </legend>
          {f.taxes.map((x, i) => (
            <div key={x.key} className="flex items-end gap-2">
              <label className="flex-1 text-xs text-muted">
                {t("field.taxLabel")}
                <input
                  className="mt-1 h-12 w-full rounded-xl border-2 border-line bg-card px-3 text-base text-ink"
                  value={x.label}
                  maxLength={60}
                  onChange={(e) =>
                    setF((s) => ({ ...s, taxes: s.taxes.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) }))
                  }
                />
              </label>
              <label className="w-28 text-xs text-muted">
                {t("field.taxAmount")}
                <input
                  inputMode="decimal"
                  className="num mt-1 h-12 w-full rounded-xl border-2 border-line bg-card px-3 text-base text-ink"
                  value={x.amount}
                  onChange={(e) =>
                    setF((s) => ({ ...s, taxes: s.taxes.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)) }))
                  }
                />
              </label>
              <button
                type="button"
                aria-label={t("field.removeTax")}
                className="grid size-12 shrink-0 place-items-center rounded-xl text-danger hover:bg-danger-bg"
                onClick={() => setF((s) => ({ ...s, taxes: s.taxes.filter((_, j) => j !== i) }))}
              >
                <IconTrash size={20} />
              </button>
            </div>
          ))}
          <Button
            variant="secondary"
            className="!min-h-12"
            onClick={() => setF((s) => ({ ...s, taxes: [...s.taxes, { key: uid(), label: "", amount: "" }] }))}
          >
            <IconPlus size={18} /> {t("field.addTax")}
          </Button>
        </fieldset>
        {numField("totalAmount", { big: true })}
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand-800">{t("confirm.sectionOther")}</h2>
        {textField("disco")}
        {textField("billingMonth")}
        {textField("tariffCategory")}
        {dateField("dueDate")}
      </Card>

      <StickyAction>
        {triedSubmit && blocking && (
          <p role="alert" className="text-center text-sm font-semibold text-danger">
            {t("confirm.fixErrors")}
          </p>
        )}
        <Button type="submit">
          <IconCheck /> {t("common.confirm")}
        </Button>
      </StickyAction>
    </form>
  );
}

function borderFor(sev: "error" | "warning" | null, low: boolean) {
  if (sev === "error") return "border-danger";
  if (sev === "warning" || low) return "border-warn-line bg-warn-bg/40";
  return "border-line focus:border-brand-500";
}

function PleaseCheck() {
  const { t } = useT();
  return (
    <span className="ms-2 inline-flex items-center gap-1 rounded-full bg-warn-bg px-2 text-xs font-bold text-warn">
      <IconAlert size={14} /> {t("confirm.pleaseCheck")}
    </span>
  );
}

function Field({
  label,
  required,
  help,
  lowConfidence,
  severity,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  lowConfidence?: boolean;
  severity: "error" | "warning" | null;
  children: (id: string, describedBy: string | undefined) => React.ReactNode;
}) {
  const id = useId();
  const helpId = `${id}-help`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
        {required && <span aria-hidden className="ms-1 text-danger">*</span>}
        {(lowConfidence || severity === "warning") && <PleaseCheck />}
      </label>
      {children(id, help ? helpId : undefined)}
      {help && (
        <p id={helpId} className="text-xs text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function SanityBanner({ issues }: { issues: SanityIssue[] }) {
  const { t } = useT();
  if (issues.length === 0) return null;
  const hasError = issues.some((i) => i.severity === "error");
  return (
    <div
      role="alert"
      className={`rounded-2xl border-2 p-4 ${hasError ? "border-danger/40 bg-danger-bg text-danger" : "border-warn-line bg-warn-bg text-warn"}`}
    >
      <p className="flex items-center gap-2 font-bold">
        {hasError ? <IconX size={20} /> : <IconAlert size={20} />} {t("sanity.bannerTitle")}
      </p>
      <ul className="mt-1 list-disc ps-6 text-sm">
        {issues.map((i, n) => (
          <li key={i.code + n}>
            {t(`sanity.${i.code}` as DictKey, formatData(i.data))}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatData(d?: Record<string, number | string>) {
  if (!d) return undefined;
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "number" ? fmtInt(v) : v]));
}

/** Past months as read from the bill's history table. Months over 200 in red. */
function UsageChips({ usage }: { usage: UsageMonth[] }) {
  const { t } = useT();
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{t("field.usageHistory")}</p>
      <ul className="flex flex-wrap gap-1.5">
        {usage.map((u, i) => (
          <li
            key={`${u.month}-${i}`}
            className={`rounded-lg px-2 py-1 text-xs ${u.units > 200 ? "bg-danger-bg font-bold text-danger" : "bg-brand-50 text-brand-800"}`}
          >
            <bdi>{u.month}</bdi> · <span className="num">{fmtInt(u.units)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

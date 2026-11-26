"use client";

import { useId, useRef, useState } from "react";
import { useT, type DictKey } from "@/i18n";
import { checkMeterReading, hasBlocking } from "@/engine/sanity";
import { fmtInt, todayISO } from "@/lib/format";
import { parseNum } from "../BillForm";
import { Button, Card } from "../ui";
import { IconAlert, IconPlus } from "../icons";
import type { TrackerState } from "@/lib/store";
import { referenceFor } from "@/lib/trackerModel";
import { MeterPhotoButton } from "./MeterPhotoButton";

export interface DetectedReading {
  value: number | null;
  confidence: number;
}

/**
 * The single confirm-and-edit field for a new meter reading. Manual typing and
 * (Phase 5) the meter photo both fill THIS field; nothing is used until the user
 * presses "Add reading", and the same sanity checks always run.
 */
export function MeterReadingInput({
  tracker,
  onAdd,
}: {
  tracker: TrackerState;
  onAdd: (r: { reading: number; date: string; source: "manual" | "photo" }) => void;
}) {
  const { t } = useT();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const today = todayISO();
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today);
  const [fromPhoto, setFromPhoto] = useState<DetectedReading | null>(null);
  const [tried, setTried] = useState(false);

  const reading = parseNum(value);
  const ref = referenceFor(tracker, date);
  const issues = checkMeterReading({
    previousReading: ref.reading,
    previousDate: ref.date,
    reading,
    date,
    today,
  });
  const blocking = hasBlocking(issues);
  const lowConfidence = fromPhoto !== null && (fromPhoto.value === null || fromPhoto.confidence < 0.8);
  const showIssues = tried || (value !== "" && issues.some((i) => i.code !== "reading_missing"));

  const fill = (d: DetectedReading) => {
    setFromPhoto(d);
    setValue(d.value != null ? String(d.value) : "");
    // On failure / low confidence the manual field stays focused; nothing blocks.
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const submit = () => {
    setTried(true);
    if (blocking || reading == null) {
      inputRef.current?.focus();
      return;
    }
    onAdd({ reading, date, source: fromPhoto ? "photo" : "manual" });
    setValue("");
    setFromPhoto(null);
    setTried(false);
  };

  return (
    <Card className="flex flex-col gap-3">
      <label htmlFor={id} className="text-lg font-bold text-brand-800">
        {t("tracker.newReading")}
      </label>
      <div className="flex items-stretch gap-2">
        <input
          ref={inputRef}
          id={id}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={fmtInt(ref.reading)}
          aria-invalid={(showIssues && blocking) || undefined}
          aria-describedby={`${id}-hint`}
          className={`num h-16 min-w-0 flex-1 rounded-2xl border-2 bg-card px-4 text-3xl font-bold tracking-wider placeholder:text-line ${
            showIssues && blocking ? "border-danger" : lowConfidence ? "border-warn-line bg-warn-bg/40" : "border-line focus:border-brand-500"
          }`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (fromPhoto) setFromPhoto({ ...fromPhoto, confidence: 1 });
          }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <MeterPhotoButton onResult={fill} />
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted">
        {t("tracker.emptyBody")}
      </p>

      {lowConfidence && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-warn-bg p-2 text-sm font-semibold text-warn">
          <IconAlert size={18} /> {t("meter.pleaseCheck")}
        </p>
      )}

      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("tracker.readingDate")}
        <input
          type="date"
          max={today}
          className="num h-12 rounded-xl border-2 border-line bg-card px-3 font-normal"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>

      {showIssues && issues.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {issues.map((i) => (
            <li key={i.code} className="flex items-start gap-2">
              <IconAlert size={16} className="mt-1 shrink-0" />
              {t(
                `meter.${i.code}` as DictKey,
                i.data && Object.fromEntries(Object.entries(i.data).map(([k, v]) => [k, typeof v === "number" ? fmtInt(v) : v])),
              )}
            </li>
          ))}
        </ul>
      )}

      <Button onClick={submit}>
        <IconPlus /> {t("tracker.add")}
      </Button>
    </Card>
  );
}

"use client";

import { useT } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { useHydrated } from "./Hydrator";

const STEPS = ["steps.scan", "steps.confirm", "steps.bill", "steps.tracker", "steps.plan"] as const;

/** Shown at the top of each screen during the first-time flow only. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 | 4 | 5 }) {
  const { t } = useT();
  const hydrated = useHydrated();
  const flowDone = useAppStore((s) => s.flowDone);
  if (!hydrated || flowDone) return null;
  return (
    <nav aria-label={t("steps.label", { n: step, total: STEPS.length })} className="pt-4 lg:col-span-full">
      <ol className="flex items-center gap-1.5">
        {STEPS.map((k, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "current" : "todo";
          return (
            <li key={k} className="flex flex-1 flex-col items-center gap-1" aria-current={state === "current" ? "step" : undefined}>
              <span
                className={`h-1.5 w-full rounded-full ${
                  state === "todo" ? "bg-line" : state === "current" ? "bg-brand-500" : "bg-brand-700"
                }`}
              />
              <span className={`text-[11px] ${state === "current" ? "font-bold text-brand-700" : "text-muted"}`}>{t(k)}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

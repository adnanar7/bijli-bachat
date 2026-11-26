"use client";

import { useT } from "@/i18n";
import type { ExplainInput } from "@/lib/schemas";
import { templateExplanation } from "@/lib/explainTemplate";
import { Card } from "./ui";

/** Plain-language explanation. Phase 6 adds AI polish (number-guarded) + read-aloud. */
export function Explanation({ input }: { input: ExplainInput }) {
  const { t } = useT();
  const text = templateExplanation(input);
  return (
    <Card>
      <h2 className="text-lg font-bold text-brand-800">{t("bill.explainTitle")}</h2>
      <p className="mt-2 text-base">{text}</p>
      <p className="mt-2 text-xs text-muted">{t("explain.templateNote")}</p>
    </Card>
  );
}

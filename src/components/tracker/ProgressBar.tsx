"use client";

import { useT } from "@/i18n";
import { fmtInt } from "@/lib/format";

/**
 * Horizontal bar toward the 200 limit (scale 0–250) with:
 *  - solid fill = units so far
 *  - hatched band = projected range (low → high)
 *  - markers at the 195 safety line and the 200 limit
 * Uses logical inset so it fills from the start edge in both LTR and RTL.
 */
export function ProgressBar({
  now,
  low,
  high,
  safety = 195,
  limit = 200,
}: {
  now: number;
  low: number;
  high: number;
  safety?: number;
  limit?: number;
}) {
  const { t } = useT();
  const max = Math.max(250, Math.ceil(high / 50) * 50);
  const pct = (v: number) => `${(Math.min(Math.max(v, 0), max) / max) * 100}%`;
  const over = high > limit;
  return (
    <figure className="w-full">
      <div
        role="img"
        aria-label={t("tracker.barLabel", { now: fmtInt(now), low: fmtInt(low), high: fmtInt(high) })}
        className="relative mt-6 h-8 w-full overflow-visible rounded-full bg-paper ring-1 ring-line"
      >
        {/* projected band */}
        <div
          className={`absolute inset-y-0 rounded-full ${over ? "bg-danger/25" : "bg-warn-line/30"}`}
          style={{
            insetInlineStart: pct(low),
            width: `calc(${pct(high)} - ${pct(low)})`,
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(0,0,0,0.10) 0 4px, transparent 4px 9px)",
          }}
        />
        {/* so far */}
        <div className="absolute inset-y-0 rounded-full bg-brand-700" style={{ insetInlineStart: 0, width: pct(now) }} />
        {/* markers */}
        {[safety, limit].map((v) => (
          <div key={v} className="absolute -inset-y-2" style={{ insetInlineStart: pct(v) }}>
            <div className={`h-full w-0.5 ${v === limit ? "bg-danger" : "bg-ink/60"}`} />
            <span
              className={`num absolute -translate-x-1/2 text-xs font-bold rtl:translate-x-1/2 ${
                v === limit ? "-top-6 text-danger" : "-bottom-6 text-muted"
              }`}
            >
              {v}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-8 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-brand-700" /> {t("tracker.legendNow")}
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className={`inline-block size-3 rounded-sm ${over ? "bg-danger/25" : "bg-warn-line/30"}`}
            style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(0,0,0,0.15) 0 2px, transparent 2px 4px)" }}
          />
          {t("tracker.legendRange")}
        </span>
      </figcaption>
    </figure>
  );
}

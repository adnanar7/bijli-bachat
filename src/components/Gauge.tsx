"use client";

/**
 * Semicircle gauge 0–250 units with markers at 180 and 200 and a needle.
 * Always drawn left-to-right (numbers increase to the right) even in RTL.
 */
const MAX = 250;
const CX = 160;
const CY = 160;
const R = 124;

function pt(v: number, r = R) {
  const a = Math.PI - (Math.min(Math.max(v, 0), MAX) / MAX) * Math.PI;
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
}
function arc(from: number, to: number) {
  const a = pt(from);
  const b = pt(to);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${R} ${R} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

export function Gauge({
  value,
  label,
  warnAt = 180,
  limit = 200,
}: {
  value: number;
  /** Accessible description, e.g. "192 units. The limit is 200 units." */
  label: string;
  warnAt?: number;
  limit?: number;
}) {
  const needle = pt(value, R - 34);
  const ticks = [0, warnAt, limit, MAX];
  return (
    <div dir="ltr" className="mx-auto w-full max-w-[320px]">
      <svg viewBox="-14 0 348 178" role="img" aria-label={label} className="w-full">
        <path d={arc(0, MAX)} stroke="#ece6da" strokeWidth={24} fill="none" />
        <path d={arc(0, warnAt)} stroke="var(--color-safe)" strokeWidth={24} fill="none" opacity={0.85} />
        <path d={arc(warnAt, limit)} stroke="var(--color-warn-line)" strokeWidth={24} fill="none" />
        <path d={arc(limit, MAX)} stroke="var(--color-danger)" strokeWidth={24} fill="none" opacity={0.9} />
        {ticks.map((v) => {
          const outer = pt(v, R + 16);
          const inner = pt(v, R - 16);
          const lbl = pt(v, R + 30);
          const strong = v === limit;
          return (
            <g key={v}>
              {v !== 0 && v !== MAX && (
                <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#1c2420" strokeWidth={strong ? 3 : 2} />
              )}
              <text
                x={lbl.x}
                y={Math.min(lbl.y + 4, 176)}
                textAnchor="middle"
                fontSize={strong ? 14 : 12}
                fontWeight={strong ? 700 : 500}
                fill="#1c2420"
                className="num"
              >
                {v}
              </text>
            </g>
          );
        })}
        <line x1={CX} y1={CY} x2={needle.x} y2={needle.y} stroke="#1c2420" strokeWidth={5} strokeLinecap="round" />
        <circle cx={CX} cy={CY} r={10} fill="#1c2420" />
      </svg>
    </div>
  );
}

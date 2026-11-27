"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "@/i18n";
import { useAppStore, type HistoryEntry } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { PageSkeleton } from "@/components/PageStates";
import { Card, Num, Tag } from "@/components/ui";
import { fmtDate, fmtInt, fmtRs } from "@/lib/format";
import { IconTrash } from "@/components/icons";

const sortKey = (h: HistoryEntry) => h.readingDate ?? h.savedAt.slice(0, 10);

export default function HistoryPage() {
  const { t, lang } = useT();
  const hydrated = useHydrated();
  const history = useAppStore((s) => s.history);
  const removeHistory = useAppStore((s) => s.removeHistory);
  const bill = useAppStore((s) => s.bill);

  if (!hydrated) return <PageSkeleton />;

  const rows = [...history].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
  const label = (h: HistoryEntry) => h.billingMonth ?? fmtDate(h.readingDate, lang);
  const data = rows.map((h) => ({ name: label(h), units: h.units }));
  const max = Math.max(250, ...rows.map((h) => h.units));

  return (
    <main className="flex flex-col gap-4 py-6 lg:max-w-3xl lg:py-8">
      <h1 className="text-3xl text-ink lg:text-4xl">{t("history.title")}</h1>

      {bill && bill.usageHistory.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold text-brand-800">{t("history.printedTitle")}</h2>
          <p className="text-sm text-muted">{t("history.printedSub")}</p>
          <PrintedChart
            data={[
              ...bill.usageHistory.map((u) => ({ name: u.month, units: u.units })),
              { name: bill.billingMonth ?? t("history.thisBill"), units: bill.unitsConsumed },
            ]}
            unitsLabel={t("history.colUnits")}
            limitLabel={t("history.limit")}
          />
        </Card>
      )}

      {rows.length === 0 ? (
        bill && bill.usageHistory.length > 0 ? null : (
          <Card>
            <p className="text-muted">{t("history.empty")}</p>
          </Card>
        )
      ) : (
        <>
          <Card>
            <h2 className="text-lg font-bold text-brand-800">{t("history.chartTitle")}</h2>
            {rows.length < 2 ? (
              <p className="mt-2 text-sm text-muted">{t("history.needTwo")}</p>
            ) : (
              <div dir="ltr" className="mt-3 h-56 w-full" role="img" aria-label={t("history.chartTitle")}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
                    <CartesianGrid stroke="#ece6da" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#55615a" }} tickLine={false} axisLine={{ stroke: "#e5dfd3" }} />
                    <YAxis domain={[0, Math.ceil(max / 50) * 50]} tick={{ fontSize: 11, fill: "#55615a" }} tickLine={false} axisLine={false} />
                    <ReferenceLine
                      y={200}
                      stroke="var(--color-danger)"
                      strokeDasharray="6 4"
                      strokeWidth={2}
                      label={{ value: t("history.limit"), position: "insideTopRight", fill: "#1c2420", fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(v) => [fmtInt(Number(v)), t("history.colUnits")]}
                      contentStyle={{ borderRadius: 12, borderColor: "#e5dfd3", fontSize: 13 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="units"
                      stroke="var(--color-brand-700)"
                      strokeWidth={2}
                      dot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: "var(--color-brand-700)" }}
                      activeDot={{ r: 6 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card>
            <table className="w-full border-separate border-spacing-x-2 text-sm">
              <caption className="sr-only">{t("history.tableCaption")}</caption>
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="py-2 text-start font-medium">{t("history.colMonth")}</th>
                  <th scope="col" className="py-2 text-end font-medium">{t("history.colUnits")}</th>
                  <th scope="col" className="py-2 text-end font-medium">{t("history.colTotal")}</th>
                  <th scope="col" className="w-12"><span className="sr-only">{t("common.delete")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...rows].reverse().map((h) => (
                  <tr key={h.id}>
                    <th scope="row" className="py-2 text-start font-medium">
                      <bdi>{label(h)}</bdi>
                      <span className="block text-xs font-normal text-muted">
                        {h.isProtected ? t("history.protected") : t("history.nonProtected")}
                        {h.sample && (
                          <>
                            {" "}
                            <Tag tone="warn">{t("common.sampleBadge")}</Tag>
                          </>
                        )}
                      </span>
                    </th>
                    <td className={`py-2 text-end font-bold ${h.units > 200 ? "text-danger" : ""}`}>
                      <Num>{fmtInt(h.units)}</Num>
                    </td>
                    <td className="py-2 text-end">{h.total != null ? <Num>{fmtRs(h.total, lang)}</Num> : "—"}</td>
                    <td className="py-1 text-end">
                      <button
                        type="button"
                        aria-label={t("history.remove")}
                        onClick={() => removeHistory(h.id)}
                        className="grid size-12 place-items-center rounded-xl text-danger hover:bg-danger-bg"
                      >
                        <IconTrash size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </main>
  );
}

/** Bars for the months printed on the bill; months over 200 in red. */
function PrintedChart({ data, unitsLabel, limitLabel }: { data: { name: string; units: number }[]; unitsLabel: string; limitLabel: string }) {
  const max = Math.max(250, ...data.map((d) => d.units));
  return (
    <div dir="ltr" className="mt-3 h-56 w-full" role="img" aria-label={data.map((d) => `${d.name}: ${fmtInt(d.units)}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 12, bottom: 4, left: -16 }}>
          <CartesianGrid stroke="#ece6da" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#55615a" }} tickLine={false} axisLine={{ stroke: "#e5dfd3" }} interval={0} angle={-35} textAnchor="end" height={44} />
          <YAxis domain={[0, Math.ceil(max / 50) * 50]} tick={{ fontSize: 11, fill: "#55615a" }} tickLine={false} axisLine={false} />
          <ReferenceLine
            y={200}
            stroke="var(--color-danger)"
            strokeDasharray="6 4"
            strokeWidth={2}
            label={{ value: limitLabel, position: "insideTopRight", fill: "#1c2420", fontSize: 11 }}
          />
          <Tooltip formatter={(v) => [fmtInt(Number(v)), unitsLabel]} contentStyle={{ borderRadius: 12, borderColor: "#e5dfd3", fontSize: 13 }} />
          <Bar dataKey="units" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.units > 200 ? "var(--color-danger)" : i === data.length - 1 ? "var(--color-brand-700)" : "var(--color-brand-200)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

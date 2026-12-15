import { useFilters } from "../FilterContext";
import { api } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, Disclaimer, KpiCard, LevelBadge, PageHeader } from "../components/ui";
import TrendChart from "../charts/TrendChart";
import CategoryDonut from "../charts/CategoryDonut";
import StackedLines from "../charts/StackedLines";
import { COMPONENTS, fmt } from "../utils";
import { Activity, Gauge, ShieldAlert, Users } from "lucide-react";

export default function StateAnalysis() {
  const f = useFilters();
  const state = f.state || f.meta.states[0];
  const res = useApi(() => api.state(state, { year: f.year, ...f.wParams }), [state, f.year, f.weights]);
  return (
    <>
      <PageHeader title="State Analysis" desc="Detailed view of one State/UT: size, rate, trend, category mix and the components behind its priority score." />
      <FilterBar show={["year", "state"]} />
      {!f.state && <p className="mb-4 text-xs text-slate-400">Showing {state}. Choose a state above to change it.</p>}
      <Async res={res}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard icon={Activity} label="Total registered crimes" value={fmt(d.total_crimes)} sub={`${d.state}, ${d.year}`} />
              <KpiCard icon={Users} accent="text-brand-cyan" label="Population" value={fmt(d.population)} sub={d.population ? "Latest available estimate" : "Not available"} />
              <KpiCard icon={Gauge} accent="text-brand-cyan" label="Crime rate per lakh" value={fmt(d.crime_rate, 1)} sub={`National pooled rate: ${fmt(d.national_avg_rate, 1)}`} />
              <KpiCard icon={ShieldAlert} accent="text-brand-orange" label="Resource-priority score" value={d.priority ? fmt(d.priority.priority_score, 1) : "–"}
                sub={d.priority ? `Rank ${fmt(d.priority.rank)} of ${d.states_ranked} · ${d.priority.priority_level}` : "Not available"} />
            </div>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2" title="Year-wise trend" subtitle="Registered cases"><TrendChart rows={d.trend.map((r) => ({ year: r.year, Cases: r.cases }))} series={["Cases"]} /></Card>
              <Card title="Category distribution" subtitle={String(d.year)}><CategoryDonut data={d.categories} /></Card>
            </div>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Card title="Category trend" subtitle="Registered cases by category"><StackedLines rows={d.category_trend} categories={d.categories.map((c) => c.category)} height={260} /></Card>
              {d.priority && (
                <Card title="How this score is built" action={<LevelBadge level={d.priority.priority_level} />}>
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-400"><tr><th>Component</th><th className="text-right">Raw value</th><th className="text-right">0–100</th><th className="text-right">Weight</th><th className="text-right">Points</th></tr></thead>
                    <tbody>
                      {[["trend", d.priority.trend_pct, "% / yr"], ["severity", d.priority.severity_index, "avg 1–10"], ["rate", d.priority.crime_rate, "per lakh"]].map(([k, raw, unit]) => {
                        const c = COMPONENTS.find((x) => x.key === k);
                        return (
                          <tr key={k} className="border-t border-ink-700">
                            <td className="py-2"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />{c.label}</td>
                            <td className="text-right tabular-nums">{fmt(raw, 1)} <span className="text-xs text-slate-500">{unit}</span></td>
                            <td className="text-right tabular-nums">{fmt(d.priority[`${k}_score`], 1)}</td>
                            <td className="text-right tabular-nums">{fmt((d.priority[`w_${k}`] ?? 0) * 100, 0)}%</td>
                            <td className="text-right tabular-nums">{fmt(d.priority[`${k}_contribution`], 1)}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-t border-ink-600 font-semibold"><td className="py-2" colSpan={4}>Priority score</td><td className="text-right">{fmt(d.priority.priority_score, 1)}</td></tr>
                    </tbody>
                  </table>
                  {d.priority.data_notes && <p className="mt-2 text-xs text-orange-300">Note: {d.priority.data_notes}; remaining weights were re-normalised.</p>}
                  <div className="mt-3"><Disclaimer /></div>
                </Card>
              )}
            </div>
          </div>
        )}
      </Async>
    </>
  );
}

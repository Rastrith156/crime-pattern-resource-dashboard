import { Activity, AlertTriangle, Gauge, ShieldAlert } from "lucide-react";
import { useFilters } from "../FilterContext";
import { api } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, KpiCard, LevelBadge, PageHeader } from "../components/ui";
import TrendChart from "../charts/TrendChart";
import CategoryDonut from "../charts/CategoryDonut";
import HBar from "../charts/HBar";
import { fmt } from "../utils";

export default function Overview() {
  const f = useFilters();
  const res = useApi(() => api.overview({ year: f.year, state: f.state, category: f.category, ...f.wParams }),
    [f.year, f.state, f.category, f.weights]);
  const scope = [f.state || "All states", f.category || "all categories", f.year].join(" · ");
  return (
    <>
      <PageHeader title="Overview" desc="State-level summary of registered crime and resource-priority indicators. Rates are per lakh (100,000) population." />
      <FilterBar />
      <Async res={res}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard icon={Activity} label="Total registered crimes" value={fmt(d.kpis.total_crimes)} sub={scope} />
              <KpiCard icon={Gauge} accent="text-brand-cyan" label="Avg crime rate per lakh" value={fmt(d.kpis.avg_rate, 1)} sub="Pooled: total cases ÷ total population" />
              <KpiCard icon={AlertTriangle} accent="text-brand-orange" label="Highest crime-rate state/UT"
                value={d.kpis.top_rate_state?.state || "–"} sub={d.kpis.top_rate_state ? `${fmt(d.kpis.top_rate_state.rate, 1)} per lakh` : "Population data unavailable"} />
              <KpiCard icon={ShieldAlert} accent="text-brand-orange" label="Highest resource-priority state"
                value={d.kpis.top_priority_state?.state || "–"} sub={d.kpis.top_priority_state ? `Score ${fmt(d.kpis.top_priority_state.score, 1)} · ${d.kpis.top_priority_state.level}` : "Not enough data"} />
            </div>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <Card className="xl:col-span-2" title="Crime trend" subtitle={`Registered cases per year · ${f.state || "All states"}`}>
                <TrendChart rows={d.trend.map((r) => ({ year: r.year, Cases: r.cases }))} series={["Cases"]} />
              </Card>
              <Card title="Category distribution" subtitle={`${f.year}${f.state ? " · " + f.state : ""}`}>
                {d.categories.length ? <CategoryDonut data={d.categories} /> : <p className="py-8 text-center text-sm text-slate-400">No cases recorded.</p>}
              </Card>
            </div>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Card title="Top 10 states by crime rate" subtitle="Cases per lakh population (all states; selected state highlighted)">
                {d.top_rate.length ? <HBar data={d.top_rate} valueKey="rate" decimals={1} highlight={f.state} /> : <p className="py-8 text-center text-sm text-slate-400">Crime rates need population data.</p>}
              </Card>
              <Card title="Resource-priority ranking" subtitle="Analytical planning indicator (uses all categories)">
                <div className="max-h-[320px] overflow-y-auto pr-1">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-ink-800 text-left text-xs text-slate-400"><tr><th className="py-1">#</th><th>State/UT</th><th className="text-right">Score</th><th className="text-right">Level</th></tr></thead>
                    <tbody>
                      {d.ranking.map((r) => (
                        <tr key={r.state} className={`border-t border-ink-700 ${r.state === f.state ? "bg-brand/10" : ""}`}>
                          <td className="py-1.5 text-slate-400">{r.rank ? fmt(r.rank) : "–"}</td><td>{r.state}</td>
                          <td className="text-right tabular-nums">{fmt(r.priority_score, 1)}</td><td className="text-right"><LevelBadge level={r.priority_level} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </div>
        )}
      </Async>
    </>
  );
}

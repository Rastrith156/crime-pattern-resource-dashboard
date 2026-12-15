import { Fragment, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useFilters } from "../FilterContext";
import { api } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, Disclaimer, LevelBadge, PageHeader } from "../components/ui";
import ScoreBreakdown from "../charts/ScoreBreakdown";
import { COMPONENTS, fmt } from "../utils";

export default function ResourcePriority() {
  const f = useFilters();
  const [open, setOpen] = useState(null);
  const res = useApi(() => api.ranking({ year: f.year, ...f.wParams }), [f.year, f.weights]);
  const sum = Object.values(f.weights).reduce((a, b) => a + b, 0) || 1;
  const set = (k, v) => f.setWeights({ ...f.weights, [k]: v });
  return (
    <>
      <PageHeader title="Resource Priority" desc="Transparent, explainable ranking of States/UTs for public-safety resource attention. Adjust the weights to see how rankings respond." />
      <FilterBar show={["year"]} />
      <div className="mb-5"><Disclaimer /></div>
      <Card className="mb-5" title="Component weights" subtitle="Provisional demonstration weights. They are normalised to sum to 100%."
        action={<button onClick={() => f.setWeights(f.meta.default_weights)} className="flex items-center gap-1 text-xs text-slate-300 hover:text-white"><RotateCcw size={14} /> Reset</button>}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {COMPONENTS.map((c) => (
            <label key={c.key} className="text-xs text-slate-400">
              <span className="flex justify-between"><span><span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />{c.label}</span><span className="text-slate-200">{fmt((f.weights[c.key] / sum) * 100, 0)}%</span></span>
              <input type="range" min="0" max="1" step="0.05" value={f.weights[c.key]} onChange={(e) => set(c.key, Number(e.target.value))} className="mt-2 w-full !border-0 !p-0 accent-cyan-400" />
            </label>
          ))}
        </div>
        {sum <= 0 && <p className="mt-2 text-xs text-red-300">At least one weight must be above zero.</p>}
      </Card>
      <Async res={res}>
        {(d) => (
          <div className="space-y-5">
            <Card title="What each component contributes" subtitle="Stacked points toward the final 0–100 score (top 15 states)">
              <ScoreBreakdown data={d.ranking.filter((r) => r.priority_score != null).slice(0, 15)} />
            </Card>
            <Card title="State ranking" subtitle={`${d.year} · High ≥ ${d.thresholds.high}, Medium ≥ ${d.thresholds.medium}, otherwise Low. Click a row for details.`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-slate-400"><tr><th className="py-1">#</th><th>State/UT</th><th className="text-right">Trend</th><th className="text-right">Severity</th><th className="text-right">Rate</th><th className="text-right">Score</th><th className="text-right">Level</th></tr></thead>
                  <tbody>
                    {d.ranking.map((r) => (
                      <Fragment key={r.state}>
                        <tr onClick={() => setOpen(open === r.state ? null : r.state)} className="cursor-pointer border-t border-ink-700 hover:bg-ink-700/50">
                          <td className="py-2 text-slate-400">{r.rank ? fmt(r.rank) : "–"}</td><td>{r.state}</td>
                          <td className="text-right tabular-nums">{fmt(r.trend_score, 1)}</td><td className="text-right tabular-nums">{fmt(r.severity_score, 1)}</td><td className="text-right tabular-nums">{fmt(r.rate_score, 1)}</td>
                          <td className="text-right font-semibold tabular-nums">{fmt(r.priority_score, 1)}</td><td className="text-right"><LevelBadge level={r.priority_level} /></td>
                        </tr>
                        {open === r.state && (
                          <tr className="bg-ink-900/60"><td colSpan={7} className="px-4 py-3 text-xs text-slate-300">
                            {COMPONENTS.map((c) => {
                              const raw = { trend: `${fmt(r.trend_pct, 1)}% avg annual change over ${r.years_used} yr`, severity: `avg severity ${fmt(r.severity_index, 2)} / 10`, rate: `${fmt(r.crime_rate, 1)} crimes per lakh` }[c.key];
                              return <div key={c.key}>{c.label}: {raw} → {fmt(r[`${c.key}_score`], 1)}/100 × {fmt((r[`w_${c.key}`] ?? 0) * 100, 0)}% = <b>{fmt(r[`${c.key}_contribution`], 1)} pts</b></div>;
                            })}
                            {r.data_notes && <div className="mt-1 text-orange-300">Missing: {r.data_notes}. Weights re-normalised over available components.</div>}
                          </td></tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </Async>
    </>
  );
}

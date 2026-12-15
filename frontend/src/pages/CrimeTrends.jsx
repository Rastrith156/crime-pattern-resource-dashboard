import { useState } from "react";
import { X } from "lucide-react";
import { useFilters } from "../FilterContext";
import { api } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, PageHeader } from "../components/ui";
import TrendChart from "../charts/TrendChart";
import { fmt, fmtPct } from "../utils";

const Change = ({ v }) => <span className={v > 0 ? "text-orange-300" : v < 0 ? "text-emerald-300" : "text-slate-400"}>{fmtPct(v)}</span>;

export default function CrimeTrends() {
  const f = useFilters();
  const [picked, setPicked] = useState([]);
  const [metric, setMetric] = useState("count");
  const res = useApi(() => api.trends({ states: picked.join(","), category: f.category, metric }), [picked, f.category, metric]);
  const rate = metric === "rate";
  return (
    <>
      <PageHeader title="Crime Trends" desc="Year-wise registered crime. Select several states to compare them; leave empty for the all-India total." />
      <FilterBar show={["category"]} />
      <Card className="mb-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[12rem] flex-col gap-1 text-xs text-slate-400">Add state to compare
            <select value="" onChange={(e) => e.target.value && setPicked([...picked, e.target.value])}>
              <option value="">Select…</option>
              {f.meta.states.filter((s) => !picked.includes(s)).map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            {picked.map((s) => (
              <button key={s} onClick={() => setPicked(picked.filter((x) => x !== s))} className="flex items-center gap-1 rounded-full border border-brand/50 bg-brand/10 px-3 py-1 text-xs">
                {s} <X size={12} />
              </button>
            ))}
          </div>
          <div className="ml-auto flex rounded-lg border border-ink-600 p-0.5 text-xs">
            {[["count", "Cases"], ["rate", "Rate per lakh"]].map(([k, l]) => (
              <button key={k} disabled={k === "rate" && !f.meta.dataset.has_population} onClick={() => setMetric(k)}
                className={`rounded-md px-3 py-1.5 disabled:opacity-40 ${metric === k ? "bg-brand text-white" : "text-slate-300"}`}>{l}</button>
            ))}
          </div>
        </div>
      </Card>
      <Async res={res}>
        {(d) => (
          <div className="space-y-5">
            <Card title={rate ? "Crime rate per lakh population" : "Registered cases"} subtitle={d.category || "All categories"}>
              <TrendChart rows={d.rows} series={d.series} decimals={rate ? 1 : 0} height={340} />
            </Card>
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Card title="Change over the full period">
                <table className="w-full text-sm"><thead className="text-left text-xs text-slate-400"><tr><th>Series</th><th className="text-right">{d.summary[0]?.first_year}</th><th className="text-right">{d.summary[0]?.last_year}</th><th className="text-right">Change</th></tr></thead>
                  <tbody>{d.summary.map((s) => (
                    <tr key={s.series} className="border-t border-ink-700"><td className="py-1.5">{s.series}</td><td className="text-right tabular-nums">{fmt(s.first, rate ? 1 : 0)}</td><td className="text-right tabular-nums">{fmt(s.last, rate ? 1 : 0)}</td><td className="text-right"><Change v={s.change_pct} /></td></tr>
                  ))}</tbody></table>
              </Card>
              <Card title="Year-over-year change">
                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-sm"><thead className="sticky top-0 bg-ink-800 text-left text-xs text-slate-400"><tr><th>Year</th>{d.series.map((s) => <th key={s} className="text-right">{s}</th>)}</tr></thead>
                    <tbody>{d.rows.map((r) => (
                      <tr key={r.year} className="border-t border-ink-700"><td className="py-1.5">{r.year}</td>
                        {d.series.map((s) => <td key={s} className="text-right"><Change v={d.yoy.find((y) => y.series === s && y.year === r.year)?.change_pct} /></td>)}</tr>
                    ))}</tbody></table>
                </div>
              </Card>
            </div>
          </div>
        )}
      </Async>
    </>
  );
}

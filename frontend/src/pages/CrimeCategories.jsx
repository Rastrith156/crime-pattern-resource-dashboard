import { useFilters } from "../FilterContext";
import { api } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, PageHeader } from "../components/ui";
import CategoryDonut from "../charts/CategoryDonut";
import HBar from "../charts/HBar";
import StackedLines from "../charts/StackedLines";
import { fmt } from "../utils";

export default function CrimeCategories() {
  const f = useFilters();
  const res = useApi(() => api.categories({ year: f.year, state: f.state, category: f.category }), [f.year, f.state, f.category]);
  const hasPop = f.meta.dataset.has_population;
  return (
    <>
      <PageHeader title="Crime Categories" desc="Only categories present in the loaded dataset are shown. The category filter selects the category used for the state comparison." />
      <FilterBar />
      <Async res={res} empty={(d) => !d.totals.length}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Card title="Total cases by category" subtitle={`${d.year}${d.state ? " · " + d.state : " · all states"}`}>
                <HBar data={d.totals} nameKey="category" valueKey="cases" color="#22d3ee" />
              </Card>
              <Card title="Percentage distribution"><CategoryDonut data={d.totals} /></Card>
            </div>
            <Card title="Category trend over time" subtitle="Registered cases, stacked">
              <StackedLines rows={d.trend} categories={d.categories} />
            </Card>
            <Card title={`State comparison: ${d.comparison_category}`} subtitle={`Top 15 states in ${d.year}, ranked by ${hasPop ? "rate per lakh" : "cases"}`}>
              <HBar data={d.comparison} valueKey={hasPop ? "rate" : "cases"} decimals={hasPop ? 1 : 0} color="#3b82f6" highlight={f.state} />
              <p className="mt-2 text-xs text-slate-400">Counts are not directly comparable across states of different size, so ranking uses population-normalised rates where available.</p>
            </Card>
          </div>
        )}
      </Async>
    </>
  );
}

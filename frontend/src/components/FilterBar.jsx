import { useFilters } from "../FilterContext";

const Field = ({ label, children }) => (
  <label className="flex min-w-[9rem] flex-1 flex-col gap-1 text-xs text-slate-400">{label}{children}</label>
);

/** show: any of "year" | "state" | "category" */
export default function FilterBar({ show = ["year", "state", "category"] }) {
  const f = useFilters();
  return (
    <div className="mb-5 flex flex-wrap gap-3 rounded-2xl border border-ink-700 bg-ink-800 p-4">
      {show.includes("year") && (
        <Field label="Year">
          <select value={f.year} onChange={(e) => f.setYear(Number(e.target.value))}>
            {f.meta.years.map((y) => <option key={y}>{y}</option>)}
          </select>
        </Field>
      )}
      {show.includes("state") && (
        <Field label="State / UT">
          <select value={f.state} onChange={(e) => f.setState(e.target.value)}>
            <option value="">All states</option>
            {f.meta.states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      )}
      {show.includes("category") && (
        <Field label="Crime category">
          <select value={f.category} onChange={(e) => f.setCategory(e.target.value)}>
            <option value="">All categories</option>
            {f.meta.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
      )}
    </div>
  );
}

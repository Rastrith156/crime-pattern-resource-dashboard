import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { PALETTE, TOOLTIP, fmt } from "../utils";

export default function CategoryDonut({ data, height = 260 }) {
  const chartData = (data || [])
    .map((d) => ({ ...d, cases: Number(d.cases) || 0, share: Number(d.share) || 0 }))
    .filter((d) => d.cases > 0);
  const total = chartData.reduce((sum, d) => sum + d.cases, 0);
  const normalized = chartData.map((d) => ({
    ...d,
    share: total ? (d.cases / total) * 100 : 0,
  }));

  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={normalized} dataKey="cases" nameKey="category" innerRadius="58%" outerRadius="82%" paddingAngle={normalized.length > 1 ? 1.5 : 0} cornerRadius={2} stroke="#131d33" strokeWidth={2}>
            {normalized.map((d, i) => <Cell key={d.category} fill={PALETTE[i % PALETTE.length]} />)}
          </Pie>
          <Tooltip {...TOOLTIP} formatter={(v, n, p) => [`${fmt(v)} (${fmt(p.payload.share, 1)}%)`, p.payload.category]} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-300">
        {normalized.map((d, i) => (
          <li key={d.category} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="truncate">{d.category}</span><span className="ml-auto text-slate-400">{fmt(d.share, 1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

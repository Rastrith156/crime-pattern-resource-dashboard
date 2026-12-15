import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, GRID, PALETTE, TOOLTIP, fmt } from "../utils";

/** rows: [{year, <seriesName>: value}]; series: string[] */
export default function TrendChart({ rows, series, height = 300, decimals = 0 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
        <XAxis dataKey="year" {...AXIS} />
        <YAxis {...AXIS} tickFormatter={(v) => fmt(v, decimals)} width={64} />
        <Tooltip {...TOOLTIP} formatter={(v) => fmt(v, decimals)} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Line key={s} type="monotone" dataKey={s} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={{ r: 3 }} connectNulls />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

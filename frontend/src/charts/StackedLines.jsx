import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, GRID, PALETTE, TOOLTIP, fmt } from "../utils";

/** Category trend over time. rows: [{year, <category>: cases}] */
export default function StackedLines({ rows, categories, height = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={rows} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
        <XAxis dataKey="year" {...AXIS} />
        <YAxis {...AXIS} tickFormatter={(v) => fmt(v)} width={64} />
        <Tooltip {...TOOLTIP} formatter={(v) => fmt(v)} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {categories.map((c, i) => <Area key={c} type="monotone" dataKey={c} stackId="1" stroke={PALETTE[i % PALETTE.length]} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.35} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}

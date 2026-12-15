import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, GRID, TOOLTIP, fmt } from "../utils";

/** Horizontal ranking bar. highlight: name to emphasise. */
export default function HBar({ data, nameKey = "state", valueKey, highlight, color = "#3b82f6", decimals = 0, height }) {
  return (
    <ResponsiveContainer width="100%" height={height || Math.max(220, data.length * 28)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" {...AXIS} tickFormatter={(v) => fmt(v, decimals)} />
        <YAxis type="category" dataKey={nameKey} {...AXIS} width={110} interval={0} />
        <Tooltip {...TOOLTIP} cursor={{ fill: "#1b2845" }} formatter={(v) => fmt(v, decimals || 2)} />
        <Bar dataKey={valueKey} radius={[0, 4, 4, 0]}>
          {data.map((d) => <Cell key={d[nameKey]} fill={highlight && d[nameKey] === highlight ? "#f59e0b" : color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

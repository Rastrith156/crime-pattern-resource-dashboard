import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, COMPONENTS, GRID, TOOLTIP, fmt } from "../utils";

/** Stacked horizontal bars: points each component adds to the final score. */
export default function ScoreBreakdown({ data, height }) {
  return (
    <ResponsiveContainer width="100%" height={height || Math.max(240, data.length * 28)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} {...AXIS} />
        <YAxis type="category" dataKey="state" {...AXIS} width={110} interval={0} />
        <Tooltip {...TOOLTIP} cursor={{ fill: "#1b2845" }} formatter={(v) => `${fmt(v, 1)} pts`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {COMPONENTS.map((c) => <Bar key={c.key} dataKey={`${c.key}_contribution`} name={c.label} stackId="s" fill={c.color} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

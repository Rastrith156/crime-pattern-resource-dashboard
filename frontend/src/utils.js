export const fmt = (n, d = 0) =>
  n === null || n === undefined || Number.isNaN(n) ? "–" : Number(n).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
export const fmtPct = (n) => (n === null || n === undefined ? "–" : `${n > 0 ? "+" : ""}${Number(n).toFixed(1)}%`);
export const PALETTE = ["#3b82f6", "#22d3ee", "#f59e0b", "#a78bfa", "#34d399", "#f472b6", "#94a3b8", "#fb7185"];
export const LEVEL_STYLE = {
  High: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  Medium: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  Low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  "Insufficient data": "bg-slate-500/15 text-slate-300 border-slate-500/40",
};
export const COMPONENTS = [
  { key: "trend", label: "Crime trend", color: "#f59e0b" },
  { key: "severity", label: "Crime severity", color: "#a78bfa" },
  { key: "rate", label: "Crime rate", color: "#22d3ee" },
];
export const AXIS = { stroke: "#64748b", fontSize: 12 };
export const GRID = "#1b2845";
export const TOOLTIP = { contentStyle: { background: "#0e1627", border: "1px solid #2a3a5f", borderRadius: 8, fontSize: 12 }, labelStyle: { color: "#e2e8f0" } };

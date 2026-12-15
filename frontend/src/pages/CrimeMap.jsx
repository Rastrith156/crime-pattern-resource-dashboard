import { useMemo, useState } from "react";
import { CircleMarker, GeoJSON, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import { useFilters } from "../FilterContext";
import { api, loadGeoJson } from "../services/api";
import { useApi } from "../services/useApi";
import FilterBar from "../components/FilterBar";
import { Async, Card, ErrorBox, LevelBadge, Loading, PageHeader } from "../components/ui";
import { fmt } from "../utils";

const METRICS = {
  total_crimes: { label: "Total crimes", d: 0 },
  crime_rate: { label: "Crime rate per lakh", d: 1 },
  priority_score: { label: "Priority score", d: 1 },
};
const COLORS = ["#1e3a5f", "#2563eb", "#22d3ee", "#fbbf24", "#f97316"];
const ALIAS = { orissa: "odisha", nctofdelhi: "delhi", uttaranchal: "uttarakhand", pondicherry: "puducherry", jammuandkashmir: "jammuandkashmir" };
const norm = (s) => { const k = String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, ""); return ALIAS[k] || k; };
const geoName = (p = {}) => p.NAME_1 || p.ST_NM || p.st_nm || p.STATE || p.name || p.NAME || p.State || "";

function breaks(values, n = 5) {
  const v = values.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return [];
  return Array.from({ length: n - 1 }, (_, i) => v[Math.floor(((i + 1) * v.length) / n)]);
}
const colorFor = (val, br) => (val == null ? "#334155" : COLORS[br.filter((b) => val >= b).length]);

export default function CrimeMap() {
  const f = useFilters();
  const [metric, setMetric] = useState("crime_rate");
  const [sel, setSel] = useState(null);
  const data = useApi(() => api.map({ year: f.year, category: f.category, ...f.wParams }), [f.year, f.category, f.weights]);
  const geo = useApi(() => loadGeoJson(), []);
  const byState = useMemo(() => Object.fromEntries((data.data?.states || []).map((s) => [norm(s.state), s])), [data.data]);
  const br = useMemo(() => breaks((data.data?.states || []).map((s) => s[metric])), [data.data, metric]);
  const m = METRICS[metric];
  const picked = sel && data.data?.states.find((s) => s.state === sel);
  const key = `${metric}-${f.year}-${f.category}-${f.weights.trend}-${f.weights.severity}-${f.weights.rate}-${data.data ? 1 : 0}`;

  return (
    <>
      <PageHeader title="India Crime Map" desc="Choropleth of State/UT values. Colours are quintile classes across states; grey means no value (missing data or no match in the boundary file)." />
      <FilterBar show={["year", "category"]} />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(METRICS).map(([k, v]) => (
          <button key={k} onClick={() => setMetric(k)} className={`rounded-lg border px-3 py-1.5 text-sm ${metric === k ? "border-brand bg-brand/20 text-white" : "border-ink-600 text-slate-300 hover:bg-ink-700"}`}>{v.label}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="relative overflow-hidden !p-0 xl:col-span-2">
          {(geo.loading && !geo.data) || (data.loading && !data.data) ? <Loading label="Loading map…" /> :
            geo.error ? <ErrorBox message={geo.error} onRetry={geo.reload} /> :
            data.error ? <ErrorBox message={data.error} onRetry={data.reload} /> :
            geo.data && data.data && (
            <>
              <MapContainer center={[22.5, 80]} zoom={4.5} minZoom={4} maxZoom={10} style={{ height: 560 }} scrollWheelZoom>
                <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <GeoJSON key={key} data={geo.data}
                  style={(ft) => ({ fillColor: colorFor(byState[norm(geoName(ft.properties))]?.[metric], br), fillOpacity: 0.85, color: "#0a1020", weight: 1 })}
                  onEachFeature={(ft, layer) => {
                    const s = byState[norm(geoName(ft.properties))];
                    layer.bindTooltip(`${geoName(ft.properties)}${s ? `: ${fmt(s[metric], m.d)}` : ": no data"}`, { sticky: true });
                    layer.on("click", () => s && setSel(s.state));
                  }} />
                {(data.data?.states || []).map((state) =>
                  state.latitude != null && state.longitude != null ? (
                    <CircleMarker
                      key={`${state.state}-${metric}`}
                      center={[state.latitude, state.longitude]}
                      radius={Math.max(5, Math.min(16, 5 + (state[metric] || 0) / 50))}
                      pathOptions={{ color: "#ffffff", fillColor: "#38bdf8", fillOpacity: 0.82, weight: 1.5 }}
                      eventHandlers={{ click: () => setSel(state.state) }}
                    >
                      <Tooltip direction="top" offset={[0, -6]}>
                        <strong>{state.state}</strong><br />
                        {m.label}: {fmt(state[metric], m.d)}
                      </Tooltip>
                    </CircleMarker>
                  ) : null
                )}
              </MapContainer>
              <div className="absolute bottom-4 left-4 z-[1000] rounded-lg border border-ink-600 bg-ink-900/90 p-3 text-xs">
                <div className="mb-1.5 font-semibold text-slate-200">{m.label}</div>
                {COLORS.map((c, i) => (
                  <div key={c} className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm" style={{ background: c }} />
                    {i === 0 ? `< ${fmt(br[0], m.d)}` : i === COLORS.length - 1 ? `≥ ${fmt(br[i - 1], m.d)}` : `${fmt(br[i - 1], m.d)} – ${fmt(br[i], m.d)}`}</div>
                ))}
                <div className="flex items-center gap-2"><span className="h-3 w-5 rounded-sm bg-slate-600" />No value</div>
              </div>
            </>
          )}
        </Card>
        <Card title="State details" subtitle="Click a state on the map">
          <Async res={data}>
            {() => picked ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between"><span className="text-base font-semibold text-white">{picked.state}</span>{picked.priority_level && <LevelBadge level={picked.priority_level} />}</div>
                {[["Total crimes", fmt(picked.total_crimes)], ["Population", fmt(picked.population)], ["Crime rate per lakh", fmt(picked.crime_rate, 1)], ["Priority score", fmt(picked.priority_score, 1)], ["Priority rank", fmt(picked.rank)]].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-t border-ink-700 pt-2"><span className="text-slate-400">{k}</span><span className="tabular-nums">{v}</span></div>
                ))}
                <p className="pt-2 text-xs text-slate-500">{f.year}{f.category ? ` · ${f.category}` : ""}. Priority score always uses all categories.</p>
              </div>
            ) : <p className="py-8 text-center text-sm text-slate-400">No state selected.</p>}
          </Async>
        </Card>
      </div>
    </>
  );
}

import axios from "axios";

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || "/api", timeout: 30000 });
const clean = (p = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "All"));
const get = (url, params) => http.get(url, { params: clean(params) }).then((r) => r.data);

export const api = {
  filters: () => get("/filters"),
  overview: (p) => get("/overview", p),
  trends: (p) => get("/crime-trends", p),
  categories: (p) => get("/crime-categories", p),
  state: (name, p) => get(`/state/${encodeURIComponent(name)}`, p),
  ranking: (p) => get("/priority-ranking", p),
  map: (p) => get("/map-data", p),
  upload: (file, kind) => {
    const fd = new FormData();
    fd.append("file", file);
    return http.post("/upload", fd, { params: { kind } }).then((r) => r.data);
  },
};

export const errMsg = (e) =>
  e?.response?.data?.detail
    ? typeof e.response.data.detail === "string" ? e.response.data.detail : JSON.stringify(e.response.data.detail)
    : e?.code === "ERR_NETWORK" ? "Cannot reach the API. Is the backend running on port 8000?" : e?.message || "Unknown error";

// India state boundaries are NOT bundled. Order: /public/india_states.geojson -> VITE_GEOJSON_URL -> public GitHub dataset.
const GEO_SOURCES = [
  "/india_states.geojson",
  import.meta.env.VITE_GEOJSON_URL,
  "https://raw.githubusercontent.com/Subhash9325/GeoJson-Data-of-Indian-States/master/Indian_States",
].filter(Boolean);

export async function loadGeoJson() {
  for (const url of GEO_SOURCES) {
    try {
      const r = await fetch(url);
      if (!r.ok) continue;
      const j = await r.json();
      if (j?.type === "FeatureCollection" && j.features?.length) return j;
    } catch { /* try next source */ }
  }
  throw new Error("State boundary GeoJSON could not be loaded. See README: add frontend/public/india_states.geojson.");
}

"""FastAPI backend for the Crime Pattern and Public-Safety Resource Dashboard.
Run:  uvicorn main:app --reload --port 8000
"""
from __future__ import annotations
import json
from typing import Optional
import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

import data_processor as dp
from priority_score import (DEFAULT_WEIGHTS, HIGH_THRESHOLD, MEDIUM_THRESHOLD, SEVERITY_WEIGHTS,
                            compute_priority, normalise_weights)

app = FastAPI(title="Crime Pattern & Public-Safety Resource API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
MAX_UPLOAD = 20 * 1024 * 1024


class Store:
    crime = None   # parsed long-format crime table
    pop = None     # parsed population table
    label, synthetic, notes = "", False, []
    ds: dp.Dataset | None = None

    def rebuild(self):
        self.ds = dp.Dataset(self.crime, self.pop, self.label, self.synthetic, self.notes)


STORE = Store()


@app.on_event("startup")
def _startup():
    try:
        d = dp.load_default()
        STORE.crime, STORE.pop, STORE.label, STORE.synthetic, STORE.notes = d.crime, None, d.label, d.synthetic, d.notes
        pp = dp.DATA_DIR / "sample_population.csv"
        STORE.pop = dp.parse_population(pd.read_csv(pp)) if pp.exists() else None
        STORE.rebuild()
    except dp.DataError as e:
        print("Startup: no dataset loaded -", e)


# ---------- helpers ----------
def js(obj):
    """Recursively make data JSON-safe: DataFrame -> records, NaN/inf -> None, numpy -> python."""
    if isinstance(obj, pd.DataFrame):
        return [js(r) for r in obj.to_dict(orient="records")]
    if isinstance(obj, dict):
        return {str(k): js(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [js(v) for v in obj]
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating, float)):
        return float(obj) if np.isfinite(obj) else None
    if isinstance(obj, np.bool_):
        return bool(obj)
    return None if obj is pd.NA else obj


def num(x, nd=2):
    return None if x is None or pd.isna(x) or not np.isfinite(x) else round(float(x), nd)


def ds() -> dp.Dataset:
    if STORE.ds is None:
        raise HTTPException(503, "No dataset loaded. Upload a CSV via POST /api/upload.")
    return STORE.ds


def pick_year(d, year):
    if year is None:
        return d.years[-1]
    if year not in d.years:
        raise HTTPException(400, f"Year {year} not available. Choose from {d.years}.")
    return year


def pick_category(d, c):
    if c in (None, "", "All"):
        return None
    if c not in d.categories:
        raise HTTPException(400, f"Unknown category '{c}'. Available: {d.categories}")
    return c


def pick_state(d, s):
    if s in (None, "", "All"):
        return None
    if s not in d.states:
        raise HTTPException(404, f"State/UT '{s}' not found.")
    return s


def weights(w_trend: Optional[float] = Query(None, ge=0), w_severity: Optional[float] = Query(None, ge=0),
            w_rate: Optional[float] = Query(None, ge=0)):
    try:
        return normalise_weights({"trend": w_trend, "severity": w_severity, "rate": w_rate})
    except ValueError as e:
        raise HTTPException(400, str(e))


def priority(d, year, w):
    return compute_priority(d.state_year(None), d.crime, year, w)


STATE_CENTERS = {
    "Andaman and Nicobar Islands": (11.7401, 92.6586),
    "Andhra Pradesh": (15.9129, 79.7400),
    "Arunachal Pradesh": (28.2180, 94.7278),
    "Assam": (26.2006, 92.9376),
    "Bihar": (25.0961, 85.3131),
    "Chandigarh": (30.7333, 76.7794),
    "Chhattisgarh": (21.2787, 81.8661),
    "Dadra and Nagar Haveli": (20.1809, 73.0169),
    "Daman and Diu": (20.4283, 72.8397),
    "Delhi": (28.7041, 77.1025),
    "Goa": (15.2993, 74.1240),
    "Gujarat": (22.2587, 71.1924),
    "Haryana": (29.0588, 76.0856),
    "Himachal Pradesh": (31.1048, 77.1734),
    "Jammu and Kashmir": (33.7782, 76.5762),
    "Jharkhand": (23.6102, 85.2799),
    "Karnataka": (15.3173, 75.7139),
    "Kerala": (10.8505, 76.2711),
    "Ladakh": (34.1526, 77.5770),
    "Lakshadweep": (10.5667, 72.6417),
    "Madhya Pradesh": (22.9734, 78.6569),
    "Maharashtra": (19.7515, 75.7139),
    "Manipur": (24.6637, 93.9063),
    "Meghalaya": (25.4670, 91.3662),
    "Mizoram": (23.1645, 92.9376),
    "Nagaland": (26.1584, 94.5624),
    "Odisha": (20.9517, 85.0985),
    "Puducherry": (11.9416, 79.8083),
    "Punjab": (31.1471, 75.3412),
    "Rajasthan": (27.0238, 74.2179),
    "Sikkim": (27.5330, 88.5122),
    "Tamil Nadu": (11.1271, 78.6569),
    "Telangana": (18.1124, 79.0193),
    "Tripura": (23.9408, 91.9882),
    "Uttar Pradesh": (26.8467, 80.9462),
    "Uttarakhand": (30.0668, 79.0193),
    "West Bengal": (22.9868, 87.8550),
}


def pct(a, b):
    return None if b in (0, None) or pd.isna(b) or pd.isna(a) else round((a - b) / b * 100, 2)


def national_series(sy):
    """Year-wise total cases and pooled rate (only states with population contribute to the rate)."""
    has = sy[sy["population"].notna()]
    out = pd.DataFrame({"cases": sy.groupby("year")["cases"].sum()})
    pop = has.groupby("year")["population"].sum()
    out["rate"] = has.groupby("year")["cases"].sum() / pop.where(pop > 0) * dp.LAKH
    return out.reset_index()


# ---------- endpoints ----------
@app.get("/api/filters")
def filters():
    d = ds()
    return js({"years": d.years, "states": d.states, "categories": d.categories, "dataset": d.meta(),
               "default_weights": DEFAULT_WEIGHTS, "severity_weights": SEVERITY_WEIGHTS,
               "thresholds": {"high": HIGH_THRESHOLD, "medium": MEDIUM_THRESHOLD}})


@app.get("/api/states")
def states():
    return {"states": ds().states}


@app.get("/api/overview")
def overview(year: Optional[int] = None, state: Optional[str] = None, category: Optional[str] = None,
             w=Depends(weights)):
    d = ds(); year = pick_year(d, year); state = pick_state(d, state); cat = pick_category(d, category)
    sy = d.state_year(cat)
    scope = sy[sy["state"] == state] if state else sy
    cur, cur_all = scope[scope["year"] == year], sy[sy["year"] == year]
    pop_total = cur.loc[cur["population"].notna(), "population"].sum()
    cases_pop = cur.loc[cur["population"].notna(), "cases"].sum()
    top = cur_all.dropna(subset=["rate"]).sort_values("rate", ascending=False)
    pr = priority(d, year, w)
    top_pr = pr.dropna(subset=["priority_score"]).head(1)
    trend = national_series(scope)
    cdf = d.crime[(d.crime["year"] == year)]
    if state: cdf = cdf[cdf["state"] == state]
    if cat: cdf = cdf[cdf["category"] == cat]
    cats = cdf.groupby("category", as_index=False)["cases"].sum().sort_values("cases", ascending=False)
    cats["share"] = (cats["cases"] / cats["cases"].sum() * 100).round(2) if cats["cases"].sum() else 0
    return js({
        "year": year, "state": state, "category": cat,
        "kpis": {"total_crimes": num(cur["cases"].sum(), 0),
                 "avg_rate": num(dp.safe_rate(pd.Series([cases_pop]), pd.Series([pop_total])).iloc[0]),
                 "top_rate_state": None if top.empty else {"state": top.iloc[0]["state"], "rate": num(top.iloc[0]["rate"])},
                 "top_priority_state": None if top_pr.empty else {"state": top_pr.iloc[0]["state"], "score": num(top_pr.iloc[0]["priority_score"]),
                                                                  "level": top_pr.iloc[0]["priority_level"]}},
        "trend": trend, "categories": cats,
        "top_rate": top.head(10)[["state", "rate", "cases"]],
        "ranking": pr[["state", "priority_score", "priority_level", "rank"]],
    })


@app.get("/api/crime-trends")
def crime_trends(states: Optional[str] = None, category: Optional[str] = None, metric: str = "count"):
    d = ds(); cat = pick_category(d, category)
    if metric not in ("count", "rate"):
        raise HTTPException(400, "metric must be 'count' or 'rate'.")
    if metric == "rate" and not d.has_population:
        raise HTTPException(400, "Rates need population data.")
    names = [s.strip() for s in states.split(",") if s.strip()] if states else []
    for s in names: pick_state(d, s)
    sy, col = d.state_year(cat), ("cases" if metric == "count" else "rate")
    series = {}
    if names:
        for s in names: series[s] = sy[sy["state"] == s].set_index("year")[col]
    else:
        series["India (all states)"] = national_series(sy).set_index("year")["cases" if metric == "count" else "rate"]
    rows = [{"year": y, **{k: num(v.get(y), 2) for k, v in series.items()}} for y in d.years]
    yoy, summary = [], []
    for k, v in series.items():
        prev = None
        for y in d.years:
            cur = v.get(y)
            yoy.append({"series": k, "year": y, "value": num(cur), "change_pct": pct(cur, prev)})
            prev = cur
        first, last = v.get(d.years[0]), v.get(d.years[-1])
        summary.append({"series": k, "first_year": d.years[0], "last_year": d.years[-1], "first": num(first),
                        "last": num(last), "change_pct": pct(last, first)})
    return js({"metric": metric, "category": cat, "series": list(series), "rows": rows, "yoy": yoy, "summary": summary})


@app.get("/api/crime-categories")
def crime_categories(year: Optional[int] = None, state: Optional[str] = None, category: Optional[str] = None):
    d = ds(); year = pick_year(d, year); state = pick_state(d, state); cat = pick_category(d, category)
    c = d.crime if not state else d.crime[d.crime["state"] == state]
    tot = c[c["year"] == year].groupby("category", as_index=False)["cases"].sum().sort_values("cases", ascending=False)
    tot["share"] = (tot["cases"] / tot["cases"].sum() * 100).round(2) if tot["cases"].sum() else 0
    trend = c.pivot_table(index="year", columns="category", values="cases", aggfunc="sum").fillna(0).reset_index()
    comp_cat = cat or (tot.iloc[0]["category"] if len(tot) else None)
    comp = pd.DataFrame()
    if comp_cat:
        sy = d.state_year(comp_cat); comp = sy[sy["year"] == year][["state", "cases", "rate"]]
        comp = comp.sort_values("rate" if d.has_population else "cases", ascending=False).head(15)
    return js({"year": year, "state": state, "totals": tot, "categories": list(tot["category"]),
               "trend": trend, "comparison_category": comp_cat, "comparison": comp})


@app.get("/api/state/{state_name}")
def state_detail(state_name: str, year: Optional[int] = None, w=Depends(weights)):
    d = ds(); year = pick_year(d, year); s = pick_state(d, state_name)
    if s is None: raise HTTPException(404, "State not found.")
    sy = d.state_year(None); row = sy[(sy["state"] == s) & (sy["year"] == year)].iloc[0]
    pr = priority(d, year, w); mine = pr[pr["state"] == s]
    cats = d.crime[(d.crime["state"] == s) & (d.crime["year"] == year)].groupby("category", as_index=False)["cases"].sum()
    cats["share"] = (cats["cases"] / cats["cases"].sum() * 100).round(2) if cats["cases"].sum() else 0
    ctrend = d.crime[d.crime["state"] == s].pivot_table(index="year", columns="category", values="cases", aggfunc="sum").fillna(0).reset_index()
    national = sy[sy["year"] == year]
    return js({"state": s, "year": year, "total_crimes": num(row["cases"], 0), "population": num(row["population"], 0),
               "crime_rate": num(row["rate"]), "national_avg_rate": num(dp.safe_rate(
                   pd.Series([national.loc[national.population.notna(), "cases"].sum()]), pd.Series([national["population"].sum(min_count=1)])).iloc[0]),
               "trend": sy[sy["state"] == s][["year", "cases", "rate"]], "categories": cats.sort_values("cases", ascending=False),
               "category_trend": ctrend, "priority": None if mine.empty else mine.iloc[0].to_dict(), "states_ranked": int(pr["priority_score"].notna().sum())})


@app.get("/api/priority-ranking")
def priority_ranking(year: Optional[int] = None, w=Depends(weights)):
    d = ds(); year = pick_year(d, year); pr = priority(d, year, w)
    return js({"year": year, "weights": w, "thresholds": {"high": HIGH_THRESHOLD, "medium": MEDIUM_THRESHOLD},
               "severity_weights": SEVERITY_WEIGHTS, "ranking": pr,
               "disclaimer": "Analytical planning indicator based on provisional weights. Not a validated prediction."})


@app.get("/api/map-data")
def map_data(year: Optional[int] = None, category: Optional[str] = None, w=Depends(weights)):
    d = ds(); year = pick_year(d, year); cat = pick_category(d, category)
    sy = d.state_year(cat); cur = sy[sy["year"] == year][["state", "cases", "population", "rate"]]
    pr = priority(d, year, w)[["state", "priority_score", "priority_level", "rank"]]
    m = cur.merge(pr, on="state", how="left").rename(columns={"cases": "total_crimes", "rate": "crime_rate"})
    m["latitude"] = m["state"].map(lambda state: STATE_CENTERS.get(state, (None, None))[0])
    m["longitude"] = m["state"].map(lambda state: STATE_CENTERS.get(state, (None, None))[1])
    return js({"year": year, "category": cat, "states": m})


@app.post("/api/upload")
async def upload(file: UploadFile = File(...), kind: str = Query("crime", pattern="^(crime|population)$")):
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(400, "Only .csv files are supported.")
    raw = await file.read()
    if len(raw) > MAX_UPLOAD:
        raise HTTPException(413, "File too large (max 20 MB).")
    try:
        df = dp.read_csv_bytes(raw)
        if kind == "population":
            if STORE.crime is None: raise dp.DataError("Upload the crime dataset first.")
            STORE.pop = dp.parse_population(df)
        else:
            crime, pop, notes = dp.parse_crime(df)
            STORE.crime, STORE.notes, STORE.label, STORE.synthetic = crime, notes, f"Uploaded: {file.filename}", False
            if pop is not None: STORE.pop = pop
            elif STORE.pop is None or not set(crime["state"]) & set(STORE.pop["state"]): STORE.pop = None
        STORE.rebuild()
    except dp.DataError as e:
        raise HTTPException(400, str(e))
    d = ds()
    return {"message": f"{kind} data loaded", **d.meta(), "years": d.years, "states": len(d.states), "categories": d.categories}

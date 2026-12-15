"""Transparent Resource-Priority Score. An analytical planning indicator, NOT a validated prediction.

Score = w_trend * TrendScore + w_severity * SeverityScore + w_rate * RateScore   (each 0-100)
 - Trend    : average annual % change (OLS slope / mean) of the crime rate (or cases if no population)
 - Severity : case-weighted average severity of the crime mix (weights below, scale 1-10)
 - Rate     : crimes per lakh population in the selected year
Each raw metric is min-max scaled across states. Missing components are dropped and the
remaining weights re-normalised, so a state is never silently penalised for missing data.
"""
from __future__ import annotations
import numpy as np
import pandas as pd

DEFAULT_WEIGHTS = {"trend": 0.30, "severity": 0.30, "rate": 0.40}
# Provisional, illustrative severity weights (1-10). Edit freely; unlisted categories get DEFAULT_SEVERITY.
SEVERITY_WEIGHTS = {"Murder": 10, "Rape": 9, "Kidnapping": 7, "Robbery": 6, "Burglary": 4,
                    "Cybercrime": 4, "Theft": 3}
DEFAULT_SEVERITY = 2
HIGH_THRESHOLD, MEDIUM_THRESHOLD = 60.0, 40.0


def normalise_weights(w: dict | None) -> dict:
    w = {**DEFAULT_WEIGHTS, **{k: v for k, v in (w or {}).items() if v is not None}}
    if any(v < 0 for v in w.values()):
        raise ValueError("Weights must be non-negative.")
    total = sum(w.values())
    if total <= 0:
        raise ValueError("At least one weight must be greater than zero.")
    return {k: v / total for k, v in w.items()}


def minmax(s: pd.Series) -> pd.Series:
    """Scale to 0-100. Constant series -> 0 (avoids division by zero); NaN stays NaN."""
    s = pd.to_numeric(s, errors="coerce").astype(float)
    lo, hi = s.min(), s.max()
    if not np.isfinite(lo) or hi - lo < 1e-12:
        return s.where(s.isna(), 0.0)
    return (s - lo) / (hi - lo) * 100


def _trend(g: pd.DataFrame) -> float:
    col = "rate" if g["rate"].notna().sum() >= 2 else "cases"
    d = g.dropna(subset=[col]).sort_values("year")
    if len(d) < 2:
        return np.nan
    mean = d[col].mean()
    if mean <= 0:
        return 0.0
    return float(np.polyfit(d["year"], d[col], 1)[0] / mean * 100)


def severity_index(cat_df: pd.DataFrame) -> float:
    n = cat_df["cases"].sum()
    if n <= 0:
        return np.nan
    w = cat_df["category"].map(SEVERITY_WEIGHTS).fillna(DEFAULT_SEVERITY)
    return float((w * cat_df["cases"]).sum() / n)


def compute_priority(sy: pd.DataFrame, crime: pd.DataFrame, year: int, weights: dict | None = None) -> pd.DataFrame:
    """sy: state-year table (all categories). crime: long table. Uses data up to and including `year`."""
    w = normalise_weights(weights)
    win = sy[sy["year"] <= year]
    cur = win[win["year"] == year].set_index("state")
    rows = []
    for state, g in win.groupby("state"):
        if state not in cur.index:
            continue
        cc = crime[(crime["state"] == state) & (crime["year"] == year)]
        rows.append({"state": state, "year": year, "total_cases": float(cur.loc[state, "cases"]),
                     "population": cur.loc[state, "population"], "crime_rate": cur.loc[state, "rate"],
                     "trend_pct": _trend(g), "severity_index": severity_index(cc),
                     "years_used": int(g["year"].nunique())})
    df = pd.DataFrame(rows)
    if df.empty:
        return df
    df["trend_score"] = minmax(df["trend_pct"])
    df["severity_score"] = minmax(df["severity_index"])
    df["rate_score"] = minmax(df["crime_rate"])
    comps = {"trend": "trend_score", "severity": "severity_score", "rate": "rate_score"}
    avail = pd.DataFrame({k: df[c].notna() * w[k] for k, c in comps.items()})
    denom = avail.sum(axis=1).replace(0, np.nan)
    for k, c in comps.items():
        df[f"w_{k}"] = (avail[k] / denom)                       # effective weight after re-normalisation
        df[f"{k}_contribution"] = df[f"w_{k}"] * df[c]          # points added to the final score
    contrib = [f"{k}_contribution" for k in comps]
    df["priority_score"] = df[contrib].sum(axis=1, min_count=1).where(denom.notna())
    df["priority_level"] = np.select([df["priority_score"] >= HIGH_THRESHOLD, df["priority_score"] >= MEDIUM_THRESHOLD],
                                     ["High", "Medium"], default="Low")
    df.loc[df["priority_score"].isna(), "priority_level"] = "Insufficient data"
    df["rank"] = df["priority_score"].rank(ascending=False, method="min")
    df["data_notes"] = [", ".join(f"{k} unavailable" for k, c in comps.items() if pd.isna(r[c])) for _, r in df.iterrows()]
    return df.sort_values(["rank", "state"]).reset_index(drop=True)

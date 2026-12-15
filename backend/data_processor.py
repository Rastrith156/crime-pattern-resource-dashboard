"""Dataset loading, cleaning and aggregation (Pandas)."""
from __future__ import annotations
from collections.abc import Sequence
import io
from pathlib import Path
from typing import Any
import numpy as np
import pandas as pd

DATA_DIR = Path(__file__).parent / "data"
LAKH = 100_000

COLUMN_ALIASES = {
    "state": ["state", "state/ut", "state_ut", "state_name", "state ut", "area_name", "state/ut name"],
    "year": ["year", "yr", "calendar_year"],
    "category": ["category", "crime_type", "crime_head", "crime", "crime_category", "type"],
    "cases": ["cases", "count", "registered", "cases_registered", "number_of_cases", "value", "total"],
    "population": ["population", "pop", "total_population"],
}
STATE_ALIASES = {
    "orissa": "Odisha", "uttaranchal": "Uttarakhand", "pondicherry": "Puducherry",
    "nct of delhi": "Delhi", "delhi ut": "Delhi", "jammu & kashmir": "Jammu and Kashmir",
    "a & n islands": "Andaman and Nicobar Islands", "d & n haveli": "Dadra and Nagar Haveli",
}


class DataError(ValueError):
    """Raised for unusable datasets; surfaced to the API as HTTP 400."""


def clean_state(name: Any) -> str | None:
    if pd.isna(name):
        return None
    s = " ".join(str(name).replace("\u00a0", " ").split())
    if not s:
        return None
    key = s.lower()
    if key in STATE_ALIASES:
        return STATE_ALIASES[key]
    return s.replace("&", "and").title().replace(" And ", " and ").replace(" Of ", " of ")


def safe_rate(cases: pd.Series, population: pd.Series) -> pd.Series:
    """Cases per lakh population; NaN (never inf) when population is missing or <= 0."""
    c = pd.to_numeric(cases, errors="coerce").astype(float)
    p = pd.to_numeric(population, errors="coerce").astype(float)
    return pd.Series(np.where(p > 0, c / p.where(p > 0) * LAKH, np.nan), index=c.index)


def read_csv_bytes(raw: bytes) -> pd.DataFrame:
    for enc in ("utf-8-sig", "latin-1"):
        try:
            df = pd.read_csv(io.BytesIO(raw), encoding=enc)
            break
        except UnicodeDecodeError:
            continue
        except Exception as e:  # pandas parser errors
            raise DataError(f"Could not parse CSV: {e}") from e
    else:
        raise DataError("Could not decode the file. Save it as UTF-8 CSV.")
    if df.empty:
        raise DataError("The CSV file is empty.")
    return df


def _rename(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df.columns = [str(c).strip() for c in df.columns]
    lower: dict[str, str] = {str(c).lower(): str(c) for c in df.columns}
    ren: dict[str, str] = {}
    for key, aliases in COLUMN_ALIASES.items():
        for a in aliases:
            if a in lower and lower[a] not in ren:
                ren[lower[a]] = key
                break
    return df.rename(columns=ren)


def parse_crime(raw: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame | None, list[str]]:
    """Returns (crime_df[state,year,category,cases], population_df|None, notes)."""
    df = _rename(raw)
    notes: list[str] = []
    for req in ("state", "year"):
        if req not in df.columns:
            raise DataError(f"Required column '{req}' not found. Detected columns: {list(raw.columns)}")
    pop = None
    if "population" in df.columns:
        pop = df[["state", "year", "population"]].copy()
    if "category" in df.columns and "cases" in df.columns:
        long: pd.DataFrame = df[["state", "year", "category", "cases"]].copy()
    else:  # wide format: every other numeric-looking column is a crime category
        skip = {"state", "year", "population"}
        cats = [c for c in df.columns if c not in skip and pd.to_numeric(df[c], errors="coerce").notna().any()]
        if not cats:
            raise DataError("No crime columns found. Provide long format (state, year, category, cases) "
                            "or wide format (state, year, <one column per category>).")
        long = df.melt(id_vars=["state", "year"], value_vars=cats, var_name="category", value_name="cases")
        notes.append(f"Wide format detected; {len(cats)} category columns: {', '.join(map(str, cats))}.")
    n0 = len(long)
    long["state"] = long["state"].map(clean_state)
    long["year"] = pd.to_numeric(long["year"], errors="coerce")
    long["cases"] = pd.to_numeric(long["cases"], errors="coerce")
    long["category"] = long["category"].astype(str).str.strip().str.replace(r"\s+", " ", regex=True).str.title()
    long = long.dropna(subset=["state", "year", "cases"])
    long = long[(long["cases"] >= 0) & (~long["category"].isin(["", "Nan"]))]
    long["year"] = long["year"].astype(int)
    if long.empty:
        raise DataError("No valid rows after cleaning (check state/year/cases values).")
    if n0 - len(long):
        notes.append(f"Dropped {n0 - len(long)} rows with missing/invalid state, year, category or cases.")
    long = long.groupby(["state", "year", "category"], as_index=False).agg(cases=("cases", "sum"))
    if pop is not None:
        pop = _clean_pop(pop)
    return long, pop, notes


def _clean_pop(pop: pd.DataFrame) -> pd.DataFrame | None:
    pop = pop.copy()
    pop["state"] = pop["state"].map(clean_state)
    pop["population"] = pd.to_numeric(pop["population"], errors="coerce")
    if "year" in pop.columns:
        pop["year"] = pd.to_numeric(pop["year"], errors="coerce")
    pop = pop.dropna(subset=["state", "population"])
    pop = pop[pop["population"] > 0]
    if pop.empty:
        return None
    keys = ["state", "year"] if "year" in pop.columns and pop["year"].notna().any() else ["state"]
    return pop.drop_duplicates(keys, keep="last")


def parse_population(raw: pd.DataFrame) -> pd.DataFrame:
    df = _rename(raw)
    for req in ("state", "population"):
        if req not in df.columns:
            raise DataError(f"Population file needs a '{req}' column. Detected: {list(raw.columns)}")
    cols = ["state", "population"] + (["year"] if "year" in df.columns else [])
    pop = _clean_pop(df[cols])
    if pop is None:
        raise DataError("No valid population rows found.")
    return pop


class Dataset:
    def __init__(
        self,
        crime: pd.DataFrame,
        population: pd.DataFrame | None = None,
        label: str = "",
        synthetic: bool = False,
        notes: Sequence[str] | None = None,
    ) -> None:
        self.crime, self.label, self.synthetic = crime, label, synthetic
        self.notes = list(notes or [])
        self.years = sorted(int(y) for y in crime["year"].unique())
        self.states = sorted(crime["state"].unique())
        self.categories = sorted(crime["category"].unique())
        self.pop = self._build_pop(population)
        self.has_population = bool(self.pop["population"].notna().any())
        missing = self.pop.loc[self.pop["population"].isna(), "state"].nunique()
        if not self.has_population:
            self.notes.append("No population data: crime rates and the rate component are unavailable.")
        elif missing:
            self.notes.append(f"{missing} state(s) have no population; they are excluded from rate-based figures.")

    def _build_pop(self, population: pd.DataFrame | None) -> pd.DataFrame:
        base = self.crime[["state", "year"]].drop_duplicates().sort_values(["state", "year"])
        if population is None or population.empty:
            base["population"] = np.nan
            return base.reset_index(drop=True)
        if "year" in population.columns and population["year"].notna().any():
            out = base.merge(population[["state", "year", "population"]], on=["state", "year"], how="left")
            out["population"] = out.groupby("state")["population"].transform(lambda s: s.ffill().bfill())
        else:
            out = base.merge(population[["state", "population"]], on="state", how="left")
        return out.reset_index(drop=True)

    def state_year(self, category: str | None = None) -> pd.DataFrame:
        """One row per state-year: cases (optionally one category), population, rate per lakh."""
        d = self.crime if not category else self.crime[self.crime["category"] == category]
        g = d.groupby(["state", "year"], as_index=False)["cases"].sum()
        g = self.pop.merge(g, on=["state", "year"], how="left").fillna({"cases": 0})
        g["rate"] = safe_rate(g["cases"], g["population"])
        return g

    def meta(self) -> dict[str, str | bool | int | list[str]]:
        return {"label": self.label, "synthetic": self.synthetic, "has_population": self.has_population,"notes": self.notes, "rows": int(len(self.crime))}


def load_default() -> Dataset:
    crime_p, pop_p = DATA_DIR / "sample_crime.csv", DATA_DIR / "sample_population.csv"
    if not crime_p.exists():
        raise DataError("No dataset found. Run `python generate_sample_data.py` or upload a CSV.")
    crime, _, notes = parse_crime(pd.read_csv(crime_p))
    pop = parse_population(pd.read_csv(pop_p)) if pop_p.exists() else None
    return Dataset(crime, pop, "SYNTHETIC demonstration dataset (not NCRB data)", True, notes)

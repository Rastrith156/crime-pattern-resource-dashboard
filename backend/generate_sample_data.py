"""Generates a clearly-labelled SYNTHETIC demonstration dataset.

These numbers are NOT NCRB data. Replace data/sample_crime.csv and
data/sample_population.csv with real files (same columns) or use POST /api/upload.
"""
import numpy as np, pandas as pd
from pathlib import Path

rng = np.random.default_rng(42)
POP_2011_M = {  # approximate 2011 Census populations (millions), used only to scale the synthetic data
 "Uttar Pradesh":199.8,"Maharashtra":112.4,"Bihar":104.1,"West Bengal":91.3,"Madhya Pradesh":72.6,
 "Tamil Nadu":72.1,"Rajasthan":68.5,"Karnataka":61.1,"Gujarat":60.4,"Andhra Pradesh":49.5,"Odisha":41.9,
 "Telangana":35.0,"Kerala":33.4,"Jharkhand":33.0,"Assam":31.2,"Punjab":27.7,"Chhattisgarh":25.5,
 "Haryana":25.4,"Delhi":16.8,"Jammu and Kashmir":12.5,"Uttarakhand":10.1,"Himachal Pradesh":6.9,
 "Tripura":3.7,"Meghalaya":3.0,"Manipur":2.9,"Nagaland":2.0,"Goa":1.5,"Arunachal Pradesh":1.4,
 "Puducherry":1.2,"Mizoram":1.1,"Chandigarh":1.1,"Sikkim":0.6}
BASE = {"Murder":2.2,"Rape":4.0,"Kidnapping":6.0,"Theft":70.0,"Robbery":3.0,"Burglary":12.0,"Cybercrime":3.0}
YEARS = range(2017, 2023)

crime, pop = [], []
for s, p in POP_2011_M.items():
    f = rng.lognormal(0, 0.45); g = rng.normal(0.02, 0.04)
    for y in YEARS:
        t = y - YEARS[0]; population = int(p * 1e6 * 1.012 ** (y - 2011))
        pop.append((s, y, population))
        for c, b in BASE.items():
            growth = (1.25 if c == "Cybercrime" else 1 + g) ** t
            n = population / 1e5 * b * f * growth * rng.lognormal(0, 0.15)
            crime.append((s, y, c, int(round(n))))
out = Path(__file__).parent / "data"
out.mkdir(parents=True, exist_ok=True)
pd.DataFrame(crime, columns=["state", "year", "category", "cases"]).to_csv(out / "sample_crime.csv", index=False)
pd.DataFrame(pop, columns=["state", "year", "population"]).to_csv(out / "sample_population.csv", index=False)
print("Wrote synthetic demo data to", out)

import { createContext, useContext, useMemo, useState } from "react";

const Ctx = createContext(null);
export const useFilters = () => useContext(Ctx);

export function FilterProvider({ meta, reloadMeta, children }) {
  const [year, setYear] = useState(meta.years[meta.years.length - 1]);
  const [state, setState] = useState("");
  const [category, setCategory] = useState("");
  const [weights, setWeights] = useState(meta.default_weights);
  const value = useMemo(() => ({
    meta, reloadMeta, year, setYear, state, setState, category, setCategory, weights, setWeights,
    wParams: { w_trend: weights.trend, w_severity: weights.severity, w_rate: weights.rate },
  }), [meta, reloadMeta, year, state, category, weights]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

import { useCallback, useEffect, useRef, useState } from "react";
import { errMsg } from "./api";

/** Runs an async fn whenever deps change; ignores stale responses. */
export function useApi(fn, deps, enabled = true) {
  const [s, setS] = useState({ data: null, loading: enabled, error: null });
  const tick = useRef(0);
  const run = useCallback(() => {
    const id = ++tick.current;
    setS((p) => ({ ...p, loading: true, error: null }));
    fn().then((data) => id === tick.current && setS({ data, loading: false, error: null }))
        .catch((e) => id === tick.current && setS({ data: null, loading: false, error: errMsg(e) }));
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (enabled) run(); }, [run, enabled]);
  return { ...s, reload: run };
}

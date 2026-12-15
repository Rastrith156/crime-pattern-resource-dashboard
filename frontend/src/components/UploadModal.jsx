import { useState } from "react";
import { Upload, X } from "lucide-react";
import { api, errMsg } from "../services/api";
import { ErrorBox, Loading } from "./ui";

export default function UploadModal({ onClose, onDone }) {
  const [kind, setKind] = useState("crime");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const submit = async (file) => {
    if (!file) return;
    setBusy(true); setErr(null);
    try { await api.upload(file, kind); onDone(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border border-ink-600 bg-ink-800 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold text-white"><Upload size={18} /> Upload CSV dataset</h2>
          <button onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <label className="mb-3 flex flex-col gap-1 text-xs text-slate-400">File type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="crime">Crime data (state, year, category, cases)</option>
            <option value="population">Population data (state, year, population)</option>
          </select>
        </label>
        <input type="file" accept=".csv" disabled={busy} onChange={(e) => submit(e.target.files[0])} className="w-full" />
        <p className="mt-3 text-xs text-slate-400">Long format (<code>state, year, category, cases</code>) or wide format (one column per category). A <code>population</code> column is also accepted in the crime file. Upload crime data first.</p>
        {busy && <Loading label="Processing…" />}
        {err && <div className="mt-3"><ErrorBox message={err} /></div>}
      </div>
    </div>
  );
}

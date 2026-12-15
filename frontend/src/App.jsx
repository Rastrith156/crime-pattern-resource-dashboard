import { useEffect, useState } from "react";
import { FilterProvider } from "./FilterContext";
import { api } from "./services/api";
import { useApi } from "./services/useApi";
import Layout from "./components/Layout";
import UploadModal from "./components/UploadModal";
import { ErrorBox, Loading } from "./components/ui";
import Overview from "./pages/Overview";
import CrimeTrends from "./pages/CrimeTrends";
import CrimeCategories from "./pages/CrimeCategories";
import StateAnalysis from "./pages/StateAnalysis";
import CrimeMap from "./pages/CrimeMap";
import ResourcePriority from "./pages/ResourcePriority";
import About from "./pages/About";

const PAGES = { overview: Overview, trends: CrimeTrends, categories: CrimeCategories, state: StateAnalysis, map: CrimeMap, priority: ResourcePriority, about: About };
const fromHash = () => { const h = window.location.hash.replace("#/", ""); return PAGES[h] ? h : "overview"; };

export default function App() {
  const [page, setPage] = useState(fromHash());
  const [uploading, setUploading] = useState(false);
  const [version, setVersion] = useState(0);
  const meta = useApi(() => api.filters(), [version]);
  useEffect(() => { const on = () => setPage(fromHash()); window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  const go = (id) => { window.location.hash = `/${id}`; };
  const Page = PAGES[page] || Overview;

  if (!meta.data) {
    return <div className="mx-auto max-w-lg p-10">{meta.error ? <ErrorBox message={meta.error} onRetry={meta.reload} /> : <Loading label="Connecting to API…" />}</div>;
  }
  return (
    <FilterProvider key={version} meta={meta.data} reloadMeta={meta.reload}>
      <Layout page={page} onNavigate={go} dataset={meta.data.dataset} onUpload={() => setUploading(true)}>
        <Page />
      </Layout>
      {uploading && <UploadModal onClose={() => setUploading(false)} onDone={() => { setUploading(false); setVersion((v) => v + 1); }} />}
    </FilterProvider>
  );
}

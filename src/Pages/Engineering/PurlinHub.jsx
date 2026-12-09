import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ExternalLink, Grid3x3, Loader2, Play, Wind } from "lucide-react";
import EngineeringShell from "./EngineeringShell";
import { useShellRefresh } from "./ShellRefresh";
import { StatusChip, fmtDate } from "./Bits";
import { calculatePurlinGirt, listPurlinDesigns, listWindApiRuns, pickStatus } from "../../Services/windApi";

const cacheKey = (projectId) => `diyva.engineering.purlinHub.${projectId}`;
const readCache = (projectId) => {
  try {
    const raw = sessionStorage.getItem(cacheKey(projectId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

function PurlinRuns({ projectId }) {
  const navigate = useNavigate();
  const [windRuns, setWindRuns] = useState(() => readCache(projectId)?.windRuns || []);
  const [designs, setDesigns] = useState(() => readCache(projectId)?.designs || []);
  const [dataLoaded, setDataLoaded] = useState(() => !!readCache(projectId));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyRun, setBusyRun] = useState(null);

  const reload = useCallback(async () => {
    const cached = readCache(projectId);
    if (cached) {
      setWindRuns(cached.windRuns || []);
      setDesigns(cached.designs || []);
      setDataLoaded(true);
    }
    setLoading(true);
    setError("");
    try {
      const [wind, purlin] = await Promise.all([
        listWindApiRuns({ projectId }),
        listPurlinDesigns(projectId),
      ]);
      setWindRuns(wind);
      setDesigns(purlin);
      setDataLoaded(true);
      try { sessionStorage.setItem(cacheKey(projectId), JSON.stringify({ windRuns: wind, designs: purlin })); } catch { /* session storage unavailable */ }
    } catch (e) {
      setError(e.message || "Could not load wind and purlin/girt runs.");
      setDataLoaded(true);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { reload(); }, [reload]);
  useShellRefresh(reload, loading || !!busyRun);

  const start = async (windRun) => {
    setBusyRun(windRun.run_id);
    try {
      const design = await calculatePurlinGirt({ projectId, windRunId: windRun.run_id });
      toast.success("Purlin and girt design completed.");
      navigate(`/projects/${projectId}/purlin-girt/${design.design_run_id}`);
    } catch (e) {
      toast.error(e.message || "Could not calculate purlin and girt design.");
    } finally {
      setBusyRun(null);
      reload();
    }
  };

  // List rows may not carry a status ("unknown"): keep them selectable, the server rejects runs that are not completed.
  const completedWind = windRuns.filter((run) => ["completed", "unknown"].includes(pickStatus(run)));
  const hasData = windRuns.length > 0 || designs.length > 0;

  return (
    <div>
      {error && <div className="dx-card tw-mb-4" role="alert" style={{ padding: 14, color: "var(--bad)" }}>{error} <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={reload}>Retry</button></div>}
      {!dataLoaded && <p className="eng-row-note">Loading calculation history…</p>}
      {dataLoaded && !hasData && !error && <div className="dx-card" style={{ padding: 32, textAlign: "center", color: "var(--text-3)" }}>No wind or purlin/girt runs for this project yet. Run a wind calculation first.</div>}
      {hasData && <>
      <section className="tw-mb-6">
        <div className="eng-section-head"><h2><Wind size={16} /> Completed wind runs</h2><span className="pf-count">{completedWind.length}</span></div>
        {completedWind.length === 0 ? <p className="eng-row-note">A completed wind calculation is required before a purlin/girt design can run.</p> : (
          <div className="eng-list">
            {completedWind.map((run) => (
              <div className="eng-row" key={run.run_id}>
                <div className="eng-row-main">
                  <div><div className="eng-row-title">{run.location || run.inputs?.location_description || "Wind calculation"}</div><div className="eng-row-meta">{fmtDate(run.created_at)} · {run.run_id}</div></div>
                  <StatusChip status={run.status || "completed"} />
                  <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" disabled={!!busyRun} onClick={() => start(run)}>
                    {busyRun === run.run_id ? <Loader2 size={14} className="tw-animate-spin" /> : <Play size={14} />} Design from this run
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="tw-mb-6">
        <div className="eng-section-head"><h2><Grid3x3 size={16} /> Purlin &amp; girt designs</h2><span className="pf-count">{designs.length}</span></div>
        {designs.length === 0 ? <p className="eng-row-note">No purlin/girt designs have been created for this project.</p> : (
          <div className="eng-list">
            {designs.map((design) => (
              <div className="eng-row" key={design.design_run_id}>
                <button type="button" className="eng-subrun" onClick={() => navigate(`/projects/${projectId}/purlin-girt/${design.design_run_id}`)}>
                  <span><span className="eng-row-title">Purlin &amp; girt design</span><span className="eng-row-meta">{fmtDate(design.created_at)} · {design.design_run_id}</span></span>
                  <span><StatusChip status={design.status || "completed"} /> <ExternalLink size={15} /></span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      </>}
    </div>
  );
}

export default function PurlinHub() {
  return <EngineeringShell title="Purlin & Girt Calculations" icon={Grid3x3} description="Create and review purlin/girt designs from completed wind calculations.">{(projectId) => <PurlinRuns key={projectId} projectId={projectId} />}</EngineeringShell>;
}

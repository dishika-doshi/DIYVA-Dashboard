import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { toast } from "react-toastify";
import { Wind, Grid3x3, Loader2, Play, ExternalLink, AlertTriangle, SlidersHorizontal, Trash2, Eye } from "lucide-react";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
import { useShellRefresh, useShellAction } from "./ShellRefresh";
import WindInputModal from "../../Components/projects/WindInputModal";
import { listDirectRuns, listWindApiRuns, removeDirectRun, prefillFromQrf } from "../../Services/windApi";
import { LoadState, StatusChip, fmtDate } from "./Bits";
import { userIdState } from "../../State/User";
import {
  calcReadiness, windPrerequisite, purlinPrerequisite, inferRunRevision, isRunStale,
  listWindRuns, listPurlinRuns, startWindRun, startPurlinRun, runId, sortRuns,
} from "../../Services/workflowApi";

const KINDS = {
  wind: {
    title: "Wind Screen",
    icon: Wind,
    description: "Wind-load calculations and run history for the selected project.",
    open: (projectId, id) => `/projects/${projectId}/wind-load/${id}`,
    startLabel: "Run wind calculation",
  },
  purlin: {
    title: "Purlin & Girt Calculations",
    icon: Grid3x3,
    description: "Purlin and girt design built from an approved QRF and its completed wind-load run.",
    open: (projectId, id) => `/projects/${projectId}/purlin-girt/${id}`,
    startLabel: "Run purlin & girt design",
  },
};

const isCalcDoc = (p) => ["qrf", "boq"].includes(String(p?.process_type || "").toLowerCase());


const RUN_TONE = { completed: "dx-chip-ok", failed: "dx-chip-bad", running: "dx-chip-warn" };
const windRunsCacheKey = (projectId) => `diyva.engineering.windRuns.${projectId}`;
const cachedRunsForProject = (projectId) => {
  let cached = [];
  try {
    const value = JSON.parse(sessionStorage.getItem(windRunsCacheKey(projectId)) || "[]");
    if (Array.isArray(value)) cached = value.map((r) => ({ ...r, localOnly: false }));
  } catch { /* no cached server runs */ }
  const byId = new Map(cached.map((r) => [r.run_id, r]));
  listDirectRuns()
    .filter((r) => !r.inputs?.project_id || String(r.inputs.project_id) === String(projectId))
    .forEach((r) => { if (!byId.has(r.run_id)) byId.set(r.run_id, { ...r, localOnly: true }); });
  return [...byId.values()].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
};

// Wind Screen extras: "Wind inputs" header button + modal (DIY Wind API) and the list of direct runs.
function DirectWind({ projectId, rows, runs, setRuns, reloadRuns, loading, error }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [resume, setResume] = useState(null);
  const prefill = useMemo(() => prefillFromQrf(rows.find((r) => r.approvedVersion)?.approvedVersion?.process_json), [rows]);

  const openNew = () => { setResume(null); setOpen(true); };
  useShellAction({ label: "Wind inputs", icon: SlidersHorizontal, onClick: openNew });

  return (
    <>
      <LoadState loading={false} error={error} onRetry={reloadRuns} empty={runs.length === 0} emptyText={loading ? "Loading wind calculations…" : "No wind calculations for this project yet. Start a wind calculation to see it here."}>
      <section className="wr-section" aria-label="Wind calculations">
        <div className="wr-head">
          <h2><SlidersHorizontal size={15} /> Wind calculation runs</h2>
        </div>
        {runs.map((r) => (
          <div key={r.run_id} className="wr-row">
            <span className="wr-ico"><Wind size={16} /></span>
            <div className="wr-main">
              <b title={r.location}>{r.location || "Direct wind calculation"}</b>
              <small>{fmtDate(r.created_at)} · {r.run_id}</small>
            </div>
            <span className={`dx-chip ${RUN_TONE[r.status] || ""}`}>{r.status || "unknown"}</span>
            <button
              type="button" className="dx-btn dx-btn-ghost dx-btn-sm"
              onClick={() => (r.status === "completed" ? navigate(`/wind-screen/results/${r.run_id}`) : (setResume(r), setOpen(true)))}
            >
              <Eye size={14} /> {r.status === "completed" ? "View results" : "Open"}
            </button>
            {r.localOnly && <button type="button" className="wr-del" title="Remove local history entry" aria-label="Remove from this list" onClick={() => { removeDirectRun(r.run_id); setRuns((prev) => prev.filter((run) => run.run_id !== r.run_id)); }}><Trash2 size={15} /></button>}
          </div>
        ))}
      </section>
      </LoadState>
      <WindInputModal
        open={open} projectId={projectId} prefill={prefill} resumeRun={resume}
        onClose={() => { setOpen(false); reloadRuns(); }}
        onRunsChanged={(local) => setRuns((remote) => {
          const byId = new Map(remote.map((r) => [r.run_id, r]));
          local.filter((r) => !r.inputs?.project_id || String(r.inputs.project_id) === String(projectId))
            .forEach((r) => byId.set(r.run_id, { ...byId.get(r.run_id), ...r, localOnly: !byId.has(r.run_id) }));
          return [...byId.values()].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        })}
        onResult={(id) => { setOpen(false); reloadRuns(); navigate(`/wind-screen/results/${id}`); }}
      />
    </>
  );
}

function RunsList({ kind, projectId }) {
  const cfg = KINDS[kind];
  const navigate = useNavigate();
  const userId = useRecoilValue(userIdState);
  const { processes, loading, error, reload } = useProcesses(projectId);
  const [wind, setWind] = useState({}); // processId -> wind runs (newest first)
  const [directRuns, setDirectRuns] = useState(() => cachedRunsForProject(projectId));
  const [purlinRuns, setPurlinRuns] = useState([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runsError, setRunsError] = useState("");
  const [busy, setBusy] = useState(null);
  const rows = processes.filter(isCalcDoc);

  const loadRuns = useCallback(async () => {
    setRunsLoading(true);
    setRunsError("");
    try {
      const apiRuns = await listWindApiRuns({ projectId });
      const byId = new Map(apiRuns.map((r) => [r.run_id, { ...r, localOnly: false }]));
      listDirectRuns().filter((r) => !r.inputs?.project_id || String(r.inputs.project_id) === String(projectId)).forEach((r) => {
        if (!byId.has(r.run_id)) byId.set(r.run_id, { ...r, localOnly: true });
        else {
          const remote = byId.get(r.run_id);
          byId.set(r.run_id, {
            ...r,
            ...remote,
            status: remote.status === "unknown" ? r.status : remote.status,
            inputs: Object.keys(remote.inputs || {}).length ? remote.inputs : r.inputs,
            location: remote.location || r.location,
            localOnly: false,
          });
        }
      });
      const sortedRuns = [...byId.values()].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      setDirectRuns(sortedRuns);
      try { sessionStorage.setItem(windRunsCacheKey(projectId), JSON.stringify(sortedRuns.filter((r) => !r.localOnly))); } catch { /* session storage unavailable */ }
    } catch (e) {
      setRunsError(e.message || "Could not load calculation runs.");
    } finally {
      setRunsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  useShellRefresh(async () => {
    if (kind === "wind") {
      reload(); // QRF prefill data can refresh in the background.
      await loadRuns();
    } else {
      await reload();
      await loadRuns();
    }
  }, runsLoading || (kind !== "wind" && loading));

  if (kind === "wind") {
    return <DirectWind
      projectId={projectId}
      rows={rows}
      runs={directRuns}
      setRuns={setDirectRuns}
      reloadRuns={loadRuns}
      loading={runsLoading}
      error={directRuns.length ? "" : runsError}
    />;
  }

  const prerequisite = (p) =>
    kind === "wind" ? windPrerequisite(p) : purlinPrerequisite(p, wind[p.process_id] || []);

  const start = async (p) => {
    setBusy(p.process_id);
    try {
      if (kind === "wind") {
        const id = await startWindRun({ projectId, processId: p.process_id, userId });
        toast.success("Wind load calculation started.");
        navigate(cfg.open(projectId, id));
      } else {
        const id = await startPurlinRun({ projectId, processId: p.process_id });
        toast.success("Purlin & girt design completed.");
        navigate(cfg.open(projectId, id));
      }
    } catch (e) {
      toast.error(e.message || "The calculation could not be started.");
      reload();
    } finally {
      setBusy(null);
    }
  };

  const runsFor = (p) =>
    sortRuns(
      kind === "wind"
        ? wind[p.process_id] || []
        : purlinRuns.filter((r) => r.process_id === p.process_id)
    ).map((r) => ({
      id: kind === "wind" ? runId(r) : r.design_run_id,
      status: r.status,
      at: r.created_at,
      built: inferRunRevision(r, p.revisions),
      stale: isRunStale(r, p.approvedVersion),
    }));

  return (
    <>
      <LoadState
        loading={loading}
        error={error || runsError}
        onRetry={error ? reload : loadRuns}
        empty={rows.length === 0}
        emptyText="No QRF documents yet. Upload and extract a document, then approve it to enable calculations."
      >
        <div className="eng-section-head">
          <h2>QRF documents</h2>
          <span className="pf-count">{rows.length}</span>
        </div>
        <div className="eng-list">
          {rows.map((p) => {
            const readiness = calcReadiness(p);
            const pre = prerequisite(p);
            const runs = runsFor(p);
            const blocked = !pre.ok;
            const tone = blocked ? "warn" : p.status === "approved" ? "ok" : p.status === "failed" ? "bad" : "warn";
            return (
              <div key={p.process_id} className="eng-row" data-tone={tone}>
                <div className="eng-row-main">
                  <div style={{ minWidth: 0 }}>
                    <div className="eng-row-title">
                      {String(p.process_type).toUpperCase()} · latest v{p.version ?? 1}
                      <span className="eng-row-id">{p.process_id?.slice(0, 8)}…</span>
                      {readiness.state === "awaiting_approval" && (
                        <span style={{ fontWeight: 400, color: "var(--text-3)", fontSize: 12 }}>
                          (approved: v{readiness.revision})
                        </span>
                      )}
                    </div>
                    <div className="eng-row-meta">{fmtDate(p.created_at)}</div>
                    {blocked && !runsLoading && (
                      <div className="eng-row-note is-warn">
                        <AlertTriangle size={14} />
                        <span>{pre.reason}</span>
                      </div>
                    )}
                  </div>
                  <StatusChip status={p.status} />
                  <div className="eng-row-actions">
                    <button
                      className="dx-btn dx-btn-primary dx-btn-sm"
                      disabled={busy === p.process_id || blocked || runsLoading}
                      title={blocked ? pre.reason : undefined}
                      onClick={() => start(p)}
                    >
                      {busy === p.process_id ? <Loader2 size={14} className="tw-animate-spin" /> : <Play size={14} />}
                      {runs.length ? "Run again" : cfg.startLabel}
                    </button>
                  </div>
                </div>

                {runs.length > 0 && (
                  <div className="eng-subruns">
                    {runs.map((r) => (
                      <button key={r.id} className="eng-subrun" onClick={() => navigate(cfg.open(projectId, r.id))}>
                        <span><ExternalLink size={14} /> {fmtDate(r.at)}</span>
                        <span>
                          {r.built && (
                            <span className="dx-chip" title="Inferred from the approval time of each revision">
                              built on v{r.built.version}
                            </span>
                          )}
                          {r.stale && <span className="dx-chip dx-chip-warn" title="A newer revision was approved after this run">outdated</span>}
                          <StatusChip status={r.status} />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </LoadState>
      {kind === "wind" && <DirectWind projectId={projectId} rows={rows} runs={directRuns} setRuns={setDirectRuns} reloadRuns={loadRuns} />}
    </>
  );
}

export default function RunsHub({ kind }) {
  const cfg = KINDS[kind];
  return (
    <EngineeringShell title={cfg.title} icon={cfg.icon} description={cfg.description}>
      {(projectId) => <RunsList key={projectId} kind={kind} projectId={projectId} />}
    </EngineeringShell>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { toast } from "react-toastify";
import { Wind, Grid3x3, Loader2, Play, ExternalLink, AlertTriangle, SlidersHorizontal, Trash2, Eye, FileText } from "lucide-react";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
import { useShellRefresh, useShellAction } from "./ShellRefresh";
import WindInputModal from "../../Components/projects/WindInputModal";
import { deleteWindRun, listDirectRuns, listWindApiRuns, removeCachedWindResult, removeDirectRun, prefillFromQrf } from "../../Services/windApi";
import { LoadState, StatusChip, fmtDate, displayText } from "./Bits";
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
  const [deletingRun, setDeletingRun] = useState(null);
  const [selectedQrfId, setSelectedQrfId] = useState("");
  const approvedQrfs = rows.filter((row) => String(row.process_type).toLowerCase() === "qrf" && row.status === "approved" && row.approvedVersion);
  const selectedQrf = approvedQrfs.find((row) => row.process_id === selectedQrfId) || approvedQrfs[0] || null;
  const selectedQrfData = selectedQrf?.approvedVersion?.process_json;
  const prefill = useMemo(() => prefillFromQrf(selectedQrfData), [selectedQrfData]);

  const openNew = () => { setResume(null); setOpen(true); };
  const openForQrf = (qrf) => { setSelectedQrfId(qrf.process_id); setResume(null); setOpen(true); };
  const removeRun = async (run) => {
    if (run.localOnly) {
      removeDirectRun(run.run_id);
      removeCachedWindResult(run.run_id);
      setRuns((prev) => prev.filter((item) => item.run_id !== run.run_id));
      return;
    }
    if (!window.confirm("Delete this wind calculation and its saved results? This cannot be undone.")) return;
    setDeletingRun(run.run_id);
    try {
      await deleteWindRun(run.run_id);
      removeDirectRun(run.run_id);
      removeCachedWindResult(run.run_id);
      setRuns((prev) => prev.filter((item) => item.run_id !== run.run_id));
      toast.success("Wind calculation deleted.");
      await reloadRuns();
    } catch (err) {
      toast.error(err?.message || "Could not delete the wind calculation.");
    } finally {
      setDeletingRun(null);
    }
  };
  useShellAction({ label: "Wind inputs", icon: SlidersHorizontal, onClick: openNew });

  return (
    <>
      <section className="wr-section" aria-label="Approved QRFs for wind calculation">
        <div className="wr-head">
          <h2><FileText size={15} /> Approved QRFs</h2>
          <span className="pf-count">{approvedQrfs.length}</span>
        </div>
        {approvedQrfs.length === 0 ? (
          <p className="eng-row-note">Approve a QRF for this project to use its values in wind calculations.</p>
        ) : approvedQrfs.map((qrf) => {
          const json = qrf.approvedVersion.process_json || {};
          const client = displayText(json["client.client_name"] || json.category_2_client_project_info?.client?.client_name || json.category_2_client_project_info?.client_name);
          const building = displayText(json["building.building_name"] || json.category_3_building_identification?.building?.building_name || json.category_3_building_identification?.building_name);
          return (
            <div className="wr-row" key={qrf.process_id}>
              <span className="wr-ico"><FileText size={16} /></span>
              <div className="wr-main">
                <b title={client || building || qrf.process_id}>{client || building || "Approved QRF"}</b>
                <small>{building && client ? `${building} · ` : ""}Approved v{qrf.approvedVersion.version ?? qrf.version ?? 1} · {qrf.process_id}</small>
              </div>
              <span className="dx-chip dx-chip-ok">approved</span>
              <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" onClick={() => openForQrf(qrf)}>
                <Play size={14} /> Calculate from this QRF
              </button>
            </div>
          );
        })}
      </section>
      <LoadState loading={false} error={error} onRetry={reloadRuns} empty={runs.length === 0} emptyText={loading ? "Loading wind calculations…" : "No wind calculations for this project yet. Start a wind calculation to see it here."}>
      <section className="wr-section" aria-label="Wind calculations">
        <div className="wr-head">
          <h2><SlidersHorizontal size={15} /> Wind calculation runs</h2>
        </div>
        {runs.map((r) => (
          <div key={r.run_id} className="wr-row">
            <span className="wr-ico"><Wind size={16} /></span>
            <div className="wr-main">
              <b title={displayText(r.location)}>{displayText(r.location, "Direct wind calculation")}</b>
              <small>{fmtDate(r.created_at)} · {r.run_id}</small>
            </div>
            <span className={`dx-chip ${RUN_TONE[r.status] || ""}`}>{r.status || "unknown"}</span>
            <button
              type="button" className="dx-btn dx-btn-ghost dx-btn-sm"
              onClick={() => (r.status === "completed" ? navigate(`/wind-screen/results/${r.run_id}`) : (setResume(r), setOpen(true)))}
            >
              <Eye size={14} /> {r.status === "completed" ? "View results" : "Open"}
            </button>
            <button type="button" className="wr-del" title={r.localOnly ? "Remove local history entry" : "Delete wind calculation"} aria-label={r.localOnly ? "Remove from this list" : "Delete wind calculation"} disabled={deletingRun === r.run_id} onClick={() => removeRun(r)}><Trash2 size={15} /></button>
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

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { toast } from "react-toastify";
import { Wind, Grid3x3, Loader2, Play, ExternalLink, RefreshCw, AlertTriangle } from "lucide-react";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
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
    description: "Wind-load calculations built from approved QRF data.",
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

function RunsList({ kind, projectId }) {
  const cfg = KINDS[kind];
  const navigate = useNavigate();
  const userId = useRecoilValue(userIdState);
  const { processes, loading, error, reload } = useProcesses(projectId);
  const [wind, setWind] = useState({}); // processId -> wind runs (newest first)
  const [purlinRuns, setPurlinRuns] = useState([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runsError, setRunsError] = useState("");
  const [busy, setBusy] = useState(null);

  const rows = processes.filter(isCalcDoc);

  const loadRuns = useCallback(async () => {
    if (rows.length === 0) return;
    setRunsLoading(true);
    setRunsError("");
    try {
      const windResults = await Promise.all(
        rows.map(async (p) => [p.process_id, await listWindRuns(p.process_id)])
      );
      setWind(Object.fromEntries(windResults));
      if (kind === "purlin") setPurlinRuns(await listPurlinRuns(projectId));
    } catch (e) {
      setRunsError(e.message || "Could not load calculation runs.");
    } finally {
      setRunsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, projectId, processes]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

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
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={reload} disabled={loading || runsLoading}>
          <RefreshCw size={14} className={loading || runsLoading ? "tw-animate-spin" : ""} /> Refresh
        </button>
      </div>
      <LoadState
        loading={loading}
        error={error || runsError}
        onRetry={error ? reload : loadRuns}
        empty={rows.length === 0}
        emptyText="No QRF documents yet. Upload and extract a document, then approve it to enable calculations."
      >
        <div style={{ display: "grid", gap: 12 }}>
          {rows.map((p) => {
            const readiness = calcReadiness(p);
            const pre = prerequisite(p);
            const runs = runsFor(p);
            const blocked = !pre.ok;
            return (
              <div key={p.process_id} className="dx-card" style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 700, color: "var(--text)" }}>
                      {String(p.process_type).toUpperCase()} · latest revision v{p.version ?? 1}
                      {readiness.state === "awaiting_approval" && (
                        <span style={{ fontWeight: 400, color: "var(--text-3)", marginLeft: 8, fontSize: 12 }}>
                          (approved: v{readiness.revision})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-3)" }}>
                      {p.process_id?.slice(0, 8)}… · {fmtDate(p.created_at)}
                    </div>
                  </div>
                  <StatusChip status={p.status} />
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

                {blocked && !runsLoading && (
                  <div style={{ display: "flex", gap: 8, fontSize: 12.5, color: "var(--warn)", marginTop: 10 }}>
                    <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{pre.reason}</span>
                  </div>
                )}

                {runs.length > 0 && (
                  <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
                    {runs.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => navigate(cfg.open(projectId, r.id))}
                        className="dx-btn dx-btn-ghost"
                        style={{ justifyContent: "space-between", width: "100%", gap: 10, flexWrap: "wrap" }}
                      >
                        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <ExternalLink size={14} /> {fmtDate(r.at)}
                        </span>
                        <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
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
    </>
  );
}

export default function RunsHub({ kind }) {
  const cfg = KINDS[kind];
  return (
    <EngineeringShell title={cfg.title} icon={cfg.icon} description={cfg.description}>
      {(projectId) => <RunsList kind={kind} projectId={projectId} />}
    </EngineeringShell>
  );
}
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { toast } from "react-toastify";
import { Wind, Grid3x3, Loader2, Play, ExternalLink, RefreshCw } from "lucide-react";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
import { LoadState, StatusChip, fmtDate } from "./Bits";
import { userIdState } from "../../State/User";
import {
  isCalculable, listWindRuns, listPurlinRuns, startWindRun, startPurlinRun, runId,
  isRunActive, latestCompletedRun, revisionRelation, runRevision,
} from "../../Services/workflowApi";
import useProcessLive from "../../hooks/useProcessLive";

const REVISION_BADGE = {
  current: { text: "Current QRF revision", cls: "dx-chip-ok" },
  older: { text: "Older QRF revision", cls: "dx-chip-warn" },
  unrecorded: { text: "QRF revision not recorded", cls: "" },
};

const KINDS = {
  wind: {
    title: "Wind Screen",
    icon: Wind,
    description: "Wind-load calculations derived from approved QRF data.",
    open: (projectId, id) => `/projects/${projectId}/wind-load/${id}`,
    startLabel: "Run wind calculation",
  },
  purlin: {
    title: "Purlin & Girt Calculations",
    icon: Grid3x3,
    description: "Purlin and girt design built on an approved QRF and its wind-load run.",
    open: (projectId, id) => `/projects/${projectId}/purlin-girt/${id}`,
    startLabel: "Run purlin & girt design",
  },
};

function RunsList({ kind, projectId }) {
  const cfg = KINDS[kind];
  const navigate = useNavigate();
  const userId = useRecoilValue(userIdState);
  const { processes, loading, error, reload } = useProcesses(projectId);
  const [wind, setWind] = useState({}); // processId -> wind runs
  const [purlinRuns, setPurlinRuns] = useState([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [runsError, setRunsError] = useState("");
  const [busy, setBusy] = useState(null);

  const rows = processes.filter(isCalculable);

  const loadRuns = useCallback(async (quiet = false) => {
    if (rows.length === 0) return;
    if (!quiet) setRunsLoading(true);
    setRunsError("");
    try {
      const windResults = await Promise.all(
        rows.map(async (p) => [p.process_id, await listWindRuns(p.process_id)])
      );
      setWind(Object.fromEntries(windResults));
      if (kind === "purlin") setPurlinRuns(await listPurlinRuns(projectId));
    } catch (e) {
      if (!quiet) setRunsError(e.message || "Could not load calculation runs.");
    } finally {
      if (!quiet) setRunsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, projectId, processes]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  // While any run is pending/running, keep its status current (single-flight polling that
  // stops by itself once every run is finished).
  const anyRunActive =
    Object.values(wind).some((rs) => rs.some(isRunActive)) || purlinRuns.some(isRunActive);
  useProcessLive(projectId, () => loadRuns(true), { active: anyRunActive, intervalMs: 6000 });

  const start = async (p) => {
    if (busy) return; // no duplicate submissions
    const windRuns = wind[p.process_id] || [];
    const purlinFor = purlinRuns.filter((r) => r.process_id === p.process_id);
    if (kind === "wind" && windRuns.some(isRunActive)) {
      toast.info("A wind-load calculation for this QRF is still running.");
      return;
    }
    if (kind === "purlin" && purlinFor.some(isRunActive)) {
      toast.info("A purlin & girt design for this QRF is still running.");
      return;
    }
    const baseWind = latestCompletedRun(windRuns);
    if (kind === "purlin" && !baseWind) {
      toast.error("Run a wind-load calculation that completes successfully before the purlin & girt design.");
      return;
    }
    const target = `${String(p.process_type).toUpperCase()} v${p.version ?? 1} (process ${p.process_id?.slice(0, 8)}…)`;
    const extra = kind === "purlin" ? ` It will use wind run ${runId(baseWind)?.slice(0, 8)}… from ${fmtDate(baseWind.created_at)}.` : "";
    if (!window.confirm(`Run on approved ${target}?${extra}`)) return;

    setBusy(p.process_id);
    try {
      if (kind === "wind") {
        const id = await startWindRun({ projectId, processId: p.process_id, userId });
        toast.success("Wind load calculation started.");
        navigate(cfg.open(projectId, id));
      } else {
        const id = await startPurlinRun({ projectId, processId: p.process_id, windRunId: runId(baseWind) });
        toast.success("Purlin & girt design started.");
        navigate(cfg.open(projectId, id));
      }
    } catch (e) {
      toast.error(e.message || "The calculation could not be started.");
    } finally {
      setBusy(null);
      loadRuns(true);
    }
  };

  const runsFor = (p) =>
    kind === "wind"
      ? (wind[p.process_id] || []).map((r) => ({ id: runId(r), status: r.status, at: r.created_at, rev: revisionRelation(r, p), revNo: runRevision(r) }))
      : purlinRuns
          .filter((r) => r.process_id === p.process_id)
          .map((r) => ({ id: r.design_run_id, status: r.status, at: r.created_at, rev: revisionRelation(r, p), revNo: runRevision(r) }));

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
        emptyText="No approved QRF yet. Approve an extracted QRF first, then calculations become available."
      >
        <div style={{ display: "grid", gap: 12 }}>
          {rows.map((p) => {
            const runs = runsFor(p);
            const windRuns = wind[p.process_id] || [];
            const hasCompletedWind = !!latestCompletedRun(windRuns);
            const needsWind = kind === "purlin" && !hasCompletedWind;
            const windBlocker = windRuns.some(isRunActive)
              ? "The wind-load calculation for this QRF is still running."
              : windRuns.length
                ? `The latest wind-load run did not complete (status: ${windRuns[0].status}). Re-run it first.`
                : "Run the wind-load calculation for this QRF before the purlin & girt design.";
            const activeHere = runs.some((r) => isRunActive(r));
            return (
              <div key={p.process_id} className="dx-card" style={{ padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 700, color: "var(--text)" }}>
                      Approved {String(p.process_type).toUpperCase()} · v{p.version ?? 1}
                      <span style={{ fontWeight: 400, color: "var(--text-3)", marginLeft: 8, fontSize: 12 }}>
                        {p.process_id?.slice(0, 8)}…
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-3)" }}>{fmtDate(p.created_at)}</div>
                  </div>
                  <button
                    className="dx-btn dx-btn-primary dx-btn-sm"
                    disabled={!!busy || needsWind || runsLoading || (kind === "wind" && activeHere) || (kind === "purlin" && activeHere)}
                    title={needsWind ? windBlocker : activeHere ? "A run is still in progress" : undefined}
                    onClick={() => start(p)}
                  >
                    {busy === p.process_id ? <Loader2 size={14} className="tw-animate-spin" /> : <Play size={14} />}
                    {runs.length ? "Run again" : cfg.startLabel}
                  </button>
                </div>
                {needsWind && !runsLoading && (
                  <div style={{ fontSize: 12, color: "var(--warn)", marginTop: 8 }}>
                    {windBlocker}
                  </div>
                )}
                {runs.length > 0 && (
                  <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
                    {runs.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => navigate(cfg.open(projectId, r.id))}
                        className="dx-btn dx-btn-ghost"
                        style={{ justifyContent: "space-between", width: "100%" }}
                      >
                        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <ExternalLink size={14} /> {fmtDate(r.at)}
                          <span className={`dx-chip ${REVISION_BADGE[r.rev].cls}`} title={r.revNo != null ? `Calculated from QRF revision ${r.revNo}` : "The backend did not return which QRF revision this run used."}>
                            {REVISION_BADGE[r.rev].text}{r.revNo != null ? ` (v${r.revNo})` : ""}
                          </span>
                        </span>
                        <StatusChip status={r.status} />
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

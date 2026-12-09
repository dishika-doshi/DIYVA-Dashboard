import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardCheck, Eye, Box, ListChecks } from "lucide-react";
import SummaryDrawer from "../../Components/Shared/SummaryDrawer";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
import { useShellRefresh } from "./ShellRefresh";
import { LoadState, StatusChip, fmtDate } from "./Bits";

const isQrf = (p) => ["qrf", "boq"].includes(String(p?.process_type || "").toLowerCase());

function QrfList({ projectId }) {
  const navigate = useNavigate();
  const { processes, loading, error, reload } = useProcesses(projectId);
  const rows = processes.filter(isQrf);
  const [summaryOf, setSummaryOf] = useState(null);
  useShellRefresh(reload, loading);

  return (
    <>
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        empty={rows.length === 0}
        emptyText="No extracted QRF documents yet. Upload and process a document in Extraction first."
      >
        <div className="eng-section-head">
          <h2>QRF documents</h2>
          <span className="pf-count">{rows.length}</span>
        </div>
        <div className="eng-list">
          {rows.map((p) => {
            const pending = p.status === "pending_verification";
            const approved = p.status === "approved";
            const approvedRev = p.approvedVersion;
            const tone = approved ? "ok" : p.status === "failed" ? "bad" : "warn";
            return (
              <div key={p.process_id} className="eng-row" data-tone={tone}>
                <div className="eng-row-main">
                  <div style={{ minWidth: 0 }}>
                    <div className="eng-row-title">
                      {String(p.process_type).toUpperCase()} v{p.version ?? 1}
                      <span className="eng-row-id">{p.process_id?.slice(0, 8)}…</span>
                    </div>
                    <div className="eng-row-meta">
                      {p.metadata?.file_count ? `${p.metadata.file_count} file(s) · ` : ""}
                      {fmtDate(p.created_at)}
                    </div>
                    <div className={`eng-row-note ${approvedRev ? "" : "is-warn"}`}>
                      {approvedRev
                        ? `Calculations use approved revision v${approvedRev.version}${approvedRev.approved_at ? ` (approved ${fmtDate(approvedRev.approved_at)})` : ""}`
                        : "Not approved yet. Calculations are unavailable until a revision is approved."}
                      {approvedRev && !approved && ` · v${p.version} awaits approval`}
                    </div>
                  </div>
                  <StatusChip status={p.status} />
                  <div className="eng-row-actions">
                    {p.status !== "failed" && (
                      <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => setSummaryOf(p)}>
                        <ListChecks size={14} /> Summary
                      </button>
                    )}
                    {(pending || approved) && (
                      <button
                        className={`dx-btn dx-btn-sm ${pending ? "dx-btn-primary" : "dx-btn-ghost"}`}
                        onClick={() => navigate(`/projects/${projectId}/qrf/${p.process_id}`)}
                      >
                        <Eye size={14} /> {pending ? "Review & approve" : "View data"}
                      </button>
                    )}
                    {approvedRev && (
                      <button
                        className="dx-btn dx-btn-ghost dx-btn-sm"
                        disabled
                        aria-disabled="true"
                        title="3D frame view is coming soon"
                      >
                        <Box size={14} /> 3D frame <span className="nav-soon">SOON</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </LoadState>
      <SummaryDrawer
        process={summaryOf}
        onClose={() => setSummaryOf(null)}
        onOpenReview={() => {
          const id = summaryOf?.process_id;
          setSummaryOf(null);
          if (id) navigate(`/projects/${projectId}/qrf/${id}`);
        }}
      />
    </>
  );
}

// /qrf — extracted QRF documents of the active project, with human verification
// and approval handled in the shared extraction screen.
export default function QrfHub() {
  return (
    <EngineeringShell
      title="QRF Frontend"
      icon={ClipboardCheck}
      description="Review the extracted values, verify them, and approve. Approved QRFs feed every engineering calculation."
    >
      {(projectId) => <QrfList projectId={projectId} />}
    </EngineeringShell>
  );
}
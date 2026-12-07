import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardCheck, Eye, Box, RefreshCw, ListChecks } from "lucide-react";
import SummaryDrawer from "../../Components/Shared/SummaryDrawer";
import EngineeringShell from "./EngineeringShell";
import { useProcesses } from "./useProcesses";
import { LoadState, StatusChip, fmtDate } from "./Bits";

const isQrf = (p) => ["qrf", "boq"].includes(String(p?.process_type || "").toLowerCase());

function QrfList({ projectId }) {
  const navigate = useNavigate();
  const { processes, loading, error, reload } = useProcesses(projectId);
  const rows = processes.filter(isQrf);
  const [summaryOf, setSummaryOf] = useState(null);

  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={reload} disabled={loading}>
          <RefreshCw size={14} className={loading ? "tw-animate-spin" : ""} /> Refresh
        </button>
      </div>
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        empty={rows.length === 0}
        emptyText="No extracted QRF documents yet. Upload and process a document in Extraction first."
      >
        <div style={{ display: "grid", gap: 10 }}>
          {rows.map((p) => {
            const pending = p.status === "pending_verification";
            const approved = p.status === "approved";
            const approvedRev = p.approvedVersion;
            return (
              <div key={p.process_id} className="dx-card" style={{ padding: "14px 16px", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ fontWeight: 700, color: "var(--text)" }}>
                    {String(p.process_type).toUpperCase()} · v{p.version ?? 1}
                    <span style={{ fontWeight: 400, color: "var(--text-3)", marginLeft: 8, fontSize: 12 }}>
                      {p.process_id?.slice(0, 8)}…
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                    {p.metadata?.file_count ? `${p.metadata.file_count} file(s) · ` : ""}
                    {fmtDate(p.created_at)}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2, color: approvedRev ? "var(--text-2)" : "var(--warn)" }}>
                    {approvedRev
                      ? `Calculations use approved revision v${approvedRev.version}${approvedRev.approved_at ? ` (approved ${fmtDate(approvedRev.approved_at)})` : ""}`
                      : "Not approved yet. Calculations are unavailable until a revision is approved."}
                    {approvedRev && !approved && ` · v${p.version} awaits approval`}
                  </div>
                </div>
                <StatusChip status={p.status} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {p.status !== "failed" && (
                    <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => setSummaryOf(p)}>
                      <ListChecks size={14} /> Summary
                    </button>
                  )}
                  {(pending || approved) && (
                    <button
                      className={`dx-btn dx-btn-sm ${pending ? "dx-btn-primary" : "dx-btn-ghost"}`}
                      onClick={() => navigate(`/projects/${projectId}/extraction?review=${p.process_id}`)}
                    >
                      <Eye size={14} /> {pending ? "Review & approve" : "View data"}
                    </button>
                  )}
                  {approvedRev && (
                    <button
                      className="dx-btn dx-btn-ghost dx-btn-sm"
                      title={`Uses approved revision v${approvedRev.version}`}
                      onClick={() => navigate(`/projects/${projectId}/qrf-3d?process=${p.process_id}`, { state: { processData: approvedRev } })}
                    >
                      <Box size={14} /> 3D frame
                    </button>
                  )}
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
          if (id) navigate(`/projects/${projectId}/extraction?review=${id}`);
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
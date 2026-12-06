import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, Info, MinusCircle } from "lucide-react";
import { useProcesses } from "./useProcesses";
import { LoadState, StatusChip, fmtDate } from "./Bits";
import { buildSummary } from "../../Utils/qrfSummary";

// /projects/:projectId/extraction/:processId/summary
// READ-ONLY. Every value comes from the processed-document response (process_json);
// all editing happens in the verification screen.

const Stat = ({ label, value, tone }) => (
  <div className="dx-card" style={{ padding: "12px 16px", minWidth: 140, flex: "1 1 140px" }}>
    <div style={{ fontSize: 11.5, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".06em", fontWeight: 700 }}>{label}</div>
    <div style={{ fontSize: 24, fontWeight: 800, color: tone || "var(--text)" }}>{value}</div>
  </div>
);

const show = (v) => (Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v));

function CategoryBlock({ cat, defaultOpen }) {
  return (
    <details open={defaultOpen} style={{ borderTop: "1px solid var(--line)", padding: "10px 0" }}>
      <summary style={{ cursor: "pointer", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontWeight: 700, color: "var(--text)" }}>
        <span>{cat.label}</span>
        <span className="dx-chip dx-chip-ok">{cat.extracted} extracted</span>
        {cat.missing > 0 && <span className="dx-chip dx-chip-warn">{cat.missing} blank / NA</span>}
        {cat.attention.length > 0 && <span className="dx-chip dx-chip-bad">{cat.attention.length} need attention</span>}
      </summary>
      {cat.fields.length === 0 ? (
        <div style={{ color: "var(--text-3)", fontSize: 13, padding: "8px 0" }}>No fields were returned for this category.</div>
      ) : (
        <div style={{ overflowX: "auto", marginTop: 8 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <tbody>
              {cat.fields.map((f) => (
                <tr key={f.key} style={{ borderTop: "1px solid var(--line)" }}>
                  <td style={{ padding: "6px 10px 6px 0", color: "var(--text-2)", width: "45%", verticalAlign: "top" }}>{f.label}</td>
                  <td style={{ padding: "6px 0", color: f.missing ? "var(--text-3)" : "var(--text)", overflowWrap: "anywhere" }}>
                    {f.missing ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {f.attention ? <AlertTriangle size={13} color="var(--bad)" /> : <MinusCircle size={13} />}
                        {f.raw === null || f.raw === undefined ? "Not found" : "Blank / NA"}
                        {f.attention && <b style={{ color: "var(--bad)" }}>· required for approval</b>}
                      </span>
                    ) : (
                      show(f.value)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

export default function ExtractionSummaryPage() {
  const { projectId, processId } = useParams();
  const navigate = useNavigate();
  const { processes, loading, error, reload } = useProcesses(projectId);
  const proc = processes.find((p) => p.process_id === processId);
  const summary = useMemo(() => (proc?.process_json ? buildSummary(proc.process_json) : null), [proc]);

  const back = `/projects/${projectId}/extraction`;
  const ready = proc && ["pending_verification", "approved"].includes(proc.status);
  const isQrf = String(proc?.process_type || "").toLowerCase() === "qrf";

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => navigate(back)}>
          <ArrowLeft size={14} /> Extraction
        </button>
        <ClipboardList size={20} color="var(--brand)" />
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "var(--text)" }}>Extraction summary</h1>
        <span className="dx-chip">Read-only</span>
      </div>

      <LoadState
        loading={loading && !proc}
        error={error}
        onRetry={reload}
        empty={!proc}
        emptyText="This extraction record was not found for this project."
      >
        {proc && (
          <>
            <div className="dx-card" style={{ padding: "14px 18px", marginBottom: 14, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800, color: "var(--text)" }}>
                  {String(proc.process_type).toUpperCase()} · version {proc.version ?? 1}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                  Process {proc.process_id} · {proc.metadata?.file_count ? `${proc.metadata.file_count} file(s) · ` : ""}
                  created {fmtDate(proc.created_at)}
                </div>
              </div>
              <StatusChip status={proc.status} />
            </div>

            {!summary && (
              <div className="dx-card" style={{ padding: 28, textAlign: "center", color: "var(--text-2)" }}>
                <Info size={28} style={{ margin: "0 auto 8px" }} />
                {proc.status === "processing"
                  ? "Extraction is still running. This page updates automatically when it finishes."
                  : proc.status === "failed" || proc.status === "error"
                    ? "Extraction failed, so there is no data to summarise."
                    : "No extracted data is available for this record yet."}
              </div>
            )}

            {summary && summary.format !== "categorized" && (
              <div className="dx-card" style={{ padding: 28, textAlign: "center", color: "var(--text-2)" }}>
                <Info size={28} style={{ margin: "0 auto 8px" }} />
                {isQrf
                  ? "This record is not in the categorised QRF format, so a structured summary can't be built. Open it in QRF verification to see the data."
                  : "A structured summary is available for QRF documents."}
              </div>
            )}

            {summary && summary.format === "categorized" && (
              <>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                  <Stat label="Fields returned" value={summary.totals.fields} />
                  <Stat label="Extracted" value={summary.totals.extracted} tone="var(--ok)" />
                  <Stat label="Blank / NA / not found" value={summary.totals.missing} tone={summary.totals.missing ? "var(--warn)" : undefined} />
                  <Stat label="Need attention" value={summary.totals.attention} tone={summary.totals.attention ? "var(--bad)" : undefined} />
                </div>

                <div className="dx-card" style={{ padding: "14px 18px", marginBottom: 14 }}>
                  <div style={{ fontWeight: 800, color: "var(--text)", marginBottom: 6, display: "flex", gap: 8, alignItems: "center" }}>
                    {summary.totals.attention ? <AlertTriangle size={16} color="var(--bad)" /> : <CheckCircle2 size={16} color="var(--ok)" />}
                    Extraction issues
                  </div>
                  {summary.totals.attention === 0 ? (
                    <div style={{ fontSize: 13, color: "var(--text-2)" }}>
                      No required field (Client &amp; project info, and the area fields under Dimensions &amp; geometry) is blank or NA.
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, color: "var(--text-2)", marginBottom: 6 }}>
                        These required fields are blank or NA and must be completed during verification before the QRF can be approved:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text)" }}>
                        {summary.attention.slice(0, 15).map((f) => <li key={f.key}>{f.label}</li>)}
                      </ul>
                      {summary.attention.length > 15 && (
                        <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>…and {summary.attention.length - 15} more.</div>
                      )}
                    </>
                  )}
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 8 }}>
                    This summary only reports blank or NA values. Conflicting values, confidence scores and source-page links
                    are not shown because the extraction response does not supply them.
                  </div>
                </div>

                {summary.sections.map((s, i) => (
                  <div key={s.id} className="dx-card" style={{ padding: "14px 18px", marginBottom: 12 }}>
                    <h2 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 800, color: "var(--text)" }}>{s.title}</h2>
                    {s.categories.map((c) => <CategoryBlock key={c.key} cat={c} defaultOpen={i < 3} />)}
                  </div>
                ))}
              </>
            )}

            <div className="dx-card" style={{ padding: "14px 18px", marginTop: 14, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
              <div style={{ fontSize: 13, color: "var(--text-2)" }}>
                {ready
                  ? "Next: review every value, correct what is wrong, then approve."
                  : "Verification opens once extraction has finished."}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Link className="dx-btn dx-btn-ghost" to={back}>Back to documents</Link>
                <button
                  className="dx-btn dx-btn-primary"
                  disabled={!ready}
                  onClick={() => navigate(`/projects/${projectId}/extraction?review=${processId}`)}
                >
                  Proceed to QRF verification <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </LoadState>
    </div>
  );
}

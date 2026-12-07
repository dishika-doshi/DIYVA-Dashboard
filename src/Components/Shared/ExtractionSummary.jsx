import { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, ClipboardCheck, FileText, Loader2 } from "lucide-react";
import { summarizeProcess, isBlank } from "../../Utils/qrfSummary";
import { StatusChip, fmtDate } from "../../Pages/Engineering/Bits";

const Stat = ({ label, value, tone }) => (
  <div className="dx-card" style={{ padding: "12px 14px", minWidth: 120, flex: 1 }}>
    <div style={{ fontSize: 11, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".04em" }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 800, color: tone || "var(--text)" }}>{value}</div>
  </div>
);

// Read-only view of what extraction produced. Verification and approval happen in the
// QRF screen (`onOpenReview`); this component never edits data.
export default function ExtractionSummary({ process, onOpenReview }) {
  const s = useMemo(() => summarizeProcess(process), [process]);
  const [open, setOpen] = useState({});
  const status = process?.status;

  if (status === "processing") {
    return (
      <div style={{ padding: 28, textAlign: "center", color: "var(--text-2)" }}>
        <Loader2 size={28} className="tw-animate-spin" style={{ margin: "0 auto 10px", display: "block", color: "var(--brand)" }} />
        Extraction is still running. This summary appears as soon as the data is ready.
      </div>
    );
  }
  if (!s.hasData) {
    return (
      <div style={{ padding: 28, textAlign: "center", color: "var(--text-2)" }}>
        <AlertTriangle size={28} style={{ margin: "0 auto 10px", display: "block", color: "var(--warn)" }} />
        {status === "failed" || status === "error"
          ? "Extraction failed for this document, so there is no data to summarise."
          : "No extracted data is available for this document yet."}
      </div>
    );
  }

  const { coverage } = s;
  const tone = coverage.percent >= 90 ? "var(--ok)" : coverage.percent >= 60 ? "var(--warn)" : "var(--bad)";

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <strong style={{ fontSize: 16, color: "var(--text)" }}>
          {s.facts.type} · revision {s.facts.revision}
        </strong>
        <StatusChip status={status} />
        {s.facts.isBot && <span className="dx-chip">auto-extracted</span>}
        <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-3)" }}>{s.facts.processId?.slice(0, 8)}…</span>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Stat label="Source files" value={s.counts.files ?? "—"} />
        <Stat label="Categories" value={coverage.categories.length} />
        <Stat label="Fields extracted" value={`${coverage.filled}/${coverage.total}`} />
        <Stat label="Completeness" value={`${coverage.percent}%`} tone={tone} />
        <Stat label="Needs attention" value={coverage.missing} tone={coverage.missing ? "var(--warn)" : "var(--ok)"} />
      </div>

      {s.keyValues.length > 0 && (
        <section>
          <h3 style={{ margin: "0 0 8px", fontSize: 14, color: "var(--text)" }}>Key values found</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 8 }}>
            {s.keyValues.map((k) => (
              <div key={k.name} className="dx-card" style={{ padding: "10px 12px" }}>
                <div style={{ fontSize: 11, color: "var(--text-3)" }}>{k.name}</div>
                <div style={{ fontSize: 13, color: "var(--text)", fontWeight: 600, wordBreak: "break-word" }}>{k.value}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 6 }}>
            Matched by field name from the extracted data; check the full values in QRF verification.
          </div>
        </section>
      )}

      {s.files.length > 0 && (
        <section>
          <h3 style={{ margin: "0 0 8px", fontSize: 14, color: "var(--text)" }}>Source documents</h3>
          <div style={{ display: "grid", gap: 4 }}>
            {s.files.map((f) => (
              <div key={f.name} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "var(--text-2)" }}>
                <FileText size={14} /> <span style={{ wordBreak: "break-all" }}>{f.name}</span>
                {f.isQrf && <span className="dx-chip">QRF</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 style={{ margin: "0 0 8px", fontSize: 14, color: "var(--text)" }}>Extracted data by category</h3>
        <div style={{ display: "grid", gap: 8 }}>
          {coverage.categories.map((c) => {
            const isOpen = !!open[c.name];
            return (
              <div key={c.name} className="dx-card" style={{ padding: 0, overflow: "hidden" }}>
                <button
                  onClick={() => setOpen((o) => ({ ...o, [c.name]: !o[c.name] }))}
                  aria-expanded={isOpen}
                  style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 12px", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                >
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  <span style={{ flex: 1, fontWeight: 600, color: "var(--text)", fontSize: 13 }}>{c.name}</span>
                  <span style={{ fontSize: 12, color: c.missing.length ? "var(--warn)" : "var(--text-3)" }}>
                    {c.filled}/{c.total}{c.missing.length ? ` · ${c.missing.length} missing` : ""}
                  </span>
                  <span style={{ width: 70, height: 6, borderRadius: 4, background: "var(--line)", overflow: "hidden" }}>
                    <span style={{ display: "block", height: "100%", width: `${c.percent}%`, background: c.percent === 100 ? "var(--ok)" : "var(--brand)" }} />
                  </span>
                </button>
                {isOpen && (
                  <div style={{ borderTop: "1px solid var(--line)", maxHeight: 320, overflowY: "auto" }}>
                    {c.entries.map((e) => (
                      <div key={e.path} style={{ display: "flex", gap: 12, padding: "7px 12px", fontSize: 12.5, borderBottom: "1px solid var(--line)" }}>
                        <span style={{ flex: "0 0 38%", color: "var(--text-3)" }}>{e.label}</span>
                        <span style={{ flex: 1, color: isBlank(e.value) ? "var(--warn)" : "var(--text)", wordBreak: "break-word" }}>
                          {isBlank(e.value) ? "— not extracted —" : String(e.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {(s.edited > 0 || s.comments > 0) && (
        <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>
          {s.edited > 0 && <>{s.edited} value(s) changed during verification. </>}
          {s.comments > 0 && <>{s.comments} reviewer comment(s) recorded.</>}
        </div>
      )}

      <section>
        <h3 style={{ margin: "0 0 8px", fontSize: 14, color: "var(--text)" }}>Progress</h3>
        <div style={{ display: "grid", gap: 4, fontSize: 13, color: "var(--text-2)" }}>
          {s.timeline.map((t) => (
            <div key={t.label}>
              <strong>{t.label}</strong>{t.at ? ` — ${fmtDate(t.at)}` : ""}{t.by ? ` · ${t.by}` : ""}
            </div>
          ))}
        </div>
      </section>

      {onOpenReview && (status === "pending_verification" || status === "approved") && (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button className="dx-btn dx-btn-primary" onClick={onOpenReview}>
            <ClipboardCheck size={15} /> {status === "approved" ? "Open in QRF screen" : "Review & approve in QRF screen"}
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect } from "react";
import { X } from "lucide-react";
import ExtractionSummary from "./ExtractionSummary";

// Slide-over panel hosting the read-only Extraction Summary.
export default function SummaryDrawer({ process, onClose, onOpenReview }) {
  useEffect(() => {
    if (!process) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [process, onClose]);

  if (!process) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 80, display: "flex", justifyContent: "flex-end" }}>
      <div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.4)" }} />
      <aside
        role="dialog"
        aria-label="Extraction summary"
        style={{ position: "relative", width: "min(760px, 100vw)", height: "100%", overflowY: "auto", background: "var(--surface)", borderLeft: "1px solid var(--line)", padding: 20 }}
      >
        <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--text)", flex: 1 }}>Extraction summary</h2>
          <button onClick={onClose} aria-label="Close summary" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-3)" }}>
            <X size={20} />
          </button>
        </div>
        <ExtractionSummary process={process} onOpenReview={onOpenReview} />
      </aside>
    </div>
  );
}

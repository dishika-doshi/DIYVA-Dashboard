import { RefreshCw } from "lucide-react";

export const displayText = (value, fallback = "") => {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map((item) => displayText(item)).filter(Boolean).join(", ") || fallback;
  if (typeof value === "object") {
    for (const key of ["details", "value", "desc", "description", "name", "label"]) {
      const text = displayText(value[key]);
      if (text) return text;
    }
  }
  return fallback;
};

export const STATUS_TONE = {
  approved: "dx-chip-ok",
  processing: "dx-chip-warn",
  pending_verification: "dx-chip-warn",
  failed: "dx-chip-bad",
  error: "dx-chip-bad",
};

export const StatusChip = ({ status }) => (
  <span className={`dx-chip ${STATUS_TONE[status] || ""}`}>
    {String(status || "unknown").replaceAll("_", " ")}
  </span>
);

export const fmtDate = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
};

export function LoadState({ loading, error, onRetry, empty, emptyText, children }) {
  if (loading) {
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ height: 72, borderRadius: 14 }} />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="dx-card" style={{ padding: 32, textAlign: "center" }}>
        <div style={{ color: "var(--bad)", marginBottom: 12 }}>{error}</div>
        <button className="dx-btn dx-btn-primary" onClick={onRetry}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="dx-card" style={{ padding: 40, textAlign: "center", color: "var(--text-3)" }}>
        {emptyText}
      </div>
    );
  }
  return children;
}

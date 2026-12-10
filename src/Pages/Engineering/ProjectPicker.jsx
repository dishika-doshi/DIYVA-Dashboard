import { useCallback, useEffect, useState } from "react";
import { ArrowRight, FolderKanban, Search, RefreshCw } from "lucide-react";
import { listProjects } from "../../Services/workflowApi";
import { displayText } from "./Bits";

// Loads the local demo projects and lets the user pick one.
export default function ProjectPicker({ onSelect }) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { items } = await listProjects({ search: debounced, limit: 50 });
      setItems(items);
    } catch (e) {
      setError(e.message || "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, [debounced]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="dx-card" style={{ padding: 20 }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 14, alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search size={15} style={{ position: "absolute", left: 12, top: 11, color: "var(--text-3)" }} />
          <input
            className="dx-input"
            style={{ paddingLeft: 34, width: "100%" }}
            placeholder="Search projects…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search projects"
          />
        </div>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? "tw-animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error ? (
        <div style={{ textAlign: "center", padding: 28 }}>
          <div style={{ color: "var(--bad)", marginBottom: 12 }}>{error}</div>
          <button className="dx-btn dx-btn-primary" onClick={load}>Retry</button>
        </div>
      ) : loading && items.length === 0 ? (
        <div style={{ display: "grid", gap: 10 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 58, borderRadius: 12 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: "center", padding: 32, color: "var(--text-3)" }}>
          <FolderKanban size={40} style={{ margin: "0 auto 10px", display: "block" }} />
          {debounced ? "No projects match your search." : "No projects yet. Create one from the Projects page."}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {items.map((p) => (
            <button
              key={p.project_id}
              onClick={() => onSelect(p)}
              className="dx-card"
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "14px 16px", textAlign: "left", cursor: "pointer", width: "100%",
              }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 700, color: "var(--text)" }}>
                  {displayText(p.project_name, "Untitled project")}
                </span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>
                  {displayText(p.client_company_name, "—")}
                </span>
              </span>
              <ArrowRight size={18} style={{ color: "var(--brand)", flexShrink: 0 }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

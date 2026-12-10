import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, FolderKanban, Loader2, Search } from "lucide-react";
import { listProjects } from "../../Services/workflowApi";
import { displayText } from "./Bits";

const SEARCH_THRESHOLD = 6; // show the search box once the list is longer than this

// "Select a project" dropdown used in page headers. `value` is a project id; `onChange` gets the project.
// A custom listbox (not a native <select>) so the open list matches the rest of the UI.
export default function ProjectSelect({ value, onChange }) {
  const uid = useId();
  const wrapRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listProjects({ limit: 100 })
      .then(({ items: rows }) => { if (!cancelled) setItems(Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : []); })
      .catch((e) => { if (!cancelled) setError(e.message || "Could not load projects."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selected = items.find((p) => p.project_id === value);
  const showSearch = items.length > SEARCH_THRESHOLD;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => `${displayText(p.project_name)} ${displayText(p.client_company_name)}`.toLowerCase().includes(q));
  }, [items, query]);

  const openMenu = () => {
    setQuery("");
    setActive(Math.max(0, items.findIndex((p) => p.project_id === value)));
    setOpen(true);
  };
  const close = (refocus = false) => {
    setOpen(false);
    if (refocus) wrapRef.current?.querySelector("button")?.focus();
  };

  // outside click
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // focus the search box on open
  useEffect(() => {
    if (open && showSearch) searchRef.current?.focus();
  }, [open, showSearch]);

  // keep the highlighted row visible
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pick = (project) => {
    if (!project) return;
    close(true);
    if (project.project_id !== value) onChange(project);
  };

  const onKeyDown = (e) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!loading && !error) openMenu(); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(filtered.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(Math.max(0, filtered.length - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(filtered[active]); }
    else if (e.key === "Tab") setOpen(false);
  };

  const disabled = loading || !!error;
  const label = loading ? "Loading projects…" : error ? "Projects unavailable" : displayText(selected?.project_name, items.length ? "Select a project" : "No projects yet");

  return (
    <div className="psel" ref={wrapRef} onKeyDown={onKeyDown}>
      <button
        type="button"
        className={`psel-trigger ${open ? "is-open" : ""} ${selected ? "has-value" : ""}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-label="Select a project"
        disabled={disabled}
        title={error || undefined}
        onClick={() => (open ? close() : openMenu())}
      >
        <span className="psel-ico">{loading ? <Loader2 size={16} className="tw-animate-spin" /> : <FolderKanban size={16} />}</span>
        <span className="psel-text">
          <small>Project</small>
          <b>{label}</b>
        </span>
        <ChevronDown size={16} className="psel-chev" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="psel-pop dx-pop"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            {showSearch && (
              <div className="psel-search">
                <Search size={14} aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="Search projects…"
                  aria-label="Search projects"
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                />
              </div>
            )}
            <ul ref={listRef} id={`${uid}-list`} role="listbox" aria-label="Projects" className="psel-list thin-scroll">
              {filtered.map((p, i) => {
                const isSel = p.project_id === value;
                return (
                  <li
                    key={p.project_id}
                    role="option"
                    aria-selected={isSel}
                    className={`psel-item ${isSel ? "is-selected" : ""} ${i === active ? "is-active" : ""}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(p)}
                  >
                    <span className="psel-item-ico"><FolderKanban size={14} /></span>
                    <span className="psel-item-text">
                      <b>{displayText(p.project_name, "Untitled project")}</b>
                      {displayText(p.client_company_name) && <small>{displayText(p.client_company_name)}</small>}
                    </span>
                    {isSel && <Check size={15} className="psel-check" />}
                  </li>
                );
              })}
              {filtered.length === 0 && <li className="psel-empty" role="presentation">No projects match “{query}”</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

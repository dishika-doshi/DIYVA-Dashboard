import { useEffect, useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useRecoilValue } from "recoil";
import { BadgeIndianRupee, FolderKanban, Loader2, Search } from "lucide-react";
import { DialogLayer } from "./AdminUI";
import { ADMIN_HOME, ADMIN_NAV, getAdminRoutes } from "../../Config/adminRoutes";
import { userAccountState, userPermissionsState, userRoleState } from "../../State/User";
import { useAsync, useCan, useDebounced } from "../../hooks/useAdminData";
import { listDeals, stageLabel } from "../../Services/dealsApi";
import { listProjects } from "../../Services/stepsApi";

const PAGES = ADMIN_NAV.flatMap((s) => s.items);

/** Search button in the top bar. Ctrl+K opens it anywhere: jump to a screen, a deal or a project. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        // Leave a form that is already open alone.
        if (document.querySelector('[role="dialog"]:not([data-seek]), [role="alertdialog"]')) return;
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button type="button" className="ad-find" aria-label="Search" aria-keyshortcuts="Control+K" onClick={() => setOpen(true)}><Search size={17} /><span>Search</span><kbd>Ctrl K</kbd></button>
      <DialogLayer open={open} onClose={() => setOpen(false)}>
        {(ref) => <Palette boxRef={ref} onClose={() => setOpen(false)} />}
      </DialogLayer>
    </>
  );
}

function Palette({ boxRef, onClose }) {
  const id = useId();
  const navigate = useNavigate();
  const can = useCan();
  const account = useRecoilValue(userAccountState);
  const role = useRecoilValue(userRoleState);
  const permissions = useRecoilValue(userPermissionsState);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(0);
  const term = useDebounced(query.trim(), 250);
  const seesDeals = can("viewDeal");

  const found = useAsync(async () => {
    if (term.length < 2) return null;
    const [deals, projects] = await Promise.all([seesDeals ? listDeals({ search: term, limit: 5 }) : { rows: [] }, listProjects({ search: term, limit: 5 })]);
    return { term, deals: deals.rows, projects: projects.rows };
  }, [term, seesDeals]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowed = new Set(getAdminRoutes(account, role, permissions).map((r) => r.path));
    const hits = q.length >= 2 ? found.data : null;
    return [
      { label: "Go to", items: PAGES.filter((p) => allowed.has(p.path) && p.label.toLowerCase().includes(q)).map((p) => ({ key: p.id, icon: p.icon, label: p.label, to: p.path })) },
      { label: "Projects", items: (hits?.projects || []).map((p) => ({ key: p.project_id, icon: FolderKanban, label: p.project_name, sub: p.client_company_name, to: `${ADMIN_HOME}/projects/${p.project_id}` })) },
      { label: "Deals", items: (hits?.deals || []).map((d) => ({ key: d.deal_id, icon: BadgeIndianRupee, label: d.deal_name, sub: stageLabel(d), to: `${ADMIN_HOME}/deals/${d.deal_id}` })) },
    ].filter((g) => g.items.length);
  }, [query, found.data, account, role, permissions]);

  const items = groups.flatMap((g) => g.items);
  const current = Math.min(picked, Math.max(0, items.length - 1));
  const busy = query.trim().length >= 2 && (found.loading || term !== query.trim());

  useEffect(() => { document.getElementById(`${id}-${current}`)?.scrollIntoView({ block: "nearest" }); }, [current, id]);

  const go = (item) => { if (item) { onClose(); navigate(item.to); } };
  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && items.length) { e.preventDefault(); setPicked((current + step + items.length) % items.length); }
    if (e.key === "Enter") { e.preventDefault(); go(items[current]); }
  };

  let index = -1;
  return (
    <div className="ad-seek-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        ref={boxRef} role="dialog" aria-modal="true" aria-label="Search" data-seek="" tabIndex={-1} className="ad-seek"
        initial={{ opacity: 0, y: -46, scale: 0.92, rotateX: 18, transformPerspective: 1000 }} animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }} exit={{ opacity: 0, y: -26, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 330, damping: 28 }}
      >
        <div className="ad-seek-input">
          {busy ? <Loader2 size={21} className="dx-spin" /> : <Search size={21} />}
          <input
            data-autofocus role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={items.length ? `${id}-${current}` : undefined} aria-label="Search screens, projects and deals"
            placeholder={seesDeals ? "Search screens, projects and deals" : "Search screens and projects"} autoComplete="off" value={query} onKeyDown={onKeyDown} onChange={(e) => { setQuery(e.target.value); setPicked(0); }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="ad-seek-list dx-scroll" id={`${id}-list`} role="listbox" aria-label="Results">
          {groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <div className="ad-seek-group">{g.label}</div>
              {g.items.map((item) => {
                index += 1;
                const at = index;
                const Icon = item.icon;
                return (
                  <div key={item.key} id={`${id}-${at}`} role="option" aria-selected={at === current} className="ad-seek-item" onMouseMove={() => setPicked(at)} onClick={() => go(item)}>
                    {at === current && <motion.span layoutId={`${id}-on`} className="ad-seek-on" transition={{ type: "spring", stiffness: 520, damping: 38 }} />}
                    <span className="ad-tile"><Icon size={18} /></span>
                    <span style={{ minWidth: 0 }}><span className="ad-strong ad-ellipsis" style={{ display: "block" }}>{item.label}</span>{item.sub && <span className="ad-muted ad-ellipsis" style={{ display: "block", fontSize: 12.5 }}>{item.sub}</span>}</span>
                  </div>
                );
              })}
            </div>
          ))}
          {found.error && <p role="alert" className="ad-field-error" style={{ padding: "8px 12px" }}>{found.error}</p>}
          {!items.length && !busy && <div className="ad-state"><h3>Nothing found</h3><p>Try a project name, a company or a screen.</p></div>}
        </div>
      </motion.div>
    </div>
  );
}

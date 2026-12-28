import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArchiveRestore, Building2, History, LayoutGrid, List, Pencil, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { ErrorState, Field, Modal, Nothing, PageHead, Panel, SubmitButton, TagInput, rise } from "../../Components/Admin/AdminUI";
import AuditTrail from "../../Components/Admin/AuditTrail";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import { PageTabs, SearchField } from "../../Components/Shared/ListUI";
import { Segmented } from "../../Components/Shared/PortfolioUI";
import { useAsync, useCan } from "../../hooks/useAdminData";
import { createDepartment, getDepartments, listDepartmentAudits, updateDepartment } from "../../Services/departmentsApi";
import { plural } from "../../Utils/adminFormat";

const VIEW_KEY = "diyva.departmentsView";
const TABS = [{ id: "overview", label: "Overview", icon: Building2 }, { id: "audits", label: "Audits", icon: History }];

export default function Departments() {
  const can = useCan();
  const [tab, setTab] = useState("overview");
  const [status, setStatus] = useState("active");
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || "grid");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState({ open: false, department: null });
  const [moving, setMoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useAsync(async () => {
    const { data: rows } = await getDepartments(status);
    return Array.isArray(rows) ? rows : rows?.data || [];
  }, [status]);

  const q = search.trim().toLowerCase();
  const shown = (data || []).filter((d) => !q || [d.dept_name, d.dept_description, ...(d.tags || [])].join(" ").toLowerCase().includes(q));
  const canEdit = can("updateDepartment");
  const archived = status === "archived";

  const changeView = (next) => { localStorage.setItem(VIEW_KEY, next); setView(next); };
  const move = async () => {
    setBusy(true);
    try {
      await updateDepartment(moving.department_id, { status: archived ? "active" : "archived" });
      toast.success(archived ? "Department restored." : "Department archived.");
      setMoving(null);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ad-page fit-page">
      <PageHead icon={Building2} title="Departments" text="Teams and the process each one follows on a project.">
        {can("createDepartment") && <button type="button" className="ad-brass" onClick={() => setEditor({ open: true, department: null })}><Plus size={17} /> Add department</button>}
      </PageHead>
      <div className="ad-toolbar">
        <PageTabs tabs={TABS} active={tab} onChange={setTab} layoutId="department-tabs" />
        {tab === "overview" && (
          <>
            <SearchField className="grow" value={search} onChange={setSearch} placeholder="Search departments" />
            <div className="push ad-row">
              <Segmented ariaLabel="Department status" layoutId="department-status" value={status} onChange={setStatus} options={[{ value: "active", label: "Active" }, { value: "archived", label: "Archived" }]} />
              <div className="ad-row" role="group" aria-label="Layout" style={{ gap: 2 }}>
                {[["grid", LayoutGrid, "Grid"], ["list", List, "List"]].map(([id, Icon, label]) => <button key={id} type="button" className="ad-icon-btn" aria-label={label} title={label} aria-pressed={view === id} style={view === id ? { background: "var(--brand-soft)", color: "var(--brand)" } : undefined} onClick={() => changeView(id)}><Icon size={18} /></button>)}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="fit-scroll">
      {tab === "audits" ? <AuditTrail load={listDepartmentAudits} nameOf={(a) => a.department_name} noun="department" /> : (
        <>
          {error && <Panel><ErrorState message={error} onRetry={reload} /></Panel>}
          {loading && !data && <div className="ad-cards">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="ad-skel" style={{ height: 170, borderRadius: 22 }} />)}</div>}
          <div className={`ad-cards${view === "list" ? " is-list" : ""}${loading ? " ad-table-busy" : ""}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((d, i) => (
                <motion.div key={d.department_id} layout {...rise(i)} exit={{ opacity: 0, scale: 0.95 }}>
                  <article className="ad-card" style={{ height: "100%" }}>
                    <div className="ad-card-main">
                      <span className="ad-tile"><Building2 size={21} /></span>
                      <div style={{ minWidth: 0 }}>
                        <h3><Link to={`/admin/departments/${d.department_id}`}>{d.dept_name}</Link></h3>
                        <p>{d.dept_description || "No description"}</p>
                      </div>
                    </div>
                    {d.tags?.length > 0 && <div className="ad-tags">{d.tags.map((t) => <span key={t} className="dx-chip dx-chip-muted">{t}</span>)}</div>}
                    <div className="ad-card-foot">
                      <span className="ad-muted" style={{ fontSize: 13, fontWeight: 600 }}>{plural(d.stages?.length || 0, "stage")}</span>
                      {canEdit && (
                        <span className="ad-row" style={{ gap: 2 }}>
                          <button type="button" className="ad-icon-btn" title="Edit" aria-label={`Edit ${d.dept_name}`} onClick={() => setEditor({ open: true, department: d })}><Pencil size={16} /></button>
                          <button type="button" className={`ad-icon-btn${archived ? " ok" : ""}`} title={archived ? "Restore" : "Archive"} aria-label={`${archived ? "Restore" : "Archive"} ${d.dept_name}`} onClick={() => setMoving(d)}>{archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button>
                        </span>
                      )}
                    </div>
                  </article>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {data && !loading && !shown.length && <Panel><Nothing icon={Building2} searching={Boolean(q)} onClear={() => setSearch("")} title={archived ? "Nothing archived" : "No departments yet"} text={archived ? "Archived departments appear here and can be restored." : "Add a department to define its process."} /></Panel>}
        </>
      )}
      </div>

      <DepartmentEditor {...editor} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSaved={reload} />
      <ConfirmDialog open={Boolean(moving)} tone={archived ? "ok" : "warn"} title={`${archived ? "Restore" : "Archive"} ${moving?.dept_name}?`} confirmLabel={archived ? "Restore" : "Archive"} loading={busy} onConfirm={move} onCancel={() => setMoving(null)}>
        {archived ? "It becomes available again with all its stages." : "It is hidden from active departments. You can restore it at any time."}
      </ConfirmDialog>
    </div>
  );
}

export function DepartmentEditor({ open, department, onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", description: "", tags: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ name: department?.dept_name || "", description: department?.dept_description || "", tags: department?.tags || [] }); setError(""); }
  }, [open, department]);

  const submit = async () => {
    if (!form.name.trim()) { setError("Enter a department name."); return; }
    const next = { dept_name: form.name.trim(), dept_description: form.description.trim(), tags: form.tags };
    setBusy(true);
    try {
      if (department) {
        const changes = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(department[k] ?? (k === "tags" ? [] : ""))));
        if (Object.keys(changes).length) await updateDepartment(department.department_id, changes);
      } else await createDepartment(next);
      toast.success(department ? "Department updated." : "Department added.");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={Building2} width={520} title={department ? "Edit department" : "Add a department"}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>{department ? "Save changes" : "Add department"}</SubmitButton></>}>
      <div className="ad-form">
        <Field wide label="Name" required error={error}><input data-autofocus className="dx-input" maxLength={80} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(""); }} /></Field>
        <Field wide label="Description"><textarea className="dx-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field wide label="Tags"><TagInput value={form.tags} onChange={(tags) => setForm((f) => ({ ...f, tags }))} /></Field>
      </div>
    </Modal>
  );
}

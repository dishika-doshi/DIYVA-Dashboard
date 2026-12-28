import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { CheckCircle2, CircleDot, Clock, EyeOff, Inbox, MessageSquareWarning, Plus, Settings2 } from "lucide-react";
import { toast } from "react-toastify";
import { DataTable, ErrorState, Field, Metric, MetricsSkeleton, Modal, Nothing, PageHead, Panel, Person, Select, SubmitButton } from "../../Components/Admin/AdminUI";
import { SearchField } from "../../Components/Shared/ListUI";
import { extractBasicEmployeeListAtom } from "../../State/employee";
import { userDetailsState } from "../../State/User";
import { useAsync, useSort } from "../../hooks/useAdminData";
import { createGrievance, listGrievances, updateGrievance } from "../../Services/grievanceApi";
import { currentOrganization } from "../../Services/authSession";
import { dateTime, shortDate } from "../../Utils/adminFormat";

const STATUS = {
  pending: { label: "Pending", chip: "dx-chip-warn", tone: "warn", icon: Clock },
  in_progress: { label: "In progress", chip: "", tone: "brand", icon: CircleDot },
  closed: { label: "Closed", chip: "dx-chip-ok", tone: "ok", icon: CheckCircle2 },
};
const StatusChip = ({ status }) => {
  const { label, chip, icon: Icon } = STATUS[status] || STATUS.pending;
  return <span className={`dx-chip ${chip}`}><Icon size={12} /> {label}</span>;
};

export default function Grievance() {
  const user = useRecoilValue(userDetailsState);
  const people = useRecoilValue(extractBasicEmployeeListAtom);
  const companyId = user?.company_id || currentOrganization().id;
  const { data, loading, error, reload } = useAsync(() => listGrievances(companyId), [companyId]);
  const [params] = useSearchParams();
  const [filter, setFilter] = useState(STATUS[params.get("status")] ? params.get("status") : "all");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(null);

  const nameOf = (id) => people.find((p) => p.id === id)?.name || "Unknown";
  const author = (g) => (g.anonymous ? "Anonymous" : nameOf(g.created_by));
  const all = useMemo(() => data || [], [data]);
  const q = search.trim().toLowerCase();
  const rows = all.filter((g) => (filter === "all" || g.status === filter) && (!q || `${g.title} ${g.description} ${author(g)}`.toLowerCase().includes(q)));
  const { sorted, sort, toggle } = useSort(rows, { title: (g) => g.title, status: (g) => Object.keys(STATUS).indexOf(g.status), created: (g) => new Date(g.created_at).getTime() }, { key: "created", direction: "desc" });

  const columns = [
    { key: "title", label: "Title", sortable: true, lead: true, render: (g) => <span style={{ display: "block", minWidth: 0 }}><span className="ad-strong" style={{ display: "block" }}>{g.title}</span><span className="ad-muted ad-clip" style={{ fontSize: 13, maxWidth: 340 }}>{g.description}</span></span> },
    { key: "by", label: "Created by", render: (g) => (g.anonymous ? <span className="ad-row ad-muted"><EyeOff size={16} /> Anonymous</span> : <Person name={author(g)} size={30} />) },
    { key: "status", label: "Status", sortable: true, render: (g) => <StatusChip status={g.status} /> },
    { key: "assigned", label: "Assigned to", render: (g) => (g.assigned_to ? <Person name={nameOf(g.assigned_to)} size={30} /> : <span className="ad-muted">Nobody yet</span>) },
    { key: "created", label: "Created", sortable: true, render: (g) => <span style={{ whiteSpace: "nowrap" }}>{shortDate(g.created_at)}</span> },
    { key: "actions", label: "Actions", align: "right", render: (g) => <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" aria-label={`Manage: ${g.title}`} onClick={() => setManaging(g)}><Settings2 size={14} /> Manage</button> },
  ];

  return (
    <div className="ad-page fit-page">
      <PageHead icon={MessageSquareWarning} title="Grievances" text="Concerns raised by the team, from first report to closure.">
        <button type="button" className="ad-brass" onClick={() => setAdding(true)}><Plus size={17} /> New grievance</button>
      </PageHead>
      <div className="ad-metrics" role="group" aria-label="Filter by status">
        {!data && loading ? <MetricsSkeleton /> : (
          <>
            <Metric index={0} icon={Inbox} label="Total" value={all.length} pressed={filter === "all"} onClick={() => setFilter("all")} />
            {Object.entries(STATUS).map(([id, s], i) => <Metric key={id} index={i + 1} icon={s.icon} label={s.label} tone={s.tone} value={all.filter((g) => g.status === id).length} pressed={filter === id} onClick={() => setFilter(filter === id ? "all" : id)} />)}
          </>
        )}
      </div>
      <div className="ad-toolbar"><SearchField className="grow" value={search} onChange={setSearch} placeholder="Search grievances" /></div>
      <Panel flush index={2}>
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : (
          <DataTable label="Grievances" columns={columns} rows={sorted} rowKey={(g) => g._id} loading={loading} sort={sort} onSort={toggle}
            empty={<Nothing icon={MessageSquareWarning} searching={Boolean(q) || filter !== "all"} onClear={() => { setSearch(""); setFilter("all"); }} title="No grievances" text="Nothing has been reported." />} />
        )}
      </Panel>
      <NewGrievance open={adding} companyId={companyId} userId={user?.user_id} onClose={() => setAdding(false)} onSaved={reload} />
      <ManageGrievance grievance={managing} people={people} nameOf={nameOf} author={author} onClose={() => setManaging(null)} onSaved={reload} />
    </div>
  );
}

function NewGrievance({ open, companyId, userId, onClose, onSaved }) {
  const [form, setForm] = useState({ title: "", description: "", anonymous: false });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setForm({ title: "", description: "", anonymous: false }); setErrors({}); } }, [open]);

  const submit = async () => {
    const found = {};
    if (!form.title.trim()) found.title = "Enter a title.";
    if (!form.description.trim()) found.description = "Describe what happened.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await createGrievance({ title: form.title.trim(), description: form.description.trim(), anonymous: form.anonymous, created_by: userId, company_id: companyId });
      toast.success("Grievance submitted.");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={MessageSquareWarning} title="New grievance" width={540}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>Submit grievance</SubmitButton></>}>
      <div className="ad-form">
        <Field wide label="Title" required error={errors.title}><input data-autofocus className="dx-input" maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field wide label="What happened?" required error={errors.description}><textarea className="dx-input" rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <label className="wide ad-row" style={{ alignItems: "flex-start", cursor: "pointer" }}>
          <input type="checkbox" className="ad-check" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} />
          <span><b className="ad-strong" style={{ fontSize: 14 }}>Submit anonymously</b><span className="ad-field-hint" style={{ marginTop: 1 }}>Your name is hidden on the grievances page.</span></span>
        </label>
      </div>
    </Modal>
  );
}

function ManageGrievance({ grievance, people, nameOf, author, onClose, onSaved }) {
  const [shown, setShown] = useState(null); // keeps the text in place while the dialog animates out
  const [form, setForm] = useState({ status: "pending", assigned_to: "", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!grievance) return;
    setShown(grievance);
    setForm({ status: grievance.status || "pending", assigned_to: grievance.assigned_to || "", note: "" });
    setError("");
  }, [grievance]);
  if (!shown) return null;

  const closing = form.status === "closed" && shown.status !== "closed";
  const transferring = Boolean(shown.assigned_to) && form.assigned_to !== shown.assigned_to;
  const needsNote = closing || transferring;
  const changed = form.status !== shown.status || form.assigned_to !== (shown.assigned_to || "") || form.note.trim();

  const submit = async () => {
    if (needsNote && !form.note.trim()) { setError(closing ? "Say how it was resolved." : "Say why it is being transferred."); return; }
    setBusy(true);
    try {
      await updateGrievance(shown._id, { status: form.status, assigned_to: form.assigned_to || null, note: form.note.trim() });
      toast.success("Grievance updated.");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={Boolean(grievance)} onClose={onClose} busy={busy} onSubmit={submit} icon={MessageSquareWarning} title={shown.title} text={`${author(shown)} · ${dateTime(shown.created_at)}`}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy} disabled={!changed}>Save changes</SubmitButton></>}>
      <p style={{ margin: "0 0 18px", fontSize: 14, lineHeight: 1.6, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{shown.description}</p>
      <div className="ad-form">
        <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{Object.entries(STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}</Select></Field>
        <Field label="Assigned to"><Select value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}><option value="">Nobody yet</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field wide label="Note" required={needsNote} error={error} hint={needsNote ? undefined : "Optional"}><textarea className="dx-input" value={form.note} onChange={(e) => { setForm({ ...form, note: e.target.value }); setError(""); }} /></Field>
      </div>
      {shown.notes?.length > 0 && (
        <>
          <h3 className="ad-strong" style={{ margin: "20px 0 10px", fontSize: 14 }}>Notes</h3>
          <ul className="ad-list">
            {[...shown.notes].reverse().map((n, i) => <li key={n.created_at || i} className="ad-item"><div className="ad-item-body"><div style={{ fontSize: 14, color: "var(--text)", whiteSpace: "pre-wrap" }}>{n.note}</div><div className="ad-item-sub">{nameOf(n.created_by)} · {dateTime(n.created_at)}</div></div></li>)}
          </ul>
        </>
      )}
    </Modal>
  );
}

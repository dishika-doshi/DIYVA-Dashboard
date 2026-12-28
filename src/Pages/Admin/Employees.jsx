import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { History, KeyRound, Pencil, PlusCircle, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "react-toastify";
import { DataTable, ErrorState, Meter, Nothing, PageHead, Panel, Person, Select, Timeline, fullName, phoneText } from "../../Components/Admin/AdminUI";
import EmployeeFormModal from "../../Components/Employee/EmployeeFormModal";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import Pagination from "../../Components/Shared/Pagination";
import { PageTabs, SearchField, StatusBadge } from "../../Components/Shared/ListUI";
import { useAsync, useCan, useSort } from "../../hooks/useAdminData";
import { addEmployee, deleteEmployee, listEmployeeAudits, listEmployees, updateEmployee } from "../../Services/employeesApi";
import { getDepartments } from "../../Services/departmentsApi";
import { employeeListAtom, extractBasicEmployeeListAtom } from "../../State/employee";
import { userIdState } from "../../State/User";
import { dateTime, inputDate, plural, sentence } from "../../Utils/adminFormat";

const TABS = [{ id: "overview", label: "Overview", icon: Users }, { id: "audits", label: "Audits", icon: History }];

export default function Employees() {
  const can = useCan();
  const [tab, setTab] = useState("overview");
  const [form, setForm] = useState({ open: false, employee: null });
  const [refresh, setRefresh] = useState(0);

  const submit = async (values) => {
    try {
      if (form.employee) await updateEmployee(form.employee.user_id, values);
      else await addEmployee(values);
      toast.success(form.employee ? "Employee updated." : "Employee added.");
      setForm({ open: false, employee: null });
      setRefresh((n) => n + 1);
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div className="ad-page fit-page">
      <PageHead icon={Users} title="Employees" text="Your team, what they work on and what they can access.">
        {can("createUser") && <button type="button" className="ad-brass" onClick={() => setForm({ open: true, employee: null })}><UserPlus size={17} /> Add employee</button>}
      </PageHead>
      <div><PageTabs tabs={TABS} active={tab} onChange={setTab} layoutId="employee-tabs" /></div>
      {tab === "overview" ? <Directory refresh={refresh} onEdit={(employee) => setForm({ open: true, employee })} /> : <Audits refresh={refresh} />}
      {createPortal(<EmployeeFormModal isOpen={form.open} editingEmployee={form.employee} onSubmit={submit} onClose={() => setForm({ open: false, employee: null })} />, document.body)}
    </div>
  );
}

const rateOf = (e) => (Number.isFinite(e.activityMetrics?.onTimeCompletionRate) ? e.activityMetrics.onTimeCompletionRate : null);
const grade = (rate) => (rate >= 90 ? ["Excellent", "ok"] : rate >= 80 ? ["Good", "brand"] : rate >= 70 ? ["Average", "warn"] : ["Needs attention", "bad"]);

function Directory({ refresh, onEdit }) {
  const can = useCan();
  const myId = useRecoilValue(userIdState);
  const setAll = useSetRecoilState(employeeListAtom);
  const setBasic = useSetRecoilState(extractBasicEmployeeListAtom);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");
  const [paging, setPaging] = useState({ page: 1, limit: 25 });
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAsync(async () => {
    const [users, departments] = await Promise.all([listEmployees(), getDepartments()]);
    // Assignee lists elsewhere in the app read the same people from here.
    setAll(users);
    setBasic(users.map((u) => ({ id: u.user_id, name: fullName(u), email: u.email, role: u.role })));
    return { users, departments: Array.isArray(departments.data) ? departments.data : departments.data?.data || [] };
  }, [refresh]);

  const lookup = useMemo(() => {
    const departments = new Map();
    const stages = new Map();
    (data?.departments || []).forEach((d) => { departments.set(d.department_id, d.dept_name); d.stages?.forEach((s) => stages.set(s.stage_id, s.stage_name)); });
    return { departments, stages };
  }, [data]);
  const departmentsOf = (e) => (e.departments || []).map((id) => lookup.departments.get(id)).filter(Boolean).join(", ");
  const designationOf = (e) => (e.user_role || []).map((id) => lookup.stages.get(id)).filter(Boolean).join(", ") || e.designation || "";

  const q = search.trim().toLowerCase();
  const filtered = (data?.users || []).filter((e) => (!department || e.departments?.includes(department)) && (!status || e.account_status === status) && (!q || [fullName(e), e.email, departmentsOf(e), designationOf(e), e.role].join(" ").toLowerCase().includes(q)));
  const { sorted, sort, toggle } = useSort(filtered, { name: fullName, department: departmentsOf, role: (e) => e.role, rate: rateOf, status: (e) => e.account_status }, { key: "name", direction: "asc" });
  const pages = Math.max(1, Math.ceil(sorted.length / paging.limit));
  const page = Math.min(paging.page, pages);
  const start = (page - 1) * paging.limit;
  const rows = sorted.slice(start, start + paging.limit);
  const filter = (set) => (value) => { set(value); setPaging((p) => ({ ...p, page: 1 })); };
  const clear = () => { setSearch(""); setDepartment(""); setStatus(""); };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteEmployee(removing.user_id);
      toast.success("Employee deleted.");
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: "name", label: "Employee", sortable: true, lead: true, render: (e) => <Person name={fullName(e)} sub={e.email} src={e.profile_url} /> },
    { key: "phone", label: "Phone", render: (e) => <span style={{ whiteSpace: "nowrap" }}>{phoneText(e.phone_numbers)}</span> },
    { key: "department", label: "Department", sortable: true, render: (e) => <span className="ad-clip" title={departmentsOf(e)}>{departmentsOf(e) || "—"}</span> },
    { key: "role", label: "Role", sortable: true, render: (e) => <span className="dx-chip dx-chip-muted">{e.role === "superadmin" ? "Owner" : sentence(e.role)}</span> },
    { key: "designation", label: "Designation", render: (e) => <span className="ad-clip" style={{ maxWidth: 190 }} title={designationOf(e)}>{designationOf(e) || "—"}</span> },
    {
      key: "rate", label: "On-time completion", sortable: true, render: (e) => {
        const rate = rateOf(e);
        if (!rate) return <span className="ad-muted">No data yet</span>;
        const [label, tone] = grade(rate);
        return <span style={{ display: "block", width: 140 }}><span className="ad-row" style={{ justifyContent: "space-between", fontSize: 12.5, marginBottom: 5 }}><span>{label}</span><b className="ad-strong">{rate}%</b></span><Meter value={rate} tone={tone} label={`${fullName(e)}: on-time completion`} /></span>;
      },
    },
    { key: "status", label: "Status", sortable: true, render: (e) => <StatusBadge status={e.account_status} /> },
    {
      key: "actions", label: "Actions", align: "right", render: (e) => (
        <span className="ad-row" style={{ gap: 2 }}>
          {can("updateUser") && <button type="button" className="ad-icon-btn" title="Edit" aria-label={`Edit ${fullName(e)}`} onClick={() => onEdit(e)}><Pencil size={16} /></button>}
          {can("deleteUser") && e.user_id !== myId && e.role !== "superadmin" && <button type="button" className="ad-icon-btn danger" title="Delete" aria-label={`Delete ${fullName(e)}`} onClick={() => setRemoving(e)}><Trash2 size={16} /></button>}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="ad-toolbar">
        <SearchField className="grow" value={search} onChange={filter(setSearch)} placeholder="Search by name, email or role" />
        <Select aria-label="Department" value={department} onChange={(e) => filter(setDepartment)(e.target.value)}><option value="">All departments</option>{(data?.departments || []).map((d) => <option key={d.department_id} value={d.department_id}>{d.dept_name}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => filter(setStatus)(e.target.value)}><option value="">All statuses</option>{["verified", "pending", "suspended"].map((s) => <option key={s} value={s}>{sentence(s)}</option>)}</Select>
      </div>
      <Panel flush index={1}>
        <DataTable label="Employees" columns={columns} rows={rows} rowKey={(e) => e.user_id} loading={loading} error={error} onRetry={reload} sort={sort} onSort={toggle}
          empty={<Nothing icon={Users} searching={Boolean(q || department || status)} onClear={clear} title="No employees yet" text="Add your first team member." />} />
        {rows.length > 0 && <Pagination currentPage={page} totalPages={pages} onPageChange={(next) => setPaging((p) => ({ ...p, page: next }))} itemsPerPage={paging.limit} onItemsPerPageChange={(limit) => setPaging({ page: 1, limit })} totalItems={sorted.length} showing={`${start + 1}–${start + rows.length}`} />}
      </Panel>
      <ConfirmDialog open={Boolean(removing)} title={`Delete ${removing ? fullName(removing) : ""}?`} confirmLabel="Delete employee" loading={busy} onConfirm={remove} onCancel={() => setRemoving(null)}>They lose access to the dashboard. This can&apos;t be undone.</ConfirmDialog>
    </>
  );
}

const ACTIONS = {
  create: { label: "Created", icon: PlusCircle, tone: "ok", text: "added" }, update: { label: "Updated", icon: Pencil, tone: "brand", text: "updated" }, delete: { label: "Deleted", icon: Trash2, tone: "bad", text: "deleted" },
  role_change: { label: "Role changes", icon: ShieldCheck, tone: "accent", text: "changed the role of" }, permission_change: { label: "Permission changes", icon: KeyRound, tone: "warn", text: "changed permissions for" },
};

function Audits({ refresh }) {
  const { data, loading, error, reload } = useAsync(listEmployeeAudits, [refresh]);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const q = search.trim().toLowerCase();
  const matching = (data || []).filter((a) => {
    const day = inputDate(a.at);
    return (!q || `${a.target} ${a.actor} ${a.summary}`.toLowerCase().includes(q)) && (!from || day >= from) && (!to || day <= to);
  });
  const shown = matching.filter((a) => !action || a.action === action);
  const filtering = Boolean(q || action || from || to);
  const clear = () => { setSearch(""); setAction(""); setFrom(""); setTo(""); };
  const events = shown.map((a) => {
    const look = ACTIONS[a.action] || ACTIONS.update;
    return { id: a.id, icon: look.icon, tone: look.tone, title: <><b>{a.actor}</b> {look.text} <b>{a.target}</b></>, time: [dateTime(a.at), a.summary].filter(Boolean).join(" · "), changes: a.action === "create" || a.action === "delete" ? [] : a.changes };
  });

  return (
    <>
      <div className="ad-toolbar">
        <SearchField className="grow" value={search} onChange={setSearch} placeholder="Search by person" />
        <label className="ad-row ad-muted" style={{ fontSize: 13, fontWeight: 600 }}>From <input type="date" className="dx-input" max={to || undefined} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="ad-row ad-muted" style={{ fontSize: 13, fontWeight: 600 }}>To <input type="date" className="dx-input" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {filtering && <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={clear}>Clear filters</button>}
      </div>
      <div className="ad-tags" role="group" aria-label="Filter by change">
        {Object.entries(ACTIONS).map(([id, a]) => {
          const Icon = a.icon;
          return <button key={id} type="button" aria-pressed={action === id} className={`dx-chip${action === id ? "" : " dx-chip-muted"}`} style={{ height: 32, padding: "0 13px" }} onClick={() => setAction(action === id ? "" : id)}><Icon size={13} /> {a.label} <b>{matching.filter((x) => x.action === id).length}</b></button>;
        })}
      </div>
      <div className="fit-scroll">
      <Panel index={1} title="Audit timeline" text={data ? plural(shown.length, "record") : "Loading records"}>
        {loading && !data && [1, 2, 3].map((i) => <div key={i} className="ad-skel" style={{ height: 60, marginBottom: 12 }} />)}
        {error && <ErrorState message={error} onRetry={reload} />}
        {data && (events.length ? <Timeline events={events} /> : <Nothing icon={History} searching={filtering} onClear={clear} title="No changes recorded" text="Account changes appear here with who made them." />)}
      </Panel>
      </div>
    </>
  );
}

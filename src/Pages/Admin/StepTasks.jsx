import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronDown, ListTodo, Loader2, MessageSquare, Pencil, Plus, Send, Trash2, Zap } from "lucide-react";
import { toast } from "react-toastify";
import { ErrorState, Field, Meter, Modal, Panel, Select, SubmitButton, Timeline, fullName } from "../../Components/Admin/AdminUI";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import { EmptyState, SearchField } from "../../Components/Shared/ListUI";
import { useAsync } from "../../hooks/useAdminData";
import { addStepComment, createTask, deleteTask, getStepWork, updateTask } from "../../Services/stepsApi";
import { dateTime, inputDate, plural, shortDate } from "../../Utils/adminFormat";

const STATUS = { todo: "To do", "in-progress": "In progress", completed: "Completed" };
const ORDER = Object.keys(STATUS);
const SORTS = {
  created: { label: "Newest first", by: (a, b) => new Date(b.created_at) - new Date(a.created_at) },
  due: { label: "Due date", by: (a, b) => new Date(a.due_date || 8.64e15) - new Date(b.due_date || 8.64e15) },
  title: { label: "Title", by: (a, b) => a.title.localeCompare(b.title) },
  status: { label: "Status", by: (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) },
};

/** Tasks and comments of one step. `reloadKey` changes when the step itself was edited, which adds activity. */
export default function StepTasks({ projectId, stepId, people, canEdit, reloadKey }) {
  const { data, loading, error, reload, setData } = useAsync(() => getStepWork(projectId, stepId), [projectId, stepId, reloadKey]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("created");
  const [selected, setSelected] = useState([]);
  const [open, setOpen] = useState([]);
  const [editor, setEditor] = useState({ open: false, task: null });
  const [removing, setRemoving] = useState(null); // task ids
  const [busy, setBusy] = useState(false);

  const tasks = data?.tasks || [];
  const q = search.trim().toLowerCase();
  const shown = tasks.filter((t) => (status === "all" || t.status === status) && (!q || `${t.title} ${t.description}`.toLowerCase().includes(q))).sort(SORTS[sort].by);
  const picked = selected.filter((id) => shown.some((t) => t.task_id === id));
  const done = tasks.filter((t) => t.status === "completed").length;
  const flip = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const allOpen = shown.length > 0 && shown.every((t) => open.includes(t.task_id));

  // Changes show at once. The reload brings the new activity, or the saved state if a request failed.
  const patch = async (ids, changes) => {
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (ids.includes(t.task_id) ? { ...t, ...changes } : t)) }));
    const results = await Promise.allSettled(ids.map((id) => updateTask(id, changes)));
    const failed = results.find((r) => r.status === "rejected");
    if (failed) toast.error(failed.reason.message);
    reload();
  };
  const remove = async () => {
    setBusy(true);
    const results = await Promise.allSettled(removing.map(deleteTask));
    const failed = results.filter((r) => r.status === "rejected").length;
    if (failed) toast.error(`${plural(failed, "task")} couldn't be deleted.`);
    else toast.success(`${plural(removing.length, "task")} deleted.`);
    setBusy(false);
    setRemoving(null);
    setSelected([]);
    reload();
  };

  if (!data) return <Panel index={1} title="Tasks">{loading ? [1, 2, 3].map((i) => <div key={i} className="ad-skel" style={{ height: 54, marginBottom: 10 }} />) : <ErrorState title="Tasks didn't load" message={error} onRetry={reload} />}</Panel>;

  return (
    <>
      <Panel index={1} title="Project tasks" text={`${done} of ${plural(tasks.length, "task")} completed`} action={canEdit && <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" onClick={() => setEditor({ open: true, task: null })}><Plus size={15} /> New task</button>}>
        <Meter value={tasks.length ? (done / tasks.length) * 100 : 0} tone={tasks.length && done === tasks.length ? "ok" : "brand"} label="Tasks completed" />
        <div className="ad-toolbar" style={{ margin: "16px 0 12px" }}>
          <SearchField className="grow" value={search} onChange={setSearch} placeholder="Search tasks" />
          <Select small aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{ORDER.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</Select>
          <Select small aria-label="Sort tasks" value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}</Select>
        </div>
        {shown.length > 0 && (
          <div className="ad-row" style={{ justifyContent: "space-between", marginBottom: 10, fontSize: 13, color: "var(--text-2)" }}>
            {canEdit ? <label className="ad-row" style={{ cursor: "pointer", paddingLeft: 14 }}><input type="checkbox" className="ad-check" checked={picked.length === shown.length} onChange={() => setSelected(picked.length === shown.length ? [] : shown.map((t) => t.task_id))} /> {picked.length} of {shown.length} selected</label> : <span />}
            <button type="button" className="ad-link" onClick={() => setOpen(allOpen ? [] : shown.map((t) => t.task_id))}>{allOpen ? "Collapse all" : "Expand all"}</button>
          </div>
        )}
        <ul className="ad-list">
          <AnimatePresence initial={false}>
            {shown.map((t) => {
              const isOpen = open.includes(t.task_id);
              const late = t.due_date && t.status !== "completed" && inputDate(t.due_date) < inputDate(Date.now());
              return (
                <motion.li key={t.task_id} layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="ad-task" data-selected={picked.includes(t.task_id)}>
                  <div className="ad-task-row">
                    {canEdit && <input type="checkbox" className="ad-check" aria-label={`Select ${t.title}`} checked={picked.includes(t.task_id)} onChange={() => setSelected(flip(selected, t.task_id))} />}
                    <button type="button" className={`ad-task-title${t.status === "completed" ? " is-done" : ""}`} aria-expanded={isOpen} onClick={() => setOpen(flip(open, t.task_id))}>
                      <motion.span animate={{ rotate: isOpen ? 0 : -90 }} style={{ display: "inline-flex", verticalAlign: -3, marginRight: 6 }}><ChevronDown size={16} /></motion.span>{t.title}
                    </button>
                    <Select small disabled={!canEdit} aria-label={`Status of ${t.title}`} value={t.status} onChange={(e) => patch([t.task_id], { status: e.target.value })}>{ORDER.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</Select>
                    <Select small className="who" disabled={!canEdit} aria-label={`Assignee of ${t.title}`} value={t.assignee_id || ""} onChange={(e) => patch([t.task_id], { assignee_id: e.target.value || null })}><option value="">Unassigned</option>{people.map((p) => <option key={p.user_id} value={p.user_id}>{fullName(p)}</option>)}</Select>
                  </div>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} style={{ overflow: "hidden" }}>
                        <div className="ad-task-more">
                          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: t.description ? "var(--text-2)" : "var(--text-3)", whiteSpace: "pre-wrap" }}>{t.description || "No description"}</p>
                          <div className="ad-row" style={{ marginTop: 10, flexWrap: "wrap" }}>
                            <span className={`dx-chip ${late ? "dx-chip-bad" : "dx-chip-muted"}`}><CalendarDays size={12} /> {t.due_date ? `${late ? "Overdue, " : "Due "}${shortDate(t.due_date)}` : "No due date"}</span>
                            {canEdit && <><button type="button" className="ad-icon-btn" aria-label={`Edit ${t.title}`} onClick={() => setEditor({ open: true, task: t })}><Pencil size={15} /></button><button type="button" className="ad-icon-btn danger" aria-label={`Delete ${t.title}`} onClick={() => setRemoving([t.task_id])}><Trash2 size={15} /></button></>}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {!shown.length && <EmptyState icon={ListTodo} title={tasks.length ? "No matching tasks" : "No tasks yet"} text={tasks.length ? "Change the search or status filter." : "Break this step into tasks and assign them."} />}
        <AnimatePresence>
          {picked.length > 0 && (
            <motion.div className="ad-bulk" style={{ marginTop: 12 }} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
              <span style={{ flex: 1 }}>{picked.length} selected</span>
              {ORDER.map((s) => <button key={s} type="button" onClick={() => { patch(picked, { status: s }); setSelected([]); }}>{STATUS[s]}</button>)}
              <button type="button" onClick={() => setRemoving(picked)}>Delete</button>
            </motion.div>
          )}
        </AnimatePresence>
      </Panel>

      <Activity activity={data.activity || []} canEdit={canEdit} onAdd={async (text) => { await addStepComment(projectId, stepId, text); reload(); }} />
      <TaskEditor {...editor} people={people} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSave={async (form) => { await (editor.task ? updateTask(editor.task.task_id, form) : createTask(projectId, stepId, form)); reload(); }} />
      <ConfirmDialog open={Boolean(removing)} title={`Delete ${plural(removing?.length || 0, "task")}?`} confirmLabel="Delete" loading={busy} onConfirm={remove} onCancel={() => setRemoving(null)}>This can&apos;t be undone.</ConfirmDialog>
    </>
  );
}

function Activity({ activity, canEdit, onAdd }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await onAdd(text.trim());
      setText("");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };
  const events = activity.map((a) => ({
    id: a.id, icon: a.type === "comment" ? MessageSquare : Zap, tone: a.type === "comment" ? "accent" : "brand", time: dateTime(a.created_at),
    title: a.type === "comment" ? <><b>{a.user_name}</b><span style={{ display: "block", whiteSpace: "pre-wrap" }}>{a.content}</span></> : <><b>{a.user_name}</b> {a.content}</>,
  }));
  return (
    <Panel index={2} title="Activity and comments">
      {canEdit && (
        <form onSubmit={submit} className="ad-row" style={{ alignItems: "flex-end", marginBottom: 20 }}>
          <textarea className="dx-input" style={{ minHeight: 46, flex: 1 }} rows={1} aria-label="Comment" placeholder="Add a comment" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="dx-btn dx-btn-primary" style={{ height: 46 }} disabled={busy || !text.trim()}>{busy ? <Loader2 size={16} className="dx-spin" /> : <Send size={16} />} Post</button>
        </form>
      )}
      {events.length ? <Timeline events={events} /> : <EmptyState icon={MessageSquare} title="Nothing here yet" text="Comments and changes appear here." />}
    </Panel>
  );
}

function TaskEditor({ open, task, people, onClose, onSave }) {
  const [form, setForm] = useState({ title: "", description: "", assignee_id: "", due_date: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ title: task?.title || "", description: task?.description || "", assignee_id: task?.assignee_id || "", due_date: inputDate(task?.due_date) }); setError(""); }
  }, [open, task]);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async () => {
    if (!form.title.trim()) { setError("Give the task a title."); return; }
    setBusy(true);
    try {
      await onSave({ title: form.title.trim(), description: form.description.trim(), assignee_id: form.assignee_id || null, due_date: form.due_date || null });
      toast.success(task ? "Task updated." : "Task added.");
      onClose();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={ListTodo} title={task ? "Edit task" : "New task"} width={540}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>{task ? "Save changes" : "Add task"}</SubmitButton></>}>
      <div className="ad-form">
        <Field wide label="Title" required error={error}><input data-autofocus className="dx-input" value={form.title} onChange={(e) => { set("title")(e); setError(""); }} /></Field>
        <Field wide label="Description"><textarea className="dx-input" value={form.description} onChange={set("description")} /></Field>
        <Field label="Assignee"><Select value={form.assignee_id} onChange={set("assignee_id")}><option value="">Unassigned</option>{people.map((p) => <option key={p.user_id} value={p.user_id}>{fullName(p)}</option>)}</Select></Field>
        <Field label="Due date"><input className="dx-input" type="date" value={form.due_date} onChange={set("due_date")} /></Field>
      </div>
    </Modal>
  );
}

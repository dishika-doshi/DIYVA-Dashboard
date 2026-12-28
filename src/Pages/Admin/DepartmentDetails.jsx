import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { AnimatePresence, Reorder, motion, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, Building2, GripVertical, History, ListChecks, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { Breadcrumbs, ErrorState, Field, Modal, PageHead, PageSkeleton, Panel, SubmitButton, TagInput } from "../../Components/Admin/AdminUI";
import AuditTrail from "../../Components/Admin/AuditTrail";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import { EmptyState, PageTabs } from "../../Components/Shared/ListUI";
import { useAsync, useCan } from "../../hooks/useAdminData";
import { createStage, getDepartment, listStageAudits, saveStageOrder, updateStage } from "../../Services/departmentsApi";
import { plural } from "../../Utils/adminFormat";
import { DepartmentEditor } from "./Departments";

const TABS = [{ id: "overview", label: "Overview", icon: ListChecks }, { id: "audits", label: "Audits", icon: History }];

export default function DepartmentDetails() {
  const { departmentId } = useParams();
  const can = useCan();
  const [tab, setTab] = useState("overview");
  const [editing, setEditing] = useState(false);
  const { data, loading, error, reload } = useAsync(() => getDepartment(departmentId), [departmentId]);
  if (!data) return loading ? <PageSkeleton /> : <div className="ad-page"><Panel><ErrorState title="This department didn't load" message={error} onRetry={reload} /></Panel></div>;
  const department = data.dept_details;

  return (
    <div className="ad-page fit-page">
      <Breadcrumbs items={[{ label: "Departments", to: "/admin/departments" }, { label: department.dept_name }]} />
      <PageHead icon={Building2} title={department.dept_name} text={department.dept_description || "No description"}>
        {can("updateDepartment") && <button type="button" className="ad-glass" onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>}
      </PageHead>
      <div className="ad-toolbar">
        <PageTabs tabs={TABS} active={tab} onChange={setTab} layoutId="department-detail-tabs" />
        <div className="ad-tags">{(department.tags || []).map((t) => <span key={t} className="dx-chip dx-chip-muted">{t}</span>)}</div>
      </div>
      <div className="fit-scroll">
      {tab === "audits"
        ? <AuditTrail load={() => listStageAudits(departmentId)} deps={[departmentId]} nameOf={(a) => a.stage_name || "a stage"} noun="stage" />
        : <Stages departmentId={departmentId} saved={data.stages} reload={reload} />}
      </div>
      <DepartmentEditor open={editing} department={department} onClose={() => setEditing(false)} onSaved={reload} />
    </div>
  );
}

function Stages({ departmentId, saved, reload }) {
  const can = useCan();
  const canEdit = can("updateStage");
  const ordered = useMemo(() => [...(saved || [])].sort((a, b) => (a.order || 0) - (b.order || 0)), [saved]);
  const [stages, setStages] = useState(ordered);
  const [editor, setEditor] = useState({ open: false, stage: null });
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState("");
  useEffect(() => setStages(ordered), [ordered]);
  const changed = stages.some((s, i) => s.stage_id !== ordered[i]?.stage_id);

  const nudge = (index, by) => setStages((list) => {
    const next = [...list];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return next;
  });
  const run = async (what, request, message) => {
    setBusy(what);
    try {
      await request();
      toast.success(message);
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Panel index={1} title="Process steps" text={`${plural(stages.length, "stage")}${canEdit && stages.length > 1 ? ". Drag to change the order." : ""}`} action={(
      <div className="ad-row">
        <AnimatePresence>
          {changed && (
            <motion.div key="save" className="ad-row" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }}>
              <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" disabled={busy === "order"} onClick={() => setStages(ordered)}>Reset</button>
              <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" disabled={busy === "order"} onClick={() => run("order", () => saveStageOrder(departmentId, stages.map((s) => s.stage_id)), "Order saved.")}>{busy === "order" && <Loader2 size={14} className="dx-spin" />} Save order</button>
            </motion.div>
          )}
        </AnimatePresence>
        {can("createStage") && <button type="button" className={`dx-btn dx-btn-sm ${changed ? "dx-btn-ghost" : "dx-btn-primary"}`} disabled={changed} title={changed ? "Save or reset the order first" : undefined} onClick={() => setEditor({ open: true, stage: null })}><Plus size={15} /> Add stage</button>}
      </div>
    )}>
      <Reorder.Group axis="y" as="ol" values={stages} onReorder={setStages} className="ad-list">
        {stages.map((s, i) => (
          <StageRow key={s.stage_id} stage={s} index={i} last={i === stages.length - 1} canEdit={canEdit} canDelete={can("deleteStage")} onMove={(by) => nudge(i, by)} onEdit={() => setEditor({ open: true, stage: s })} onDelete={() => setRemoving(s)} />
        ))}
      </Reorder.Group>
      {!stages.length && <EmptyState icon={ListChecks} title="No stages yet" text="Add the steps this department follows on every project." />}
      <StageEditor {...editor} departmentId={departmentId} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSaved={reload} />
      <ConfirmDialog open={Boolean(removing)} title={`Delete ${removing?.stage_name}?`} confirmLabel="Delete stage" loading={busy === "delete"} onCancel={() => setRemoving(null)} onConfirm={() => run("delete", () => updateStage(departmentId, removing.stage_id, { status: "deleted" }), "Stage deleted.")}>
        New projects won&apos;t include this step.
      </ConfirmDialog>
    </Panel>
  );
}

function StageRow({ stage, index, last, canEdit, canDelete, onMove, onEdit, onDelete }) {
  const controls = useDragControls();
  const row = useRef(null);
  return (
    <Reorder.Item ref={row} value={stage} dragListener={false} dragControls={controls} className="ad-item" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileDrag={{ scale: 1.02, boxShadow: "0 22px 40px -18px rgba(17,35,31,.55)", zIndex: 5 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      {/* Pointer only: the arrow buttons do the same from the keyboard. */}
      {canEdit && <span className="ad-grip" aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); controls.start(e); }}><GripVertical size={18} /></span>}
      <span className="ad-num">{index + 1}</span>
      <div className="ad-item-body">
        <div className="ad-item-title">{stage.stage_name}</div>
        {stage.stage_description && <div className="ad-item-sub">{stage.stage_description}</div>}
        {stage.tags?.length > 0 && <div className="ad-tags" style={{ marginTop: 6 }}>{stage.tags.map((t) => <span key={t} className="dx-chip dx-chip-muted" style={{ height: 22 }}>{t}</span>)}</div>}
      </div>
      <span className="ad-row" style={{ gap: 0 }}>
        {canEdit && (
          <>
            <button type="button" className="ad-icon-btn" style={{ width: 32 }} disabled={index === 0} aria-label={`Move ${stage.stage_name} up`} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
            <button type="button" className="ad-icon-btn" style={{ width: 32 }} disabled={last} aria-label={`Move ${stage.stage_name} down`} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
            <button type="button" className="ad-icon-btn" aria-label={`Edit ${stage.stage_name}`} onClick={onEdit}><Pencil size={15} /></button>
          </>
        )}
        {canDelete && <button type="button" className="ad-icon-btn danger" aria-label={`Delete ${stage.stage_name}`} onClick={onDelete}><Trash2 size={15} /></button>}
      </span>
    </Reorder.Item>
  );
}

function StageEditor({ open, stage, departmentId, onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", description: "", tags: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setForm({ name: stage?.stage_name || "", description: stage?.stage_description || "", tags: stage?.tags || [] }); setError(""); }
  }, [open, stage]);
  const submit = async () => {
    if (!form.name.trim()) { setError("Enter a stage name."); return; }
    const values = { stage_name: form.name.trim(), stage_description: form.description.trim(), tags: form.tags };
    setBusy(true);
    try {
      await (stage ? updateStage(departmentId, stage.stage_id, values) : createStage({ department_id: departmentId, ...values }));
      toast.success(stage ? "Stage updated." : "Stage added.");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} busy={busy} onSubmit={submit} icon={ListChecks} width={520} title={stage ? "Edit stage" : "Add a stage"}
      footer={<><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><SubmitButton busy={busy}>{stage ? "Save changes" : "Add stage"}</SubmitButton></>}>
      <div className="ad-form">
        <Field wide label="Name" required error={error}><input data-autofocus className="dx-input" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(""); }} /></Field>
        <Field wide label="Description"><textarea className="dx-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field wide label="Tags"><TagInput value={form.tags} onChange={(tags) => setForm((f) => ({ ...f, tags }))} /></Field>
      </div>
    </Modal>
  );
}

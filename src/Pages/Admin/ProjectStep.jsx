import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FileCog, FolderOpen, ListChecks, Loader2, Pencil, Settings2, UserPlus } from "lucide-react";
import { toast } from "react-toastify";
import { Breadcrumbs, ErrorState, PageHead, PageSkeleton, Panel, Person, Select, fullName } from "../../Components/Admin/AdminUI";
import { PageTabs } from "../../Components/Shared/ListUI";
import DocumentUploader from "../../Components/FileUploader/DocumentUploader";
import ProcessFiles from "../../Components/projects/ProcessFiles";
import { useAsync } from "../../hooks/useAdminData";
import { getProject, updateStep } from "../../Services/stepsApi";
import { requirement_gathering_id } from "../../Utils/constant";
import { inputDate, shortDate } from "../../Utils/adminFormat";
import StepFilesDrawer from "./StepFilesDrawer";
import StepTasks from "./StepTasks";
import { MembersModal, STEP_STATUS, StepChip, stepStatus, useDepartmentAccess } from "./stepParts";

const TABS = [{ id: "details", label: "Details", icon: Settings2 }, { id: "process", label: "Process files", icon: FileCog }];

export default function StepDetailsPage() {
  const { projectId, stepId } = useParams();
  const [params, setParams] = useSearchParams();
  const accessTo = useDepartmentAccess();
  const { data, loading, error, reload, setData } = useAsync(() => getProject(projectId), [projectId]);
  const [showFiles, setShowFiles] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [edits, setEdits] = useState(0);
  const [uploaded, setUploaded] = useState({ ids: [], tick: 0 });

  const project = data?.project;
  const step = project?.stages?.find((s) => s.stage_id === stepId);
  const department = project?.departments?.find((d) => d.department_id === step?.department_id);
  const access = accessTo(department);
  if (!data && loading) return <PageSkeleton />;
  if (!step || !department || (!data.fullAccess && !access)) {
    return <div className="ad-page"><Panel><ErrorState title="This step didn't load" message={error || "It isn't part of this project, or you don't have access to it."} onRetry={reload} /></Panel></div>;
  }

  const processesFiles = Boolean(requirement_gathering_id) && step.stage_id === requirement_gathering_id;
  const tab = processesFiles && params.get("tab") === "process" ? "process" : "details";
  const canWork = ["admin", "employee"].includes(access);
  const change = (changes) => setData((d) => ({ ...d, project: { ...d.project, stages: d.project.stages.map((s) => (s.stage_id === stepId ? { ...s, ...changes } : s)) } }));
  const save = async (changes) => {
    await updateStep(projectId, stepId, changes);
    change({ ...changes, ...(changes.status && { is_completed: changes.status === "completed" }) });
    setEdits((n) => n + 1);
  };

  return (
    <div className="ad-page fit-page">
      <Breadcrumbs items={[{ label: "Projects", to: "/admin/projects" }, { label: project.project_name, to: `/admin/projects/${projectId}` }, { label: department.dept_name, to: `/admin/projects/${projectId}/departments/${department.department_id}` }, { label: step.stage_name }]} />
      <PageHead icon={ListChecks} title={step.stage_name} text={`${department.dept_name} · ${project.project_name}`}>
        <button type="button" className="ad-glass" onClick={() => setShowFiles(true)}><FolderOpen size={17} /> Show files</button>
      </PageHead>
      {processesFiles && <div><PageTabs tabs={TABS} active={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} layoutId="step-tabs" /></div>}

      <div className="fit-scroll">
      {tab === "process" ? (
        <>
          {canWork && <DocumentUploader projectId={projectId} compact onUploaded={(ids) => setUploaded((u) => ({ ids, tick: u.tick + 1 }))} />}
          <ProcessFiles projectId={projectId} stepId={stepId} refreshKey={uploaded.tick} incomingFileIds={uploaded.ids} />
        </>
      ) : (
        <div className="ad-two">
          <div className="ad-stack"><StepTasks projectId={projectId} stepId={stepId} people={project.all_members || []} canEdit={canWork} reloadKey={edits} /></div>
          <Panel index={2} title="Step details">
            <dl className="ad-facts">
              <Editable label="Status" canEdit={canWork} value={stepStatus(step)} onSave={(status) => save({ status })} view={<StepChip status={stepStatus(step)} />}
                input={(value, set) => <Select aria-label="Status" value={value} onChange={(e) => set(e.target.value)}>{Object.entries(STEP_STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}</Select>} />
              <Editable label="Description" canEdit={canWork} value={step.stage_description || ""} onSave={(text) => save({ stage_description: text.trim() })} view={<span style={{ whiteSpace: "pre-wrap" }}>{step.stage_description || "No description"}</span>}
                input={(value, set) => <textarea aria-label="Description" className="dx-input" value={value} onChange={(e) => set(e.target.value)} />} />
              <Editable label="Deadline" canEdit={access === "admin"} value={inputDate(step.deadline)} onSave={(date) => save({ deadline: date || null })} view={step.deadline ? shortDate(step.deadline) : "Not set"}
                input={(value, set) => <input aria-label="Deadline" type="date" className="dx-input" value={value} onChange={(e) => set(e.target.value)} />} />
              <div>
                <dt className="ad-row" style={{ justifyContent: "space-between" }}>Members {access === "admin" && <button type="button" className="ad-icon-btn" style={{ width: 30, height: 30 }} aria-label="Add or remove members" onClick={() => setShowMembers(true)}><UserPlus size={15} /></button>}</dt>
                <dd style={{ display: "grid", gap: 10 }}>{step.members?.length ? step.members.map((m) => <Person key={m.user_id} name={fullName(m)} sub={m.email} size={32} />) : "Nobody yet"}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      )}
      </div>

      <StepFilesDrawer open={showFiles} onClose={() => setShowFiles(false)} projectId={projectId} canUpload={canWork} />
      <MembersModal open={showMembers} onClose={() => setShowMembers(false)} step={step} people={project.all_members || []} projectId={projectId} onChange={(members) => change({ members })} />
    </div>
  );
}

/** A value that turns into its input, with Save and Cancel. */
function Editable({ label, value, view, input, onSave, canEdit }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const editing = draft !== null;
  const save = async () => {
    if (draft === value) { setDraft(null); return; }
    setBusy(true);
    try {
      await onSave(draft);
      toast.success(`${label} updated.`);
      setDraft(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <dt className="ad-row" style={{ justifyContent: "space-between" }}>{label} {canEdit && !editing && <button type="button" className="ad-icon-btn" style={{ width: 30, height: 30 }} aria-label={`Edit ${label.toLowerCase()}`} onClick={() => setDraft(value)}><Pencil size={14} /></button>}</dt>
      <dd>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={editing ? "edit" : "view"} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.16 }}>
            {editing ? (
              <>
                {input(draft, setDraft)}
                <div className="ad-row" style={{ marginTop: 9 }}>
                  <button type="button" className="dx-btn dx-btn-primary dx-btn-sm" disabled={busy} onClick={save}>{busy && <Loader2 size={14} className="dx-spin" />} Save</button>
                  <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
                </div>
              </>
            ) : view}
          </motion.div>
        </AnimatePresence>
      </dd>
    </div>
  );
}

import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, ChevronRight, ListChecks, UserPlus } from "lucide-react";
import { AvatarStack, Breadcrumbs, ErrorState, PageHead, PageSkeleton, Panel, fullName, rise } from "../../Components/Admin/AdminUI";
import { EmptyState, SearchField } from "../../Components/Shared/ListUI";
import { useAsync } from "../../hooks/useAdminData";
import { getProject } from "../../Services/stepsApi";
import { plural, shortDate } from "../../Utils/adminFormat";
import DiscussionBoard from "./DiscussionBoard";
import { MembersModal, STEP_STATUS, StepChip, stepStatus, useDepartmentAccess } from "./stepParts";

export default function DepartmentStepsPage() {
  const { projectId, departmentId } = useParams();
  const accessTo = useDepartmentAccess();
  const { data, loading, error, reload, setData } = useAsync(() => getProject(projectId), [projectId]);
  const [search, setSearch] = useState("");
  const [memberStep, setMemberStep] = useState(null);
  const [showMembers, setShowMembers] = useState(false);

  const project = data?.project;
  const department = project?.departments?.find((d) => d.department_id === departmentId);
  const access = accessTo(department);
  if (!data && loading) return <PageSkeleton />;
  if (!department || (!data.fullAccess && !access)) {
    return (
      <div className="ad-page"><Panel><ErrorState title="This department didn't load" message={error || "It isn't part of this project, or you don't have access to it."} onRetry={reload} /></Panel></div>
    );
  }

  const steps = project.stages.filter((s) => s.department_id === departmentId);
  const q = search.trim().toLowerCase();
  const shown = steps.filter((s) => !q || `${s.stage_name} ${s.stage_description}`.toLowerCase().includes(q));
  const done = steps.filter((s) => stepStatus(s) === "completed").length;
  const current = steps.find((s) => s.stage_id === memberStep);
  const setMembers = (members) => setData((d) => ({ ...d, project: { ...d.project, stages: d.project.stages.map((s) => (s.stage_id === memberStep ? { ...s, members } : s)) } }));

  return (
    <div className="ad-page fit-page">
      <Breadcrumbs items={[{ label: "Projects", to: "/admin/projects" }, { label: project.project_name, to: `/admin/projects/${projectId}` }, { label: department.dept_name }]} />
      <PageHead icon={Building2} title={department.dept_name} text={department.dept_description || project.project_name} />
      <div className="fit-scroll">
      <div className="ad-two">
        <Panel index={1} title="Steps" text={`${done} of ${plural(steps.length, "step")} completed`}>
          <SearchField value={search} onChange={setSearch} placeholder="Search steps" />
          <ul className="ad-list" style={{ marginTop: 14 }}>
            <AnimatePresence initial={false}>
              {shown.map((s, i) => {
                const status = stepStatus(s);
                const { icon: Icon, tone } = STEP_STATUS[status];
                return (
                  <motion.li key={s.stage_id} layout="position" {...rise(i)} exit={{ opacity: 0, scale: 0.98 }} className="ad-item" style={{ flexWrap: "wrap" }}>
                    <span className={`ad-tile t-${tone}`} style={{ width: 38, height: 38, borderRadius: 12 }}><Icon size={18} /></span>
                    <div className="ad-item-body" style={{ flexBasis: 170 }}>
                      <Link className="ad-link" style={{ fontSize: 14.5 }} to={`/admin/projects/${projectId}/departments/${departmentId}/steps/${s.stage_id}`}>{s.stage_name}</Link>
                      <div className="ad-item-sub">{s.deadline ? `Due ${shortDate(s.deadline)}` : s.stage_description || "No deadline"}</div>
                    </div>
                    <StepChip status={status} />
                    <span className="ad-row" style={{ gap: 4 }}>
                      <AvatarStack names={(s.members || []).map(fullName)} size={28} />
                      {access === "admin" && <button type="button" className="ad-icon-btn" title="Add or remove members" aria-label={`Members of ${s.stage_name}`} onClick={() => { setMemberStep(s.stage_id); setShowMembers(true); }}><UserPlus size={16} /></button>}
                    </span>
                    <Link className="ad-icon-btn" aria-label={`Open ${s.stage_name}`} to={`/admin/projects/${projectId}/departments/${departmentId}/steps/${s.stage_id}`}><ChevronRight size={18} /></Link>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {!shown.length && <EmptyState icon={ListChecks} title={q ? "No matching steps" : "No steps yet"} text={q ? "Try a different search." : "Steps are set up in the department's process."} />}
        </Panel>
        <DiscussionBoard projectId={projectId} departmentId={departmentId} people={project.all_members || []} canPost={["admin", "employee"].includes(access)} />
      </div>
      </div>
      <MembersModal open={showMembers} onClose={() => setShowMembers(false)} step={current} people={project.all_members || []} projectId={projectId} onChange={setMembers} />
    </div>
  );
}

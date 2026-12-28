import { Link, useParams } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { Building2, CalendarDays, FolderKanban, Handshake, ListChecks } from "lucide-react";
import { AvatarStack, Breadcrumbs, DataTable, ErrorState, Meter, PageHead, PageSkeleton, Panel, fullName } from "../../Components/Admin/AdminUI";
import { EmptyState } from "../../Components/Shared/ListUI";
import { StatusChip } from "../../Components/Shared/PortfolioUI";
import { useAsync } from "../../hooks/useAdminData";
import { getProject } from "../../Services/stepsApi";
import { userIdState } from "../../State/User";
import { sentence, shortDate } from "../../Utils/adminFormat";
import { ACCESS_LABEL, StepChip, stepStatus, useDepartmentAccess } from "./stepParts";

export default function ProjectDepartmentsPage() {
  const { projectId } = useParams();
  const userId = useRecoilValue(userIdState);
  const access = useDepartmentAccess();
  const { data, loading, error, reload } = useAsync(() => getProject(projectId), [projectId]);
  if (!data) return loading ? <PageSkeleton /> : <div className="ad-page"><Panel><ErrorState title="This project didn't load" message={error} onRetry={reload} /></Panel></div>;

  const { project, fullAccess } = data;
  const stages = project.stages || [];
  const rows = (project.departments || [])
    .filter((d) => fullAccess || d.members?.some((m) => m.user_id === userId))
    .map((d) => {
      const own = stages.filter((s) => s.department_id === d.department_id);
      const done = own.filter((s) => stepStatus(s) === "completed").length;
      const started = own.some((s) => stepStatus(s) !== "not_started");
      const members = [...new Set(own.flatMap((s) => (s.members || []).map(fullName)))];
      return { ...d, total: own.length, done, members, status: own.length && done === own.length ? "completed" : started ? "in_progress" : "not_started" };
    });
  const done = stages.filter((s) => stepStatus(s) === "completed").length;
  const progress = stages.length ? Math.round((done / stages.length) * 100) : 0;
  const to = (d) => `/admin/projects/${projectId}/departments/${d.department_id}`;

  const columns = [
    { key: "name", label: "Department", lead: true, render: (d) => <span className="ad-row"><span className="ad-tile" style={{ width: 38, height: 38, borderRadius: 12 }}><Building2 size={17} /></span><Link className="ad-link" to={to(d)}>{d.dept_name}</Link></span> },
    { key: "about", label: "Description", render: (d) => <span className="ad-clip" title={d.dept_description}>{d.dept_description || "—"}</span> },
    { key: "progress", label: "Progress", render: (d) => <span style={{ display: "block", width: 120 }}><Meter value={d.total ? (d.done / d.total) * 100 : 0} tone={d.status === "completed" ? "ok" : "brand"} label={`${d.dept_name} progress`} /></span> },
    { key: "steps", label: "Steps", render: (d) => <b className="ad-strong" style={{ fontVariantNumeric: "tabular-nums" }}>{d.done}/{d.total}</b> },
    { key: "people", label: "People", render: (d) => <AvatarStack names={d.members} /> },
    { key: "access", label: "Your access", render: (d) => ACCESS_LABEL[access(d)] || "Can view" },
    { key: "status", label: "Status", render: (d) => <StepChip status={d.status} /> },
  ];

  return (
    <div className="ad-page fit-page">
      <Breadcrumbs items={[{ label: "Projects", to: "/admin/projects" }, { label: project.project_name }]} />
      <PageHead icon={FolderKanban} title={project.project_name} text={project.client_company_name} />
      <Panel index={1}>
        <div className="ad-row" style={{ gap: 28, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 240px" }}>
            <div className="ad-row" style={{ justifyContent: "space-between", marginBottom: 9 }}><span className="ad-metric-label" style={{ margin: 0 }}>{done} of {stages.length} steps completed</span><b className="ad-strong">{progress}%</b></div>
            <Meter value={progress} tone={progress === 100 ? "ok" : "brand"} label="Project progress" />
          </div>
          <span className="ad-row ad-muted" style={{ fontSize: 13.5 }}><Handshake size={16} /> {project.partner_name || "No partner"}</span>
          <span className="ad-row ad-muted" style={{ fontSize: 13.5 }}><CalendarDays size={16} /> {shortDate(project.created_at)}</span>
          <StatusChip status={project.status}>{sentence(project.status)}</StatusChip>
        </div>
      </Panel>
      <Panel flush index={2}>
        <DataTable label="Departments on this project" columns={columns} rows={rows} rowKey={(d) => d.department_id} empty={<EmptyState icon={ListChecks} title="No departments for you here" text="Ask an administrator to give you access to a department on this project." />} />
      </Panel>
    </div>
  );
}

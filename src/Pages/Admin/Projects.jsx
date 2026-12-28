import { Link } from "react-router-dom";
import { FolderKanban } from "lucide-react";
import { DataTable, Meter, Nothing, PageHead, Panel } from "../../Components/Admin/AdminUI";
import { SearchField } from "../../Components/Shared/ListUI";
import { StatusChip } from "../../Components/Shared/PortfolioUI";
import { usePagedList, useSort } from "../../hooks/useAdminData";
import { listProjects } from "../../Services/stepsApi";
import { sentence, shortDate } from "../../Utils/adminFormat";

const progressOf = (p) => Math.round(Number(p.completion_percentage) || 0);
const SORTS = {
  name: (p) => p.project_name, client: (p) => p.client_company_name, partner: (p) => p.partner_name,
  progress: progressOf, status: (p) => p.status, created: (p) => new Date(p.created_at).getTime(),
};

const COLUMNS = [
  { key: "name", label: "Project", sortable: true, lead: true, render: (p) => <Link className="ad-link" to={`/admin/projects/${p.project_id}`}>{p.project_name}</Link> },
  { key: "client", label: "Client", sortable: true, render: (p) => <span className="ad-clip">{p.client_company_name || "—"}</span> },
  { key: "partner", label: "Partner", sortable: true, render: (p) => <span className="ad-clip">{p.partner_name || "—"}</span> },
  { key: "progress", label: "Progress", sortable: true, render: (p) => (
    <span className="ad-row" style={{ width: 160 }}>
      <span style={{ flex: 1 }}><Meter value={progressOf(p)} tone={progressOf(p) === 100 ? "ok" : "brand"} label={`${p.project_name} progress`} /></span>
      <b className="ad-strong" style={{ width: 38, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{progressOf(p)}%</b>
    </span>
  ) },
  { key: "status", label: "Status", sortable: true, render: (p) => <StatusChip status={p.status}>{sentence(p.status)}</StatusChip> },
  { key: "created", label: "Created", sortable: true, render: (p) => <span style={{ whiteSpace: "nowrap" }}>{shortDate(p.created_at)}</span> },
];

export default function Projects() {
  const list = usePagedList(listProjects);
  const { sorted, sort, toggle } = useSort(list.rows, SORTS, { key: "created", direction: "desc" });
  return (
    <div className="ad-page fit-page">
      <PageHead icon={FolderKanban} title="Projects" text="Every project, its departments and the steps left to finish." />
      <div className="ad-toolbar">
        <SearchField className="grow" value={list.search} onChange={list.setSearch} placeholder="Search by project, client or partner" />
      </div>
      <Panel flush index={1}>
        <DataTable
          label="Projects" columns={COLUMNS} rows={sorted} rowKey={(p) => p.project_id}
          loading={list.loading} error={list.error} onRetry={list.reload} sort={sort} onSort={toggle} list={list}
          empty={<Nothing icon={FolderKanban} searching={Boolean(list.term)} onClear={() => list.setSearch("")} title="No projects yet" text="A project is created with every new deal." />}
        />
      </Panel>
    </div>
  );
}

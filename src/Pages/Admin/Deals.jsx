import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BadgeIndianRupee, Plus } from "lucide-react";
import { DataTable, Nothing, PageHead, Panel, fullName } from "../../Components/Admin/AdminUI";
import DealFormModal from "../../Components/Admin/DealFormModal";
import { SearchField } from "../../Components/Shared/ListUI";
import { useCan, usePagedList, useSort } from "../../hooks/useAdminData";
import { dealLocation, dealOutcome, listDeals, stageLabel, stageOf } from "../../Services/dealsApi";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { shortDate } from "../../Utils/adminFormat";

const owner = (d) => (d.created_user ? fullName(d.created_user) : d.created_user_name || "—");
const SORTS = {
  created_at: (d) => new Date(d.created_at).getTime(),
  deal_name: (d) => d.deal_name,
  stage: (d) => stageOf(d)?.displayOrder ?? 99,
  amount: (d) => Number(d.deal_value) || 0,
  owner,
  company: (d) => d.deal_company_name,
};
const CHIP = { won: "dx-chip-ok", lost: "dx-chip-bad", open: "" };

const COLUMNS = [
  { key: "deal_name", label: "Deal name", sortable: true, lead: true, render: (d) => <Link className="ad-link" to={`/admin/deals/${d.deal_id}`}>{d.deal_name}</Link> },
  { key: "stage", label: "Stage", sortable: true, render: (d) => <span className={`dx-chip ${CHIP[dealOutcome(d)]}`}>{stageLabel(d)}</span> },
  { key: "amount", label: "Amount", sortable: true, align: "right", render: (d) => <b className="ad-strong">{d.deal_value ? money(d.deal_value) : "—"}</b> },
  { key: "type", label: "Deal type", render: (d) => d.deal_type || "—" },
  { key: "owner", label: "Partner / client", sortable: true, render: (d) => <span className="ad-clip">{owner(d)}</span> },
  { key: "company", label: "Company", sortable: true, render: (d) => <span className="ad-clip">{d.deal_company_name || "—"}</span> },
  { key: "location", label: "Location", render: (d) => <span className="ad-clip" title={dealLocation(d)}>{[d.deal_location?.city, d.deal_location?.state].filter(Boolean).join(", ") || "—"}</span> },
  { key: "created_at", label: "Created", sortable: true, render: (d) => <span style={{ whiteSpace: "nowrap" }}>{shortDate(d.created_at)}</span> },
];

export default function Deals() {
  const can = useCan();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const list = usePagedList(listDeals);
  const { sorted, sort, toggle } = useSort(list.rows, SORTS, { key: "created_at", direction: "desc" });

  return (
    <div className="ad-page fit-page">
      <PageHead icon={BadgeIndianRupee} title="Deals" text="Every enquiry from first request to purchase order.">
        {can("createDeal") && <button type="button" className="ad-brass" onClick={() => setAdding(true)}><Plus size={17} /> Add deal</button>}
      </PageHead>
      <div className="ad-toolbar">
        <SearchField className="grow" value={list.search} onChange={list.setSearch} placeholder="Search by name, description or location" />
      </div>
      <Panel flush index={1}>
        <DataTable
          label="Deals" columns={COLUMNS} rows={sorted} rowKey={(d) => d.deal_id || d._id} rowTone={(d) => ({ won: "ok", lost: "bad" })[dealOutcome(d)]}
          loading={list.loading} error={list.error} onRetry={list.reload} sort={sort} onSort={toggle} list={list}
          empty={<Nothing icon={BadgeIndianRupee} searching={Boolean(list.term)} onClear={() => list.setSearch("")} title="No deals yet" text="Add your first deal to start tracking it." />}
        />
      </Panel>
      <DealFormModal open={adding} onClose={() => setAdding(false)} onCreated={(id) => (id ? navigate(`/admin/deals/${id}`) : list.reload())} />
    </div>
  );
}

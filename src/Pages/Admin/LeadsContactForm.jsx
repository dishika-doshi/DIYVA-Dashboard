import { useState } from "react";
import { ClipboardList, Eye, Inbox } from "lucide-react";
import { DataTable, Metric, MetricsSkeleton, Nothing, Panel, Person } from "../../Components/Admin/AdminUI";
import { LEAD_STATUS, LeadDrawer, LeadStatusSelect, LeadToolbar, StatusPills } from "../../Components/Admin/LeadParts";
import { usePagedList } from "../../hooks/useAdminData";
import useIsNarrow from "../../hooks/useIsNarrow";
import { listLeads } from "../../Services/leadsApi";
import { dateTime, timeAgo } from "../../Utils/adminFormat";

export default function LeadsContactForm({ summary, onChanged }) {
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(null);
  const narrow = useIsNarrow(760);
  const list = usePagedList((q) => listLeads({ ...q, source: "contact_form", status }), [status]);
  const counts = list.data?.counts;

  const refresh = () => { list.reload(); onChanged(); };
  const changed = (lead) => { setOpen((o) => (o?.lead_id === lead.lead_id ? lead : o)); refresh(); };

  const columns = [
    { key: "name", label: "Name", lead: true, render: (l) => <Person name={l.name || "Unknown"} sub={l.company || l.email} /> },
    { key: "message", label: "Enquiry", render: (l) => <span style={{ display: "block", minWidth: 0 }}><span className="ad-strong ad-clip ld-clip">{l.subject || "No subject"}</span><span className="ad-muted ad-clip ld-clip" style={{ fontSize: 13 }}>{l.message}</span></span> },
    { key: "city", label: "City", render: (l) => l.city || "—" },
    { key: "phone", label: "Phone", render: (l) => <span style={{ whiteSpace: "nowrap" }}>{l.phone || "—"}</span> },
    { key: "created", label: "Received", render: (l) => <span style={{ whiteSpace: "nowrap" }} title={dateTime(l.created_at)}>{timeAgo(l.created_at)}</span> },
    { key: "status", label: "Status", render: (l) => <LeadStatusSelect lead={l} onChanged={changed} /> },
    { key: "view", label: "Details", align: "right", render: (l) => <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" aria-label={`View the enquiry from ${l.name}`} onClick={() => setOpen(l)}><Eye size={14} /> View</button> },
  ];

  return (
    <>
      <LeadToolbar source="contact_form" summary={summary} list={list} onRefresh={refresh} placeholder="Search name, company, city or message" />
      {narrow ? <StatusPills value={status} onChange={setStatus} counts={counts} /> : <div className="ad-metrics ld-metrics" role="group" aria-label="Filter by status">
        {!counts && list.loading ? <MetricsSkeleton count={5} /> : (
          <>
            <Metric index={0} icon={Inbox} label="All enquiries" value={counts?.total} pressed={!status} onClick={() => setStatus("")} />
            {Object.entries(LEAD_STATUS).map(([id, s], i) => <Metric key={id} index={i + 1} icon={s.icon} label={s.label} tone={s.tone} value={counts?.[id]} pressed={status === id} onClick={() => setStatus(status === id ? "" : id)} />)}
          </>
        )}
      </div>}
      <Panel flush index={2}>
        <DataTable
          label="Contact form leads" columns={columns} rows={list.rows} rowKey={(l) => l.lead_id} loading={list.loading} error={list.error} onRetry={list.reload} list={list}
          empty={<Nothing icon={ClipboardList} searching={Boolean(list.term || status)} onClear={() => { list.setSearch(""); setStatus(""); }} title="No enquiries yet" text="Messages from the website contact form appear here." />}
        />
      </Panel>
      <LeadDrawer
        lead={open} onClose={() => setOpen(null)} onChanged={changed} icon={ClipboardList}
        subject={(l) => `Re: ${l.subject || "Your enquiry"}`} heading={(l) => l.subject || "Enquiry"}
        facts={(l) => [["Company", l.company], ["City", l.city], ["Email", l.email], ["Phone", l.phone]]}
      />
    </>
  );
}

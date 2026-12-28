import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, BadgeCheck, BadgeIndianRupee, Building2, ChevronDown, Clock, Handshake, Mail, Phone, UserRound, Wallet } from "lucide-react";
import { toast } from "react-toastify";
import { DataTable, ErrorState, Metric, MetricsSkeleton, Nothing, PageHead, Panel, Person, Select, fullName, phoneText, rise } from "../../Components/Admin/AdminUI";
import ConfirmDialog from "../../Components/Shared/ConfirmDialog";
import Pagination from "../../Components/Shared/Pagination";
import { EmptyState, PageTabs, SearchField, StatusBadge } from "../../Components/Shared/ListUI";
import { useAsync, useCan, usePagedList } from "../../hooks/useAdminData";
import { approveCompany, getCompanyCounters, listCompanies, listCompanyMembers } from "../../Services/partnershipApi";
import { dealOutcome, listCompanyDeals, stageLabel } from "../../Services/dealsApi";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { sentence, shortDate } from "../../Utils/adminFormat";

const TABS = [{ id: "partner", label: "Partners", icon: Handshake }, { id: "customer", label: "Customers", icon: UserRound }];

export default function Partnership() {
  const can = useCan();
  const [params] = useSearchParams(); // ?type=customer&status=pending opens that list
  const [type, setType] = useState(params.get("type") === "customer" ? "customer" : "partner");
  const [status, setStatus] = useState(params.get("status") === "pending" ? "pending" : "all");
  const [openId, setOpenId] = useState(null);
  const [approving, setApproving] = useState(null);
  const [busy, setBusy] = useState(false);
  const partners = type === "partner";
  const noun = partners ? "partners" : "customers";
  const counters = useAsync(() => getCompanyCounters(type), [type]);
  const list = usePagedList((q) => listCompanies(type, { ...q, status }), [type, status], 10);
  const c = counters.data;

  const switchType = (next) => { setType(next); setStatus("all"); setOpenId(null); list.setSearch(""); };
  const filterBy = (next) => setStatus((now) => (now === next ? "all" : next));
  const approve = async () => {
    setBusy(true);
    try {
      await approveCompany(approving.company_id);
      toast.success(`${approving.company_name} is verified.`);
      setApproving(null);
      list.reload();
      counters.reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ad-page fit-page">
      <PageHead icon={Handshake} title="Partnership" text="Companies that bring you work, and the customers you build for." />
      <div className="ad-toolbar">
        <PageTabs tabs={TABS} active={type} onChange={switchType} layoutId="partnership-tabs" />
        <SearchField className="grow" value={list.search} onChange={list.setSearch} placeholder={`Search ${noun} by company`} />
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>{["all", "active", "verified", "pending", "suspended"].map((s) => <option key={s} value={s}>{s === "all" ? "All statuses" : sentence(s)}</option>)}</Select>
      </div>

      <div className="ad-metrics" role="group" aria-label="Filter companies">
        {!c && counters.loading && <MetricsSkeleton />}
        {c && (
          <>
            <Metric index={0} icon={Building2} label={`Total ${noun}`} value={c.total} pressed={status === "all"} onClick={() => setStatus("all")} />
            <Metric index={1} icon={BadgeCheck} tone="ok" label={`Verified ${noun}`} value={c.verified} pressed={status === "verified"} onClick={() => filterBy("verified")} />
            <Metric index={2} icon={Activity} tone="accent" label={`Active ${noun}`} value={c.active} pressed={status === "active"} onClick={() => filterBy("active")} />
            {partners
              ? <Metric index={3} icon={Wallet} tone="warn" label="Commission disbursed" text={money(c.commission)} />
              : <Metric index={3} icon={Clock} tone="warn" label="Pending customers" value={c.pending} pressed={status === "pending"} onClick={() => filterBy("pending")} />}
          </>
        )}
      </div>
      <div className="fit-scroll">
      {counters.error && !c && <Panel><ErrorState message={counters.error} onRetry={counters.reload} /></Panel>}

      {list.error && <Panel><ErrorState message={list.error} onRetry={list.reload} /></Panel>}
      {list.loading && !list.rows.length && [1, 2, 3, 4].map((i) => <div key={i} className="ad-skel" style={{ height: 76, borderRadius: 20 }} />)}
      <div className={list.loading ? "ad-table-busy" : ""} style={{ display: "grid", gap: 12 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {list.rows.map((company, i) => (
            <motion.div key={company.company_id} layout="position" {...rise(i)} exit={{ opacity: 0, scale: 0.98 }}>
              <CompanyCard company={company} open={openId === company.company_id} onToggle={() => setOpenId(openId === company.company_id ? null : company.company_id)} canApprove={can("approvePartner")} onApprove={() => setApproving(company)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {!list.loading && !list.error && !list.rows.length && <Panel><Nothing icon={Building2} searching={Boolean(list.term) || status !== "all"} onClear={() => { list.setSearch(""); setStatus("all"); }} title={`No ${noun} yet`} text="Companies appear here once they register." /></Panel>}
      {list.paging && list.rows.length > 0 && <Panel flush><Pagination currentPage={list.page} totalPages={list.paging.pages} onPageChange={list.setPage} itemsPerPage={list.limit} onItemsPerPageChange={list.setLimit} totalItems={list.paging.total} showing={list.paging.showing} /></Panel>}
      </div>

      <ConfirmDialog open={Boolean(approving)} tone="ok" icon={BadgeCheck} title={`Verify ${approving?.company_name}?`} confirmLabel="Verify company" loading={busy} onConfirm={approve} onCancel={() => setApproving(null)}>
        Its members get access to the platform. A verified company can&apos;t be switched off from this page.
      </ConfirmDialog>
    </div>
  );
}

function CompanyCard({ company, open, onToggle, canApprove, onApprove }) {
  const verified = company.account_status === "verified";
  const [tab, setTab] = useState("contact");
  const panelId = `company-${company.company_id}`;
  return (
    <article className="ad-company" data-open={open}>
      <div className="ad-company-head">
        <button type="button" className="ad-company-toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <span className={`ad-tile ${verified ? "" : "t-warn"}`}><Building2 size={21} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="ad-strong" style={{ display: "block", fontSize: 15 }}>{company.company_name}</span>
            <span className="ad-muted" style={{ fontSize: 13 }}>Registered {shortDate(company.created_at)}{company.gst_details ? " · GST on file" : ""}</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3 }} style={{ display: "flex", color: "var(--text-3)" }}><ChevronDown size={19} /></motion.span>
        </button>
        <StatusBadge status={company.account_status} />
        <button type="button" role="switch" className="ad-switch" aria-checked={verified} disabled={verified || !canApprove} aria-label={`${company.company_name} account verified`} title={verified ? "Verified. Switching a company off isn't available yet." : "Verify this company"} onClick={onApprove} />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panelId} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }} style={{ overflow: "hidden" }}>
            <div className="ad-company-body">
              <PageTabs tabs={[{ id: "contact", label: "Contact", icon: UserRound }, { id: "deals", label: "Deals", icon: BadgeIndianRupee }]} active={tab} onChange={setTab} layoutId={`${panelId}-tabs`} />
              <div style={{ marginTop: 14 }}>{tab === "contact" ? <Members companyId={company.company_id} /> : <CompanyDeals companyId={company.company_id} />}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

function Members({ companyId }) {
  const { data, loading, error, reload } = useAsync(() => listCompanyMembers(companyId), [companyId]);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <div className="ad-skel" style={{ height: 66 }} />;
  if (!data.length) return <EmptyState icon={UserRound} title="No people yet" text="This company has no registered members." />;
  return (
    <ul className="ad-list">
      {data.map((m) => (
        <li key={m._id || m.user_id} className="ad-item" style={{ background: "var(--surface)", flexWrap: "wrap" }}>
          <div className="ad-item-body" style={{ flexBasis: 190 }}><Person name={fullName(m)} sub={m.designation || sentence(m.role)} src={m.profile_url} /></div>
          <a className="ad-link ad-row" style={{ fontSize: 13.5, gap: 7 }} href={`mailto:${m.email}`}><Mail size={15} style={{ flexShrink: 0 }} />{m.email}</a>
          <span className="ad-row ad-muted" style={{ fontSize: 13.5, gap: 7 }}><Phone size={15} />{phoneText(m.phone_numbers)}</span>
          <StatusBadge status={m.account_status} />
        </li>
      ))}
    </ul>
  );
}

const DEAL_COLUMNS = [
  { key: "name", label: "Deal", lead: true, render: (d) => <Link className="ad-link" to={`/admin/deals/${d.deal_id || d._id}`}>{d.deal_name}</Link> },
  { key: "stage", label: "Stage", render: (d) => <span className={`dx-chip ${{ won: "dx-chip-ok", lost: "dx-chip-bad" }[dealOutcome(d)] || ""}`}>{stageLabel(d)}</span> },
  { key: "amount", label: "Amount", align: "right", render: (d) => <b className="ad-strong">{d.deal_value ? money(d.deal_value) : "—"}</b> },
  { key: "created", label: "Created", render: (d) => shortDate(d.created_at) },
];
function CompanyDeals({ companyId }) {
  const list = usePagedList((q) => listCompanyDeals(companyId, q), [companyId], 10);
  return (
    <div className="ad-panel ad-panel--flush" style={{ boxShadow: "none" }}>
      <DataTable label="Company deals" columns={DEAL_COLUMNS} rows={list.rows} rowKey={(d) => d.deal_id || d._id} loading={list.loading} error={list.error} onRetry={list.reload} list={list} empty={<EmptyState icon={BadgeIndianRupee} title="No deals yet" text="Deals with this company appear here." />} />
    </div>
  );
}

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useRecoilValue } from "recoil";
import { ArrowRight, ArrowUpRight, Building2, FolderKanban, Handshake, Users } from "lucide-react";
import { ErrorState, Panel, rise } from "../../Components/Admin/AdminUI";
import { Counted, EASE, Ring, RisingText } from "../../Components/Admin/Motion";
import DealAnalytics from "../../Components/Admin/DealAnalytics";
import { StatusChip } from "../../Components/Shared/PortfolioUI";
import { EmptyState } from "../../Components/Shared/ListUI";
import { useAsync, useCan } from "../../hooks/useAdminData";
import { currentOrganization } from "../../Services/authSession";
import { getDashboard } from "../../Services/dashboardApi";
import { dealOutcome, listDeals } from "../../Services/dealsApi";
import { listGrievances } from "../../Services/grievanceApi";
import { getLeadSummary } from "../../Services/leadsApi";
import { getCompanyCounters } from "../../Services/partnershipApi";
import { listProjects } from "../../Services/stepsApi";
import { userDetailsState } from "../../State/User";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { plural, sentence, shortDate } from "../../Utils/adminFormat";

const PIPELINE_SAMPLE = 100;
const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

export default function AdminOverview() {
  const can = useCan();
  const seesDeals = can("viewDeal");
  const totals = useAsync(getDashboard, []);
  const projects = useAsync(async () => (await listProjects({ limit: 6 })).rows, []);
  const deals = useAsync(async () => (seesDeals ? listDeals({ limit: PIPELINE_SAMPLE }) : null), [seesDeals]);

  return (
    <div className="ad-page">
      <div className="ad-top">
        <Hero totals={totals} deals={deals.data} can={can} />
        <Waiting deals={deals} can={can} />
      </div>
      {totals.error && !totals.data && <Panel><ErrorState message={totals.error} onRetry={totals.reload} /></Panel>}

      {seesDeals && <DealAnalytics state={deals} />}
      <Panel index={3} title="Recent projects" text="Newest first" action={<Link to="/admin/projects" className="dx-btn dx-btn-ghost dx-btn-sm">All projects <ArrowRight size={14} /></Link>}>
        {projects.error && <ErrorState message={projects.error} onRetry={projects.reload} />}
        {projects.loading && !projects.data && [1, 2, 3, 4, 5].map((i) => <div key={i} className="ad-skel" style={{ height: 74, marginBottom: 8 }} />)}
        {projects.data?.length === 0 && <EmptyState icon={FolderKanban} title="No projects yet" text="Projects appear here when a deal is added." />}
        <div className="ad-feed">
        {projects.data?.map((p, i) => {
          const done = Math.round(Number(p.completion_percentage) || 0);
          return (
            <motion.div key={p.project_id} initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 + i * 0.07 }}>
              <Link to={`/admin/projects/${p.project_id}`} className="ad-feed-row">
                <Ring value={done} tone={done === 100 ? "ok" : "brand"} label={`${done}% complete`} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="ad-strong ad-ellipsis" style={{ display: "block" }}>{p.project_name}</span>
                  <span className="ad-muted ad-ellipsis" style={{ display: "block", fontSize: 13 }}>{p.client_company_name || "No company"} · {shortDate(p.created_at)}</span>
                </span>
                <StatusChip status={p.status}>{sentence(p.status)}</StatusChip>
              </Link>
            </motion.div>
          );
        })}
        </div>
      </Panel>
    </div>
  );
}

function Hero({ totals, deals, can }) {
  const user = useRecoilValue(userDetailsState);
  const d = totals.data;
  const open = (deals?.rows || []).filter((r) => dealOutcome(r) === "open");
  const partial = deals && deals.paging.total > deals.rows.length;
  const stats = [
    { icon: Building2, label: "Departments", value: d?.departments?.[0]?.count, to: can("viewDepartment") && "/admin/departments" },
    { icon: Users, label: "Employees", value: d?.platform_employees, to: can("viewUser") && "/admin/employees" },
    { icon: FolderKanban, label: "Projects", value: d?.projects?.total_count, to: "/admin/projects" },
    { icon: Handshake, label: "Partners", value: d?.partner_companies, to: can("approvePartner") && "/admin/partnership" },
  ];
  const hello = `${greeting()}${user?.first_name ? `, ${user.first_name}` : ""}`;

  return (
    <motion.section {...rise(0)} className="ad-hero">
      <div className="ad-hero-copy">
        <h1 aria-label={hello}><RisingText key={hello} text={hello} delay={0.25} /></h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.6 }}>
          {open.length > 0
            ? <>{partial ? `In your latest ${deals.rows.length} deals, ` : ""}{plural(open.length, "open deal")} worth {money(open.reduce((t, r) => t + (Number(r.deal_value) || 0), 0))} {open.length === 1 ? "is" : "are"} moving through the pipeline.</>
            : "Your departments, people, projects and partners in one place."}
        </motion.p>
        <motion.div className="ad-row" style={{ flexWrap: "wrap" }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.75 }}>
          {can("viewDeal") && <Link to="/admin/deals" className="ad-brass">Open deals <ArrowRight size={17} /></Link>}
          <Link to="/admin/staad" className="ad-glass">Generate STAAD model</Link>
        </motion.div>
      </div>
      <div className="ad-hero-tiles">
        {stats.map(({ icon: Icon, label, value, to }, i) => {
          const Box = to ? Link : "div";
          return (
            <motion.div key={label} initial={{ opacity: 0, y: 40, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.35 + i * 0.1 }}>
              <Box {...(to && { to })} className="ad-hero-tile">
                <Icon size={24} />
                <b>{d ? <Counted value={value || 0} /> : "–"}</b><small>{label}</small>
                {to && <ArrowUpRight className="go" size={18} />}
              </Box>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
}

const CLOSING_DAYS = 14;
const closesSoon = (deal) => {
  const date = new Date(deal.close_date).getTime();
  return dealOutcome(deal) === "open" && deal.close_date && date < Date.now() + CLOSING_DAYS * 86_400_000;
};

/** The things an admin has to act on, each linked to the screen where it is done. */
function Waiting({ deals, can }) {
  const user = useRecoilValue(userDetailsState);
  const companyId = user?.company_id || currentOrganization().id;
  const seesDeals = can("viewDeal"), approves = can("approvePartner");
  const leads = useAsync(async () => (seesDeals ? Object.values(await getLeadSummary()).reduce((n, s) => n + (s.new || 0), 0) : null), [seesDeals]);
  const customers = useAsync(async () => (approves ? (await getCompanyCounters("customer")).pending : null), [approves]);
  const grievances = useAsync(async () => (await listGrievances(companyId)).filter((g) => g.status === "pending").length, [companyId]);
  const closing = { ...deals, data: deals.data && deals.data.rows.filter(closesSoon).length };
  const rows = [
    seesDeals && { label: "New leads", text: "Not contacted yet", to: "/admin/leads", state: leads },
    seesDeals && { label: "Deals to close", text: `Due within ${CLOSING_DAYS} days or overdue`, to: "/admin/deals", state: closing },
    approves && { label: "Customers to verify", text: "Waiting for approval", to: "/admin/partnership?type=customer&status=pending", state: customers },
    { label: "Open grievances", text: "Nobody has started on them", to: "/admin/grievance?status=pending", state: grievances },
  ].filter(Boolean);

  return (
    <Panel index={1} title="Waiting for you" text="Decisions and follow-ups across the business">
      <div className="ad-todo">
        {rows.map(({ label, text, to, state }, i) => (
          <motion.div key={label} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.65, ease: EASE, delay: 0.4 + i * 0.09 }}>
            <Link to={to} className="ad-todo-row" data-clear={state.data === 0}>
              <b>{state.data == null ? "–" : <Counted value={state.data} />}</b>
              <span>{label}<small>{state.error && state.data == null ? "Couldn't load this count" : text}</small></span>
              <ArrowRight size={16} />
            </Link>
          </motion.div>
        ))}
      </div>
    </Panel>
  );
}

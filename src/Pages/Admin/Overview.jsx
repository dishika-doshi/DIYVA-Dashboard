import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useRecoilValue } from "recoil";
import { ArrowRight, ArrowUpRight, Building2, FolderKanban, Handshake, Trophy, Users } from "lucide-react";
import { ErrorState, Panel, rise } from "../../Components/Admin/AdminUI";
import { Counted, EASE, Ring, RisingText } from "../../Components/Admin/Motion";
import SteelFrame from "../../Components/Admin/SteelFrame";
import { StatusChip } from "../../Components/Shared/PortfolioUI";
import { EmptyState } from "../../Components/Shared/ListUI";
import { useAsync, useCan } from "../../hooks/useAdminData";
import useIsNarrow from "../../hooks/useIsNarrow";
import { getDashboard } from "../../Services/dashboardApi";
import { dealOutcome, listDeals, pipelineOf } from "../../Services/dealsApi";
import { listProjects } from "../../Services/stepsApi";
import { userDetailsState } from "../../State/User";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { plural, sentence, shortDate } from "../../Utils/adminFormat";

const PIPELINE_SAMPLE = 100;
const OUTCOMES = [["open", "Open", "brand"], ["won", "Won", "ok"], ["lost", "Lost", "bad"]];
const TONE = { open: "brand", won: "ok", lost: "bad" };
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
      <Hero totals={totals} deals={deals.data} can={can} />
      {totals.error && !totals.data && <Panel><ErrorState message={totals.error} onRetry={totals.reload} /></Panel>}

      <div className={seesDeals ? "ad-two" : ""}>
        {seesDeals && <Pipeline state={deals} />}
        <Panel index={3} title="Recent projects" text="Newest first" action={<Link to="/admin/projects" className="dx-btn dx-btn-ghost dx-btn-sm">All projects <ArrowRight size={14} /></Link>}>
          {projects.error && <ErrorState message={projects.error} onRetry={projects.reload} />}
          {projects.loading && !projects.data && [1, 2, 3, 4, 5].map((i) => <div key={i} className="ad-skel" style={{ height: 58, marginBottom: 8 }} />)}
          {projects.data?.length === 0 && <EmptyState icon={FolderKanban} title="No projects yet" text="Projects appear here when a deal is added." />}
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
        </Panel>
      </div>
    </div>
  );
}

function Hero({ totals, deals, can }) {
  const user = useRecoilValue(userDetailsState);
  const narrow = useIsNarrow(760);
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
      <SteelFrame shiftX={narrow ? 0 : 0.21} zoom={narrow ? 0.95 : 0.84} />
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
      <div className="ad-hero-strip">
        {stats.map(({ icon: Icon, label, value, to }, i) => {
          const Box = to ? Link : "div";
          return (
            <motion.div key={label} className="ad-hero-cell" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.75, ease: EASE, delay: 0.55 + i * 0.09 }}>
              <Box {...(to && { to })} className="ad-hero-stat">
                <Icon size={24} />
                <span><b>{d ? <Counted value={value || 0} /> : "–"}</b><small>{label}</small></span>
                {to && <ArrowUpRight className="go" size={20} />}
              </Box>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
}

const worth = (rows) => rows.reduce((sum, r) => sum + (Number(r.deal_value) || 0), 0);

function Pipeline({ state }) {
  const { data, error, reload } = state;
  const rows = data?.rows || [];
  const { stages } = pipelineOf(rows[0]);
  const byStage = stages.map((s) => {
    const inStage = rows.filter((r) => r.deal_stage_id === s.id);
    return { ...s, count: inStage.length, amount: worth(inStage), outcome: dealOutcome({ deal_stage_id: s.id }) };
  });
  const most = Math.max(1, ...byStage.map((s) => s.count));
  const totals = OUTCOMES.map(([id, label, tone]) => ({ id, label, tone, amount: worth(rows.filter((r) => dealOutcome(r) === id)) }));
  const partial = data && data.paging.total > rows.length;

  return (
    <Panel index={2} title="Deal pipeline" text={data ? `${partial ? `Latest ${rows.length} of ` : ""}${plural(data.paging.total, "deal")} by value and stage` : "Loading deals"} action={<Link to="/admin/deals" className="dx-btn dx-btn-ghost dx-btn-sm">All deals <ArrowRight size={14} /></Link>}>
      {error && <ErrorState message={error} onRetry={reload} />}
      {!data && !error && <div className="ad-skel" style={{ height: 420 }} />}
      {data && (
        <>
          <dl className="ad-key">
            {totals.map((t) => <div key={t.id} className={`t-${t.tone}`}><dt>{t.label}{t.id === "won" && <Trophy size={13} />}</dt><dd><Counted value={t.amount} format={money} /></dd></div>)}
          </dl>
          <div className="ad-split" aria-hidden="true">
            {totals.filter((t) => t.amount > 0).map((t, i) => <motion.span key={t.id} className={`t-${t.tone}`} title={`${t.label}: ${money(t.amount)}`} initial={{ flexGrow: 0 }} whileInView={{ flexGrow: t.amount }} viewport={{ once: true }} transition={{ duration: 1.2, ease: EASE, delay: i * 0.12 }} />)}
          </div>
          <div className="ad-stage-list" role="table" aria-label="Deals by stage">
            {byStage.map((s, i) => (
              <div key={s.id} role="row" className={`ad-stage t-${TONE[s.outcome]}`} title={`${s.label}: ${plural(s.count, "deal")}, ${money(s.amount)}`}>
                <span role="rowheader">{s.label}</span>
                <span className="bar" role="presentation"><motion.span initial={{ width: 0 }} whileInView={{ width: `${(s.count / most) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1, ease: EASE, delay: 0.15 + i * 0.06 }} /></span>
                <b role="cell">{s.count}</b>
                <small role="cell">{money(s.amount)}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

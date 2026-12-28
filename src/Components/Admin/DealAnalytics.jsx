import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CircleDot, Target, Trophy, XCircle } from "lucide-react";
import { EmptyState } from "../Shared/ListUI";
import { ErrorState, Panel } from "./AdminUI";
import { Counted, EASE } from "./Motion";
import { Segmented } from "../Shared/PortfolioUI";
import { dealOutcome, pipelineOf, stageLabel } from "../../Services/dealsApi";
import { formatCurrency_lac_crore as money } from "../../Utils/Functions/utils";
import { plural } from "../../Utils/adminFormat";

const MEASURES = [{ value: "amount", label: "Value" }, { value: "count", label: "Deals" }];
const MONTHS = 6;
const valueOf = (deal) => Number(deal.deal_value) || 0;
const summary = (rows) => ({ count: rows.length, amount: rows.reduce((sum, r) => sum + valueOf(r), 0) });
const share = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
// The bars start with the chart: a bar that is still clipped away never counts as being in view itself.
const GROW = { off: { "--grow": 0 }, on: (i) => ({ "--grow": 1, transition: { duration: 0.9, ease: EASE, delay: i * 0.07 } }) };
const view = { once: true, amount: 0.3 };

/** The deal pipeline: headline figures, how far deals get, what came in each month and the biggest ones still open. */
export default function DealAnalytics({ state }) {
  const { data, error, reload } = state;
  const [measure, setMeasure] = useState("amount");
  const rows = data?.rows || [];
  const partial = data && data.paging.total > rows.length;
  const by = (outcome) => rows.filter((r) => dealOutcome(r) === outcome);

  return (
    <>
      <Panel
        index={2} title="Deal pipeline" text={data ? `How far your deals get, stage by stage${partial ? `, from the latest ${rows.length} of ${data.paging.total}` : ""}` : "Loading deals"}
        action={(
          <div className="ad-row" style={{ flexWrap: "wrap" }}>
            <Segmented ariaLabel="Measure" layoutId="deal-measure" value={measure} onChange={setMeasure} options={MEASURES} />
            <Link to="/admin/deals" className="dx-btn dx-btn-ghost dx-btn-sm">All deals <ArrowRight size={14} /></Link>
          </div>
        )}
      >
        {error && <ErrorState message={error} onRetry={reload} />}
        {!data && !error && <div className="ad-skel" style={{ height: 460 }} />}
        {data && rows.length === 0 && <EmptyState icon={CircleDot} title="No deals yet" text="The pipeline fills up as deals are added." />}
        {rows.length > 0 && <><Headline open={summary(by("open"))} won={summary(by("won"))} lost={summary(by("lost"))} /><Stages rows={rows} measure={measure} /></>}
      </Panel>
      {rows.length > 0 && (
        <div className="da-pair">
          <Panel index={3} title="New deals by month" text={`${measure === "amount" ? "Value" : "Number"} of deals added in the last ${MONTHS} months`}><Months rows={rows} measure={measure} /></Panel>
          <Panel index={4} title="Largest open deals" text="Where the biggest wins are waiting"><Largest rows={by("open")} /></Panel>
        </div>
      )}
    </>
  );
}

function Headline({ open, won, lost }) {
  const closed = won.count + lost.count;
  const items = [
    { label: "Open", icon: CircleDot, tone: "brand", value: open.amount, format: money, note: plural(open.count, "deal") },
    { label: "Won", icon: Trophy, tone: "ok", value: won.amount, format: money, note: plural(won.count, "deal") },
    { label: "Lost", icon: XCircle, tone: "bad", value: lost.amount, format: money, note: plural(lost.count, "deal") },
    { label: "Win rate", icon: Target, tone: "accent", value: share(won.count, closed), format: (v) => (closed ? `${Math.round(v)}%` : "–"), note: closed ? `${won.count} of ${closed} closed deals` : "No closed deals yet" },
  ];
  return (
    <dl className="da-head">
      {items.map(({ label, icon: Icon, tone, value, format, note }, i) => (
        <motion.div key={label} className={`t-${tone}`} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={view} transition={{ duration: 0.6, ease: EASE, delay: i * 0.08 }}>
          <dt><Icon size={16} />{label}</dt>
          <dd><b><Counted value={value} format={format} /></b><small>{note}</small></dd>
        </motion.div>
      ))}
    </dl>
  );
}

/** One column per stage: how much got that far, split into what has moved on and what is waiting there now. */
function Stages({ rows, measure }) {
  const isMoney = measure === "amount";
  // A deal has been through every stage before the one it is in. Lost deals don't say where they stopped, so they stay out.
  const stages = pipelineOf(rows[0]).stages.filter((s) => dealOutcome({ deal_stage_id: s.id }) !== "lost").map((s) => ({ id: s.id, label: s.label, won: dealOutcome({ deal_stage_id: s.id }) === "won", deals: rows.filter((r) => r.deal_stage_id === s.id) }));
  stages.forEach((s, i) => { s.here = summary(s.deals); s.reached = summary(stages.slice(i).flatMap((x) => x.deals)); });
  const all = stages[0].reached[measure];
  const show = (s) => (isMoney ? money(s.amount) : plural(s.count, "deal"));
  const fullest = stages.reduce((a, x, i) => (!x.won && x.here[measure] > stages[a].here[measure] ? i : a), 0);
  const [picked, setPicked] = useState(null);
  const active = picked ?? fullest;
  const s = stages[active];
  const top = [...s.deals].sort((a, b) => valueOf(b) - valueOf(a)).slice(0, 3);

  return (
    <div className="pl">
      <div className="pl-main">
        <motion.div className="pl-chart" initial="off" whileInView="on" viewport={{ once: true, amount: 0.25 }} role="group" aria-label={`How far deals get, by ${isMoney ? "value" : "number"}`}>
          {stages.map((x, i) => {
            const reached = all ? x.reached[measure] / all : 0;
            const here = x.reached[measure] ? x.here[measure] / x.reached[measure] : 0;
            return (
              <button
                key={x.id} type="button" className={`pl-stage${x.won ? " is-won" : ""}`} aria-pressed={active === i} style={{ "--reached": reached, "--here": here }}
                aria-label={`${x.label}: ${show(x.reached)} got this far, ${share(x.reached[measure], all)}%. ${plural(x.here.count, "deal")} here now, ${money(x.here.amount)}.`}
                onPointerEnter={(e) => e.pointerType !== "touch" && setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)}
              >
                <span className="pl-track">
                  <motion.span className="pl-fill" variants={GROW} custom={i}>
                    {here > 0 && !x.won && <i className="pl-here" />}
                    {(here < 1 || x.won) && reached > 0 && <i className="pl-past" />}
                  </motion.span>
                </span>
                <span className="pl-value"><b>{show(x.reached)}</b><small>{share(x.reached[measure], all)}%</small></span>
                <span className="pl-name">{x.won && <Trophy size={13} aria-hidden="true" />}{x.label}</span>
              </button>
            );
          })}
        </motion.div>
        <ul className="pl-legend"><li><i className="pl-here" />Waiting in this stage</li><li><i className="pl-past" />Moved further</li><li className="is-won"><i className="pl-past" />Won</li></ul>
      </div>
      <aside className="pl-card" aria-live="polite">
        <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
          <small>{s.won ? "Won" : picked === null ? "Most is waiting in" : "Waiting in"}</small>
          <h3>{s.label}</h3>
          <p className="pl-sum"><b>{money(s.here.amount)}</b><span>{plural(s.here.count, "deal")}</span></p>
          <div className="pl-deals">
            {top.map((d) => <Link key={d.deal_id} to={`/admin/deals/${d.deal_id}`}><span>{d.deal_name}</span><b>{valueOf(d) ? money(valueOf(d)) : "No value"}</b></Link>)}
            {top.length === 0 && <p>No deals in this stage right now.</p>}
          </div>
        </motion.div>
      </aside>
    </div>
  );
}

const W = 560, H = 200, FLOOR = H - 6;

/** Deals added per month as a line that draws itself, with a point to read on every month. */
function Months({ rows, measure }) {
  const id = useId();
  const [on, setOn] = useState(MONTHS - 1);
  const now = new Date();
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - i), 1);
    const list = rows.filter((r) => { const c = new Date(r.created_at); return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth(); });
    return { key: d.toISOString(), short: d.toLocaleDateString("en-IN", { month: "short" }), long: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }), ...summary(list) };
  });
  const most = Math.max(1, ...months.map((m) => m[measure]));
  const points = months.map((m, i) => [((i + 0.5) / MONTHS) * W, FLOOR - (m[measure] / most) * (H - 34)]);
  const line = points.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = points[i - 1], c = (px + x) / 2; return `C${c} ${py} ${c} ${y} ${x} ${y}`; }).join("");
  const m = months[on];
  return (
    <div className="mo">
      <p className="mo-read"><b>{measure === "amount" ? money(m.amount) : m.count}</b><span>{m.long} · {measure === "amount" ? plural(m.count, "deal") : money(m.amount)}</span></p>
      <div className="mo-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--brand)" stopOpacity=".34" /><stop offset="1" stopColor="var(--brand)" stopOpacity="0" /></linearGradient></defs>
          {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2={W} y1={FLOOR * y} y2={FLOOR * y} className="mo-grid" />)}
          <line x1="0" x2={W} y1={FLOOR} y2={FLOOR} className="mo-base" />
          <motion.path key={`a${measure}`} d={`${line}L${points[MONTHS - 1][0]} ${FLOOR}L${points[0][0]} ${FLOOR}Z`} fill={`url(#${id})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={view} transition={{ duration: 0.9, delay: 0.7 }} />
          <motion.path key={`l${measure}`} d={line} className="mo-line" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={view} transition={{ duration: 1.5, ease: EASE }} />
        </svg>
        {months.map((x, i) => (
          <button key={x.key} type="button" className="mo-month" aria-pressed={on === i} aria-label={`${x.long}: ${plural(x.count, "deal")}, ${money(x.amount)}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)}>
            <motion.i style={{ top: `calc((100% - 28px) * ${points[i][1] / H})` }} initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={view} transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.3 + i * 0.16 }} />
            <span>{x.short}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Largest({ rows }) {
  const list = [...rows].filter(valueOf).sort((a, b) => valueOf(b) - valueOf(a)).slice(0, 5);
  if (!list.length) return <EmptyState icon={Trophy} title="No open deals with a value" text="Add a value to a deal to see it here." />;
  return (
    <ol className="lg">
      {list.map((d, i) => (
        <motion.li key={d.deal_id} initial={{ opacity: 0, x: 24 }} whileInView={{ opacity: 1, x: 0 }} viewport={view} transition={{ duration: 0.55, ease: EASE, delay: i * 0.08 }}>
          <Link to={`/admin/deals/${d.deal_id}`}>
            <span className="lg-name"><b>{d.deal_name}</b><small>{stageLabel(d)}</small></span>
            <b className="lg-value">{money(valueOf(d))}</b>
            <span className="lg-bar"><motion.i initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={view} transition={{ duration: 1.1, ease: EASE, delay: 0.2 + i * 0.09 }} style={{ width: `${(valueOf(d) / valueOf(list[0])) * 100}%` }} /></span>
          </Link>
        </motion.li>
      ))}
    </ol>
  );
}

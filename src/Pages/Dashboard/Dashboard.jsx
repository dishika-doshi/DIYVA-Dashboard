import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, animate as fmAnimate } from "framer-motion";
import { useRecoilValue } from "recoil";
import {
  ArrowRight, FileSearch, FolderOpen, ClipboardCheck, Wind, Grid3x3, AlertTriangle,
  PauseCircle, FileCheck2, RefreshCw, CheckCircle2,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { userDetailsState } from "../../State/User";
import PrefabLine from "../../Components/Dashboard/PrefabLine";
import useIsNarrow from "../../hooks/useIsNarrow";
import { CountUp } from "../../Components/Shared/PremiumUI";
import { useReplayInView } from "../../hooks/useReplayInView";
import { useActiveProject } from "../Engineering/useActiveProject";
import { useDashboardData } from "./useDashboardData";
import "./dashboard.css";

const EASE = [0.22, 1, 0.36, 1];
// Every block rises into place the first time it scrolls into view; `custom` staggers siblings.
const item = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: i * 0.07 } }),
};
const reveal = { variants: item, initial: "hidden", whileInView: "show", viewport: { once: true, amount: 0.12 } };

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const STATUS_META = {
  active: { label: "Active", color: "var(--c-info)" },
  on_hold: { label: "On hold", color: "var(--c-warn)" },
  completed: { label: "Completed", color: "var(--c-ok)" },
  other: { label: "Other", color: "var(--c-muted)" },
};
const projectColor = (s) => {
  const v = String(s || "").toLowerCase();
  return v === "completed" ? "var(--c-ok)" : v === "on_hold" ? "var(--c-warn)" : "var(--c-info)";
};

const Tip = ({ active, payload, label }) =>
  active && payload?.length ? (
    <div className="chart-tip">
      <b>{label || payload[0].name}</b>
      {payload.map((p) => (
        <div key={p.dataKey || p.name} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
          <span className="swatch" style={{ background: p.color || p.payload?.fill }} />
          {p.name}: <b>{p.value}</b>
        </div>
      ))}
    </div>
  ) : null;

function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <motion.section {...reveal} className={`dx-card panel ${className}`}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">{title}</h2>
          {subtitle && <p className="panel-sub">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

/* ---------- Scroll-down chart animations ----------
   Charts sit in their final state. They animate from zero only when they come into view while scrolling DOWN
   (see useReplayInView); `key={replay}` remounts them so the animation restarts. */

// Number that counts up from 0 when `play`, otherwise just shows the value.
function Count({ value, suffix = "", play }) {
  const target = Math.round(value) || 0;
  const [shown, setShown] = useState(play ? 0 : target);
  useEffect(() => {
    if (!play) { setShown(target); return undefined; }
    const c = fmAnimate(0, target, { duration: 0.9, ease: "easeOut", onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [target, play]);
  return <>{shown}{suffix}</>;
}

function ProgressRow({ project, meta, pct, index, onOpen, onExtract }) {
  const { ref, replay, play } = useReplayInView(0.7);
  return (
    <div className="prog-row" ref={ref}>
      <div style={{ minWidth: 0 }}>
        <button className="prog-name" onClick={onOpen}>{project.project_name}</button>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{project.client_company_name || "—"} · {meta.label}</div>
      </div>
      <button className="mini-btn" onClick={onExtract} aria-label={`Extract a file for ${project.project_name}`}>
        <FileSearch size={14} /> Extract
      </button>
      <div className="prog-track">
        <div className="prog-bar">
          <motion.span
            key={replay} style={{ background: projectColor(project.status) }}
            initial={play ? { width: "0%" } : false} animate={{ width: `${pct}%` }}
            transition={{ duration: 1.1, ease: EASE, delay: play ? index * 0.09 : 0 }}
          />
        </div>
        <span className="prog-pct"><Count key={replay} value={pct} suffix="%" play={play} /></span>
      </div>
    </div>
  );
}

function ClosestRow({ project, onOpen }) {
  const { ref, replay, play } = useReplayInView(0.9);
  return (
    <button ref={ref} type="button" className="prog-row" style={{ width: "100%", gridTemplateColumns: "minmax(0,1fr) auto", background: "none", border: "none", borderTop: "none", cursor: "pointer", padding: "10px 8px" }} onClick={onOpen}>
      <span className="prog-name" style={{ pointerEvents: "none" }}>{project.project_name}</span>
      <span className="prog-pct"><Count key={replay} value={Number(project.completion_percentage) || 0} suffix="%" play={play} /></span>
    </button>
  );
}

// Donut: slices sweep in, hovering a slice or a legend row isolates it and the centre switches to that slice's count.
function StatusDonut({ donut, avgProgress, statusCount }) {
  const { ref, replay, fresh, play } = useReplayInView(0.4);
  const [hover, setHover] = useState(null);
  const total = donut.reduce((n, d) => n + d.value, 0) || 1;
  const hovered = donut.find((d) => d.key === hover);
  const legendKeys = Object.entries(STATUS_META).filter(([k]) => k !== "other" || statusCount.other > 0);

  return (
    <div ref={ref} style={{ display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap", justifyContent: "center" }}>
      <div style={{ position: "relative", width: 190, height: 190 }}>
        <ResponsiveContainer key={replay} width="100%" height="100%">
          <PieChart>
            <Pie
              data={donut} dataKey="value" nameKey="name" innerRadius={62} outerRadius={90} paddingAngle={2}
              stroke="var(--surface)" strokeWidth={2}
              isAnimationActive={play} animationBegin={120} animationDuration={1300} animationEasing="ease-out"
              onMouseEnter={(_, i) => setHover(donut[i]?.key ?? null)} onMouseLeave={() => setHover(null)}
            >
              {donut.map((d) => (
                <Cell key={d.key} fill={d.color} fillOpacity={hover && hover !== d.key ? 0.25 : 1} style={{ transition: "fill-opacity .25s", outline: "none" }} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          {hovered ? (
            <>
              <span className="dash-display" style={{ fontSize: 40, fontWeight: 600, lineHeight: 1, color: hovered.color }}>{hovered.value}</span>
              <span style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>{hovered.name} · {Math.round((hovered.value / total) * 100)}%</span>
            </>
          ) : (
            <>
              <span className="dash-display" style={{ fontSize: 40, fontWeight: 600, lineHeight: 1, color: "var(--text)" }}>
                <Count key={replay} value={avgProgress} suffix="%" play={play} />
              </span>
              <span style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>avg. progress</span>
            </>
          )}
        </div>
      </div>
      <div className="legend" style={{ minWidth: 170, flex: 1 }}>
        {legendKeys.map(([k, m], i) => (
          <motion.div
            className="legend-row legend-hover" key={`${k}-${replay}`} tabIndex={0}
            initial={play ? { opacity: 0, x: 16 } : false} animate={{ opacity: hover && hover !== k ? 0.4 : 1, x: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: fresh && !hover ? 0.5 + i * 0.1 : 0 }}
            onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(k)} onBlur={() => setHover(null)}
          >
            <span className="swatch" style={{ background: m.color }} />{m.label}
            <span className="legend-share">{Math.round(((statusCount[k] || 0) / total) * 100)}%</span>
            <b><Count value={statusCount[k] || 0} play={play} /></b>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// Stacked bars build up outcome by outcome (completed, then in progress, then failed); legend items isolate one outcome.
function RunsChart({ data }) {
  // Out of view the bars sit at zero; they grow the first time the block scrolls into view.
  const { ref, inView, replay } = useReplayInView(0.35, "any");
  const [focus, setFocus] = useState(null);
  const series = [
    { key: "completed", name: "Completed", color: "var(--c-ok)" },
    { key: "running", name: "In progress", color: "var(--c-info)" },
    { key: "failed", name: "Failed", color: "var(--c-bad)", radius: [5, 5, 0, 0] },
  ];
  const peak = Math.max(0, ...data.map((d) => (d.completed || 0) + (d.running || 0) + (d.failed || 0)));
  const yMax = peak <= 4 ? 4 : Math.ceil(peak / 5) * 5; // fixed scale so the axis does not jump while the bars are at zero
  const shown = inView ? data : data.map((d) => ({ ...d, completed: 0, running: 0, failed: 0 }));
  return (
    <div ref={ref}>
      <div style={{ height: 250 }}>
        <ResponsiveContainer key={inView ? `on-${replay}` : "off"} width="100%" height="100%">
          <BarChart data={shown} margin={{ top: 4, right: 8, left: -18, bottom: 0 }} barCategoryGap="32%">
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "var(--text-2)", fontSize: 13, fontWeight: 600 }} />
            <YAxis allowDecimals={false} domain={[0, yMax]} tickLine={false} axisLine={false} tick={{ fill: "var(--text-3)", fontSize: 12 }} />
            <Tooltip content={<Tip />} cursor={{ fill: "var(--surface-3)", opacity: 0.6 }} />
            {series.map((s, i) => (
              <Bar
                key={s.key} dataKey={s.key} name={s.name} stackId="r" fill={s.color} radius={s.radius}
                stroke="var(--surface)" strokeWidth={2} fillOpacity={focus && focus !== s.key ? 0.2 : 1}
                isAnimationActive={inView} animationBegin={i * 450} animationDuration={900} animationEasing="ease-out"
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 10 }}>
        {series.map((s) => (
          <span
            key={s.key} className="legend-row legend-hover" tabIndex={0}
            onMouseEnter={() => setFocus(s.key)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(s.key)} onBlur={() => setFocus(null)}
          >
            <span className="swatch" style={{ background: s.color }} />{s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

// Pipeline: segments grow out from the left in order, so the flow reads approved -> awaiting -> processing -> failed.
function PipelineFlow({ segments, counts, total }) {
  // Out of view everything sits at zero; the flow plays the first time the block scrolls into view.
  const { ref, inView, replay } = useReplayInView(0.5, "any");
  const k = inView ? `on-${replay}` : "off";
  const visible = segments.filter((s) => counts[s.key] > 0);
  return (
    <div ref={ref}>
      <div className="seg-bar" role="img" aria-label={segments.map((s) => `${counts[s.key]} ${s.label}`).join(", ")}>
        {visible.map((s, i) => (
          <motion.span
            key={`${s.key}-${k}`} style={{ background: s.color }} title={`${s.label}: ${counts[s.key]}`}
            initial={inView ? { flexGrow: 0, opacity: 0 } : false} animate={{ flexGrow: inView ? counts[s.key] : 0, opacity: inView ? 1 : 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: inView ? i * 0.14 : 0 }}
          />
        ))}
        {total === 0 && <span style={{ flexGrow: 1, background: "var(--surface-3)" }} />}
      </div>
      <div className="legend" style={{ marginTop: 22 }}>
        {segments.map((s, i) => (
          <motion.div
            className="legend-row" key={`${s.key}-${k}`}
            initial={inView ? { opacity: 0, x: 16 } : false} animate={{ opacity: inView ? 1 : 0, x: inView ? 0 : 16 }}
            transition={{ duration: 0.5, ease: EASE, delay: inView ? 0.35 + i * 0.1 : 0 }}
          >
            <span className="swatch" style={{ background: s.color }} />{s.label}
            <b><Count key={k} value={inView ? counts[s.key] : 0} play={inView} /></b>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useRecoilValue(userDetailsState);
  const stacked = useIsNarrow(1240);
  const { select } = useActiveProject();
  const { loading, error, data, reload } = useDashboardData();
  const fullName = [user?.first_name, user?.last_name].map((v) => (v || "").trim()).filter(Boolean).join(" ") || "there";

  const donut = useMemo(
    () => (data ? Object.entries(data.statusCount).filter(([, n]) => n > 0).map(([k, n]) => ({ key: k, name: STATUS_META[k].label, value: n, color: STATUS_META[k].color })) : []),
    [data]
  );
  const runsChart = useMemo(
    () => data && [
      { name: "Wind load", ...data.runs.wind },
      { name: "Purlin & girt", ...data.runs.purlin },
      { name: "Design sheets", ...data.runs.des },
    ],
    [data]
  );

  // Unfinished projects stand along the production line, as far as they are complete.
  const line = useMemo(
    () => (data?.projects || []).filter((p) => String(p.status).toLowerCase() !== "completed").map((p) => (
      { id: p.project_id, title: p.project_name, done: Math.max(0, Math.min(100, Math.round(Number(p.completion_percentage) || 0))), to: `/projects/${p.project_id}` }
    )),
    [data]
  );

  const extractFor = (project) => {
    select(project);
    navigate(`/projects/${project.project_id}/extraction`);
  };

  if (error) {
    return (
      <div className="dash-page">
        <div className="dx-card" style={{ padding: 48, textAlign: "center" }}>
          <AlertTriangle size={36} style={{ color: "var(--bad)", margin: "0 auto 12px", display: "block" }} />
          <h2 className="panel-title">The dashboard could not load</h2>
          <p className="panel-sub" style={{ marginBottom: 18 }}>{error}</p>
          <button className="dx-btn dx-btn-primary" onClick={reload}><RefreshCw size={15} /> Try again</button>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="dash-page dash-grid" aria-busy="true" aria-label="Loading dashboard">
        <div className="skeleton" style={{ height: 395, borderRadius: 32 }} />
        <div className="skeleton" style={{ height: 170, borderRadius: 24 }} />
        <div className="dash-grid dash-row-split"><div className="skeleton" style={{ height: 380, borderRadius: 24 }} /><div className="skeleton" style={{ height: 380, borderRadius: 24 }} /></div>
      </div>
    );
  }

  const { projects, statusCount, avgProgress, docStatus, runs, counts, qrfReady, attention, docs } = data;
  const pending = docStatus.pending;
  const designTotal = counts.purlin + counts.des;
  const recent = [...projects].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  const docTotal = docs.length;
  const closest = projects
    .filter((p) => String(p.status).toLowerCase() === "active" && (Number(p.completion_percentage) || 0) < 100)
    .sort((a, b) => (Number(b.completion_percentage) || 0) - (Number(a.completion_percentage) || 0))
    .slice(0, 3);
  const stops = [
    { icon: FolderOpen, name: "Projects", value: projects.length, meta: `${statusCount.active} active`, to: "/projects" },
    { icon: FileSearch, name: "Extraction", value: docTotal, meta: `${pending} to verify`, to: "/extraction" },
    { icon: ClipboardCheck, name: "QRF", value: qrfReady, meta: "ready to calculate", to: "/qrf" },
    { icon: Wind, name: "Wind Screen", value: counts.wind, meta: `${runs.wind.completed} done, ${runs.wind.failed} failed`, to: "/wind-screen" },
    { icon: Grid3x3, name: "Purlin & Girt", value: designTotal, meta: `${plural(counts.purlin, "design")}, ${plural(counts.des, "sheet")}`, to: "/purlin-girt" },
  ];
  const docSegments = [
    { key: "approved", label: "Approved", color: "var(--c-ok)" },
    { key: "pending", label: "Awaiting verification", color: "var(--c-warn)" },
    { key: "processing", label: "Processing", color: "var(--c-info)" },
    { key: "failed", label: "Failed", color: "var(--c-bad)" },
  ];

  return (
    <div className="dash-page dash-grid">
      <motion.section {...reveal} className="dash-hero" aria-labelledby="dash-hello">
        <PrefabLine projects={line} stacked={stacked} />
        {line.length > 0 && <span className="dash-line-hint">Your projects on the line, from design to dispatch, by how complete they are</span>}
        <div className="dash-hero-copy">
          <h1 id="dash-hello">
            <span className="dash-greet">{greeting()},</span>
            <span className="dash-name">{fullName}</span>
          </h1>
          <p>
            {plural(projects.length, "project")} in the pipeline, {statusCount.active} active.{" "}
            {pending > 0
              ? `${plural(pending, "document")} ${pending === 1 ? "is" : "are"} waiting for your verification.`
              : "Nothing is waiting for verification."}
          </p>
          <div className="dash-hero-actions">
            <button type="button" className="btn-brass" onClick={() => navigate("/extraction")}><FileSearch size={19} /> Extract a file</button>
            <button type="button" className="btn-line" onClick={() => navigate("/projects")}>View projects <ArrowRight size={16} /></button>
          </div>
        </div>
        <div className="dash-strip">
          {stops.map(({ icon: Icon, name, value, meta, to }, i) => (
            <motion.div key={name} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.45 + i * 0.08 }}>
              <button type="button" className="dash-stop" onClick={() => navigate(to)} aria-label={`${name}: ${value}, ${meta}`}>
                <Icon size={23} /><b><CountUp value={value} /></b><span>{name}<small>{meta}</small></span>
              </button>
            </motion.div>
          ))}
        </div>
      </motion.section>

      <Panel
        title="Needs your attention"
        subtitle={attention.length ? `${plural(attention.length, "item")} to look at${attention.length > 3 ? ", the first 3 shown here" : ""}` : "You're all caught up"}
      >
        {attention.length === 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--text-2)", fontSize: 14 }}>
            <CheckCircle2 size={22} style={{ color: "var(--ok)" }} /> No documents to verify, no failures, no projects on hold.
          </div>
        ) : (
          <div className="attn-list">
            {attention.slice(0, 3).map((a, i) => {
              const Icon = a.kind === "review" ? FileCheck2 : a.kind === "hold" ? PauseCircle : AlertTriangle;
              return (
                <button
                  key={`${a.kind}-${i}`} type="button" className="attn-item"
                  onClick={() => { if (a.kind !== "hold") select(a.project); navigate(a.to); }}
                >
                  <span className={`attn-dot ${a.tone}`}><Icon size={18} /></span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{a.title}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.meta}</span>
                  </span>
                  <ArrowRight size={16} style={{ color: "var(--text-3)", flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="dash-grid dash-row-split">
        <Panel
          title="Project progress"
          subtitle="5 most recent projects"
          action={<button className="link-btn" onClick={() => navigate("/projects")}>All projects <ArrowRight size={14} /></button>}
        >
          {recent.length === 0 ? (
            <p className="panel-sub">No projects yet. Create one from the Projects page.</p>
          ) : (
            recent.map((p, i) => {
              const pct = Math.max(0, Math.min(100, Number(p.completion_percentage) || 0));
              const meta = STATUS_META[String(p.status).toLowerCase()] || STATUS_META[p.status === "on_hold" ? "on_hold" : "active"];
              return (
                <ProgressRow
                  key={p.project_id} project={p} meta={meta} pct={pct} index={i}
                  onOpen={() => navigate(`/projects/${p.project_id}`)} onExtract={() => extractFor(p)}
                />
              );
            })
          )}
        </Panel>

        <Panel title="Projects by status" subtitle={`${plural(projects.length, "project")} in total`}>
          <StatusDonut donut={donut} avgProgress={avgProgress} statusCount={statusCount} />
          {closest.length > 0 && (
            <div style={{ marginTop: 26, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
              <p className="panel-sub" style={{ margin: "0 0 10px", fontWeight: 700, color: "var(--text-2)" }}>Closest to completion</p>
              {closest.map((p) => (
                <ClosestRow key={p.project_id} project={p} onOpen={() => navigate(`/projects/${p.project_id}`)} />
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="dash-grid dash-row-split">
        <Panel title="Calculation runs" subtitle="Wind load, purlin & girt and design sheets, by outcome">
          <RunsChart data={runsChart} />
        </Panel>

        <Panel
          title="Extraction pipeline"
          subtitle={`${plural(docTotal, "document")} across all projects`}
          action={<button className="link-btn" onClick={() => navigate("/extraction")}>Open extraction <ArrowRight size={14} /></button>}
        >
          <PipelineFlow segments={docSegments} counts={docStatus} total={docTotal} />
          <button type="button" className="dx-btn dx-btn-primary" style={{ marginTop: 26, width: "100%" }} onClick={() => navigate("/extraction")}>
            <FileSearch size={17} /> Extract a file
          </button>
        </Panel>
      </div>
    </div>
  );
}
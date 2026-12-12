import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  AlertTriangle, ArrowLeft, Building2, Calculator, ChevronDown, Compass, Copy, Download, FileText,
  Grid3x3, ImageOff, Info, Loader2, MapPin, RefreshCw, Wind, X, ZoomIn,
} from "lucide-react";
import {
  listDirectRuns, listWindApiRuns, loadEvidenceImage, readCachedWindResult, cacheWindResult, waitForWindResults, windApiConfigured,
} from "../../Services/windApi";
import { NUMBER_FIELDS } from "../../Services/windFields";
import { fmtDate } from "./Bits";
import { CompassRose, CorridorMarkers, DirectionBadge } from "./EvidenceOverlay";
import { describeCorridor, extractCorridor, projectCorridor } from "../../Utils/evidenceGeo";

/* ---------------- helpers ---------------- */

const lower = (s) => String(s).toLowerCase();
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const field = (obj, ...names) => {
  if (!isObj(obj)) return undefined;
  for (const name of names) {
    const key = Object.keys(obj).find((candidate) => lower(candidate) === lower(name));
    if (key !== undefined && !isEmpty(obj[key])) return obj[key];
  }
  return undefined;
};

/** First value stored under `key` anywhere in the response (case-insensitive, shallowest wins). */
function find(tree, key) {
  const k = lower(key);
  const queue = [tree];
  while (queue.length) {
    const d = queue.shift();
    if (Array.isArray(d)) { queue.push(...d.filter((x) => x && typeof x === "object")); continue; }
    if (d && typeof d === "object") {
      const hit = Object.keys(d).find((x) => lower(x) === k);
      if (hit !== undefined && d[hit] !== null && d[hit] !== undefined) return d[hit];
      queue.push(...Object.values(d).filter((x) => x && typeof x === "object"));
    }
  }
  return undefined;
}

const round3 = (n) => Math.round(n * 1000) / 1000;
const isEmpty = (v) => v === null || v === undefined || v === "";
const show = (v, unit = "") => {
  if (isEmpty(v)) return "Not provided";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return `${round3(v)}${unit ? ` ${unit}` : ""}`;
  return `${v}${unit && !Number.isNaN(Number(v)) ? ` ${unit}` : ""}`;
};
const label = (k) => String(k).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const confidenceTone = (c) => (c === "high" ? "dx-chip-ok" : c === "medium" ? "dx-chip-warn" : c ? "dx-chip-bad" : "");

const downloadJson = (obj, name) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ---------------- small building blocks ---------------- */

function Card({ title, icon: Icon, badge, children, collapsible = false, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="wx-card">
      <header className={`wx-card-head ${collapsible ? "is-click" : ""}`} onClick={collapsible ? () => setOpen((o) => !o) : undefined}>
        {Icon && <Icon size={17} className="wx-card-ico" />}
        <h2>{title}</h2>
        {badge}
        {collapsible && <ChevronDown size={18} className={`wx-chev ${open ? "is-open" : ""}`} />}
      </header>
      {(!collapsible || open) && <div className="wx-card-body">{children}</div>}
    </section>
  );
}

const Rows = ({ items }) => {
  const rows = items.filter(([, v]) => v !== undefined);
  if (!rows.length) return null;
  return (
    <div className="wx-rows">
      {rows.map(([k, v]) => (
        <div key={k} className="wx-row"><span>{k}</span><b>{v}</b></div>
      ))}
    </div>
  );
};

const Tile = ({ name, value, unit, tone = "brand", note }) => (
  <div className={`wx-tile wx-tile--${tone}`}>
    <span className="wx-tile-name">{name}</span>
    <span className="wx-tile-val">{value}{unit && <small>{unit}</small>}</span>
    {note && <span className="wx-tile-note">{note}</span>}
  </div>
);

function Table({ head, rows, align = [] }) {
  if (!rows.length) return null;
  return (
    <div className="wx-table-wrap">
      <table className="wx-table">
        <thead><tr>{head.map((h, i) => <th key={i} style={{ textAlign: align[i] || "left" }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} style={{ textAlign: align[j] || "left" }}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function overviewTileFallback(overviewUrl, tiles) {
  const tileUrl = tiles[0]?.url;
  if (!tileUrl) return undefined;
  try {
    const fallback = new URL(tileUrl);
    const visible = new URL(overviewUrl).searchParams.get("visible")
      ?.split("|")
      .map((point) => point.split(",").map(Number));
    if (visible?.length >= 2 && visible.slice(0, 2).every((point) => point.length === 2 && point.every(Number.isFinite))) {
      fallback.searchParams.set("lat", String((visible[0][0] + visible[1][0]) / 2));
      fallback.searchParams.set("lng", String((visible[0][1] + visible[1][1]) / 2));
      fallback.searchParams.set("zoom", "10");
      fallback.searchParams.set("size", "640x640");
    }
    return fallback.href;
  } catch {
    return tileUrl;
  }
}

/**
 * A real picture for an image link. Click to enlarge; falls back to a message when the link cannot be loaded.
 * `geo` ({ wind, windLabel, corridor, info }) adds the direction badge and S -> E corridor to the picture;
 * `compass` adds the north-up compass.
 */
function Photo({ url: rawUrl, fallbackUrl, caption, geo, compass = false }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [big, setBig] = useState(false);
  const [sourceIndex, setSourceIndex] = useState(0);
  const sources = useMemo(
    () => [rawUrl, fallbackUrl].filter((source, i, all) => source && all.indexOf(source) === i),
    [rawUrl, fallbackUrl],
  );
  useEffect(() => {
    let alive = true;
    setFailed(false);
    setUrl("");
    if (sourceIndex >= sources.length) {
      setFailed(true);
      return () => { alive = false; };
    }
    loadEvidenceImage(sources[sourceIndex]).then(
      (u) => alive && setUrl(u),
      () => alive && setSourceIndex((current) => current + 1),
    );
    return () => { alive = false; };
  }, [sources, sourceIndex]);
  useEffect(() => {
    if (!big) return undefined;
    const onKey = (e) => e.key === "Escape" && setBig(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);
  // Pins are placed against the image that actually loaded (the overview, or its fallback map).
  const pins = useMemo(() => (geo?.corridor ? projectCorridor(sources[sourceIndex], geo.corridor) : null), [geo, sources, sourceIndex]);
  const info = geo?.info;
  const overlay = (
    <>
      {geo && <DirectionBadge wind={info?.wind} windLabel={info?.windLabel} />}
      {compass && <CompassRose />}
      {geo && <CorridorMarkers pos={pins} />}
    </>
  );
  return (
    <figure className="wx-photo">
      {failed ? (
        <div className="wx-photo-fail"><ImageOff size={22} /> Image could not be loaded</div>
      ) : !url ? (
        <div className="wx-photo-fail">Loading image…</div>
      ) : (
        <button type="button" className="wx-photo-btn" onClick={() => setBig(true)} aria-label={`Enlarge: ${caption}`}>
          <img src={url} alt={caption} loading="lazy" onError={() => setSourceIndex((current) => current + 1)} />
          {overlay}
          <span className="wx-photo-zoom"><ZoomIn size={15} /></span>
        </button>
      )}
      <figcaption>{caption}</figcaption>
      {info?.bearingLabel && (
        <figcaption className={info.mismatch ? "wx-photo-warn" : undefined}>
          Start &rarr; end runs toward {info.bearingLabel} ({Math.round(info.bearing)}&deg;); north is up.
          {info.mismatch && ` This differs from the ${Math.round(info.wind)}\u00B0 (${info.windLabel}) wind direction - check the corridor coordinates.`}
        </figcaption>
      )}
      {big && (
        <div className="wx-lightbox" role="dialog" aria-label={caption} onClick={() => setBig(false)}>
          <button type="button" className="wx-lightbox-x" aria-label="Close" onClick={() => setBig(false)}><X size={20} /></button>
          <div className="wx-lightbox-frame" onClick={(e) => e.stopPropagation()}>
            <img src={url} alt={caption} />
            {overlay}
          </div>
        </div>
      )}
    </figure>
  );
}

/* ---------------- terrain ---------------- */

function ProfileView({ prof, showEvidence = true }) {
  const ev = prof.evidence || {};
  const overview = isObj(ev.overview) ? ev.overview.url : typeof ev.overview === "string" ? ev.overview : null;
  const tiles = Array.isArray(ev.tiles) ? ev.tiles.filter((t) => t?.url) : [];
  const segs = Array.isArray(prof.terrain_segments) ? prof.terrain_segments : [];
  const cls = isObj(prof.classifications) ? prof.classifications : null;
  const clsRows = Array.isArray(cls?.classifications) ? cls.classifications : [];
  const oc = isObj(cls?.overview_classification) ? cls.overview_classification : null;
  const corridor = useMemo(() => extractCorridor(prof, overview), [prof, overview]);
  const geo = useMemo(() => ({ corridor, info: describeCorridor(corridor, prof.wind_direction_deg) }), [corridor, prof.wind_direction_deg]);
  const ocSegs = Array.isArray(oc?.segments) ? oc.segments : [];
  return (
    <div className="wx-stack">
      <div className="wx-tiles wx-tiles--4">
        <Tile name="Direction" value={`${show(prof.wind_direction_deg)}\u00B0`} tone="plain" />
        <Tile name="K2" value={show(prof.k2)} tone="plain" />
        <Tile name="Category" value={show(prof.governing_terrain_category)} tone="plain" />
        <div className="wx-tile wx-tile--plain">
          <span className="wx-tile-name">Confidence</span>
          <span className={`dx-chip ${confidenceTone(prof.confidence)}`}>{show(prof.confidence)}</span>
        </div>
      </div>
      <Rows items={[
        ["Design height", show(prof.design_height_m, "m")],
        ["Fetch", show(prof.fetch_m, "m")],
        ["Developed height hx", show(prof.developed_height_hx_m, "m")],
        ["Transition method", show(prof.transition_method)],
        ["Engineer override", isEmpty(prof.engineer_override) ? "None" : show(prof.engineer_override)],
        ["Max analysed distance", show(ev.max_analysed_distance_m, "m")],
      ]} />
      {segs.length > 0 && (
        <div>
          <h4 className="wx-sub">Terrain segments</h4>
          <Table
            head={["Cat", "Start - end (m)", "Fetch (m)", "hx (m)", "Confidence", "Reason"]}
            align={["center", "center", "center", "center", "center", "left"]}
            rows={segs.map((s) => [
              show(s.terrain_category), `${show(s.start_distance_m)} - ${show(s.end_distance_m)}`, show(s.fetch_m),
              show(s.developed_height_hx_m),
              <span key="c" className={`dx-chip ${confidenceTone(s.confidence)}`}>{show(s.confidence)}</span>, show(s.reason),
            ])}
          />
        </div>
      )}
      {showEvidence && (overview || tiles.length > 0) && (
        <div>
          <h4 className="wx-sub">Satellite evidence</h4>
          <div className="wx-photos">
            {overview && <Photo key={overview} url={overview} fallbackUrl={overviewTileFallback(overview, tiles)} geo={geo} compass caption="Evidence overview (S = start, E = end of the analysed corridor)" />}
            {tiles.map((t, i) => (
              <Photo key={`${t.url}-${i}`} url={t.url} compass caption={`Tile at ${show(t.distance_m)} m`} />
            ))}
          </div>
        </div>
      )}
      {cls && (
        <div>
          <h4 className="wx-sub">Classification</h4>
          <Rows items={[["Overall confidence", show(cls.overall_confidence)]]} />
          {cls.notes && <p className="wx-note">{cls.notes}</p>}
          <Table
            head={["#", "Distance (m)", "Lat", "Lng", "Cat", "Confidence", "Reason"]}
            align={["center", "center", "center", "center", "center", "center", "left"]}
            rows={clsRows.map((c) => [show(c.index), show(c.distance_m), show(c.lat), show(c.lng), show(c.terrain_category), show(c.confidence), show(c.reason)])}
          />
        </div>
      )}
      {oc && (
        <div>
          <h4 className="wx-sub">Corridor classification{oc.model ? ` (${oc.model})` : ""}</h4>
          {oc.notes && <p className="wx-note">{oc.notes}</p>}
          <Table
            head={["Segment", "Cat", "Start (m)", "End (m)", "Confidence", "Reason"]}
            align={["center", "center", "center", "center", "center", "left"]}
            rows={ocSegs.map((s) => [show(s.segment_index), show(s.terrain_category), show(s.approx_start_distance_m), show(s.approx_end_distance_m), show(s.confidence), show(s.reason)])}
          />
        </div>
      )}
    </div>
  );
}

function TerrainAnalysis({ profiles }) {
  const [idx, setIdx] = useState(0);
  const needsReview = profiles.some((p) => p.confidence && p.confidence !== "high");
  const cur = profiles[Math.min(idx, profiles.length - 1)];
  const gov = profiles[0];
  return (
    <Card
      title="Terrain Analysis" icon={Compass} collapsible
      badge={needsReview && <span className="dx-chip dx-chip-warn"><AlertTriangle size={12} /> Review required</span>}
    >
      <p className="wx-lead">
        Governing terrain profile: {show(gov.wind_direction_deg)}&deg; &middot; Category {show(gov.governing_terrain_category)} &middot; K2 {show(gov.k2)}
      </p>
      {profiles.length > 1 && (
        <div className="wx-tabs" role="tablist">
          {profiles.map((p, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === idx} className={i === idx ? "is-on" : ""} onClick={() => setIdx(i)}>
              {show(p.wind_direction_deg)}&deg;
              {p.confidence && p.confidence !== "high" && <i title={`${p.confidence} confidence`} />}
            </button>
          ))}
        </div>
      )}
      <ProfileView prof={cur} />
    </Card>
  );
}

/* ---------------- the page ---------------- */

export default function WindResultsPage() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(() => readCachedWindResult(runId));
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState("");
  const [why, setWhy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [run, setRun] = useState(() => listDirectRuns().find((r) => r.run_id === runId) || null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (!windApiConfigured()) throw new Error("The Wind API is not configured. Set VITE_WIND_API_URL and restart the dev server.");
      const res = await waitForWindResults(runId);
      cacheWindResult(runId, res);
      setData(res);
    } catch (e) {
      setError(e.message || "The results could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    if (!data) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (run) return;
    listWindApiRuns().then((runs) => setRun(runs.find((item) => item.run_id === runId) || null)).catch(() => {});
  }, [run, runId]);

  const view = useMemo(() => {
    if (!data) return null;
    const ri = find(data, "resolved_inputs") || {};
    const wr = find(data, "wind_results") || {};
    const profilesRaw = find(data, "terrain_profiles");
    const single = find(data, "terrain_profile");
    const profiles = (Array.isArray(profilesRaw) && profilesRaw.length ? profilesRaw : single ? [single] : []).filter(isObj);
    const prov = find(data, "provenance") || {};
    return {
      ri, wr, profiles, prov,
      pc: find(data, "pressure_coefficients"),
      mf: find(data, "member_forces"),
      s3: find(data, "staad_3d"),
      s2: find(data, "staad_2d"),
      review: find(data, "engineering_review_required"),
      scope: find(data, "scope"),
      status: find(data, "status") || "completed",
    };
  }, [data]);

  const copyJson = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2)); toast.success("Results copied."); } catch { toast.error("Could not copy."); }
  };

  const downloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const inputs = run?.inputs
        ? Object.entries(run.inputs).filter(([k]) => !["location_description", "project_id"].includes(k)).map(([k, v]) => [
            NUMBER_FIELDS[k]?.label || (k === "k4_structure_class" ? "Structure class (K4)" : label(k)),
            `${String(v)}${NUMBER_FIELDS[k]?.unit ? ` ${NUMBER_FIELDS[k].unit}` : ""}`,
          ])
        : [];
      const { downloadWindPdf } = await import("../../Utils/windPdf");
      await downloadWindPdf({ result: data, inputs, location: run?.inputs?.location_description || run?.location_description || run?.location || "", runId });
    } catch (err) {
      console.error("Wind PDF export failed:", err);
      toast.error("Could not create the PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const hero = (
    <div className="page-hero eng-hero">
      <span className="ph-tile"><Wind size={22} /></span>
      <div className="ph-titles">
        <span className="ph-eyebrow">Wind Screen</span>
        <h1>Wind Load Calculation</h1>
        <div className="wx-hero-meta">
          {view && <span className="dx-chip dx-chip-ok">{String(view.status).toLowerCase()}</span>}
          <span className="ph-sub wx-mono">Run ID: {runId}{run?.created_at ? ` \u00B7 ${fmtDate(run.created_at)}` : ""}</span>
        </div>
      </div>
      <button type="button" className="hero-btn" onClick={() => navigate("/wind-screen")}><ArrowLeft size={15} /> Back</button>
      {data && (
        <button type="button" className="hero-btn hero-btn--primary" onClick={downloadPdf} disabled={pdfBusy}>
          {pdfBusy ? <Loader2 size={15} className="tw-animate-spin" /> : <Download size={15} />} Download PDF
        </button>
      )}
    </div>
  );

  if (loading || error || !view) {
    return (
      <div className="eng-page">
        {hero}
        {loading ? (
          <div className="wx-stack">{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 120, borderRadius: 16 }} />)}</div>
        ) : (
          <div className="dx-card" style={{ padding: 32, textAlign: "center" }}>
            <div style={{ color: "var(--bad)", marginBottom: 12 }}>{error || "No results found for this run."}</div>
            <button className="dx-btn dx-btn-primary" onClick={load}><RefreshCw size={14} /> Retry</button>
          </div>
        )}
      </div>
    );
  }

  const { ri, wr, profiles, prov, pc, mf, s3, s2 } = view;
  const ka = isObj(field(wr, "ka")) ? field(wr, "ka") : null;
  const pd = isObj(field(wr, "pd")) ? field(wr, "pd") : null;
  const trib = ["rafter", "column", "purlin", "girt"].map((m) => [m, ri[`${m}_tributary_area`]]);
  const gov = profiles[0];
  const coordsOk = !isEmpty(prov.latitude) && !isEmpty(prov.longitude);
  const members = ["rafter", "column", "purlin", "girt"];
  const pcTiles = (obj) => Object.entries(obj || {}).filter(([, v]) => !isEmpty(v));
  const govCpe = [
    ["Wall 00\u00B0", pc?.governing_wall_00], ["Wall 90\u00B0", pc?.governing_wall_90], ["Roof", pc?.governing_roof],
  ].filter(([, v]) => !isEmpty(v));

  return (
    <div className="eng-page">
      {hero}
      <div className="wx-page">
        {/* Location */}
        <Card title="Location" icon={MapPin}>
          <Rows items={[
            ["Address", show(ri.location_description)],
            ["Coordinates", coordsOk ? `${show(prov.latitude)}\u00B0 N, ${show(prov.longitude)}\u00B0 E` : undefined],
            ["City", show(ri.city)], ["State", show(ri.state)],
            ["Building Elevation", show(ri.building_elevation, "m")], ["Upwind Elevation", show(ri.upwind_elevation, "m")],
            ["Upwind Distance", show(ri.upwind_distance, "m")], ["Distance to Sea", show(ri.distance_to_sea_km, "km")],
            ["Cyclone Region", show(ri.cyclone_region)], ["In Cyclone Belt", show(ri.in_cyclone_belt)],
          ]} />
        </Card>

        {/* Building dimensions */}
        <Card title="Building Dimensions" icon={Building2}>
          <Rows items={[
            ["Width", show(ri.building_width, "m")], ["Length", show(ri.building_length, "m")],
            ["Eave Height", show(ri.eave_height, "m")], ["Roof Slope", isEmpty(ri.roof_slope_ratio) ? show(undefined) : `${show(ri.roof_slope_ratio)}\u00B0`],
            ["Girt Spacing", show(ri.girt_spacing, "m")], ["Purlin Spacing", show(ri.purlin_spacing, "m")],
            ["Tributary Bay Spacing", show(ri.tributary_bay_spacing, "m")], ["Design Life", show(ri.design_life, "years")],
          ]} />
        </Card>

        {/* Tributary areas (only when the API returned them) */}
        {trib.some(([, v]) => !isEmpty(v)) && (
          <Card title="Tributary Areas" icon={Grid3x3}>
            <div className="wx-tiles wx-tiles--4">
              {trib.map(([m, v]) => <Tile key={m} name={label(m)} value={show(v)} unit={"m\u00B2"} tone="indigo" />)}
            </div>
          </Card>
        )}

        {/* Wind factors */}
        <Card title="Wind Factors (IS 875 Part 3)" icon={Calculator}>
          <Table
            head={["Factor", "Value", "Description"]}
            rows={[
              ["Vb", show(field(wr, "vb", "basic_wind_speed"), "m/s"), "Basic Wind Speed"],
              ["K1", show(field(wr, "k1", "risk_coefficient")), "Risk Coefficient"],
              ["K2", show(field(wr, "k2")), "Terrain & Height Factor"],
              ["K3", show(field(wr, "k3", "topography_factor")), "Topography Factor"],
              ["K4", show(field(wr, "k4")), "Cyclone Importance Factor"],
              ["Kd", show(field(wr, "kd", "wind_directionality")), "Wind Directionality Factor"],
              ["Kc", show(field(wr, "kc", "combination_factor")), "Combination Factor (Frames)"],
              ka && ["Ka", `R: ${show(ka.rafter)}, C: ${show(ka.column)}, P: ${show(ka.purlin)}, G: ${show(ka.girt)}`, "Area Averaging Factor"],
              !isEmpty(field(wr, "offshore_velocity_factor")) && ["Offshore Factor", show(field(wr, "offshore_velocity_factor")), "Offshore Velocity Factor"],
              !isEmpty(field(wr, "terrain_category_used")) && [
                "Terrain Category",
                <span key="t" className="wx-inline">
                  <b>{show(field(wr, "terrain_category_used"))}</b>
                  {gov?.confidence && <span className={`dx-chip ${confidenceTone(gov.confidence)}`}>{gov.confidence}</span>}
                </span>,
                <span key="d" className="wx-desc">
                  {isEmpty(field(wr, "terrain_category_discrepancy")) ? "IS 875 Table 2" : String(field(wr, "terrain_category_discrepancy"))}
                  {gov && (
                    <button type="button" className="wx-info" title="Why this terrain category?" aria-expanded={why} onClick={() => setWhy((w) => !w)}>
                      <Info size={16} />
                    </button>
                  )}
                </span>,
              ],
            ].filter(Boolean)}
          />
          {why && gov && (
            <div className="wx-why">
              <h3><Info size={16} /> Terrain category rationale</h3>
              <Rows items={[
                ["Category used", show(field(wr, "terrain_category_used"))],
                ["Category (AI estimate)", show(field(wr, "terrain_category_gemini"))],
                ["Category (vector DB)", show(field(wr, "terrain_category_vector_db"))],
                ["Wind speed source", show(prov.wind_speed_source)],
                ["Provider source", show(prov.provider_source)],
              ]} />
              {ri.terrain_description && <p className="wx-note">{String(ri.terrain_description)}</p>}
              <h4 className="wx-sub"><MapPin size={14} /> Governing directional profile</h4>
              <ProfileView prof={gov} showEvidence={false} />
              {profiles.length > 1 && (
                <p className="wx-foot">{profiles.length} directional profiles available. Use the Terrain Analysis card below to inspect each direction.</p>
              )}
            </div>
          )}
        </Card>

        {/* Terrain analysis */}
        {profiles.length > 0 && <TerrainAnalysis profiles={profiles} />}

        {/* Wind results */}
        <Card title="Wind Results" icon={Wind}>
          <div className="wx-tiles wx-tiles--3">
            <Tile name="Design Wind Speed (Vz)" value={show(field(wr, "vz"))} unit="m/s" />
            <Tile name="Design Wind Pressure (Pz)" value={show(field(wr, "pz_kn", "pz"))} unit={"kN/m\u00B2"} />
            <Tile name="Reduction Factor" value={show(field(wr, "reduction_factor"))} unit={Number(field(wr, "reduction_factor")) >= 1 ? "Height > 10m" : "Height \u2264 10m"} />
          </div>
        </Card>

        {/* Pd per member */}
        {pd && (
          <Card title="Design Wind Pressure (Pd) per Member" icon={Building2}>
            <Table
              head={["Member", "Pd (kN/m\u00B2)", "Ka Used", "Formula"]}
              rows={members.filter((m) => !isEmpty(pd[m])).map((m) => [label(m), show(pd[m]), show(ka?.[m]), "Pz \u00D7 Kd \u00D7 Ka \u00D7 Kc"])}
            />
          </Card>
        )}

        {/* Pressure coefficients */}
        {pc && (
          <Card title="Pressure Coefficients (Cpe / Cpi)" icon={Calculator}>
            <div className="wx-stack">
              {[["Wall 00\u00B0", pc.wall_00], ["Wall 90\u00B0", pc.wall_90], ["Roof", pc.roof]].filter(([, o]) => isObj(o)).map(([title, obj]) => (
                <div key={title}>
                  <h4 className="wx-cap">{title}</h4>
                  <div className="wx-tiles wx-tiles--4">
                    {pcTiles(obj).map(([k, v]) => <Tile key={k} name={k.toUpperCase()} value={show(v)} tone="green" />)}
                  </div>
                </div>
              ))}
              {govCpe.length > 0 && (
                <div>
                  <h4 className="wx-cap">Governing Cpe</h4>
                  <div className="wx-tiles wx-tiles--3">
                    {govCpe.map(([name, v]) => (
                      <Tile key={name} name={name} value={show(v)} tone={Number(v) >= 0 ? "green" : "red"} note={Number(v) >= 0 ? "pressure" : "suction / uplift"} />
                    ))}
                  </div>
                </div>
              )}
              <div className="wx-inline-stats">
                <span>Cpi: <b>{show(field(pc, "cpi"))}</b></span>
                <span>H/W: <b>{show(field(pc, "h_w"))}</b></span>
                <span>L/W: <b>{show(field(pc, "l_w"))}</b></span>
              </div>
            </div>
          </Card>
        )}

        {/* Member forces */}
        {mf && (
          <Card title="Member Forces (Critical Wind Load)" icon={Building2}>
            <Table
              head={["Member", "Critical Force (kN)", "Critical Surface"]}
              rows={members.filter((m) => isObj(mf[m])).map((m) => [label(m), show(field(mf[m], "critical_force_kn")), show(field(mf[m], "critical_surface"))])}
            />
            <details className="wx-details">
              <summary>Forces on every surface</summary>
              <Table
                head={["Surface", ...members.filter((m) => isObj(mf[m])).map((m) => `${label(m)} (kN)`)]}
                rows={[...new Set(members.flatMap((m) => Object.keys(mf[m]?.forces || {})))].map((s) => [
                  label(s), ...members.filter((m) => isObj(mf[m])).map((m) => show(mf[m]?.forces?.[s])),
                ])}
              />
            </details>
          </Card>
        )}

        {/* STAAD */}
        {(s3 || s2) && (
          <Card title="STAAD Load Files" icon={FileText} collapsible defaultOpen>
            <div className="wx-stack">
              <div className="wx-actions">
                {s3 && (
                  <button type="button" className="dx-btn dx-btn-primary" onClick={() => downloadJson(s3, `STAAD_3D_${String(runId).slice(0, 8)}.json`)}>
                    <Download size={15} /> Download STAAD 3D Load File
                  </button>
                )}
                {s2 && (
                  <button type="button" className="dx-btn dx-btn-primary" onClick={() => downloadJson(s2, `STAAD_2D_${String(runId).slice(0, 8)}.json`)}>
                    <Download size={15} /> Download STAAD 2D Load File
                  </button>
                )}
              </div>
              {[["STAAD 3D", s3], ["STAAD 2D", s2]].filter(([, o]) => isObj(o)).map(([title, o]) => {
                const loads = Array.isArray(o.member_loads) ? o.member_loads : [];
                const notes = Array.isArray(o.notes) ? o.notes : o.notes ? [o.notes] : [];
                return (
                  <div key={title}>
                    <h4 className="wx-cap">{title}{o.load_case ? ` \u00B7 ${o.load_case}` : ""}</h4>
                    <Table
                      head={["Member", "Load type", "Value", "Comment"]}
                      align={["left", "left", "right", "left"]}
                      rows={loads.map((l) => [show(l.member_range ?? l.member), show(l.load_type ?? l.type), show(l.value), show(l.comment)])}
                    />
                    {notes.map((n, i) => <p key={i} className="wx-foot">{String(n)}</p>)}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <div className="wx-bottom">
          <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={copyJson}><Copy size={14} /> Copy JSON</button>
          <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => downloadJson(data, `wind-results-${String(runId).slice(0, 8)}.json`)}>
            <Download size={14} /> Download JSON
          </button>
        </div>
      </div>
    </div>
  );
}

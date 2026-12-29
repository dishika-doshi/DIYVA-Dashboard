// Builds the "Wind calculation results" PDF. It follows Pages/Engineering/WindResultsPage.jsx section by section, with the
// same data (windResult.js), all satellite images and every load case drawn (windCases.js). Change them together.
//
// Layout: one left margin; label/value rows in two columns; tables sized to their content with a repeating header;
// running header and footer on every page.
import { loadEvidenceImage } from "../Services/windApi";
import logoUrl from "../assets/brand/wordmark-dark.png";
import { drawEvidenceOverlay } from "./evidenceCanvas";
import { compassLabel, describeCorridor, extractCorridor, overviewFallbackUrl, projectCorridor } from "./evidenceGeo";
import { caseLabel, drawWindCase, readWindCases, surfaceTable } from "./windCases";
import { evidenceImages, field, isEmpty, isObj, label, readWindResult, show } from "./windResult";

const BRAND = [11, 74, 76];
const INK = [17, 35, 31];
const MUTED = [105, 118, 112];
const LINE = [216, 212, 200];
const TINT = [246, 244, 238];
const ACCENT = [176, 138, 69];

const TONES = { in: [37, 99, 184], out: [194, 73, 29], frame: INK, node: INK, wind: INK, ground: [180, 176, 164], dim: MUTED };
const WARN = [180, 83, 9];

// jsPDF's built-in fonts are Latin-1 only; map common typographic characters and drop the rest.
const clean = (s) =>
  String(s)
    .replace(/[\u2013\u2014\u2212]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...").replace(/[^\n\r\t -~\u00A0-\u00FF]/g, "");

const fmt = (v) => {
  if (v === null || v === undefined || v === "") return "-";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
  return clean(v);
};

/* ---------------- images ---------------- */

// Decodes a usable image URL (blob: or http) on a white canvas, draws the overlay and returns a JPEG data URL,
// or null when it cannot be decoded or the canvas is blocked (cross-origin image without CORS).
function decodeToJpeg(src, overlay) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 20000);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        drawEvidenceOverlay(ctx, canvas.width, canvas.height, overlay);
        resolve({ data: canvas.toDataURL("image/jpeg", 0.88), fmt: "JPEG", ratio: img.naturalWidth / img.naturalHeight });
      } catch (e) { console.warn("[wind pdf] image could not be drawn:", e?.message); resolve(null); }
    };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = src;
  });
}

// Fetches an evidence image like the page does (API-hosted images need the Bearer token, so they come in as blobs),
// retrying once, and falls back to `spec.fallbackUrl` (backend tile centred on the corridor) when the first source fails.
// `spec` (optional): compass for every picture; for corridor overviews also the direction badge and the S -> E line.
async function loadBrowserImage(url, spec) {
  const sources = [url, spec?.fallbackUrl].filter((u, i, all) => u && all.indexOf(u) === i);
  for (const src of sources) {
    let usable = null;
    for (let attempt = 0; attempt < 2 && !usable; attempt += 1) {
      try { usable = await loadEvidenceImage(src); } catch (e) { console.warn("[wind pdf] image fetch failed:", src, e?.message); }
    }
    if (!usable) continue;
    const overlay = spec ? { compass: spec.compass, badge: spec.badge, wind: spec.wind, pins: spec.corridor ? projectCorridor(src, spec.corridor) : null } : undefined;
    const out = await decodeToJpeg(usable, overlay);
    if (out) return out;
  }
  return null;
}

async function loadLogo() {
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = logoUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return { data: canvas.toDataURL("image/png"), ratio: img.naturalWidth / img.naturalHeight };
  } catch {
    return null;
  }
}

// The pictures of one wind direction, in page order: the overview with its corridor, then the tiles.
function directionImages(prof) {
  const { overview, tiles } = evidenceImages(prof);
  const out = [];
  if (overview) {
    const corridor = extractCorridor(prof, overview);
    const info = describeCorridor(corridor, prof.wind_direction_deg);
    out.push({
      url: overview, caption: "Evidence overview (S = start, E = end of the analysed corridor)", warn: info.mismatch,
      note: info.bearingLabel ? `Start to end runs toward ${info.bearingLabel} (${Math.round(info.bearing)}\u00B0); north is up.${
        info.mismatch ? ` This differs from the ${Math.round(info.wind)}\u00B0 (${info.windLabel}) wind direction - check the corridor coordinates.` : ""}` : "",
      spec: { compass: true, badge: true, wind: info.wind, corridor, fallbackUrl: overviewFallbackUrl(overview, tiles[0]?.url) },
    });
  }
  tiles.forEach((t) => out.push({ url: t.url, caption: `Tile at ${show(t.distance_m)} m`, spec: { compass: true } }));
  return out;
}

/* ---------------- the document ---------------- */

export async function downloadWindPdf({ result, inputs = [], location = "", runId = "", loadImage = loadBrowserImage }) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const PW = pdf.internal.pageSize.getWidth();
  const PH = pdf.internal.pageSize.getHeight();
  const M = 14;
  const W = PW - M * 2;
  const BOTTOM = PH - 16;
  const RUNNING_TOP = 22;
  let y = M;

  const { ri, wr, profiles, prov, pc, mf, s3, s2, loadCases, review, scope, status } = readWindResult(result);

  // Fetch the pictures up front so rendering below stays synchronous. A few at a time: the backend fetches every
  // tile from the map provider, and eight at once can time out.
  const evidence = profiles.map((prof) => ({ prof, items: directionImages(prof) }));
  const queue = evidence.flatMap((e) => e.items);
  const total = queue.length;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const item = queue.shift();
      item.img = await loadImage(item.url, item.spec);
    }
  }));
  const missing = evidence.flatMap((e) => e.items).filter((it) => !it.img).length;
  const logo = await loadLogo();

  const setText = (size, bold = false, color = INK) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
  };
  const put = (s, x, yy, { size = 9, bold = false, color = INK, align = "left" } = {}) => {
    setText(size, bold, color);
    pdf.text(s, x, yy, { align });
  };
  const wrap = (s, width, size, bold = false) => {
    setText(size, bold);
    return pdf.splitTextToSize(s, Math.max(width, 5));
  };
  const widthOf = (s, size, bold = false) => { setText(size, bold); return pdf.getTextWidth(s); };

  const runningHeader = () => {
    if (logo) pdf.addImage(logo.data, "PNG", M, 8, 6.5 * logo.ratio, 6.5);
    put(`Wind calculation results  |  Run ${clean(runId || "-")}`, PW - M, 12.5, { size: 8, color: MUTED, align: "right" });
    pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.line(M, 17, PW - M, 17);
    return RUNNING_TOP;
  };
  const newPage = () => { pdf.addPage(); y = runningHeader(); };
  const ensure = (h) => { if (y + h > BOTTOM) newPage(); };

  /* ---- first-page header ---- */
  if (logo) pdf.addImage(logo.data, "PNG", M, y - 1, 15 * logo.ratio, 15);
  put("Wind calculation results", PW - M, y + 6, { size: 17, bold: true, color: BRAND, align: "right" });
  put(`Run ${clean(runId || "-")}`, PW - M, y + 12, { size: 8.5, color: MUTED, align: "right" });
  put(`Generated ${new Date().toLocaleString()}`, PW - M, y + 16.5, { size: 8.5, color: MUTED, align: "right" });
  y += 21;
  pdf.setDrawColor(...BRAND); pdf.setLineWidth(0.7); pdf.line(M, y, PW - M, y);
  y += 6;
  if (location) {
    put(`Location   ${clean(location)}`, M, y + 1, { size: 10, bold: true });
    y += 8;
  }

  /* ---- headline numbers ---- */
  const headline = [
    ["Basic wind speed (Vb)", field(wr, "vb", "basic_wind_speed"), "m/s"],
    ["Design wind speed (Vz)", field(wr, "vz"), "m/s"],
    ["Design pressure (pz)", field(wr, "pz"), "N/m\u00B2"],
    ["Terrain category", field(wr, "terrain_category_used", "terrain_category"), ""],
    ["Status", status, ""],
  ].filter(([, v]) => v !== undefined);
  if (headline.length >= 2) {
    const GAP = 3;
    const tw = (W - GAP * (headline.length - 1)) / headline.length;
    headline.forEach(([name, value, unit], i) => {
      const x = M + i * (tw + GAP);
      pdf.setFillColor(...TINT); pdf.setDrawColor(...LINE); pdf.setLineWidth(0.2);
      pdf.roundedRect(x, y, tw, 15, 1.5, 1.5, "FD");
      pdf.setFillColor(...ACCENT); pdf.rect(x, y + 3, 0.9, 9, "F");
      put(clean(name), x + 3.5, y + 5, { size: 7, color: MUTED });
      put(`${fmt(value)}${unit ? ` ${unit}` : ""}`, x + 3.5, y + 11.2, { size: 11.5, bold: true, color: BRAND });
    });
    y += 21;
  }

  /* ---- headings ---- */
  const bar = (title) => {
    ensure(36);
    y += 2;
    pdf.setFillColor(...BRAND);
    pdf.roundedRect(M, y, W, 7, 1.2, 1.2, "F");
    put(clean(title), M + 3, y + 4.9, { size: 10, bold: true, color: [255, 255, 255] });
    y += 11.5;
  };
  const subhead = (title) => {
    ensure(30);
    y += 1;
    put(clean(title), M, y + 3, { size: 9.5, bold: true, color: BRAND });
    pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.line(M, y + 4.8, PW - M, y + 4.8);
    y += 8.5;
  };
  /* ---- label / value rows ---- */
  const kv = (entries) => {
    const items = entries.filter(([, v]) => v !== undefined).map(([k, v]) => ({ k: clean(k), v: fmt(v) }));
    const GAP = 8;
    const cw = (W - GAP) / 2;
    const lw = cw * 0.5;
    const vw = cw - lw - 2;
    const wide = items.filter((it) => widthOf(it.v, 9, true) > vw - 1 || widthOf(it.k, 8.5) > lw - 4);
    const compact = items.filter((it) => !wide.includes(it));

    let zebra = 0;
    for (let i = 0; i < compact.length; i += 2) {
      const row = compact.slice(i, i + 2).map((it) => ({ kl: wrap(it.k, lw - 2, 8.5), vl: wrap(it.v, vw, 9, true) }));
      const rh = Math.max(...row.map((c) => Math.max(c.kl.length, c.vl.length))) * 3.9 + 2.8;
      ensure(rh);
      if (zebra % 2 === 0) { pdf.setFillColor(...TINT); pdf.rect(M, y, W, rh, "F"); }
      row.forEach((c, j) => {
        const x = M + j * (cw + GAP);
        setText(8.5, false, MUTED); pdf.text(c.kl, x + 1.5, y + 4.2);
        setText(9, true, INK); pdf.text(c.vl, x + lw, y + 4.2);
      });
      y += rh;
      zebra += 1;
    }
    if (compact.length) {
      pdf.setDrawColor(...LINE); pdf.setLineWidth(0.2); pdf.line(M, y, PW - M, y);
      y += 3;
    }

    const lw2 = 44;
    wide.forEach((it) => {
      const vl = wrap(it.v, W - lw2 - 2, 9, it.v.length < 90);
      const kl = wrap(it.k, lw2 - 3, 8.5);
      const rh = Math.max(vl.length, kl.length) * 3.9 + 3;
      ensure(rh);
      pdf.setFillColor(...ACCENT); pdf.rect(M, y + 0.8, 0.8, rh - 1.6, "F");
      setText(8.5, false, MUTED); pdf.text(kl, M + 3, y + 4.2);
      setText(9, it.v.length < 90, INK); pdf.text(vl, M + lw2, y + 4.2);
      y += rh;
      pdf.setDrawColor(...LINE); pdf.setLineWidth(0.15); pdf.line(M, y, PW - M, y);
    });
    if (wide.length) y += 3;
  };

  /* ---- tables ---- */
  const table = (head, rows, centred = []) => {
    if (!rows.length) return;
    const cols = head.map((_, i) => i);
    const cell = (r, c) => fmt(r[c]);
    const label = (c) => clean(head[c]);
    const numeric = cols.map((c) => centred.includes(c));
    const PAD = 4;

    let size = 8;
    let widths;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const min = cols.map((c) => {
        const words = [label(c), ...rows.map((r) => cell(r, c))].flatMap((s) => String(s).split(/\s+/));
        return Math.max(...words.map((w) => widthOf(w, size, true))) + PAD;
      });
      const ideal = cols.map((c, i) => Math.max(
        min[i],
        widthOf(label(c), size, true) + PAD,
        ...rows.map((r) => Math.min(widthOf(cell(r, c), size), 90) + PAD),
      ));
      const sumMin = min.reduce((a, b) => a + b, 0);
      if (sumMin > W && attempt === 0) { size = 6.6; continue; }
      if (sumMin >= W) { widths = min.map((m) => (m / sumMin) * W); break; }
      const extra = W - sumMin;
      const need = ideal.reduce((a, b, i) => a + (b - min[i]), 0);
      if (need <= extra) {
        const spare = extra - need;
        const sumIdeal = ideal.reduce((a, b) => a + b, 0);
        widths = ideal.map((w) => w + (w / sumIdeal) * spare);
      } else {
        widths = min.map((m, i) => m + ((ideal[i] - m) * extra) / need);
      }
      break;
    }

    const lh = size * 0.4;
    const heads = cols.map((c, i) => wrap(label(c), widths[i] - PAD, size, true));
    const hh = Math.max(...heads.map((h) => h.length)) * lh + 3.2;
    const drawHead = () => {
      pdf.setFillColor(...BRAND); pdf.rect(M, y, W, hh, "F");
      setText(size, true, [255, 255, 255]);
      let x = M;
      heads.forEach((h, i) => {
        if (numeric[i]) pdf.text(h, x + widths[i] / 2, y + 4, { align: "center" }); else pdf.text(h, x + PAD / 2, y + 4);
        x += widths[i];
      });
      y += hh;
    };
    const prepared = rows.map((r) => {
      const lines = cols.map((c, i) => wrap(cell(r, c), widths[i] - PAD, size));
      return { lines, h: Math.max(...lines.map((l) => l.length)) * lh + 2.8 };
    });
    ensure(hh + prepared[0].h + 4);
    drawHead();
    prepared.forEach((row, ri) => {
      if (y + row.h > BOTTOM) { newPage(); drawHead(); }
      if (ri % 2 === 0) { pdf.setFillColor(...TINT); pdf.rect(M, y, W, row.h, "F"); }
      setText(size, false, INK);
      let x = M;
      row.lines.forEach((l, i) => {
        if (numeric[i]) pdf.text(l, x + widths[i] / 2, y + 4, { align: "center" }); else pdf.text(l, x + PAD / 2, y + 4);
        x += widths[i];
      });
      y += row.h;
    });
    pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.line(M, y, PW - M, y);
    y += 5;
  };

  /* ---- images: two per row ---- */
  const gallery = (items) => {
    const GAP = 6;
    const cw = (W - GAP) / 2;
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2).map((it) => {
        const h = it.img ? Math.min(cw / it.img.ratio, 84) : 16;
        return { ...it, h, w: it.img ? h * it.img.ratio : cw, cap: wrap(clean(it.caption), cw, 8, true), lines: it.note ? wrap(clean(it.note), cw, 7.5) : [] };
      });
      const rowH = Math.max(...pair.map((c) => c.cap.length * 3.7 + 2 + c.h + (c.lines.length ? c.lines.length * 3.4 + 2 : 0))) + 4;
      ensure(rowH);
      pair.forEach((c, j) => {
        const x = M + j * (cw + GAP);
        setText(8, true, INK); pdf.text(c.cap, x, y + 3);
        const iy = y + c.cap.length * 3.7 + 2;
        if (c.img) pdf.addImage(c.img.data, c.img.fmt, x, iy, c.w, c.h);
        else {
          pdf.setFillColor(...TINT); pdf.rect(x, iy, cw, c.h, "F");
          put("Image could not be loaded", x + 3, iy + c.h / 2 + 1, { size: 8.5, color: MUTED });
        }
        pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.rect(x, iy, c.w, c.h);
        if (c.lines.length) { setText(7.5, false, c.warn ? WARN : MUTED); pdf.text(c.lines, x, iy + c.h + 4); }
      });
      y += rowH;
    }
  };

  /* ---- load case drawing: the shapes the page draws, as vector graphics ---- */
  const PICTURE_W = 160; // two cases fit on a page
  const drawing = ({ width, height, shapes }) => {
    const k = PICTURE_W / width;
    const left = M + (W - PICTURE_W) / 2;
    const P = (p) => [left + p.x * k, y + p.y * k];
    const path = (points, style, closed) => {
      const abs = points.map(P);
      pdf.lines(abs.slice(1).map(([px, py], i) => [px - abs[i][0], py - abs[i][1]]), abs[0][0], abs[0][1], [1, 1], style, closed);
    };
    const stroke = { frame: 4, node: 2, wind: 2.5, ground: 2, dim: 1 };
    pdf.setFillColor(...TINT); pdf.roundedRect(M, y, W, height * k, 1.5, 1.5, "F");
    shapes.forEach((s) => {
      const color = TONES[s.tone] || INK;
      pdf.setDrawColor(...color); pdf.setLineWidth((stroke[s.tone] || 1.75) * k);
      if (s.type === "line") pdf.line(...P(s.from), ...P(s.to));
      else if (s.type === "area" && s.tone === "fill") { pdf.setFillColor(255, 255, 255); path(s.points, "F", true); }
      else if (s.type === "area" && s.closed) { pdf.setFillColor(...color); path(s.points, "F", true); }
      else if (s.type === "area") path(s.points, "S", false);
      else if (s.type === "dot") { pdf.setFillColor(255, 255, 255); pdf.circle(...P(s.at), s.radius * k, s.tone === "node" ? "FD" : "S"); }
      else {
        const [tx, ty] = P(s.at);
        const bold = s.style === "value";
        put(clean(s.text), tx, ty, { size: (bold ? 15 : 12.5) * k * 2.835, bold, color: bold ? INK : MUTED, align: { start: "left", middle: "center", end: "right" }[s.anchor] });
      }
    });
    y += height * k + 3;
  };
  const caption = (s, color = MUTED) => {
    const lines = wrap(clean(s), W, 8);
    ensure(lines.length * 3.6 + 3);
    setText(8, false, color); pdf.text(lines, M, y + 3);
    y += lines.length * 3.6 + 3;
  };

  /* ---- content, in the order of the page ---- */
  const members = ["rafter", "column", "purlin", "girt"];
  const ka = isObj(field(wr, "ka")) ? field(wr, "ka") : null;
  const pd = isObj(field(wr, "pd")) ? field(wr, "pd") : null;

  bar("Location");
  kv([
    ["Address", show(ri.location_description)],
    ["Coordinates", isEmpty(prov.latitude) || isEmpty(prov.longitude) ? undefined : `${show(prov.latitude)}\u00B0 N, ${show(prov.longitude)}\u00B0 E`],
    ["City", show(ri.city)], ["State", show(ri.state)],
    ["Building Elevation", show(ri.building_elevation, "m")], ["Upwind Elevation", show(ri.upwind_elevation, "m")],
    ["Upwind Distance", show(ri.upwind_distance, "m")], ["Distance to Sea", show(ri.distance_to_sea_km, "km")],
    ["Cyclone Region", show(ri.cyclone_region)], ["In Cyclone Belt", show(ri.in_cyclone_belt)],
  ]);

  bar("Building Dimensions");
  kv([
    ["Width", show(ri.building_width, "m")], ["Length", show(ri.building_length, "m")],
    ["Eave Height", show(ri.eave_height, "m")], ["Roof Slope", isEmpty(ri.roof_slope_ratio) ? show(undefined) : `${show(ri.roof_slope_ratio)}\u00B0`],
    ["Girt Spacing", show(ri.girt_spacing, "m")], ["Purlin Spacing", show(ri.purlin_spacing, "m")],
    ["Tributary Bay Spacing", show(ri.tributary_bay_spacing, "m")], ["Design Life", show(ri.design_life, "years")],
  ]);

  const areas = members.map((m) => [label(m), ri[`${m}_tributary_area`]]);
  if (areas.some(([, v]) => !isEmpty(v))) { bar("Tributary Areas"); kv(areas.map(([m, v]) => [m, show(v, "m\u00B2")])); }

  bar("Wind Factors (IS 875 Part 3)");
  table(["Factor", "Value", "Description"], [
    ["Vb", show(field(wr, "vb", "basic_wind_speed"), "m/s"), "Basic Wind Speed"],
    ["K1", show(field(wr, "k1", "risk_coefficient")), "Risk Coefficient"],
    ["K2", show(field(wr, "k2")), "Terrain & Height Factor"],
    ["K3", show(field(wr, "k3", "topography_factor")), "Topography Factor"],
    ["K4", show(field(wr, "k4")), "Cyclone Importance Factor"],
    ["Kd", show(field(wr, "kd", "wind_directionality")), "Wind Directionality Factor"],
    ["Kc", show(field(wr, "kc", "combination_factor")), "Combination Factor (Frames)"],
    ka && ["Ka", `R: ${show(ka.rafter)}, C: ${show(ka.column)}, P: ${show(ka.purlin)}, G: ${show(ka.girt)}`, "Area Averaging Factor"],
    !isEmpty(field(wr, "offshore_velocity_factor")) && ["Offshore Factor", show(field(wr, "offshore_velocity_factor")), "Offshore Velocity Factor"],
    !isEmpty(field(wr, "terrain_category_used")) && ["Terrain Category", show(field(wr, "terrain_category_used")), field(wr, "terrain_category_discrepancy") || "IS 875 Table 2"],
  ].filter(Boolean));
  if (ri.terrain_description) kv([["Terrain description", ri.terrain_description]]);

  if (profiles.length) bar("Terrain Analysis");
  profiles.forEach((p) => {
    const ev = p.evidence || {};
    const from = compassLabel(p.wind_direction_deg ?? NaN);
    subhead(`${show(p.wind_direction_deg)}\u00B0${from ? ` \u00B7 Wind from ${from}` : ""}`);
    kv([
      ["K2", show(p.k2)], ["Category", show(p.governing_terrain_category)], ["Confidence", show(p.confidence)],
      ["Design height", show(p.design_height_m, "m")], ["Fetch", show(p.fetch_m, "m")], ["Developed height hx", show(p.developed_height_hx_m, "m")],
      ["Transition method", show(p.transition_method)], ["Engineer override", isEmpty(p.engineer_override) ? "None" : isObj(p.engineer_override) ? "Applied" : show(p.engineer_override)],
      ["Max analysed distance", show(ev.max_analysed_distance_m, "m")],
    ]);
    table(["Cat", "Start - end (m)", "Fetch (m)", "hx (m)", "Confidence", "Reason"], (Array.isArray(p.terrain_segments) ? p.terrain_segments : []).map((s) => [
      show(s.terrain_category), `${show(s.start_distance_m)} - ${show(s.end_distance_m)}`, show(s.fetch_m), show(s.developed_height_hx_m), show(s.confidence), show(s.reason),
    ]), [0, 1, 2, 3, 4]);
    const wide = p.classifications?.overview_classification || ev.overview_classification;
    if (Array.isArray(wide?.segments) && wide.segments.length) {
      caption(`Corridor classification${wide.notes ? `: ${wide.notes}` : ""}`);
      table(["Cat", "Start - end (m)", "Confidence", "Reason"], wide.segments.map((s) => [
        show(s.terrain_category), `${show(s.approx_start_distance_m)} - ${show(s.approx_end_distance_m)}`, show(s.confidence), show(s.reason),
      ]), [0, 1, 2]);
    }
  });

  if (total) {
    newPage();
    bar("Satellite evidence");
    evidence.filter((e) => e.items.length).forEach(({ prof, items }) => {
      const from = compassLabel(prof.wind_direction_deg ?? NaN);
      ensure(items.some((it) => it.img) ? 112 : 40);
      put(`${show(prof.wind_direction_deg)}\u00B0${from ? ` \u00B7 Wind from ${from}` : ""}`, M, y + 3, { size: 9.5, bold: true, color: BRAND });
      y += 5.5;
      gallery(items);
    });
  }

  const load = readWindCases(loadCases);
  if (load) {
    newPage();
    bar("Wind load on the frame");
    caption("Blue arrows: pressure, toward the surface. Orange arrows: suction, away from the surface. Longer arrows mean larger loads. "
      + "Corners are (x, y) in metres. Left and right are sides of the frame, not compass directions.");
    load.cases.forEach((c) => {
      const picture = load.nodes ? drawWindCase(c, load.nodes, load.cases) : null;
      const { head, rows } = surfaceTable(c);
      ensure((picture ? (picture.height * PICTURE_W) / picture.width : 0) + 22 + rows.length * 6.2);
      subhead(`${caseLabel(c)}${c.title && c.title !== caseLabel(c) ? `  |  ${c.title}` : ""}`);
      if (picture) drawing(picture);
      table(head, rows, [1, 2, 3, 4]);
    });
  }

  bar("Wind Results");
  kv([
    ["Design Wind Speed (Vz)", show(field(wr, "vz"), "m/s")], ["Design Wind Pressure (Pz)", show(field(wr, "pz_kn", "pz"), "kN/m\u00B2")],
    ["Reduction Factor", show(field(wr, "reduction_factor"))],
  ]);

  if (pd) {
    bar("Design Wind Pressure (Pd) per Member");
    table(["Member", "Pd (kN/m\u00B2)", "Ka Used", "Formula"], members.filter((m) => !isEmpty(pd[m])).map((m) => [label(m), show(pd[m]), show(ka?.[m]), "Pz x Kd x Ka x Kc"]), [1, 2]);
  }

  if (pc) {
    bar("Pressure Coefficients (Cpe / Cpi)");
    const groups = [["Wall 00\u00B0", pc.wall_00], ["Wall 90\u00B0", pc.wall_90], ["Roof", pc.roof]].filter(([, o]) => isObj(o));
    table(["Surface", "Coefficients"], groups.map(([title, o]) => [title, Object.entries(o).filter(([, v]) => !isEmpty(v)).map(([k, v]) => `${k.toUpperCase()}: ${show(v)}`).join("     ")]));
    kv([
      ["Governing wall 00\u00B0", show(pc.governing_wall_00)], ["Governing wall 90\u00B0", show(pc.governing_wall_90)], ["Governing roof", show(pc.governing_roof)],
      ["Cpi", show(field(pc, "cpi"))], ["H/W", show(field(pc, "h_w"))], ["L/W", show(field(pc, "l_w"))],
    ]);
  }

  if (mf) {
    const present = members.filter((m) => isObj(mf[m]));
    bar("Member Forces (Critical Wind Load)");
    table(["Member", "Critical Force (kN)", "Critical Surface"], present.map((m) => [label(m), show(field(mf[m], "critical_force_kn")), show(field(mf[m], "critical_surface"))]), [1]);
    const surfaces = [...new Set(present.flatMap((m) => Object.keys(mf[m].forces || {})))];
    if (surfaces.length) {
      subhead("Forces on every surface");
      table(["Surface", ...present.map((m) => `${label(m)} (kN)`)], surfaces.map((s) => [label(s), ...present.map((m) => (isEmpty(mf[m].forces?.[s]) ? "-" : show(mf[m].forces[s])))]), present.map((_, i) => i + 1));
    }
  }

  const staad = [["STAAD 3D", s3], ["STAAD 2D", s2]].filter(([, o]) => isObj(o));
  if (staad.length) bar("STAAD Load Files");
  staad.forEach(([title, o]) => {
    subhead(`${title}${o.load_case ? ` \u00B7 ${o.load_case}` : ""}`);
    table(["Member", "Load type", "Value", "Comment"], (Array.isArray(o.member_loads) ? o.member_loads : []).map((l) => [
      show(l.member_range ?? l.member), show(l.load_type ?? l.type), show(l.value), isEmpty(l.comment) ? "-" : l.comment,
    ]), [2]);
    const notes = (Array.isArray(o.notes) ? o.notes : [o.notes]).filter((n) => !isEmpty(n));
    if (notes.length) caption(notes.join("   "));
  });

  if (inputs.length) { bar("Inputs used"); kv(inputs); }
  const about = [["Engineering review required", review], ["Scope", scope], ["Wind speed source", prov.wind_speed_source]].filter(([, v]) => !isEmpty(v));
  if (about.length) { bar("About this calculation"); kv(about); }

  /* ---- footer on every page ---- */
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    pdf.setPage(p);
    pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.line(M, PH - 12, PW - M, PH - 12);
    put("Computer-generated sheet. For further enquiries contact info@diyprefab.com  |  DIYPREFAB 2026", M, PH - 7.5, { size: 7.5, color: MUTED });
    put(`Page ${p} of ${pages}`, PW - M, PH - 7.5, { size: 7.5, color: MUTED, align: "right" });
  }

  pdf.save(`wind-results-${clean(runId || "run")}.pdf`);
  return { images: total, missing };
}
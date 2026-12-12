import { loadEvidenceImage } from "../Services/windApi";
// Builds the "Wind calculation results" PDF from the (schema-free) Wind API response.
//
// Layout rules (so the sheet always looks like an engineering report, whatever the API returns):
//  - one left margin for everything: no nested indentation, headings carry a short breadcrumb instead
//  - values are compact label/value rows in two columns; long text becomes a full-width row
//  - tables size their columns to their content, numbers are centred, header repeats on every page
//  - map images are embedded (never printed as links) and laid out two per row
//  - identical blocks that the API repeats are printed once
//  - running header + footer with page numbers on every page
import logoUrl from "../assets/brand/wordmark-dark.png";
import { drawEvidenceOverlay } from "./evidenceCanvas";
import { describeCorridor, extractCorridor, overviewFallbackUrl, projectCorridor } from "./evidenceGeo";

const BRAND = [11, 74, 76];
const INK = [17, 35, 31];
const MUTED = [105, 118, 112];
const LINE = [216, 212, 200];
const TINT = [246, 244, 238];
const ACCENT = [176, 138, 69];

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isScalar = (v) => v === null || v === undefined || ["string", "number", "boolean"].includes(typeof v);

const TOKENS = { kn: "kN", id: "ID", url: "URL", db: "DB", lat: "Lat", lng: "Lng" };
const label = (k) =>
  String(k).replace(/_/g, " ").trim().split(/\s+/)
    .map((w, i) => TOKENS[w.toLowerCase()] || (/^[a-z]\d$/i.test(w) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");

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

// A string that points at an image (Google Static Maps or a plain image file). These are embedded, never printed.
const isImageUrl = (v) =>
  typeof v === "string" && /^https?:\/\//i.test(v) && /staticmap|maps\.googleapis\.com|\.(png|jpe?g|gif|webp)(\?|#|$)/i.test(v);
// The API also sends small inline icons (e.g. the wind-direction SVG as a data: link). They are not evidence
// pictures and must never be printed as text, so they are removed from the data before the PDF is built.
const INLINE_IMAGE = /^data:image\//i;
const withoutInlineImages = (d) =>
  Array.isArray(d) ? d.map(withoutInlineImages)
  : isObj(d) ? Object.fromEntries(Object.entries(d).filter(([, v]) => !(typeof v === "string" && INLINE_IMAGE.test(v))).map(([k, v]) => [k, withoutInlineImages(v)]))
  : d;
const isMetaKey = (k) => /content_?type|mime/i.test(k);

const collectImageUrls = (data, out = new Set()) => {
  if (isImageUrl(data)) out.add(data);
  else if (Array.isArray(data)) data.forEach((v) => collectImageUrls(v, out));
  else if (isObj(data)) Object.values(data).forEach((v) => collectImageUrls(v, out));
  return out;
};

// Images under `data` in reading order, each with a caption (parent heading + the item's own short fields).
function imagesIn(data, parentLabel = "") {
  const out = [];
  if (Array.isArray(data)) {
    data.forEach((v) => out.push(...imagesIn(v, parentLabel)));
  } else if (isObj(data)) {
    const extras = Object.entries(data)
      .filter(([k, v]) => isScalar(v) && !isImageUrl(v) && !isMetaKey(k) && v !== null && v !== "")
      .slice(0, 2).map(([k, v]) => `${label(k)}: ${fmt(v)}`).join("   ");
    Object.entries(data).forEach(([k, v]) => {
      if (isImageUrl(v)) {
        const base = /^(url|src|link|href|image)$/i.test(k) ? parentLabel : label(k);
        out.push({ url: v, caption: [base || "Image", extras].filter(Boolean).join(" - ") });
      } else if (!isScalar(v)) {
        out.push(...imagesIn(v, label(k)));
      }
    });
  } else if (isImageUrl(data)) {
    out.push({ url: data, caption: parentLabel || "Image" });
  }
  return out;
}

// How many object levels sit between a node and the objects that directly hold an image URL (1 = the node itself).
const imgDepth = (data) => {
  if (Array.isArray(data)) return Math.max(0, ...data.map(imgDepth));
  if (!isObj(data)) return 0;
  if (Object.values(data).some(isImageUrl)) return 1;
  const d = Math.max(0, ...Object.values(data).filter((v) => !isScalar(v)).map(imgDepth));
  return d ? d + 1 : 0;
};
// The node that prints a gallery is the lowest, shallow one that holds all of its images (e.g. an "evidence" block).
const ownsGallery = (data, imgs) =>
  imgs.length > 0 && imgDepth(data) <= 2 && !childrenOf(data).some((c) => imagesIn(c).length === imgs.length);

const childrenOf = (data) => (Array.isArray(data) ? data : isObj(data) ? Object.values(data) : []).filter((v) => !isScalar(v));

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

/* ---------------- evidence overlays ---------------- */

const findAll = (data, key, out = []) => {
  if (Array.isArray(data)) data.forEach((v) => findAll(v, key, out));
  else if (isObj(data)) {
    Object.entries(data).forEach(([k, v]) => {
      if (k.toLowerCase() === key && Array.isArray(v)) out.push(...v.filter(isObj));
      else findAll(v, key, out);
    });
  }
  return out;
};

// For every terrain profile: the overview picture gets badge + S -> E line + compass, its tiles get the compass.
// Returns Map(url -> overlay spec) and Map(url -> extra caption line about the corridor direction).
function evidenceOverlays(result) {
  const specs = new Map();
  const notes = new Map();
  findAll(result, "terrain_profiles").forEach((prof) => {
    const ev = isObj(prof.evidence) ? prof.evidence : {};
    const overview = isObj(ev.overview) ? ev.overview.url : typeof ev.overview === "string" ? ev.overview : null;
    const tiles = Array.isArray(ev.tiles) ? ev.tiles : [];
    tiles.forEach((t) => { if (t?.url) specs.set(t.url, { compass: true }); });
    if (!overview) return;
    const corridor = extractCorridor(prof, overview);
    const info = describeCorridor(corridor, prof.wind_direction_deg);
    specs.set(overview, { compass: true, badge: true, wind: info.wind, corridor, fallbackUrl: overviewFallbackUrl(overview, tiles[0]?.url) });
    if (info.bearingLabel) {
      notes.set(overview, `Start -> end runs toward ${info.bearingLabel} (${Math.round(info.bearing)} deg); north is up.${
        info.mismatch ? ` This differs from the ${Math.round(info.wind)} deg (${info.windLabel}) wind direction - check the corridor coordinates.` : ""}`);
    }
  });
  return { specs, notes };
}

/* ---------------- data helpers ---------------- */

// {data: {...}} wrappers -> the payload; {run_id, status, result: {...}} -> meta + result.
function splitPayload(result) {
  let body = result;
  for (let i = 0; i < 3 && isObj(body); i += 1) {
    const keys = Object.keys(body);
    if (keys.length === 1 && isObj(body[keys[0]])) body = body[keys[0]]; else break;
  }
  let meta = {};
  if (isObj(body)) {
    const wk = ["result", "results", "data"].find((k) => isObj(body[k]));
    if (wk && Object.entries(body).every(([k, v]) => k === wk || isScalar(v))) {
      meta = Object.fromEntries(Object.entries(body).filter(([k]) => k !== wk));
      body = body[wk];
    }
  }
  return { body, meta };
}

function deepFind(data, names) {
  const queue = [data];
  while (queue.length) {
    const d = queue.shift();
    if (isObj(d)) {
      for (const n of names) {
        const key = Object.keys(d).find((k) => k.toLowerCase() === n);
        if (key !== undefined && isScalar(d[key]) && d[key] !== null && d[key] !== "") return d[key];
      }
      queue.push(...Object.values(d).filter((v) => v && typeof v === "object"));
    } else if (Array.isArray(d)) {
      queue.push(...d.filter((v) => v && typeof v === "object"));
    }
  }
  return undefined;
}

// Anything worth a heading: text/number fields, not just image links.
const hasText = (v) =>
  Array.isArray(v) ? v.some(hasText)
  : isObj(v) ? Object.entries(v).some(([k, x]) => (isScalar(x) ? !isImageUrl(x) && !isMetaKey(k) && x !== null && x !== "" : hasText(x)))
  : false;

const hasContent = (v) =>
  Array.isArray(v) ? v.some(hasContent)
  : isObj(v) ? Object.values(v).some(hasContent)
  : v !== null && v !== undefined && v !== "";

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

  const { body, meta } = splitPayload(withoutInlineImages(result));
  const sources = { result: body };

  // Fetch every referenced image up front so rendering below stays synchronous.
  const images = new Map();
  const { specs: overlays, notes: overlayNotes } = evidenceOverlays(withoutInlineImages(result));
  // A few at a time: the backend fetches every tile from the map provider, and eight at once can time out.
  const queue = [...collectImageUrls(withoutInlineImages(result))];
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (queue.length) {
      const u = queue.shift();
      images.set(u, await loadImage(u, overlays.get(u)));
    }
  }));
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
    ["Basic wind speed (Vb)", deepFind(sources, ["vb", "basic_wind_speed"]), "m/s"],
    ["Design wind speed (Vz)", deepFind(sources, ["vz"]), "m/s"],
    ["Design pressure (pz)", deepFind(sources, ["pz"]), "N/m\u00B2"],
    ["Terrain category", deepFind(sources, ["terrain_category_used", "terrain_category"]), ""],
    ["Status", meta.status ?? deepFind(sources, ["status"]), ""],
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
  const minor = (title, parent) => {
    ensure(26);
    pdf.setFillColor(...ACCENT); pdf.rect(M, y + 0.9, 1.6, 1.6, "F");
    const crumb = parent ? `${clean(parent)}  >  ` : "";
    setText(8.5, false, MUTED);
    pdf.text(crumb, M + 3.2, y + 2.6);
    const cw = crumb ? pdf.getTextWidth(crumb) : 0;
    put(clean(title), M + 3.2 + cw, y + 2.6, { size: 8.5, bold: true });
    y += 6.2;
  };

  /* ---- label / value rows ---- */
  const kv = (entries) => {
    const items = entries.map(([k, v]) => ({ k: clean(k), v: fmt(v) }));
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
  const table = (rows) => {
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))]
      .filter((c) => !isMetaKey(c) && rows.some((r) => isScalar(r[c]) && !isImageUrl(r[c]) && r[c] !== null && r[c] !== ""));
    if (!cols.length) return;
    const cell = (r, c) => (isScalar(r[c]) && !isImageUrl(r[c]) ? fmt(r[c]) : "-");
    const numeric = cols.map((c) => rows.every((r) => r[c] === null || r[c] === undefined || typeof r[c] === "number"));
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
  const printedImgs = new Set(); // an image URL is embedded once, wherever it is first printed
  // Images that belong to a row of a table (one terrain profile per wind direction) are printed only with that row,
  // under its own label, not earlier as an unlabeled block.
  const reservedImgs = new Set();
  const gallery = (allItems, ownRows = false) => {
    const items = allItems.filter((it) => !printedImgs.has(it.url) && (ownRows || !reservedImgs.has(it.url)));
    if (!items.length) return;
    items.forEach((it) => printedImgs.add(it.url));
    const GAP = 6;
    const cw = (W - GAP) / 2;
    const single = items.length === 1;
    const layout = (its, maxH) => its.map((it) => {
      const img = images.get(it.url);
      const h = img ? Math.min(cw / img.ratio, maxH) : Math.min(16, maxH);
      const w = img ? h * img.ratio : cw;
      const note = overlayNotes.get(it.url);
      return { ...it, img, h, w, cap: wrap(clean(it.caption), cw, 8, true), note: note ? wrap(clean(note), cw, 7.5) : [] };
    });
    const heightOf = (pair) => Math.max(...pair.map((c) => c.cap.length * 3.7 + 2 + c.h + (c.note.length ? c.note.length * 3.4 + 2 : 0))) + 6;
    for (let i = 0; i < items.length; i += 2) {
      let pair = layout(items.slice(i, i + 2), 82);
      let rowH = heightOf(pair);
      if (y + rowH > BOTTOM) {
        // squeeze the row into the space left on this page if that still leaves a readable image, else start a new page
        const room = BOTTOM - y - (Math.max(...pair.map((c) => c.cap.length * 3.7 + c.note.length * 3.4)) + 8);
        if (room >= 50) { pair = layout(items.slice(i, i + 2), room); rowH = heightOf(pair); } else { newPage(); }
      }
      pair.forEach((c, j) => {
        const x = single ? M + (W - c.w) / 2 : M + j * (cw + GAP);
        setText(8, true, INK); pdf.text(c.cap, x, y + 3);
        const iy = y + c.cap.length * 3.7 + 2;
        if (c.img) {
          pdf.addImage(c.img.data, c.img.fmt, x, iy, c.w, c.h);
          pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.rect(x, iy, c.w, c.h);
        } else {
          pdf.setFillColor(...TINT); pdf.setDrawColor(...LINE); pdf.setLineWidth(0.2);
          pdf.rect(x, iy, cw, c.h, "FD");
          put("Image could not be loaded", x + 3, iy + c.h / 2 + 1, { size: 8.5, color: MUTED });
        }
        if (c.note.length) {
          const warn = /differs from/.test(overlayNotes.get(c.url) || "");
          setText(7.5, false, warn ? [180, 83, 9] : MUTED);
          pdf.text(c.note, x, iy + c.h + 4);
        }
      });
      y += rowH;
    }
  };

  // Rows of a table (e.g. one terrain profile per wind direction) can carry their own images nested inside.
  // The table prints only the scalar columns, so print every row's images afterwards, tagged with the row's identity.
  const rowGalleries = (rows, lbl) => {
    const items = [];
    rows.forEach((r) => {
      const imgs = imagesIn(r, lbl).filter((it) => !printedImgs.has(it.url));
      if (!imgs.length) return;
      const idKey = Object.keys(r).find((k) => isScalar(r[k]) && r[k] !== null && r[k] !== "" && /direction|name|title|^id$/i.test(k))
        || Object.keys(r).find((k) => isScalar(r[k]) && !isImageUrl(r[k]) && !isMetaKey(k) && r[k] !== null && r[k] !== "");
      const tag = idKey ? `${label(idKey)}: ${fmt(r[idKey])}` : "";
      imgs.forEach((it) => items.push({ url: it.url, caption: tag ? `${tag} - ${it.caption}` : it.caption }));
    });
    if (!items.length) return;
    subhead(`${lbl || "Terrain"} - images`);
    gallery(items, true);
  };

  const hasScalarCol = (r) => Object.entries(r).some(([k, v]) => isScalar(v) && !isImageUrl(v) && !isMetaKey(k) && v !== null && v !== "");
  const reserve = (d) => {
    if (Array.isArray(d)) {
      const tableRows = d.length && d.every(isObj) && d.some(hasScalarCol) && !d.some((r) => Object.values(r).some(isImageUrl));
      if (tableRows) d.forEach((r) => imagesIn(r).forEach((it) => reservedImgs.add(it.url)));
      d.forEach(reserve);
    } else if (isObj(d)) Object.values(d).forEach(reserve);
  };
  reserve(body);
  const onlyReservedImages = (v) => {
    const imgs = imagesIn(v);
    return imgs.length > 0 && !hasText(v) && imgs.every((it) => reservedImgs.has(it.url));
  };

  /* ---- the tree walk ---- */
  const seen = new Set(); // identical blocks the API repeats are printed once
  const isDuplicate = (v) => isObj(v) && Object.keys(v).length >= 3 && seen.has(JSON.stringify(v));

  const walk = (data, depth, lbl, parentLbl, skipImages) => {
    if (Array.isArray(data)) {
      if (!data.length) return;
      const imgs = skipImages ? [] : imagesIn(data, lbl).filter((it) => !reservedImgs.has(it.url));
      const owner = ownsGallery(data, imgs);
      if (data.every((v) => isScalar(v))) {
        const shown = data.filter((v) => !isImageUrl(v));
        if (shown.length) kv([[lbl || "Values", shown.map(fmt).join(",  ")]]);
      } else if (data.every(isObj)) {
        const flat = data.some((r) => Object.entries(r).some(([k, v]) => isScalar(v) && !isImageUrl(v) && !isMetaKey(k) && v !== null && v !== ""));
        const hasImg = data.some((r) => Object.values(r).some(isImageUrl)); // captions carry those rows' fields
        if (hasImg) { /* printed by the gallery */ } else if (flat) { table(data); if (!skipImages) rowGalleries(data, lbl); } else data.forEach((r) => walk(r, depth, lbl, parentLbl, skipImages || owner));
      } else {
        data.forEach((v) => walk(v, depth, lbl, parentLbl, skipImages || owner));
      }
      if (owner) gallery(imgs);
      return;
    }
    if (!isObj(data)) return;

    if (Object.keys(data).length >= 3) seen.add(JSON.stringify(data));
    const imgs = skipImages ? [] : imagesIn(data, lbl).filter((it) => !reservedImgs.has(it.url));
    const owner = ownsGallery(data, imgs);

    const entries = Object.entries(data);
    const scalars = entries.filter(([k, v]) => isScalar(v) && !isImageUrl(v) && !isMetaKey(k) && v !== null && v !== "");
    const galleryRows = (v) => Array.isArray(v) && v.some((r) => isObj(r) && Object.values(r).some(isImageUrl));
    const nested = entries.filter(([, v]) => !isScalar(v) && hasContent(v) && !onlyReservedImages(v) && (!owner || (hasText(v) && !galleryRows(v))));
    if (scalars.length) kv(scalars.map(([k, v]) => [label(k), v]));

    nested.forEach(([k, v]) => {
      if (isDuplicate(v)) return;
      const title = label(k);
      if (depth === 0) bar(title); else if (depth === 1) subhead(title); else minor(title, lbl);
      walk(v, depth + 1, title, lbl, skipImages || owner);
    });
    if (owner) gallery(imgs);
  };

  /* ---- content ---- */
  if (inputs.length) { bar("Inputs used"); kv(inputs); }

  if (isObj(body)) {
    const rootScalars = Object.entries(body).filter(([k, v]) => isScalar(v) && !isImageUrl(v) && !isMetaKey(k) && v !== null && v !== "");
    if (rootScalars.length) { bar("Result summary"); kv(rootScalars.map(([k, v]) => [label(k), v])); }
    const rest = Object.fromEntries(Object.entries(body).filter(([, v]) => !isScalar(v)));
    walk(rest, 0, "", "", false);
  } else if (hasContent(body)) {
    bar("Results");
    walk(body, 1, "Results", "", false);
  } else {
    bar("Results");
    put("The calculation returned no data.", M, y + 3, { size: 10, color: MUTED });
  }

  /* ---- footer on every page ---- */
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    pdf.setPage(p);
    pdf.setDrawColor(...LINE); pdf.setLineWidth(0.25); pdf.line(M, PH - 12, PW - M, PH - 12);
    put("Computer-generated sheet. For further enquiries contact info@diyprefab.com  |  DIYPREFAB 2026", M, PH - 7.5, { size: 7.5, color: MUTED });
    put(`Page ${p} of ${pages}`, PW - M, PH - 7.5, { size: 7.5, color: MUTED, align: "right" });
  }

  pdf.save(`wind-results-${clean(runId || "run")}.pdf`);
}
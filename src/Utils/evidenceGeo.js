/**
 * Geometry helpers for the "Satellite evidence" images.
 *
 * The wind API (GET /api/v1/wind/results/:runId) gives every terrain profile an `evidence` block. The corridor
 * coordinates live in a few places depending on the backend build, so they are looked up in this order:
 *   1. explicit fields on evidence / evidence.overview (start + end, start_lat/start_lng, ...)
 *   2. the overview image URL (Google Static Maps: markers=label:S|lat,lng, path=..., visible=start|end)
 *   3. the classification points (lowest and highest distance_m)
 * Wind direction is the direction the wind blows FROM, so the upwind corridor start -> end should run along that bearing.
 */

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const valid = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

export function toPoint(v) {
  if (Array.isArray(v) && v.length >= 2) {
    const p = { lat: num(v[0]), lng: num(v[1]) };
    return valid(p) ? p : null;
  }
  if (isObj(v)) {
    const p = {
      lat: num(v.lat ?? v.latitude),
      lng: num(v.lng ?? v.lon ?? v.long ?? v.longitude),
    };
    return valid(p) ? p : null;
  }
  if (typeof v === "string" && v.includes(",")) {
    const [lat, lng] = v.split(",").map((s) => num(s.trim()));
    const p = { lat, lng };
    return valid(p) ? p : null;
  }
  return null;
}

const pick = (obj, names) => {
  if (!isObj(obj)) return null;
  for (const name of names) {
    const key = Object.keys(obj).find((k) => k.toLowerCase() === name);
    if (key !== undefined) {
      const p = toPoint(obj[key]);
      if (p) return p;
    }
  }
  return null;
};

const flat = (obj, prefix) => {
  if (!isObj(obj)) return null;
  const p = toPoint({ lat: obj[`${prefix}_lat`] ?? obj[`${prefix}lat`], lng: obj[`${prefix}_lng`] ?? obj[`${prefix}_lon`] ?? obj[`${prefix}lng`] });
  return p;
};

function fromFields(ev) {
  const holders = [ev?.overview, ev?.corridor, ev].filter(isObj);
  for (const h of holders) {
    const start = pick(h, ["start", "start_point", "corridor_start", "origin", "from"]) || flat(h, "start");
    const end = pick(h, ["end", "end_point", "corridor_end", "destination", "to"]) || flat(h, "end");
    if (start && end) return { start, end, source: "fields" };
  }
  return null;
}

function parseUrl(raw) {
  if (!raw || typeof raw !== "string" || raw.startsWith("data:") || raw.startsWith("blob:")) return null;
  try {
    return new URL(raw, typeof window !== "undefined" ? window.location.origin : "http://localhost");
  } catch {
    return null;
  }
}

const pointList = (value) => (value || "").split("|").map((s) => toPoint(s)).filter(Boolean);

function fromUrl(raw) {
  const url = parseUrl(raw);
  if (!url) return null;
  const sp = url.searchParams;
  // markers=color:green|label:S|lat,lng   (one `markers` param per marker)
  const labelled = {};
  for (const m of sp.getAll("markers")) {
    const label = /label:([A-Za-z0-9])/.exec(m)?.[1]?.toUpperCase();
    const p = pointList(m.split("|").filter((part) => !part.includes(":")).join("|"))[0];
    if (label && p) labelled[label] = p;
  }
  if (labelled.S && labelled.E) return { start: labelled.S, end: labelled.E, source: "url-markers" };
  const path = pointList((sp.get("path") || "").split("|").filter((part) => !part.includes(":")).join("|"));
  if (path.length >= 2) return { start: path[0], end: path[path.length - 1], source: "url-path" };
  const visible = pointList(sp.get("visible"));
  if (visible.length >= 2) return { start: visible[0], end: visible[1], source: "url-visible" };
  return null;
}

function fromClassifications(prof) {
  const rows = prof?.classifications?.classifications;
  if (!Array.isArray(rows)) return null;
  const pts = rows
    .map((r) => ({ d: num(r.distance_m), p: toPoint(r) }))
    .filter((r) => r.p && Number.isFinite(r.d))
    .sort((a, b) => a.d - b.d);
  return pts.length >= 2 ? { start: pts[0].p, end: pts[pts.length - 1].p, source: "classifications" } : null;
}

/** { start, end, source } or null when the result carries no usable corridor coordinates. */
export function extractCorridor(prof, overviewUrl) {
  const ev = isObj(prof?.evidence) ? prof.evidence : {};
  return fromFields(ev) || fromUrl(overviewUrl) || fromClassifications(prof) || null;
}

/* ---------------- bearings ---------------- */

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** Initial great-circle bearing a -> b in degrees, 0 = north, clockwise, [0, 360). */
export function bearingDeg(a, b) {
  const dLng = rad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLng);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export const compassLabel = (d) => (Number.isFinite(Number(d)) ? POINTS[Math.round((((Number(d) % 360) + 360) % 360) / 45) % 8] : "");

/** Smallest angle between two bearings, 0-180. */
export const angularDiff = (a, b) => {
  const d = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return d;
};

export const DIRECTION_TOLERANCE_DEG = 20;

/** Everything the overlay needs about one corridor + wind direction. */
export function describeCorridor(corridor, windDeg) {
  const wind = num(windDeg);
  if (!corridor) return { wind: Number.isFinite(wind) ? wind : null, windLabel: compassLabel(wind) };
  const bearing = bearingDeg(corridor.start, corridor.end);
  const mismatch = Number.isFinite(wind) ? angularDiff(bearing, wind) > DIRECTION_TOLERANCE_DEG : false;
  return {
    wind: Number.isFinite(wind) ? wind : null,
    windLabel: compassLabel(wind),
    bearing,
    bearingLabel: compassLabel(bearing),
    mismatch,
  };
}

/* ---------------- placing S / E on the image ---------------- */

const TILE = 256;
const mercator = (p, zoom) => {
  const s = Math.sin(rad(Math.max(-85.0511, Math.min(85.0511, p.lat))));
  const scale = TILE * 2 ** zoom;
  return { x: ((p.lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale };
};

/**
 * Where start / end sit on a Static Maps image, as percentages from the top-left.
 * Uses center + zoom + size when the URL has them; for `visible=` fitted maps it rebuilds the fit (centred on the
 * bounds, largest whole zoom that fits). Returns null when the URL gives nothing to project with.
 */
export function projectCorridor(imageUrl, corridor) {
  const url = parseUrl(imageUrl);
  if (!url || !corridor) return null;
  const sp = url.searchParams;
  const [w, h] = (sp.get("size") || "640x640").split("x").map(Number);
  const W = Number.isFinite(w) && w > 0 ? w : 640;
  const H = Number.isFinite(h) && h > 0 ? h : 640;
  let center = toPoint(sp.get("center"));
  let zoom = num(sp.get("zoom"));
  const fit = pointList(sp.get("visible"));
  if (!center || !Number.isFinite(zoom)) {
    // No center/zoom: a `visible=` fit, or (proxied / parameter-less URLs) assume the map is fitted to the corridor.
    const pts = fit.length >= 2 ? fit : [corridor.start, corridor.end];
    zoom = 1;
    for (let z = 21; z >= 1; z -= 1) {
      const m = pts.map((p) => mercator(p, z));
      const spanX = Math.max(...m.map((q) => q.x)) - Math.min(...m.map((q) => q.x));
      const spanY = Math.max(...m.map((q) => q.y)) - Math.min(...m.map((q) => q.y));
      if (spanX <= W * 0.8 && spanY <= H * 0.8) { zoom = z; break; }
    }
    const m = pts.map((p) => mercator(p, zoom));
    const c = { x: (Math.min(...m.map((q) => q.x)) + Math.max(...m.map((q) => q.x))) / 2, y: (Math.min(...m.map((q) => q.y)) + Math.max(...m.map((q) => q.y))) / 2 };
    const place = (p) => {
      const q = mercator(p, zoom);
      return { x: 50 + ((q.x - c.x) / W) * 100, y: 50 + ((q.y - c.y) / H) * 100 };
    };
    return clampPair(place(corridor.start), place(corridor.end));
  }
  const c = mercator(center, zoom);
  const place = (p) => {
    const q = mercator(p, zoom);
    return { x: 50 + ((q.x - c.x) / W) * 100, y: 50 + ((q.y - c.y) / H) * 100 };
  };
  return clampPair(place(corridor.start), place(corridor.end));
}

const clamp = (v) => Math.max(5, Math.min(95, v));
const clampPair = (s, e) => ({ start: { x: clamp(s.x), y: clamp(s.y) }, end: { x: clamp(e.x), y: clamp(e.y) } });

/**
 * The backend tile endpoint re-centred on the corridor: used when the Google overview itself cannot be read
 * (e.g. blocked for canvas use). Same rule as the on-screen fallback: centre of the `visible` points, zoom 10, 640x640.
 */
export function overviewFallbackUrl(overviewUrl, tileUrl) {
  if (!tileUrl) return undefined;
  try {
    const fallback = new URL(tileUrl);
    const visible = pointList(new URL(overviewUrl).searchParams.get("visible"));
    if (visible.length >= 2) {
      fallback.searchParams.set("lat", String((visible[0].lat + visible[1].lat) / 2));
      fallback.searchParams.set("lng", String((visible[0].lng + visible[1].lng) / 2));
      fallback.searchParams.set("zoom", "10");
      fallback.searchParams.set("size", "640x640");
    }
    return fallback.href;
  } catch {
    return tileUrl;
  }
}
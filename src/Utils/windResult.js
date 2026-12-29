// Reads the (loosely structured) wind result. The result page and the PDF both use this, so they show the same data.
const lower = (s) => String(s).toLowerCase();
export const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const isEmpty = (v) => v === null || v === undefined || v === "";

export const field = (obj, ...names) => {
  if (!isObj(obj)) return undefined;
  for (const name of names) {
    const key = Object.keys(obj).find((candidate) => lower(candidate) === lower(name));
    if (key !== undefined && !isEmpty(obj[key])) return obj[key];
  }
  return undefined;
};

/** First value stored under `key` anywhere in the response (case-insensitive, shallowest wins). */
export function find(tree, key) {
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

export const show = (v, unit = "") => {
  if (isEmpty(v)) return "Not provided";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return `${Math.round(v * 1000) / 1000}${unit ? ` ${unit}` : ""}`;
  return `${v}${unit && !Number.isNaN(Number(v)) ? ` ${unit}` : ""}`;
};
export const label = (k) => String(k).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** The satellite pictures of one terrain profile. */
export const evidenceImages = (prof) => {
  const ev = prof.evidence || {};
  return {
    overview: (isObj(ev.overview) ? ev.overview.url : typeof ev.overview === "string" ? ev.overview : null) || null,
    tiles: Array.isArray(ev.tiles) ? ev.tiles.filter((t) => t?.url) : [],
  };
};

export function readWindResult(data) {
  const profilesRaw = find(data, "terrain_profiles");
  const single = find(data, "terrain_profile");
  return {
    ri: find(data, "resolved_inputs") || {},
    wr: find(data, "wind_results") || {},
    profiles: (Array.isArray(profilesRaw) && profilesRaw.length ? profilesRaw : single ? [single] : []).filter(isObj),
    prov: find(data, "provenance") || {},
    pc: find(data, "pressure_coefficients"),
    mf: find(data, "member_forces"),
    s3: find(data, "staad_3d"),
    s2: find(data, "staad_2d"),
    loadCases: find(data, "wind_load_cases"),
    review: find(data, "engineering_review_required"),
    scope: find(data, "scope"),
    status: find(data, "status") || "completed",
  };
}

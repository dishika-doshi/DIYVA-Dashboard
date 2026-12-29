import { toast } from "react-toastify";
import { backendUrl } from "../Utils/constant";
import { env } from "../Config/env";
import { refreshAccessToken } from "./apiClient";

/**
 * Save a terrain-category override for a specific wind direction.
 *
 * NOTE: The exact endpoint path and payload shape should be confirmed with
 * the backend owner. The values below are the planned contract based on
 * VER-831.
 */
export const saveTerrainOverride = async (
  runId,
  windDirectionDeg,
  terrainCategory,
  reason,
  token
) => {
  try {
    const response = await fetch(
      `${backendUrl}/boq/calculation/${runId}/terrain-override`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          wind_direction_deg: windDirectionDeg,
          terrain_category: terrainCategory,
          reason,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message || "Failed to save terrain override"
      );
    }

    return await response.json();
  } catch (error) {
    console.error("Error saving terrain override:", error);
    toast.error(error.message || "Failed to save terrain override.");
    throw error;
  }
};

/* ------------------------------------------------------------------ */
/*  DIY Wind API  (POST /api/v1/wind/calculate, GET .../status|results) */
/* ------------------------------------------------------------------ */

export const windApiConfigured = () => !!env.windApiUrl;

// Wind runs on its own backend; purlin/girt calls go to the main one.
const baseFor = (path) => (path.startsWith("/wind/") ? env.windApiUrl : env.engineeringApiUrl);
const apiUrl = (path) => `${baseFor(path)}/api/v1${path}`;

const authHeader = () => {
  const token = env.windApiToken || localStorage.getItem("token") || "";
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const ngrokHeader = () => env.windApiUrl.includes("ngrok-free.app")
  ? { "ngrok-skip-browser-warning": "true" }
  : {};

// Content-Type only when there is a body: a GET that carries it forces a CORS preflight (an extra round-trip
// through the tunnel, and one more request that can stall) for no benefit.
const windHeaders = (withBody = false) => ({
  ...ngrokHeader(),
  ...(withBody ? { "Content-Type": "application/json" } : {}),
  ...authHeader(),
});

const GET_TIMEOUT_MS = 40000;
const POST_TIMEOUT_MS = 240000;    // calculations are synchronous and can run for minutes
const TRANSIENT_STATUS = new Set([502, 503, 504]);

const httpError = (res, data) => {
  const err = new Error(
    res.status === 401 || res.status === 403
      ? "The Wind API rejected the credentials (HTTP " + res.status + "). Sign in again or set VITE_WIND_API_TOKEN."
      : res.status === 422
        ? "Some inputs were rejected by the server. Check the highlighted fields."
        : TRANSIENT_STATUS.has(res.status)
          ? `The engineering API gateway returned HTTP ${res.status}. Refresh run history before retrying.`
          : (typeof data?.detail === "string" && data.detail) || data?.message || `Engineering API request failed (${res.status}).`
  );
  err.status = res.status;
  err.transient = TRANSIENT_STATUS.has(res.status);
  if (res.status === 422 && Array.isArray(data?.detail)) {
    err.fieldErrors = {};
    for (const d of data.detail) {
      const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : null;
      if (typeof field === "string" && !err.fieldErrors[field]) err.fieldErrors[field] = d.msg;
    }
  }
  return err;
};

/** One HTTP attempt. Network failures and timeouts become errors flagged `transient`. */
async function attempt(path, init, method) {
  const controller = new AbortController();
  const timeoutMs = method === "GET" ? GET_TIMEOUT_MS : POST_TIMEOUT_MS;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const outer = init.signal;
  const onOuterAbort = () => controller.abort();
  outer?.addEventListener("abort", onOuterAbort, { once: true });
  let res;
  try {
    res = await fetch(apiUrl(path), { ...init, signal: controller.signal, headers: { ...windHeaders(!!init.body), ...(init.headers || {}) } });
  } catch {
    if (outer?.aborted) throw new DOMException("Aborted", "AbortError"); // caller cancelled on purpose
    const err = new Error(
      timedOut
        ? "The engineering API took too long to respond. Check the tunnel and retry."
        : "The engineering API connection ended without a readable response. Check the tunnel or gateway and retry."
    );
    err.transient = true;
    err.timedOut = timedOut;
    throw err;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onOuterAbort);
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  throw httpError(res, data);
}

async function requestOnce(path, init, method) {
  try {
    return await attempt(path, init, method);
  } catch (err) {
    // Expired access token: refresh once and replay (skipped when auth is bypassed or a static token is set).
    if (err.status === 401 && !env.windApiToken) {
      const fresh = await refreshAccessToken();
      if (fresh) return attempt(path, init, method);
    }
    throw err;
  }
}

// Identical in-flight GETs share one request; slow reads are not duplicated or hedged.
const inflight = new Map();

/** FastAPI 422 -> Error with `.fieldErrors` ({ field: message }); other failures -> plain Error. */
async function apiRequest(path, init = {}) {
  if (!baseFor(path)) {
    throw new Error("The engineering API is not configured. Set VITE_WIND_API_URL and VITE_API_BASE_URL, then restart the dev server.");
  }
  const method = String(init.method || "GET").toUpperCase();
  if (method !== "GET") return requestOnce(path, init, method);

  if (init.signal) return requestOnce(path, init, method); // cancellable callers keep their own request
  const key = `${authHeader().Authorization || ""}|${path}`;
  if (!inflight.has(key)) inflight.set(key, requestOnce(path, init, method).finally(() => inflight.delete(key)));
  return inflight.get(key);
}

const windRequest = (path, init) => apiRequest(`/wind${path}`, init);

/** Submit the direct wind inputs (DirectWindRequest). Resolves with the raw response. */
export const calculateWind = (payload) =>
  windRequest("/calculate", { method: "POST", body: JSON.stringify(payload) });

export const getWindStatus = (runId) => windRequest(`/status/${encodeURIComponent(runId)}`, { method: "GET" });
export const getWindResults = (runId) => windRequest(`/results/${encodeURIComponent(runId)}`, { method: "GET" });
export const deleteWindRun = (runId) => {
  if (!runId) throw new Error("A wind run id is required to delete a calculation.");
  return windRequest(`/runs/${encodeURIComponent(runId)}`, { method: "DELETE" });
};

// The OpenAPI file leaves the response bodies unspecified, so read them defensively.
export const pickRunId = (res) => res?.run_id ?? res?.runId ?? res?.id ?? res?.data?.run_id ?? res?.data?.id ?? null;

export function pickStatus(res) {
  const raw = res?.status ?? res?.state ?? res?.data?.status ?? res?.data?.state;
  const s = String(raw ?? "").toLowerCase();
  if (["completed", "complete", "success", "succeeded", "done", "finished"].includes(s)) return "completed";
  if (["failed", "failure", "error", "errored", "cancelled", "canceled"].includes(s)) return "failed";
  if (!s) return "unknown";
  return "running";
}

const responseRows = (value) => {
  if (Array.isArray(value)) return value;
  for (const key of ["runs", "designs", "items", "results", "data"]) {
    if (Array.isArray(value?.[key])) return value[key];
    if (Array.isArray(value?.data?.[key])) return value.data[key];
  }
  return [];
};

/** Persisted wind calculations from the backend, newest first. */
export async function listWindApiRuns({ limit = 100, offset = 0, projectId } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const rows = responseRows(await apiRequest(`/wind/runs?${query}`));
  return rows
    .filter((row) => !projectId || !row.project_id || String(row.project_id) === String(projectId))
    .map((row) => ({
      ...row,
      run_id: pickRunId(row),
      created_at: row.created_at || row.started_at || row.createdAt || null,
      status: pickStatus(row),
      inputs: row.inputs || row.request || row.input_data || row.resolved_inputs || {},
      location: row.location || row.location_description || row.inputs?.location_description || "",
    }))
    .filter((row) => row.run_id)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}

/** Persisted purlin/girt designs for a project, newest first. */
export async function listPurlinDesigns(projectId, { limit = 50 } = {}) {
  const rows = responseRows(await apiRequest(`/purlin-girt/project/${encodeURIComponent(projectId)}?limit=${limit}`));
  return rows
    .map((row) => ({ ...row, design_run_id: row.design_run_id || row.id || row.run_id }))
    .filter((row) => row.design_run_id)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}

export async function calculatePurlinGirt({ projectId, windRunId, buildingInputs, overrides }) {
  const startedAt = Date.now();
  const knownIds = await snapshotPurlinDesignIds(projectId);
  let data;
  try {
    data = await apiRequest("/purlin-girt/calculate", {
      method: "POST",
      body: JSON.stringify({
        project_id: projectId,
        wind_run_id: windRunId,
        ...(buildingInputs ? { building_inputs: buildingInputs } : {}),
        ...(overrides && Object.keys(overrides).length ? { overrides } : {}),
      }),
    });
  } catch (err) {
    if (!isGatewayTimeout(err)) throw err;
    const found = await recoverPurlinDesign(projectId, windRunId, startedAt, { knownIds });
    if (found) return found;
    throw new Error("The purlin/girt calculation did not answer in time. Open the design list in a minute to see whether it finished.");
  }
  const result = data?.data ?? data;
  const id = result?.design_run_id || result?.id || result?.run_id;
  if (!id) throw new Error("The server did not return a purlin/girt design run id.");
  return { ...result, design_run_id: id };
}

export async function getPurlinDesign(designRunId) {
  const data = await apiRequest(`/purlin-girt/${encodeURIComponent(designRunId)}`);
  return data?.data ?? data?.design ?? data;
}

export const deletePurlinDesign = (designRunId) =>
  apiRequest(`/purlin-girt/${encodeURIComponent(designRunId)}`, { method: "DELETE" });

export const deleteProjectPurlinDesigns = (projectId) =>
  apiRequest(`/purlin-girt/project/${encodeURIComponent(projectId)}`, { method: "DELETE" });

export async function overridePurlinDesign(designRunId, manualOverrides) {
  const data = await apiRequest(`/purlin-girt/${encodeURIComponent(designRunId)}/override`, {
    method: "POST",
    body: JSON.stringify({ manual_overrides: manualOverrides }),
  });
  return data?.data ?? data;
}

/** Polls /status until the run finishes, then returns the /results body. Throws on failure or timeout. */
export async function waitForWindResults(runId, { onStatus, signal, intervalMs = 2000, timeoutMs = 5 * 60 * 1000 } = {}) {
  const started = Date.now();
  let misses = 0;
  for (;;) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    let st;
    try {
      st = await getWindStatus(runId);
      misses = 0;
    } catch (e) {
      // A slow tunnel must not fail a run that is still calculating: tolerate a few failed polls.
      if (!(e.transient || e.status >= 500) || ++misses > 3) throw e;
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      continue;
    }
    const state = pickStatus(st);
    onStatus?.(state, st);
    if (state === "failed") {
      throw new Error(st?.error || st?.message || st?.detail || "The wind calculation failed.");
    }
    // "unknown" = the status body has no status field; try the results directly.
    if (state === "completed" || state === "unknown") {
      try {
        return await getWindResults(runId);
      } catch (e) {
        if (state === "completed") throw e;
      }
    }
    if (Date.now() - started > timeoutMs) throw new Error("The wind calculation is taking longer than expected. Try again from the run list.");
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, intervalMs);
      signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
    });
  }
}

/**
 * A calculate request can die at the tunnel/gateway (504, timeout) while the backend keeps working and
 * still saves the run. Never re-POST blindly (that would create a duplicate): look for the run it created.
 */
export const isGatewayTimeout = (err) => !!err && (err.timedOut || err.transient || [502, 503, 504].includes(err.status));

/** Ids of the runs that exist right now (null if the list is unreachable). Used to spot the run a slow calculate creates. */
export async function snapshotWindRunIds(projectId) {
  try {
    return new Set((await listWindApiRuns({ limit: 50, projectId })).map((r) => r.run_id));
  } catch {
    return null;
  }
}

/**
 * Finds the run created by a calculate request. With `knownIds` (snapshot taken before submitting) a run is "new" when
 * its id was not there before; this does not depend on server/browser clocks or timestamp time zones.
 */
export async function recoverWindRun(payload, startedAt, { signal, knownIds, intervalMs = 5000, timeoutMs = 4 * 60 * 1000, initialDelayMs = 0 } = {}) {
  const since = startedAt - 2 * 60 * 1000;
  const deadline = Date.now() + timeoutMs;
  const wait = (ms) => new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });
  if (initialDelayMs) await wait(initialDelayMs);
  for (;;) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const runs = await listWindApiRuns({ limit: 25, projectId: payload.project_id });
      const hit = runs.find((r) => {
        const loc = r.location || r.inputs?.location_description || "";
        if (loc && loc !== payload.location_description) return false;
        return knownIds ? !knownIds.has(r.run_id) : new Date(r.created_at || 0).getTime() >= since;
      });
      if (hit) return hit;
    } catch { /* keep polling */ }
    if (Date.now() > deadline) return null;
    await wait(intervalMs);
  }
}

export async function snapshotPurlinDesignIds(projectId) {
  try {
    return new Set((await listPurlinDesigns(projectId, { limit: 50 })).map((r) => String(r.design_run_id)));
  } catch {
    return null;
  }
}

export async function recoverPurlinDesign(projectId, windRunId, startedAt, { knownIds, intervalMs = 4000, timeoutMs = 90 * 1000 } = {}) {
  const since = startedAt - 2 * 60 * 1000;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const rows = await listPurlinDesigns(projectId, { limit: 50 });
      const hit = rows.find((r) => {
        if (r.wind_run_id && String(r.wind_run_id) !== String(windRunId)) return false;
        if (knownIds) return !knownIds.has(String(r.design_run_id));
        return new Date(r.created_at || 0).getTime() >= since;
      });
      if (hit) return hit;
    } catch { /* keep polling */ }
    if (Date.now() > deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

/* ---- satellite evidence images ----
 * The result lists image URLs. Those that point at this API (relative paths, or an /api/... path on any host such as
 * localhost) must be requested with the Bearer token, which <img src> cannot send, so they are fetched as blobs.
 * Third-party hosts (e.g. Google Static Maps) are used directly. */
const imageCache = new Map();

export function resolveEvidenceUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  if (raw.startsWith("data:") || raw.startsWith("blob:")) return raw;
  try {
    const configuredBase = env.windApiUrl || window.location.origin;
    const base = new URL(`${configuredBase}/`, window.location.origin);
    const u = new URL(raw, base);
    if (raw.startsWith("/") || u.pathname.startsWith("/api/")) {
      const proxyPrefix = configuredBase.startsWith("/") ? configuredBase : "";
      return `${base.origin}${proxyPrefix}${u.pathname}${u.search}${u.hash}`;
    }
    return u.href;
  } catch {
    return raw;
  }
}

const isWindApiUrl = (abs) => {
  try {
    if (!env.windApiUrl) return false;
    const image = new URL(abs);
    const apiBase = new URL(env.windApiUrl, window.location.origin);
    return image.origin === apiBase.origin && (env.windApiUrl.startsWith("/") ? image.pathname.startsWith(`${env.windApiUrl}/`) : true);
  } catch { return false; }
};

async function fetchImageBlob(abs, extraHeaders = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000); // a tile takes 1-2 s; a stalled request is retried
  try {
    const res = await fetch(abs, { headers: { ...ngrokHeader(), ...authHeader(), ...extraHeaders }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (!blob.type.startsWith("image/") && blob.type !== "application/octet-stream") throw new Error(`not an image (${blob.type || "unknown type"})`);
    return URL.createObjectURL(blob);
  } finally {
    clearTimeout(timer);
  }
}

/** Resolves to a URL an <img> (or a canvas) can use; rejects when the image cannot be fetched. */
export function loadEvidenceImage(raw) {
  const abs = resolveEvidenceUrl(raw);
  if (!abs) return Promise.reject(new Error("No image URL"));
  if (!isWindApiUrl(abs)) return Promise.resolve(abs);
  if (!imageCache.has(abs)) {
    const job = (async () => {
      try {
        return await fetchImageBlob(abs);
      } catch (first) {
        try {
          // Dev tunnels can answer browser requests with an HTML warning page; this header skips it.
          return await fetchImageBlob(abs, { "X-Tunnel-Skip-AntiPhishing-Page": "true" });
        } catch (second) {
          console.warn("[wind] evidence image could not be loaded:", abs, first?.message, "/", second?.message);
          throw second;
        }
      }
    })();
    job.catch(() => imageCache.delete(abs));
    imageCache.set(abs, job);
  }
  return imageCache.get(abs);
}

/* Direct runs have no project/process, so the browser keeps a short history of them. */
const RUNS_KEY = "diyva.wind.directRuns.v1";
const MAX_RUNS = 25;

export function listDirectRuns() {
  try {
    const rows = JSON.parse(localStorage.getItem(RUNS_KEY) || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

const writeRuns = (rows) => {
  try { localStorage.setItem(RUNS_KEY, JSON.stringify(rows.slice(0, MAX_RUNS))); } catch { /* storage unavailable */ }
};

export function saveDirectRun(run) {
  const rows = listDirectRuns().filter((r) => r.run_id !== run.run_id);
  writeRuns([run, ...rows]);
  return listDirectRuns();
}

export function updateDirectRun(runId, patch) {
  writeRuns(listDirectRuns().map((r) => (r.run_id === runId ? { ...r, ...patch } : r)));
  return listDirectRuns();
}

export function removeDirectRun(runId) {
  writeRuns(listDirectRuns().filter((r) => r.run_id !== runId));
  return listDirectRuns();
}

/** Wind-form values found in an approved QRF json (empty object if none); the user can edit everything. */
const valueAt = (obj, ...paths) => {
  for (const path of paths) {
    const value = path.split(".").reduce((current, key) => current?.[key], obj);
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};

const num = (x, { millimetresToMetres = false } = {}) => {
  const raw = x && typeof x === "object" ? x.details ?? x.value : x;
  const text = String(raw ?? "").trim();
  const match = text.match(/([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:\s*(mm|cm|m)\b)?/i);
  if (!match) return "";
  let n = Number(match[1]);
  if (millimetresToMetres && match[2]?.toLowerCase() === "mm") n /= 1000;
  return Number.isFinite(n) && n > 0 ? String(Number(n.toFixed(4))) : "";
};

const roofAngle = (explicitAngle, slope) => {
  const direct = num(explicitAngle);
  if (direct) return direct;
  const text = String(slope ?? "");
  const ratio = text.match(/(\d+(?:\.\d+)?)\s*(?:in|\/)\s*(\d+(?:\.\d+)?)/i);
  if (ratio) {
    const rise = Number(ratio[1]);
    const run = Number(ratio[2]);
    if (run > 0) return String(Number((Math.atan(rise / run) * 180 / Math.PI).toFixed(2)));
  }
  return num(slope);
};

export function prefillFromQrf(json) {
  if (!json) return {};
  const dims = json.category_4_dimensions_geometry || {};
  const design = json.category_15_design_data || {};
  const site = valueAt(json, "client.site_location", "category_2_client_project_info.client.site_location", "category_2_client_project_info.site_location");
  const loc = site && typeof site === "object" ? site.details ?? site.value : site;
  const out = {
    building_width: num(valueAt(json, "geometry.total_width_cc_m", "areas.total_width_cc_m") ?? valueAt(dims, "total_width_m", "total_width_cc_m", "geometry.total_width_cc_m", "areas.total_width_cc_m"), { millimetresToMetres: true }),
    building_length: num(valueAt(json, "geometry.total_length_cc_m", "areas.total_length_cc_m") ?? valueAt(dims, "total_length_m", "total_length_cc_m", "geometry.total_length_cc_m", "areas.total_length_cc_m"), { millimetresToMetres: true }),
    eave_height: num(valueAt(json, "geometry.eave_height_m", "areas.eave_height_m") ?? valueAt(dims, "eave_height_m", "geometry.eave_height_m", "areas.eave_height_m"), { millimetresToMetres: true }),
    roof_slope_ratio: roofAngle(valueAt(json, "geometry.roof_slope_deg") ?? valueAt(dims, "roof_slope_deg", "geometry.roof_slope_deg"), valueAt(json, "geometry.roof_slope") ?? valueAt(dims, "roof_slope", "geometry.roof_slope")),
    tributary_bay_spacing: num(valueAt(json, "geometry.longitudinal_distance_between_grids", "geometry.bay_spacing_side_wall") ?? valueAt(dims, "bay_spacing_m", "longitudinal_distance_between_grids", "bay_spacing_side_wall", "geometry.longitudinal_distance_between_grids"), { millimetresToMetres: true }),
    purlin_spacing: num(valueAt(json, "design.purlin_girt_spacing") ?? valueAt(design, "purlin_spacing_m", "purlin_girt_spacing"), { millimetresToMetres: true }),
    girt_spacing: num(valueAt(json, "design.girt_spacing") ?? valueAt(design, "girt_spacing_m"), { millimetresToMetres: true }),
    location_description: typeof loc === "string" ? loc : "",
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== ""));
}

/** QRF values accepted by POST /api/v1/purlin-girt/calculate as building_inputs. */
export function purlinBuildingInputsFromQrf(json) {
  if (!json) return undefined;
  const dims = json.category_4_dimensions_geometry || {};
  const roofType = valueAt(json, "geometry.roof_profile_type", "areas.roof_profile_type")
    ?? valueAt(dims, "roof_profile_type", "geometry.roof_profile_type", "areas.roof_profile_type");
  const roofSheeting = valueAt(json, "sheeting.roof.sheeting", "category_6_sheeting.roof.sheeting", "category_6_sheeting.sheeting.roof.sheeting");
  const wallSheeting = valueAt(json, "sheeting.wall.sheeting", "category_6_sheeting.wall.sheeting", "category_6_sheeting.sheeting.wall.sheeting");
  const baySpacing = valueAt(json, "geometry.bay_spacing_side_wall")
    ?? valueAt(dims, "geometry.bay_spacing_side_wall", "bay_spacing_side_wall");
  const grid = valueAt(json, "geometry.grid_reference")
    ?? valueAt(dims, "geometry.grid_reference", "grid_reference");
  const gridMatch = String(grid || "").match(/(?:frame\s+lines?\s*)?(\d+)\s*(?:to|-)\s*(\d+)/i);
  const outsideWidthRaw = valueAt(json, "geometry.total_width_oo_m", "areas.total_width_oo_m")
    ?? valueAt(dims, "geometry.total_width_oo_m", "areas.total_width_oo_m", "total_width_oo_m");
  const outsideWidth = /unconfirmed/i.test(String(outsideWidthRaw || ""))
    ? ""
    : num(outsideWidthRaw, { millimetresToMetres: true });
  const roofTypeText = String(roofType || "").toLowerCase();
  const buildingInputs = {
    ...(roofTypeText.includes("gable") ? { roof_type: "double slope" } : roofTypeText ? { roof_type: roofType } : {}),
    ...(typeof roofSheeting === "string" && roofSheeting ? { roof_sheeting: roofSheeting.slice(0, 300) } : {}),
    ...(typeof wallSheeting === "string" && wallSheeting ? { wall_sheeting: wallSheeting.slice(0, 300) } : {}),
    ...(typeof baySpacing === "string" && baySpacing ? { bay_spacing_side_wall: baySpacing.slice(0, 500) } : {}),
    ...(gridMatch ? { grid_reference: `${gridMatch[1]}-${gridMatch[2]}` } : {}),
    ...(outsideWidth ? { building_width_o_to_o_m: Number(outsideWidth) } : {}),
  };
  return Object.keys(buildingInputs).length ? buildingInputs : undefined;
}


/* Results of a finished run are kept for this browser tab so the results page opens instantly. */
const resultKey = (runId) => `diyva.wind.result.${runId}`;
export function cacheWindResult(runId, data) {
  try { sessionStorage.setItem(resultKey(runId), JSON.stringify(data)); } catch { /* storage unavailable or full */ }
}
export function readCachedWindResult(runId) {
  try {
    const raw = sessionStorage.getItem(resultKey(runId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function removeCachedWindResult(runId) {
  try { sessionStorage.removeItem(resultKey(runId)); } catch { /* storage unavailable */ }
}

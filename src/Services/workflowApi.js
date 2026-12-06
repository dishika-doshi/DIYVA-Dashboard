// Backend access for the engineering workflow:
//   project -> processed document (QRF/BOQ) -> wind / purlin & girt / DES runs.
//
// Run IDs are always read from the backend (never remembered in the browser), so the
// same project shows the same runs on every device and after every refresh.
// Authorization headers are added by the API client (Services/apiClient.js).

import { backendUrl } from "../Utils/constant";

async function parse(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((d) => d?.msg).filter(Boolean).join(" ")
      : data?.detail;
    throw new Error(data?.message || detail || `Request failed (${res.status})`);
  }
  return data;
}

/** Projects the signed-in user can open. */
export async function listProjects({ page = 1, search = "", limit = 50 } = {}) {
  const res = await fetch(
    `${backendUrl}/project/get-projects?page=${page}&search=${encodeURIComponent(search)}&limit=${limit}`
  );
  const json = await parse(res);
  return { items: json.data || [], meta: json.meta || null };
}

/**
 * Processed documents of a project, one row per process, using the latest version
 * (a BOQ version wins when present). Same shape the extraction screen uses.
 */
export async function listProcesses(projectId) {
  const json = await parse(await fetch(`${backendUrl}/project/${projectId}/processed-docs`));
  const rows = (json.data || []).map((process) => {
    const versions = process.version_list || [];
    let latest = null;
    let boq = null;
    for (const v of versions) {
      if (v.process_type === "boq") {
        boq = v;
        break;
      }
      if (!latest || v.version > latest.version) latest = v;
    }
    if (boq) return { ...boq, original_process: process, isBoq: true };
    if (latest) return { ...latest, original_process: process, isBoq: false };
    return { ...process, original_process: process, isBoq: false };
  });
  rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return rows;
}

export const isCalculable = (p) =>
  p?.status === "approved" && ["qrf", "boq"].includes(String(p?.process_type || "").toLowerCase());

// ── Run helpers ────────────────────────────────────────────────────────────
// Run statuses used by the backend: pending | running | completed | failed | partial.
export const isRunActive = (r) => ["pending", "running"].includes(r?.status);
export const isRunComplete = (r) => r?.status === "completed";

/** Newest first, by created_at. Never relies on the API's own ordering. */
export const sortRuns = (runs = []) =>
  [...runs].sort((a, b) => new Date(b?.created_at || 0) - new Date(a?.created_at || 0));

/** The newest run that finished successfully (the only kind later steps may build on). */
export const latestCompletedRun = (runs = []) => sortRuns(runs).find(isRunComplete) || null;

/**
 * QRF revision a run was calculated from, ONLY if the backend returns it.
 * Returns null when the response carries no revision field (nothing is guessed).
 */
export const runRevision = (r) =>
  r?.process_version ?? r?.qrf_version ?? r?.source_version ?? r?.source_process_version ?? null;

/** 'current' | 'older' | 'unrecorded' for a run against the approved QRF row it is listed under. */
export function revisionRelation(run, process) {
  const rev = runRevision(run);
  if (rev === null || rev === undefined || process?.version == null) return "unrecorded";
  return Number(rev) === Number(process.version) ? "current" : "older";
}

/** Wind-load runs of a process, newest first. */
export async function listWindRuns(processId) {
  const res = await fetch(`${backendUrl}/boq/calculation/process/${processId}`);
  if (res.status === 404) return [];
  return sortRuns((await parse(res)).data || []);
}

/** Purlin & girt design runs of a project, newest first. */
export async function listPurlinRuns(projectId) {
  const res = await fetch(`${backendUrl}/boq/purlin-girt-design/project/${projectId}?limit=50`);
  if (res.status === 404) return [];
  return sortRuns((await parse(res)).data || []);
}

/** Design estimation sheet runs of a project, newest first. */
export async function listDesRuns(projectId) {
  const res = await fetch(`${backendUrl}/des/project/${projectId}?limit=50`);
  if (res.status === 404) return [];
  return (await parse(res)).data || [];
}

export async function startWindRun({ projectId, processId, userId }) {
  const res = await fetch(`${backendUrl}/boq/calculate-v2`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ process_id: processId, project_id: projectId, user_id: userId }),
  });
  const json = await parse(res);
  if (!json?.run_id) throw new Error("The server did not return a run id.");
  return json.run_id;
}

export async function startPurlinRun({ projectId, processId, windRunId }) {
  const res = await fetch(`${backendUrl}/boq/calculate-purlin-girt-design`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project_id: projectId,
      process_id: processId,
      run_id: windRunId || undefined,
    }),
  });
  const json = await parse(res);
  const id = json?.data?.design_run_id;
  if (!id) throw new Error("The server did not return a design run id.");
  return id;
}

export const runId = (r) => r?.run_id || r?.id;

/** One project (existing endpoint). Throws with .status so screens can tell 404 from errors. */
export async function getProject(projectId) {
  const res = await fetch(`${backendUrl}/project/get-projects/${encodeURIComponent(projectId)}`);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data?.data || null;
}

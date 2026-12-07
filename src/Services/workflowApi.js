// Local mock data access for the engineering workflow:
//   project -> processed document (QRF/BOQ) -> wind / purlin & girt / DES runs.
//
// The mock API adapter persists edits and run history in localStorage for this browser.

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
  return toProcessRows(json.data || []);
}

/** One row per process: its latest revision (a BOQ revision wins), plus approval info. */
export function toProcessRows(data) {
  const rows = data.map((process) => {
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
    const row = boq || latest || process;
    return {
      ...row,
      isBoq: !!boq,
      original_process: process,
      // Latest approved revision of the same kind, which calculations are allowed to use.
      approvedVersion: latestApproved(versions, row.process_type),
      revisions: versions,
    };
  });
  rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return rows;
}

export function latestApproved(versions, processType) {
  const approved = (versions || []).filter(
    (v) => v.status === "approved" && (!processType || v.process_type === processType)
  );
  if (!approved.length) return null;
  return approved.reduce((a, b) => ((b.version ?? 0) > (a.version ?? 0) ? b : a));
}

const CALC_TYPES = ["qrf", "boq"];
const isCalcType = (p) => CALC_TYPES.includes(String(p?.process_type || "").toLowerCase());
const ts = (v) => {
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

/** True when the document's latest revision is approved (safe to calculate from). */
export const isCalculable = (p) => p?.status === "approved" && isCalcType(p);

/**
 * Why a document can or cannot be used for calculations right now.
 *   ready             latest revision is approved
 *   awaiting_approval an older revision was approved, but a newer one is not yet
 *   not_approved      nothing approved yet
 *   not_applicable    not a QRF/BOQ document
 */
export function calcReadiness(p) {
  if (!isCalcType(p)) return { state: "not_applicable", reason: "This document type has no calculations." };
  if (p.status === "approved") return { state: "ready", reason: "", revision: p.version };
  if (p.approvedVersion) {
    return {
      state: "awaiting_approval",
      revision: p.approvedVersion.version,
      reason: `Revision v${p.version} is ${String(p.status).replaceAll("_", " ")}. Calculations only use approved data, so approve v${p.version} first.`,
    };
  }
  return { state: "not_approved", reason: "Approve the extracted QRF data before calculating." };
}

const newestFirst = (a, b) => ts(b.created_at) - ts(a.created_at) || (b.version ?? 0) - (a.version ?? 0);
export const sortRuns = (runs) => [...(runs || [])].sort(newestFirst);

/**
 * Which approved QRF revision a run was built from. The backend does not tag runs with
 * a revision, so this is inferred: the latest revision approved at or before the run
 * was created. Returns null when it cannot be determined.
 */
export function inferRunRevision(run, revisions) {
  const at = ts(run?.created_at);
  if (!at) return null;
  const candidates = (revisions || []).filter((v) => v.status === "approved" && v.approved_at && ts(v.approved_at) <= at);
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => ((b.version ?? 0) > (a.version ?? 0) ? b : a));
}

/** Is the run older than the approval of the revision currently approved? */
export function isRunStale(run, approvedVersion) {
  if (!approvedVersion?.approved_at) return false;
  return ts(run?.created_at) < ts(approvedVersion.approved_at);
}

/**
 * Can a wind-load run be started? Needs an approved latest revision.
 */
export function windPrerequisite(p) {
  const r = calcReadiness(p);
  return { ok: r.state === "ready", reason: r.reason };
}

/**
 * Can a purlin & girt run be started? Needs an approved latest revision and a COMPLETED
 * wind run that was created after that revision was approved. Returns that wind run.
 */
export function purlinPrerequisite(p, windRuns) {
  const base = calcReadiness(p);
  if (base.state !== "ready") return { ok: false, reason: base.reason };
  const runs = sortRuns(windRuns);
  if (runs.length === 0) return { ok: false, reason: "Run the wind-load calculation first." };
  const completed = runs.filter((r) => r.status === "completed");
  if (completed.length === 0) {
    const latest = runs[0].status;
    return {
      ok: false,
      reason:
        latest === "failed" || latest === "timeout"
          ? "The latest wind-load run failed. Re-run it before the purlin & girt design."
          : "The wind-load run is still in progress. Wait for it to complete.",
    };
  }
  const fresh = completed.find((r) => !isRunStale(r, p.approvedVersion));
  if (!fresh) {
    return { ok: false, reason: `The wind-load runs predate the approval of revision v${p.version}. Re-run wind load on the current revision.` };
  }
  return { ok: true, reason: "", windRun: fresh };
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
  return sortRuns((await parse(res)).data || []);
}

async function currentRow(projectId, processId) {
  const row = (await listProcesses(projectId)).find((p) => p.process_id === processId);
  if (!row) throw new Error("This document no longer exists. Refresh and try again.");
  return row;
}

export async function startWindRun({ projectId, processId, userId }) {
  const check = windPrerequisite(await currentRow(projectId, processId));
  if (!check.ok) throw new Error(check.reason);
  const res = await fetch(`${backendUrl}/boq/calculate-v2`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ process_id: processId, project_id: projectId, user_id: userId }),
  });
  const json = await parse(res);
  if (!json?.run_id) throw new Error("The server did not return a run id.");
  return json.run_id;
}

export async function startPurlinRun({ projectId, processId }) {
  // Re-check on the server's current data: approved revision + a completed, fresh wind run.
  const row = await currentRow(projectId, processId);
  const check = purlinPrerequisite(row, await listWindRuns(processId));
  if (!check.ok) throw new Error(check.reason);
  const windRunId = runId(check.windRun);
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
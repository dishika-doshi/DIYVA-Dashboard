// In-browser MOCK BACKEND. Handles every endpoint the Engineering screens use.
// State lives in memory and is mirrored to localStorage so a page refresh keeps your
// work. Reset it any time with `window.__mockReset()` in the browser console.
//
// Nothing here makes a network request.

import {
  uid, DEV_USER_ID, USERS, QRF_DIMS, WIND_SECTIONS,
  seedDepartments, buildQrf, buildWindOutputs, buildPurlinDesign, buildDes,
} from "./mockData";
import approvedKnackQrf from "./approvedKnackQrf.json";
import { ensureAdminData, registerAdminRoutes } from "./adminMock";
import { ensureLeadData, registerLeadRoutes } from "./leadsMock";

const STORAGE_KEY = "diyva.mockdb.v3";
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const ago = (days, hours = 0) => iso(Date.now() - days * DAY - hours * 3600000);
const clone = (v) => JSON.parse(JSON.stringify(v));

export class MockHttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.body = { success: false, message, detail: message, ...extra };
  }
}

/* ----------------------------------------------------------------- seeding */

const FILE_KINDS = [
  ["Client_QRF_Form.xlsx", true, 0.18],
  ["Site_Layout_Plan.pdf", false, 2.3],
  ["Soil_Investigation_Report.pdf", false, 5],
];

function makeFiles(projectId, names = FILE_KINDS, days = 8) {
  return names.map(([filename, is_qrf, file_size], i) => ({
    file_id: uid("f-"),
    project_id: projectId,
    filename,
    file_path: `${projectId}/${filename}`,
    file_url: "",
    file_size,
    is_qrf,
    created_at: ago(days, i),
    upload_user_details: { name: "Client Portal", user_id: "client-1" },
  }));
}

function makeVersion({ processId, projectId, version, status, type = "qrf", json, previous, days, approved = false, files = [], blankPhone = false }) {
  const created = ago(days);
  return {
    process_id: processId,
    project_id: projectId,
    version,
    process_type: type,
    status,
    is_bot: true,
    created_at: created,
    updated_at: created,
    verified_at: status === "approved" || version > 1 ? ago(days, -1) : null,
    verified_by: status === "approved" || version > 1 ? DEV_USER_ID : null,
    approved_at: approved ? ago(days, -2) : null,
    approved_by: approved ? DEV_USER_ID : null,
    process_json: json,
    previous_json: previous || null,
    comment_json: null,
    metadata: {
      file_count: files.length || 3,
      supporting_files_count: Math.max((files.length || 3) - 1, 0),
      qrf_files_count: 1,
      file_details: (files.length ? files : makeFiles(projectId)).map((f) => ({ file_id: f.file_id, filename: f.filename, is_qrf: !!f.is_qrf })),
      mock_blank_phone: blankPhone,
    },
  };
}

function seed() {
  const { departments, stages, audits } = seedDepartments();

  const P = {
    jam: "prj-1001-jamnagar", pune: "prj-1002-pune", bhw: "prj-1003-bhiwandi",
    nsk: "prj-1004-nashik", jsw: "prj-1005-vijayanagar", mundra: "prj-1006-mundra",
  };

  const partner = (first, last, company, phone) => ({
    first_name: first, last_name: last, email: `${first.toLowerCase()}@${company.toLowerCase().replace(/\W+/g, "")}.example`,
    account_type: "partner", profile_url: null,
    phone_numbers: [{ phone_number_extension: "91", phone_number: phone }],
  });

  const projects = [
    { project_id: P.jam, project_name: "Reliance Warehouse - Jamnagar", client_company_name: "Reliance Industries", partner_name: "Apex Steel Structures", partner_details: partner("Vikram", "Shah", "Apex", "9820011122"), status: "active", completion_percentage: 62, created_at: ago(34), qrf: "jamnagar" },
    { project_id: P.pune, project_name: "Tata Motors Assembly Shed - Pune", client_company_name: "Tata Motors", partner_name: "Sahyadri Buildcon", partner_details: partner("Meera", "Joshi", "Sahyadri", "9822233344"), status: "active", completion_percentage: 78, created_at: ago(27), qrf: "pune" },
    { project_id: P.bhw, project_name: "Amazon FC Extension - Bhiwandi", client_company_name: "Amazon", partner_name: "Konkan Infra", partner_details: partner("Arjun", "Patil", "Konkan", "9833344455"), status: "completed", completion_percentage: 100, created_at: ago(90), qrf: "bhiwandi" },
    { project_id: P.nsk, project_name: "Mahindra Logistics Park - Nashik", client_company_name: "Mahindra Logistics", partner_name: "Godavari Projects", partner_details: partner("Kavya", "Rao", "Godavari", "9844455566"), status: "active", completion_percentage: 12, created_at: ago(6), qrf: "nashik" },
    { project_id: P.jsw, project_name: "JSW Steel Plant Shed - Vijayanagar", client_company_name: "JSW Steel", partner_name: "Tungabhadra Engineers", partner_details: partner("Suresh", "Gowda", "Tunga", "9845566677"), status: "active", completion_percentage: 48, created_at: ago(15), qrf: "jsw" },
    { project_id: P.mundra, project_name: "Adani Cold Storage - Mundra", client_company_name: "Adani Logistics", partner_name: "Kutch Fabricators", partner_details: partner("Hiral", "Desai", "Kutch", "9856677788"), status: "on_hold", completion_percentage: 5, created_at: ago(2), qrf: "jamnagar" },
  ];

  // Which department each project team is in (user access levels).
  const access = {
    "d-req": { [DEV_USER_ID]: "admin", "u-priya": "employee" },
    "d-sales": { [DEV_USER_ID]: "admin", "u-aarav": "admin" },
    "d-eng": { [DEV_USER_ID]: "admin", "u-aarav": "admin", "u-rohan": "employee", "u-sneha": "employee" },
    "d-detail": { [DEV_USER_ID]: "admin", "u-priya": "employee" },
    "d-proc": { [DEV_USER_ID]: "admin" },
    "d-fab": { [DEV_USER_ID]: "admin" },
    "d-erect": { [DEV_USER_ID]: "admin" },
  };

  // Project-level stage instances (status per project).
  const stageStatus = (pi, idx) => {
    const done = Math.round((projects[pi].completion_percentage / 100) * stages.length);
    if (idx < done - 1) return "completed";
    if (idx === done - 1 || idx === done) return "in_progress";
    return "pending";
  };
  const projectStages = {};
  projects.forEach((p, pi) => {
    projectStages[p.project_id] = stages.map((s, idx) => {
      const status = stageStatus(pi, idx);
      return {
        stage_id: s.stage_id, department_id: s.department_id, stage_name: s.stage_name,
        stage_description: s.stage_description, priority: (idx % 3) + 1, status,
        is_completed: status === "completed",
        deadline: iso(Date.now() + (idx + 3) * 4 * DAY),
        members: Object.keys(access[s.department_id] || {}).slice(0, 2).map((user_id) => ({ user_id })),
      };
    });
  });

  const files = {
    [P.jam]: makeFiles(P.jam, undefined, 33),
    [P.pune]: makeFiles(P.pune, undefined, 26),
    [P.bhw]: makeFiles(P.bhw, undefined, 89),
    [P.nsk]: makeFiles(P.nsk, [
      ["Mahindra_QRF_Nashik.xlsx", true, 201728],
      ["Nashik_Site_Plan.pdf", false, 1884160],
      ["Geotech_Report_Nashik.pdf", false, 4718592],
    ], 5),
    [P.jsw]: makeFiles(P.jsw, undefined, 14),
    [P.mundra]: [],
  };

  /* processed documents */
  const processes = [];
  const wind = [];
  const purlin = [];
  const des = [];

  const add = (projKey, qrfKey, opts) => {
    const projectId = P[projKey];
    const processId = uid();
    const dims = QRF_DIMS[qrfKey];
    const versions = opts.versions.map((v) => {
      const json = buildQrf({ ...dims, blank: v.blank });
      return makeVersion({ processId, projectId, files: files[projectId], json, previous: v.version > 1 ? buildQrf({ ...dims }) : null, ...v });
    });
    processes.push({ process_id: processId, project_id: projectId, version_list: versions });
    return { projectId, processId, versions };
  };

  // Jamnagar: v1 approved, v2 edited & awaiting approval -> calculations blocked until v2 is approved.
  const jam = add("jam", "jamnagar", { versions: [
    { version: 1, status: "approved", approved: true, days: 30 },
    { version: 2, status: "pending_verification", days: 3, blank: true },
  ] });
  // Pune & Bhiwandi: fully approved -> happy path with finished runs.
  const pune = add("pune", "pune", { versions: [{ version: 1, status: "approved", approved: true, days: 20 }] });
  const bhw = add("bhw", "bhiwandi", { versions: [{ version: 1, status: "approved", approved: true, days: 80 }] });
  // JSW: one pending QRF + one failed extraction.
  add("jsw", "jsw", { versions: [{ version: 1, status: "pending_verification", days: 2, blank: true }] });
  const jswFailed = add("jsw", "jsw", { versions: [{ version: 1, status: "failed", days: 1 }] });
  jswFailed.versions[0].process_json = null;

  const mkWind = (ref, { days, status = "completed", failSection = null }) => {
    const approvedV = ref.versions.filter((v) => v.status === "approved").pop() || ref.versions[0];
    const created = Date.now() - days * DAY;
    wind.push({
      run_id: uid("w-"), process_id: ref.processId, project_id: ref.projectId, created_ms: created, created_at: iso(created),
      json: approvedV.process_json, force: status === "failed" ? "failed" : "completed", failSection,
    });
    return wind[wind.length - 1];
  };
  const mkPurlin = (ref, windRun, days) => {
    const approvedV = ref.versions.filter((v) => v.status === "approved").pop();
    const d = buildPurlinDesign({ designRunId: uid("pg-"), projectId: ref.projectId, processId: ref.processId, boqRunId: windRun?.run_id, qrfJson: approvedV.process_json });
    d.created_at = ago(days); d.completed_at = ago(days);
    purlin.push(d);
  };
  const mkDes = (ref, days) => {
    const approvedV = ref.versions.filter((v) => v.status === "approved").pop();
    const d = buildDes({ desRunId: uid("des-"), projectId: ref.projectId, processId: ref.processId, qrfJson: approvedV.process_json });
    d.created_at = ago(days);
    des.push(d);
  };

  const w1 = mkWind(jam, { days: 28 }); mkPurlin(jam, w1, 27);
  mkWind(jam, { days: 27.5, status: "failed", failSection: "wind_calculation" });
  const w2 = mkWind(pune, { days: 18 }); mkPurlin(pune, w2, 17.5); mkDes(pune, 17);
  const w3 = mkWind(bhw, { days: 70 }); mkPurlin(bhw, w3, 69); mkDes(bhw, 68);

  return {
    version: 3,
    users: clone(USERS),
    departments, stages, audits,
    access,
    projects, projectStages, files,
    processes, wind, purlin, des,
    stageAudits: [
      { stage_id: "d-eng-s2", department_id: "d-eng", department_name: "Engineering Design", stage_name: "Wind load calculation", action: "update", changed_by_name: "Aarav Mehta", timestamp: ago(9), changes: { before: { stage_name: "Wind calc" }, after: { stage_name: "Wind load calculation" } } },
      { stage_id: "d-eng-s3", department_id: "d-eng", department_name: "Engineering Design", stage_name: "Purlin & girt design", action: "update", changed_by_name: "Dev User", timestamp: ago(3), changes: { before: { order: 4 }, after: { order: 3 } } },
    ],
  };
}

/* ------------------------------------------------------------------- store */

let db = null;
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.version === 3) return parsed;
    }
  } catch { /* ignore */ }
  return null;
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch { /* quota / disabled */ }
}

const KNACK_PROJECT_ID = "prj-1007-knack-kadi";
const KNACK_QRF_PROCESS_ID = "qrf-knack-kadi-approved";

function ensureKnackProjectAndQrf(data) {
  data.projects ||= [];
  data.files ||= {};
  data.projectStages ||= {};
  data.processes ||= [];
  data.stages ||= [];
  data.access ||= {};
  const project = data.projects.find((item) => item.project_id === KNACK_PROJECT_ID);
  if (!project) {
    data.projects.push({
      project_id: KNACK_PROJECT_ID,
      project_name: "KNACK PACKAGING PVT. LTD. - Kadi",
      client_company_name: "KNACK PACKAGING PVT. LTD.",
      partner_name: "",
      partner_details: null,
      status: "active",
      completion_percentage: 25,
      created_at: iso(Date.now()),
      qrf: "knack",
    });
  }
  data.files[KNACK_PROJECT_ID] ||= makeFiles(KNACK_PROJECT_ID, [
    ["KNACK_PACKAGING_KADI_QRF.json", true, 27094],
  ], 0);
  data.access ||= {};
  data.projectStages[KNACK_PROJECT_ID] ||= data.stages.map((stage, index) => {
    data.access[stage.department_id] ||= {};
    data.access[stage.department_id][DEV_USER_ID] ||= "admin";
    return {
      stage_id: stage.stage_id,
      department_id: stage.department_id,
      stage_name: stage.stage_name,
      stage_description: stage.stage_description,
      priority: (index % 3) + 1,
      status: "pending",
      is_completed: false,
      deadline: iso(Date.now() + (index + 3) * 4 * DAY),
      members: [{ user_id: DEV_USER_ID }],
    };
  });

  if (!data.processes.some((item) => item.process_id === KNACK_QRF_PROCESS_ID)) {
    const version = makeVersion({
      processId: KNACK_QRF_PROCESS_ID,
      projectId: KNACK_PROJECT_ID,
      version: 1,
      status: "approved",
      type: "qrf",
      json: approvedKnackQrf,
      days: 0,
      approved: true,
      files: data.files[KNACK_PROJECT_ID],
    });
    data.processes.push({
      process_id: KNACK_QRF_PROCESS_ID,
      project_id: KNACK_PROJECT_ID,
      version_list: [version],
    });
  }
}

export function getDb() {
  if (!db) db = load() || seed();
  ensureKnackProjectAndQrf(db);
  ensureAdminData(db);
  ensureLeadData(db);
  save();
  return db;
}
export function resetMockDb() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  db = seed();
  ensureKnackProjectAndQrf(db);
  ensureAdminData(db);
  ensureLeadData(db);
  save();
}

export function setMockActor({ first_name, last_name }) {
  if (!first_name) return;
  const data = getDb();
  data.profile = { ...(data.profile || {}), first_name, last_name };
  Object.assign(data.users.find((u) => u.user_id === DEV_USER_ID) || {}, { first_name, last_name });
  save();
}

/* ------------------------------------------------------------------ helpers */

const ok = (body = {}, status = 200) => ({ status, body: { success: true, ...body } });
const latestVersion = (proc) => proc.version_list.reduce((a, b) => (b.version > a.version ? b : a));
const latestApproved = (proc) => {
  const a = proc.version_list.filter((v) => v.status === "approved");
  return a.length ? a.reduce((x, y) => (y.version > x.version ? y : x)) : null;
};
const findProcess = (processId) => getDb().processes.find((p) => p.process_id === processId);
const actorName = () => {
  const u = { ...USERS[0], ...(getDb().profile || {}) };
  return `${u.first_name} ${u.last_name}`.trim();
};
const findProject = (id) => getDb().projects.find((p) => p.project_id === id);
const projectKey = (projectId) => findProject(projectId)?.qrf || "pune";

const PROCESS_STATUS_EVENT = "diyva:process-status";
const notifyProcess = (projectId, ms = 600) => {
  if (typeof window === "undefined") return;
  setTimeout(() => window.dispatchEvent(new CustomEvent(PROCESS_STATUS_EVENT, { detail: { projectId } })), ms);
};

/** Moves "processing" documents to their final state once their (simulated) extraction time is up. */
function settleProcesses(projectId) {
  const d = getDb();
  let changed = false;
  d.processes.filter((p) => p.project_id === projectId).forEach((proc) => {
    proc.version_list.forEach((v) => {
      if (v.status !== "processing" || !v._ready_at || Date.now() < v._ready_at) return;
      const names = (v.metadata?.file_details || []).map((f) => f.filename.toLowerCase());
      if (names.some((n) => n.includes("fail"))) {
        v.status = "failed";
        v.error_message = "Mock extraction failed because a file name contains 'fail'.";
      } else {
        const json = buildQrf({ ...QRF_DIMS[projectKey(projectId)], blank: true });
        v.status = "pending_verification";
        v.process_json = json;
        v.previous_json = clone(json);
      }
      v.updated_at = iso(Date.now());
      delete v._ready_at;
      changed = true;
    });
  });
  if (changed) { save(); notifyProcess(projectId, 50); }
}

const windSchedule = () => {
  // seconds each section needs, in order; wind_calculation first.
  const dur = { wind_calculation: 3.5, girts_purlins: 2, canopy: 1.5, mezzanine: 1.5, accessories: 1.5, design_loads: 2, part_b_synthesis: 2, part_c_synthesis: 2 };
  let t = 0;
  return WIND_SECTIONS.map((name) => { const start = t; t += dur[name]; return { name, start, end: t }; });
};

function windState(run) {
  const elapsed = (Date.now() - run.created_ms) / 1000;
  const schedule = windSchedule();
  const sections = {};
  let allDone = true;
  let failed = false;
  schedule.forEach(({ name, start, end }) => {
    if (run.force === "failed" && run.failSection) {
      const failIdx = WIND_SECTIONS.indexOf(run.failSection);
      const idx = WIND_SECTIONS.indexOf(name);
      if (idx === failIdx) {
        failed = true; allDone = false;
        sections[name] = { status: "failed", progress_percent: 40, started_at: run.created_at, error: "Geocoding failed: the site address could not be resolved (mock failure).", message: "Failed" };
        return;
      }
      if (idx > failIdx) { sections[name] = { status: "pending", progress_percent: 0, started_at: null, message: "Waiting" }; allDone = false; return; }
    }
    if (run.force === "completed" || elapsed >= end) {
      sections[name] = { status: "completed", progress_percent: 100, started_at: run.created_at, completed_at: run.created_at, message: "Done" };
    } else if (elapsed >= start) {
      allDone = false;
      sections[name] = { status: "running", progress_percent: Math.round(((elapsed - start) / (end - start)) * 100), started_at: run.created_at, message: "Calculating..." };
    } else {
      allDone = false;
      sections[name] = { status: "pending", progress_percent: 0, started_at: null, message: "Waiting" };
    }
  });
  return { status: failed ? "failed" : allDone ? "completed" : "running", sections };
}

const runSummary = (run) => ({ run_id: run.run_id, id: run.run_id, process_id: run.process_id, project_id: run.project_id, created_at: run.created_at, status: windState(run).status });

/* -------------------------------------------------------------------- routes */

const routes = [];
const route = (method, pattern, handler) => {
  const keys = [];
  const rx = new RegExp(
    "^" + pattern.replace(/\/:([A-Za-z]+)/g, (_, k) => { keys.push(k); return "/([^/]+)"; }) + "/?$"
  );
  routes.push({ method, rx, keys, handler });
};

/* --- users ---------------------------------------------------------------- */
route("GET", "/users/get-user-by-id", () => ({ user: { ...USERS[0], ...(getDb().profile || {}) } }));

/* --- projects ------------------------------------------------------------- */
route("GET", "/project/get-projects", ({ query }) => {
  const page = Math.max(1, parseInt(query.page || "1", 10));
  const limit = Math.max(1, parseInt(query.limit || "25", 10));
  const search = String(query.search || "").trim().toLowerCase();
  let rows = getDb().projects.filter((p) =>
    !search || [p.project_name, p.client_company_name, p.partner_name].some((v) => String(v || "").toLowerCase().includes(search)));
  rows = [...rows].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const slice = rows.slice((page - 1) * limit, page * limit).map((p) => {
    const project = { ...p };
    delete project.qrf;
    return project;
  });
  return ok({
    data: slice,
    meta: { current_page: page, total_pages: pages, total_count: total, showing: slice.length ? `${(page - 1) * limit + 1}-${(page - 1) * limit + slice.length}` : "0" },
  });
});

route("GET", "/project/get-projects/:projectId", ({ params }) => {
  const d = getDb();
  const p = findProject(params.projectId);
  if (!p) throw new MockHttpError(404, "Project not found");
  const project = { ...p };
  delete project.qrf;
  const deptIds = [...new Set(d.projectStages[p.project_id].map((s) => s.department_id))];
  const departments = deptIds.map((id) => {
    const dep = d.departments.find((x) => x.department_id === id);
    return {
      ...dep,
      members: Object.entries(d.access[id] || {}).map(([user_id, access_level]) => ({
        user_id, department_access: [{ department_id: id, access_level }],
      })),
    };
  });
  const memberIds = [...new Set(Object.values(d.access).flatMap((o) => Object.keys(o)))];
  const all_members = memberIds.map((id) => {
    const u = d.users.find((x) => x.user_id === id) || {};
    return { user_id: id, first_name: u.first_name, last_name: u.last_name, email: u.email };
  });
  const stages = d.projectStages[p.project_id].map((s) => ({
    ...s, members: s.members.map((m) => all_members.find((a) => a.user_id === m.user_id) || m),
  }));
  return { success: true, data: { ...project, departments, stages, all_members }, meta: { has_full_access: true } };
});

route("POST", "/project/create-project-member", () => ok({ message: "Project access updated (mock)." }));
route("GET", "/project/:projectId/partners", () => ok({ data: [] }));

/* --- files ---------------------------------------------------------------- */
route("GET", "/project/:projectId/companies", ({ params }) => {
  const files = getDb().files[params.projectId] || [];
  return ok({ data: { [params.projectId]: files.length ? { "company-client-1": files } : {} } });
});
route("GET", "/project/:projectId/companies/:companyId/files", ({ params }) => ok({ data: getDb().files[params.projectId] || [] }));
route("GET", "/project/partner-files/:projectId", ({ params }) => ok({ data: getDb().files[params.projectId] || [] }));

route("POST", "/project/upload-initial-project-file", ({ form }) => {
  const projectId = form?.get("project_id");
  if (!findProject(projectId)) throw new MockHttpError(404, "Project not found");
  const uploads = form.getAll("supporting_files");
  const d = getDb();
  d.files[projectId] = d.files[projectId] || [];
  const successful_uploads = [];
  uploads.forEach((f) => {
    const rec = {
      file_id: uid("f-"), project_id: projectId, filename: f.name, file_path: `${projectId}/${f.name}`, file_url: "",
      file_size: Number((f.size / 1048576).toFixed(2)), is_qrf: /qrf/i.test(f.name), created_at: iso(Date.now()),
      upload_user_details: { name: "Dev User", user_id: DEV_USER_ID },
    };
    d.files[projectId].unshift(rec);
    successful_uploads.push({ file_id: rec.file_id, filename: rec.filename });
  });
  save();
  return { successful_uploads, failed_uploads: [], success: true };
});

route("DELETE", "/project/:projectId/files/:fileId", ({ params }) => {
  const d = getDb();
  const before = (d.files[params.projectId] || []).length;
  d.files[params.projectId] = (d.files[params.projectId] || []).filter((f) => f.file_id !== params.fileId);
  if (d.files[params.projectId].length === before) throw new MockHttpError(404, "File not found");
  save();
  return ok({ message: "File deleted." });
});

/* --- processed documents -------------------------------------------------- */
route("GET", "/project/:projectId/processed-docs", ({ params }) => {
  settleProcesses(params.projectId);
  return ok({ data: getDb().processes.filter((p) => p.project_id === params.projectId) });
});

route("DELETE", "/project/:projectId/processed-docs/error-timeout", ({ params }) => {
  const d = getDb();
  d.processes = d.processes.filter((p) => !(p.project_id === params.projectId && p.version_list.every((v) => ["failed", "error", "timeout"].includes(v.status))));
  save();
  return ok({ message: "Failed processes removed." });
});

route("DELETE", "/project/:projectId/processed-docs/:processId", ({ params }) => {
  const d = getDb();
  d.processes = d.processes.filter((p) => p.process_id !== params.processId);
  d.wind = d.wind.filter((w) => w.process_id !== params.processId);
  d.purlin = d.purlin.filter((x) => x.process_id !== params.processId);
  save();
  return ok({ message: "Process deleted." });
});

route("POST", "/project/process-files/:projectId", ({ params, body }) => {
  const d = getDb();
  if (!findProject(params.projectId)) throw new MockHttpError(404, "Project not found");
  const ids = body?.file_id || [];
  if (!ids.length) throw new MockHttpError(400, "Select at least one file to process.");
  const files = (d.files[params.projectId] || []).filter((f) => ids.includes(f.file_id));
  const processId = uid();
  const type = String(body?.process_type || "qrf").toLowerCase();
  const created = iso(Date.now());
  d.processes.push({
    process_id: processId, project_id: params.projectId,
    version_list: [{
      process_id: processId, project_id: params.projectId, version: 1, process_type: type, status: "processing", is_bot: true,
      created_at: created, updated_at: created, verified_at: null, verified_by: null, approved_at: null, approved_by: null,
      process_json: null, previous_json: null, comment_json: null,
      metadata: {
        file_count: files.length, supporting_files_count: Math.max(files.length - 1, 0), qrf_files_count: files.filter((f) => f.is_qrf).length || 1,
        file_details: files.map((f) => ({ file_id: f.file_id, filename: f.filename, is_qrf: !!f.is_qrf })),
      },
      _ready_at: Date.now() + 7000,
    }],
  });
  save();
  notifyProcess(params.projectId, 7500);
  return ok({ message: "Files processing started (mock extraction takes ~7 seconds).", process_id: processId });
});

route("POST", "/project/update-process-file", ({ body }) => {
  const proc = findProcess(body?.process_id);
  if (!proc) throw new MockHttpError(404, "Process not found");
  const latest = latestVersion(proc);
  const now = iso(Date.now());
  proc.version_list.push({
    ...clone(latest), version: latest.version + 1, status: "pending_verification",
    created_at: now, updated_at: now, verified_at: now, verified_by: DEV_USER_ID, approved_at: null, approved_by: null,
    previous_json: latest.process_json, process_json: body.process_json, comment_json: body.comment_json || null,
  });
  save();
  return ok({ message: "Process file saved." });
});

route("POST", "/project/approve-process-file/:projectId/:processId", ({ params }) => {
  const proc = findProcess(params.processId);
  if (!proc) throw new MockHttpError(404, "Process not found");
  const latest = latestVersion(proc);
  if (latest.status === "processing" || latest.status === "failed") throw new MockHttpError(400, "This document cannot be approved in its current state.");
  latest.status = "approved";
  latest.approved_at = iso(Date.now());
  latest.approved_by = DEV_USER_ID;
  save();
  notifyProcess(params.projectId, 100);
  return ok({ message: "Process file approved." });
});

route("POST", "/project/process-file/re-generate-qrf", () => ok({ message: "QRF regeneration queued (mock)." }));

/* --- wind (BOQ v2) -------------------------------------------------------- */
route("POST", "/boq/calculate-v2", ({ body }) => {
  const proc = findProcess(body?.process_id);
  if (!proc) throw new MockHttpError(404, "Process not found");
  const approved = latestApproved(proc);
  if (!approved) throw new MockHttpError(400, "Approve the extracted QRF data before calculating.");
  const run = {
    run_id: uid("w-"), process_id: proc.process_id, project_id: proc.project_id,
    created_ms: Date.now(), created_at: iso(Date.now()), json: approved.process_json, force: null, failSection: null,
  };
  getDb().wind.push(run);
  save();
  return { success: true, run_id: run.run_id, message: "Wind load calculation started (mock)." };
});

route("GET", "/boq/calculation/process/:processId", ({ params }) =>
  ok({ data: getDb().wind.filter((w) => w.process_id === params.processId).map(runSummary) }));

route("GET", "/boq/calculation/:runId/status", ({ params }) => {
  const run = getDb().wind.find((w) => w.run_id === params.runId);
  if (!run) throw new MockHttpError(404, "Calculation run not found");
  const s = windState(run);
  return ok({ data: { run_id: run.run_id, process_id: run.process_id, project_id: run.project_id, created_at: run.created_at, ...s } });
});

route("GET", "/boq/calculation/:runId/section/:section", ({ params }) => {
  const run = getDb().wind.find((w) => w.run_id === params.runId);
  if (!run) throw new MockHttpError(404, "Calculation run not found");
  const outputs = params.section === "wind_calculation" ? buildWindOutputs(run.json) : { note: "Mock section output" };
  return ok({ data: { section: params.section, status: "completed", outputs } });
});

route("POST", "/boq/calculation/:runId/terrain-override", () => ok({ data: {}, message: "Terrain override saved (mock)." }));
route("DELETE", "/boq/calculation/:runId", ({ params }) => {
  getDb().wind = getDb().wind.filter((w) => w.run_id !== params.runId);
  save();
  return ok({ message: "Run deleted." });
});
route("DELETE", "/boq/process/:processId/all", ({ params }) => {
  const d = getDb();
  d.wind = d.wind.filter((w) => w.process_id !== params.processId);
  d.purlin = d.purlin.filter((x) => x.process_id !== params.processId);
  save();
  return ok({ message: "All runs deleted." });
});

/* --- purlin & girt -------------------------------------------------------- */
const designSummary = (x) => ({
  design_run_id: x.design_run_id, project_id: x.project_id, process_id: x.process_id, boq_run_id: x.boq_run_id,
  status: x.status, all_members_pass: x.all_members_pass, created_at: x.created_at, completed_at: x.completed_at,
});

route("POST", "/boq/calculate-purlin-girt-design", ({ body }) => {
  const proc = findProcess(body?.process_id);
  if (!proc) throw new MockHttpError(404, "Process not found");
  const approved = latestApproved(proc);
  if (!approved) throw new MockHttpError(400, "Approve the extracted QRF data before calculating.");
  const d = getDb();
  const completedWind = d.wind.filter((w) => w.process_id === proc.process_id && windState(w).status === "completed");
  if (!body?.run_id && !completedWind.length) throw new MockHttpError(400, "Run the wind-load calculation first.");
  const design = buildPurlinDesign({
    designRunId: uid("pg-"), projectId: proc.project_id, processId: proc.process_id,
    boqRunId: body.run_id || completedWind[completedWind.length - 1]?.run_id, qrfJson: approved.process_json,
    overrides: body.overrides || {},
  });
  d.purlin.push(design);
  save();
  return ok({ data: { design_run_id: design.design_run_id }, message: "Purlin & Girt design completed." });
});

route("GET", "/boq/purlin-girt-design/project/:projectId", ({ params, query }) => {
  const limit = parseInt(query.limit || "50", 10);
  const rows = getDb().purlin.filter((x) => x.project_id === params.projectId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, limit).map(designSummary);
  return ok({ data: rows });
});
route("DELETE", "/boq/purlin-girt-design/project/:projectId", ({ params }) => {
  getDb().purlin = getDb().purlin.filter((x) => x.project_id !== params.projectId);
  save();
  return ok({ message: "All design runs deleted." });
});
route("GET", "/boq/purlin-girt-design/:id", ({ params }) => {
  const x = getDb().purlin.find((p) => p.design_run_id === params.id);
  if (!x) throw new MockHttpError(404, "Design run not found");
  return ok({ data: x });
});
route("DELETE", "/boq/purlin-girt-design/:id", ({ params }) => {
  getDb().purlin = getDb().purlin.filter((x) => x.design_run_id !== params.id);
  save();
  return ok({ message: "Design run deleted." });
});
route("POST", "/boq/purlin-girt-design/:id/override", ({ params, body }) => {
  const x = getDb().purlin.find((p) => p.design_run_id === params.id);
  if (!x) throw new MockHttpError(404, "Design run not found");
  x.manual_overrides = { ...(x.manual_overrides || {}), ...(body?.manual_overrides || {}) };
  save();
  return ok({ data: x });
});

/* --- design estimation sheet --------------------------------------------- */
route("POST", "/des/calculate", ({ body }) => {
  const proc = findProcess(body?.process_id);
  if (!proc) throw new MockHttpError(404, "Process not found");
  const approved = latestApproved(proc);
  if (!approved) throw new MockHttpError(400, "Approve the extracted QRF data before calculating.");
  const run = buildDes({ desRunId: uid("des-"), projectId: proc.project_id, processId: proc.process_id, qrfJson: approved.process_json });
  getDb().des.push(run);
  save();
  return { success: true, message: "DES calculation completed!", des_run_id: run.des_run_id };
});
route("GET", "/des/project/:projectId", ({ params }) =>
  ok({ data: getDb().des.filter((x) => x.project_id === params.projectId).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((x) => ({ des_run_id: x.des_run_id, id: x.des_run_id, project_id: x.project_id, process_id: x.process_id, status: x.status, created_at: x.created_at })) }));
route("GET", "/des/calculation/:id/detail", ({ params }) => {
  const x = getDb().des.find((r) => r.des_run_id === params.id);
  if (!x) throw new MockHttpError(404, "DES run not found");
  return ok({ data: x });
});
route("GET", "/des/calculation/:id", ({ params }) => {
  const x = getDb().des.find((r) => r.des_run_id === params.id);
  if (!x) throw new MockHttpError(404, "DES run not found");
  return ok({ data: x });
});
route("DELETE", "/des/calculation/:id", ({ params }) => {
  getDb().des = getDb().des.filter((r) => r.des_run_id !== params.id);
  save();
  return ok({ message: "DES run deleted." });
});

/* --- STAAD (not used by the engineering screens; kept harmless) ---------- */
const STAAD_STEPS = ["Reading the QRF", "Building the frame geometry", "Applying dead, live and wind loads", "Running the structural analysis", "Optimizing member sizes", "Writing the result files"];
const STAAD_SECONDS = 24;
const staadJob = (id) => {
  const job = (getDb().staadJobs || []).find((j) => j.job_id === id);
  if (!job) throw new MockHttpError(404, "STAAD run not found");
  const share = Math.min(1, (Date.now() - job.created_ms) / 1000 / STAAD_SECONDS);
  // A file with "fail" in its name shows what a failed run looks like.
  const failed = job.will_fail && share >= 0.55;
  return { job, share, status: job.cancelled ? "cancelled" : failed ? "failed" : share >= 1 ? "completed" : share < 0.08 ? "queued" : "running" };
};
route("POST", "/staad/submit", ({ form }) => {
  const file = form?.get("qrf_file");
  if (!file) throw new MockHttpError(400, "Attach a QRF file");
  const d = getDb();
  const job = { job_id: uid("job-"), project_name: form.get("project_name") || "Untitled Project", optimize: form.get("run_optimization") !== "false", will_fail: /fail/i.test(file.name || ""), created_ms: Date.now() };
  d.staadJobs = [job, ...(d.staadJobs || [])].slice(0, 20);
  save();
  return ok({ data: { job_id: job.job_id } });
});
route("GET", "/staad/status/:jobId", ({ params }) => {
  const { job, share, status } = staadJob(params.jobId);
  const steps = job.optimize ? STAAD_STEPS : STAAD_STEPS.filter((s) => !s.startsWith("Optimizing"));
  return ok({ data: {
    job_id: job.job_id, status, progress: { completion_percentage: Math.round((status === "failed" ? 0.55 : share) * 100) },
    current_step: status === "running" ? steps[Math.min(steps.length - 1, Math.floor(share * steps.length))] : "",
    ...(status === "failed" && { error: "The analysis found an unstable frame (sample failure)." }),
  } });
});
route("GET", "/staad/download/:jobId", ({ params }) => {
  const { job, status } = staadJob(params.jobId);
  if (status !== "completed") throw new MockHttpError(409, "The run hasn't finished yet");
  const sample = (name) => (typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([`* SAMPLE FILE, NOT A REAL ANALYSIS\n* ${name}: ${job.project_name}\n`], { type: "text/plain" })) : `https://files.invalid/${job.job_id}`);
  return ok({ data: { job_id: job.job_id, project_name: job.project_name, files: { std: sample("STAAD model"), anl: sample("Analysis output"), ...(job.optimize && { optimized_std: sample("Optimized model") }) }, all_files: [] } });
});
route("POST", "/staad/cancel/:jobId", ({ params }) => {
  const { job, status } = staadJob(params.jobId);
  if (!["queued", "running"].includes(status)) throw new MockHttpError(409, "This run has already finished");
  job.cancelled = true;
  save();
  return ok({});
});

/* --- departments (axios, returns a plain array) --------------------------- */
route("GET", "/dept/get-departments", ({ query }) => {
  const status = query.status === "archived" ? "archived" : "active";
  const d = getDb();
  return d.departments.filter((x) => x.status === status).sort((a, b) => a.order - b.order)
    .map((x) => ({ ...x, stages: d.stages.filter((s) => s.department_id === x.department_id && s.status !== "deleted") }));
});
route("POST", "/dept/create-department", ({ body }) => {
  const d = getDb();
  const dep = {
    department_id: uid("d-"), dept_name: body?.dept_name || "Untitled", dept_description: body?.dept_description || "",
    tags: body?.tags || [], status: "active", order: Math.max(0, ...d.departments.map((x) => x.order)) + 1, created_at: iso(Date.now()),
  };
  d.departments.push(dep);
  d.audits.unshift({ audit_id: uid("a-"), action: "create", department_id: dep.department_id, department_name: dep.dept_name, changed_by_name: actorName(), timestamp: iso(Date.now()), changes: { before: {}, after: { dept_name: dep.dept_name } } });
  save();
  return ok({ data: dep });
});
route("PATCH", "/dept/update-department-order", ({ body }) => {
  const d = getDb();
  (Array.isArray(body) ? body : []).forEach(({ department_id, order }) => {
    const dep = d.departments.find((x) => x.department_id === department_id);
    if (dep) dep.order = order;
  });
  save();
  return ok({});
});
route("PATCH", "/dept/update-department/:id", ({ params, body }) => {
  const d = getDb();
  const dep = d.departments.find((x) => x.department_id === params.id);
  if (!dep) throw new MockHttpError(404, "Department not found");
  const before = {}; const after = {};
  Object.entries(body || {}).forEach(([k, v]) => { before[k] = dep[k]; after[k] = v; });
  if (body?.status === "deleted") d.departments = d.departments.filter((x) => x.department_id !== params.id);
  else Object.assign(dep, body);
  const action = body?.status === "archived" ? "archive" : body?.status === "deleted" ? "delete" : body?.status === "active" && before.status === "archived" ? "restore" : "update";
  d.audits.unshift({ audit_id: uid("a-"), action, department_id: params.id, department_name: dep.dept_name, changed_by_name: actorName(), timestamp: iso(Date.now()), changes: { before, after } });
  save();
  return ok({ data: dep });
});
route("GET", "/dept/get-department/:id", ({ params }) => {
  const d = getDb();
  const dep = d.departments.find((x) => x.department_id === params.id);
  if (!dep) throw new MockHttpError(404, "Department not found");
  return ok({ data: { dept_details: dep, stages: d.stages.filter((s) => s.department_id === params.id && s.status !== "deleted") } });
});
route("GET", "/dept/dept-audits/recent", () => ok({ data: getDb().audits.slice(0, 30) }));

route("POST", "/stages/create-stage", ({ body }) => {
  const d = getDb();
  const dep = d.departments.find((x) => x.department_id === body?.department_id);
  if (!dep) throw new MockHttpError(404, "Department not found");
  const order = Math.max(0, ...d.stages.filter((s) => s.department_id === dep.department_id).map((s) => s.order)) + 1;
  const stage = { stage_id: uid("s-"), department_id: dep.department_id, stage_name: body.stage_name, stage_description: body.stage_description || "", tags: body.tags || [], order, status: "active" };
  d.stages.push(stage);
  d.stageAudits.unshift({ stage_id: stage.stage_id, department_id: dep.department_id, department_name: dep.dept_name, stage_name: stage.stage_name, action: "create", changed_by_name: actorName(), timestamp: iso(Date.now()), changes: { before: {}, after: { stage_name: stage.stage_name } } });
  save();
  return ok({ data: stage });
});
route("PATCH", "/stages/shuffle-stages/:deptId", ({ body }) => {
  const d = getDb();
  (Array.isArray(body) ? body : []).forEach(({ stage_id, order }) => {
    const s = d.stages.find((x) => x.stage_id === stage_id);
    if (s) s.order = order;
  });
  save();
  return ok({});
});
route("PATCH", "/stages/update-stage/:deptId/:stageId", ({ params, body }) => {
  const d = getDb();
  const s = d.stages.find((x) => x.stage_id === params.stageId);
  if (!s) throw new MockHttpError(404, "Stage not found");
  const before = {}; const after = {};
  Object.entries(body || {}).forEach(([k, v]) => { before[k] = s[k]; after[k] = v; });
  Object.assign(s, body);
  const dep = d.departments.find((x) => x.department_id === params.deptId);
  d.stageAudits.unshift({ stage_id: s.stage_id, department_id: params.deptId, department_name: dep?.dept_name, stage_name: s.stage_name, action: body?.status === "deleted" ? "delete" : "update", changed_by_name: actorName(), timestamp: iso(Date.now()), changes: { before, after } });
  save();
  return ok({ data: s });
});
route("GET", "/stages/stage-audits/:deptId", ({ params }) =>
  ok({ data: getDb().stageAudits.filter((a) => a.department_id === params.deptId) }));

/* --- everything the admin screens use --------------------------------------- */
route("GET", "/get-conversations", () => ok({ data: [] }));
registerAdminRoutes({ route, getDb, save, ok, MockHttpError });
registerLeadRoutes({ route, getDb, save, ok, MockHttpError });

/* ----------------------------------------------------------------- dispatch */

/**
 * Handles one request. `path` is the part after the API base URL (e.g. "/project/get-projects").
 * Returns { status, body }.
 */
export function handleMockRequest({ method, path, query = {}, body = null, form = null }) {
  const m = String(method || "GET").toUpperCase();
  for (const r of routes) {
    if (r.method !== m) continue;
    const match = r.rx.exec(path);
    if (!match) continue;
    const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(match[i + 1]); });
    try {
      const out = r.handler({ params, query, body, form, method: m });
      if (out && typeof out === "object" && "status" in out && "body" in out && !Array.isArray(out)) return out;
      return { status: 200, body: out };
    } catch (e) {
      if (e instanceof MockHttpError) return { status: e.status, body: e.body };
      console.error("[mock backend] handler crashed:", m, path, e);
      return { status: 500, body: { success: false, message: `Mock handler error: ${e.message}` } };
    }
  }
  console.warn(`[mock backend] No mock for ${m} ${path}. Add one in src/Mock/mockServer.js`);
  return { status: 404, body: { success: false, message: `No mock endpoint for ${m} ${path}`, detail: `No mock endpoint for ${m} ${path}` } };
}

if (typeof window !== "undefined") window.__mockReset = resetMockDb;

// Checks a REAL backend against what this frontend expects, endpoint by endpoint.
//
//   VERIFY_EMAIL=you@company.com VERIFY_PASSWORD=... npm run verify:backend
//   (or VERIFY_TOKEN=<access token> instead of email/password)
//
// Optional: VERIFY_PROJECT_ID, VERIFY_ORIGIN (the deployed frontend origin, to check CORS),
//           VERIFY_SKIP_SOCKET=1.  URLs come from .env.production / VITE_* variables.
//
// It only reads data (no calculations are started, nothing is modified), except that
// signing in creates a normal login session.
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "VITE_");
const API = (env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const AUTH_ROOT = (env.VITE_AUTH_API_BASE_URL || "").replace(/\/+$/, "");
const AUTH = AUTH_ROOT.endsWith("/v1") ? AUTH_ROOT : `${AUTH_ROOT}/v1`;
const SOCKET = (env.VITE_SOCKET_URL || "").replace(/\/+$/, "");
const ORIGIN = process.env.VERIFY_ORIGIN || "";

const results = [];
const log = (status, name, detail = "") => {
  results.push(status);
  const icon = { PASS: "✔", FAIL: "✘", WARN: "!", SKIP: "-" }[status];
  console.log(`${icon} ${status.padEnd(4)} ${name}${detail ? "  —  " + detail : ""}`);
};
const j = async (res) => res.json().catch(() => null);
const cookiesOf = (res) => (res.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]);

async function step(name, fn) {
  try {
    await fn();
  } catch (e) {
    log("FAIL", name, e.message);
  }
}

if (!API || !AUTH_ROOT) {
  console.error("VITE_API_BASE_URL and VITE_AUTH_API_BASE_URL must be set (see .env.production).");
  process.exit(2);
}
console.log(`API   ${API}\nAUTH  ${AUTH}\n`);

let token = process.env.VERIFY_TOKEN || "";
const jar = [];

// ---------- Auth service ----------
await step("auth: CSRF token", async () => {
  const res = await fetch(`${AUTH}/auth/csrf`, { headers: { Accept: "application/json", ...(ORIGIN ? { Origin: ORIGIN } : {}) } });
  const body = await j(res);
  if (!res.ok || !body?.csrf_token) throw new Error(`status ${res.status}, no csrf_token`);
  jar.push(...cookiesOf(res));
  globalThis.__csrf = body.csrf_token;
  log("PASS", "auth: CSRF token");
  if (ORIGIN) {
    const allow = res.headers.get("access-control-allow-origin");
    const creds = res.headers.get("access-control-allow-credentials");
    if (allow === ORIGIN && creds === "true") log("PASS", "auth: CORS allows the frontend origin with credentials");
    else log("FAIL", "auth: CORS", `allow-origin=${allow} allow-credentials=${creds} (need ${ORIGIN} / true)`);
  } else log("SKIP", "auth: CORS", "set VERIFY_ORIGIN to check");
});

if (!token && process.env.VERIFY_EMAIL && process.env.VERIFY_PASSWORD) {
  await step("auth: login", async () => {
    const res = await fetch(`${AUTH}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": globalThis.__csrf || "", Cookie: jar.join("; "), ...(ORIGIN && { Origin: ORIGIN }) },
      body: JSON.stringify({ email: process.env.VERIFY_EMAIL, password: process.env.VERIFY_PASSWORD, remember_me: false }),
    });
    const body = await j(res);
    if (body?.status === "mfa_required") throw new Error("account requires MFA; pass VERIFY_TOKEN instead");
    if (!res.ok || !body?.access_token) throw new Error(`status ${res.status}${body?.error?.message ? ": " + body.error.message : ""}`);
    token = body.access_token;
    jar.push(...cookiesOf(res));
    log("PASS", "auth: login returns an access token");
  });
} else if (token) log("SKIP", "auth: login", "using VERIFY_TOKEN");
else log("SKIP", "auth: login", "set VERIFY_EMAIL and VERIFY_PASSWORD (or VERIFY_TOKEN)");

if (token && jar.length) {
  await step("auth: refresh", async () => {
    const res = await fetch(`${AUTH}/auth/refresh`, { method: "POST", headers: { Accept: "application/json", "X-CSRF-Token": globalThis.__csrf || "", Cookie: jar.join("; "), ...(ORIGIN && { Origin: ORIGIN }) } });
    const body = await j(res);
    if (res.ok && body?.access_token) log("PASS", "auth: refresh issues a new access token");
    else log("FAIL", "auth: refresh", `status ${res.status}`);
  });
}

if (!token) {
  console.log("\nNo access token: the API checks below were skipped.");
  process.exit(results.includes("FAIL") ? 1 : 0);
}

const get = (path) => fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });

// ---------- Main API ----------
await step("api: rejects requests without a token", async () => {
  const res = await fetch(`${API}/project/get-projects?page=1&limit=1`);
  if (res.status === 401 || res.status === 403) log("PASS", "api: rejects requests without a token", `HTTP ${res.status}`);
  else log("FAIL", "api: rejects requests without a token", `HTTP ${res.status} (data must not be public)`);
});

let projectId = process.env.VERIFY_PROJECT_ID || "";
await step("api: project list", async () => {
  const res = await get("/project/get-projects?page=1&limit=5");
  const body = await j(res);
  if (!res.ok || !Array.isArray(body?.data)) throw new Error(`status ${res.status}, expected { data: [] }`);
  const sample = body.data[0];
  if (sample && !(sample.project_id && "project_name" in sample)) throw new Error("projects lack project_id / project_name");
  log("PASS", "api: project list", `${body.data.length} project(s)`);
  if (!projectId && sample) projectId = sample.project_id;
});

if (!projectId) {
  log("SKIP", "api: project-level checks", "no project available");
} else {
  let approved = null;
  await step("api: processed documents", async () => {
    const res = await get(`/project/${projectId}/processed-docs`);
    const body = await j(res);
    if (!res.ok || !Array.isArray(body?.data)) throw new Error(`status ${res.status}, expected { data: [] }`);
    const versions = body.data.flatMap((p) => p.version_list || []);
    const missing = ["process_id", "version", "status", "process_type", "created_at"].filter((k) => versions.some((v) => !(k in v)));
    if (missing.length) throw new Error(`versions lack: ${missing.join(", ")}`);
    log("PASS", "api: processed documents", `${body.data.length} process(es), ${versions.length} revision(s)`);
    approved = versions.filter((v) => v.status === "approved" && ["qrf", "boq"].includes(v.process_type));
    if (approved.length && approved.some((v) => !v.approved_at)) {
      log("WARN", "api: approved revisions", "approved_at is missing; run-to-revision traceability needs it");
    } else if (approved.length) log("PASS", "api: approved revisions carry approved_at");
    else log("SKIP", "api: approved revisions", "none approved yet");
  });

  await step("api: project files", async () => {
    const res = await get(`/project/${projectId}/companies`);
    const body = await j(res);
    if (!res.ok || typeof body?.data !== "object") throw new Error(`status ${res.status}, expected { data: {} }`);
    log("PASS", "api: project files (companies)");
  });

  await step("api: purlin & girt runs", async () => {
    const res = await get(`/boq/purlin-girt-design/project/${projectId}?limit=5`);
    if (res.status === 404) return log("PASS", "api: purlin & girt runs", "404 = none yet");
    const body = await j(res);
    if (!res.ok || !Array.isArray(body?.data)) throw new Error(`status ${res.status}`);
    log("PASS", "api: purlin & girt runs", `${body.data.length} run(s)`);
  });

  await step("api: DES runs", async () => {
    const res = await get(`/des/project/${projectId}?limit=5`);
    if (res.status === 404) return log("PASS", "api: DES runs", "404 = none yet");
    const body = await j(res);
    if (!res.ok || !Array.isArray(body?.data)) throw new Error(`status ${res.status}`);
    log("PASS", "api: DES runs", `${body.data.length} run(s)`);
  });

  if (approved?.length) {
    await step("api: wind runs", async () => {
      const res = await get(`/boq/calculation/process/${approved[0].process_id}`);
      if (res.status === 404) return log("PASS", "api: wind runs", "404 = none yet");
      const body = await j(res);
      if (!res.ok || !Array.isArray(body?.data)) throw new Error(`status ${res.status}`);
      const bad = body.data.filter((r) => !(r.run_id || r.id) || !r.status || !r.created_at);
      if (bad.length) throw new Error(`${bad.length} run(s) lack run_id/status/created_at`);
      log("PASS", "api: wind runs", `${body.data.length} run(s)`);
    });
  } else log("SKIP", "api: wind runs", "needs an approved QRF");
}

// ---------- Socket.IO ----------
if (process.env.VERIFY_SKIP_SOCKET === "1" || !SOCKET) log("SKIP", "socket: connect");
else {
  await step("socket: connect", async () => {
    const { io } = await import("socket.io-client");
    await new Promise((resolve, reject) => {
      const s = io(SOCKET, { auth: { token }, transports: ["websocket"], timeout: 8000 });
      const timer = setTimeout(() => { s.close(); reject(new Error("no connection within 8s")); }, 8000);
      s.on("connect", () => { clearTimeout(timer); s.close(); resolve(); });
      s.on("connect_error", (e) => { clearTimeout(timer); s.close(); reject(new Error(e.message)); });
    });
    log("PASS", "socket: connect", SOCKET);
  });
}

const fails = results.filter((r) => r === "FAIL").length;
const warns = results.filter((r) => r === "WARN").length;
console.log(`\n${results.filter((r) => r === "PASS").length} passed, ${fails} failed, ${warns} warning(s).`);
process.exit(fails ? 1 : 0);

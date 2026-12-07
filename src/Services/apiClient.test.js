import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { installApiClient, AUTH_EXPIRED_EVENT, TOKEN_REFRESHED_EVENT } from "./apiClient";

const API = "http://localhost:4011/api/v1";
let server;
let refreshCalls = 0;
let refreshOk = true;
const events = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    const url = req.url.split("?")[0];
    if (url === "/v1/auth/csrf") return res.end(JSON.stringify({ csrf_token: "c" }));
    if (url === "/v1/auth/refresh") {
      refreshCalls++;
      if (!refreshOk) { res.statusCode = 401; return res.end("{}"); }
      return res.end(JSON.stringify({ access_token: "good" }));
    }
    if (url.startsWith("/api/v1/")) {
      if (req.headers.authorization !== "Bearer good") { res.statusCode = 401; return res.end("{}"); }
      return res.end(JSON.stringify({ ok: true, auth: req.headers.authorization }));
    }
    res.end(JSON.stringify({ auth: req.headers.authorization || null }));
  });
  await new Promise((r) => server.listen(4011, r));
  installApiClient();
  addEventListener(AUTH_EXPIRED_EVENT, () => events.push("expired"));
  addEventListener(TOKEN_REFRESHED_EVENT, (e) => events.push(`refreshed:${e.detail}`));
});
afterAll(() => server.close());
beforeEach(() => { refreshCalls = 0; refreshOk = true; events.length = 0; });

describe("API client", () => {
  it("refreshes an expired token once and retries the request", async () => {
    localStorage.setItem("token", "old");
    const res = await fetch(`${API}/ping`);
    expect(res.status).toBe(200);
    expect(localStorage.getItem("token")).toBe("good");
    expect(events).toEqual(["refreshed:good"]);
  });

  it("replaces a stale Authorization header captured by a page", async () => {
    localStorage.setItem("token", "good");
    const res = await fetch(`${API}/ping`, { headers: { Authorization: "Bearer STALE" } });
    expect((await res.json()).auth).toBe("Bearer good");
    expect(refreshCalls).toBe(0);
  });

  it("shares ONE refresh between concurrent expired requests", async () => {
    localStorage.setItem("token", "old");
    const rs = await Promise.all([1, 2, 3, 4].map(() => fetch(`${API}/ping`)));
    expect(rs.every((r) => r.status === 200)).toBe(true);
    expect(refreshCalls).toBe(1);
  });

  it("signals session expiry when refresh fails", async () => {
    localStorage.setItem("token", "old");
    refreshOk = false;
    const res = await fetch(`${API}/ping`);
    expect(res.status).toBe(401);
    expect(events).toEqual(["expired"]);
  });

  it("leaves requests to other hosts untouched", async () => {
    localStorage.setItem("token", "good");
    const res = await fetch("http://localhost:4011/other");
    expect((await res.json()).auth).toBeNull();
  });
});

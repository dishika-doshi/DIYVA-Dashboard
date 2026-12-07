import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const run = (env) =>
  spawnSync("node", ["scripts/check-env.mjs"], {
    env: { PATH: process.env.PATH, ...env },
    encoding: "utf8",
  });
const GOOD = {
  VITE_API_BASE_URL: "https://backend.example.com/api/v1",
  VITE_SOCKET_URL: "https://socket.example.com",
  VITE_AUTH_API_BASE_URL: "https://auth.example.com",
};

describe("production config guard", () => {
  it("accepts a real https configuration", () => {
    expect(run(GOOD).status).toBe(0);
  });
  it("stops when the auth URL is missing", () => {
    const r = run({ ...GOOD, VITE_AUTH_API_BASE_URL: "" });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/VITE_AUTH_API_BASE_URL is not set/);
  });
  it("stops on a development tunnel", () => {
    const r = run({ ...GOOD, VITE_AUTH_API_BASE_URL: "https://x-8001.inc1.devtunnels.ms" });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/development host/);
  });
  it("stops on plain http", () => {
    expect(run({ ...GOOD, VITE_AUTH_API_BASE_URL: "http://auth.example.com" }).status).toBe(1);
  });
  it("allows a dev host only when staging is explicit", () => {
    const env = { ...GOOD, VITE_AUTH_API_BASE_URL: "https://x-8001.inc1.devtunnels.ms", ALLOW_DEV_AUTH_HOST: "1" };
    expect(run(env).status).toBe(0);
  });
});

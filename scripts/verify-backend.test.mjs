import { execFile, spawn } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The mock backend runs as a separate process, so the script under test talks to it
// over a real network connection exactly as it would to the real backend.
let mock;
beforeAll(async () => {
  mock = spawn("node", ["scripts/test-support/mock-backend.mjs", "4012"], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("mock backend did not start")), 10000);
    mock.stdout.on("data", (d) => {
      if (String(d).includes("ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
    mock.on("error", reject);
  });
}, 15000);
afterAll(() => mock?.kill());

const run = (env) =>
  new Promise((resolve) => {
    execFile(
      "node",
      ["scripts/verify-backend.mjs"],
      {
        env: {
          PATH: process.env.PATH,
          VITE_API_BASE_URL: "http://localhost:4012/api/v1",
          VITE_AUTH_API_BASE_URL: "http://localhost:4012",
          VITE_SOCKET_URL: "http://localhost:4012",
          VERIFY_SKIP_SOCKET: "1",
          ...env,
        },
        encoding: "utf8",
        timeout: 20000,
      },
      (error, stdout) => resolve({ status: error ? (typeof error.code === "number" ? error.code : 1) : 0, stdout })
    );
  });

describe("verify-backend script", { timeout: 30000 }, () => {
  it("passes against a backend that matches the contract", async () => {
    const r = await run({ VERIFY_TOKEN: "tok" });
    expect(r.stdout).toMatch(/PASS\s+api: project list/);
    expect(r.stdout).toMatch(/PASS\s+api: processed documents/);
    expect(r.stdout).toMatch(/PASS\s+api: wind runs/);
    expect(r.stdout).not.toMatch(/FAIL/);
    expect(r.status).toBe(0);
  });

  it("fails when the token is rejected", async () => {
    const r = await run({ VERIFY_TOKEN: "wrong" });
    expect(r.stdout).toMatch(/FAIL\s+api: project list/);
    expect(r.status).toBe(1);
  });
});

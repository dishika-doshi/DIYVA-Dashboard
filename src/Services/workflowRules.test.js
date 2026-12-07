import { describe, expect, it } from "vitest";
import {
  toProcessRows, latestApproved, calcReadiness, windPrerequisite, purlinPrerequisite,
  inferRunRevision, isRunStale, sortRuns,
} from "./workflowApi";

const v = (version, status, extra = {}) => ({
  process_id: "A", process_type: "qrf", version, status,
  created_at: `2026-0${version}-01T00:00:00`, ...extra,
});
const approvedV = (version, approved_at) => v(version, "approved", { approved_at });

const rowOf = (versions) => toProcessRows([{ process_id: "A", version_list: versions }])[0];

describe("revisions", () => {
  it("uses the latest revision as the row and tracks the latest approved one", () => {
    const row = rowOf([approvedV(1, "2026-01-10T00:00:00"), approvedV(2, "2026-02-10T00:00:00"), v(3, "pending_verification")]);
    expect(row.version).toBe(3);
    expect(row.status).toBe("pending_verification");
    expect(row.approvedVersion.version).toBe(2);
    expect(latestApproved(row.revisions, "qrf").version).toBe(2);
  });

  it("is ready when the latest revision is approved", () => {
    const row = rowOf([approvedV(1, "2026-01-10T00:00:00")]);
    expect(calcReadiness(row).state).toBe("ready");
    expect(windPrerequisite(row).ok).toBe(true);
  });

  it("blocks calculations while a newer revision awaits approval", () => {
    const row = rowOf([approvedV(1, "2026-01-10T00:00:00"), v(2, "pending_verification")]);
    const r = calcReadiness(row);
    expect(r.state).toBe("awaiting_approval");
    expect(r.reason).toMatch(/approve v2 first/);
    expect(windPrerequisite(row).ok).toBe(false);
  });

  it("blocks calculations when nothing is approved", () => {
    const row = rowOf([v(1, "pending_verification")]);
    expect(calcReadiness(row).state).toBe("not_approved");
  });

  it("prefers a BOQ revision over QRF revisions", () => {
    const row = rowOf([approvedV(1, "2026-01-10T00:00:00"), { ...v(1, "pending_verification"), process_type: "boq" }]);
    expect(row.process_type).toBe("boq");
    expect(row.approvedVersion).toBeNull();
  });
});

describe("run ordering and traceability", () => {
  const revisions = [approvedV(1, "2026-01-10T00:00:00"), approvedV(2, "2026-02-10T00:00:00")];

  it("orders runs newest first, then by version", () => {
    const sorted = sortRuns([
      { run_id: "a", created_at: "2026-01-01T00:00:00" },
      { run_id: "c", created_at: "2026-03-01T00:00:00", version: 1 },
      { run_id: "d", created_at: "2026-03-01T00:00:00", version: 2 },
      { run_id: "b", created_at: "2026-02-01T00:00:00" },
    ]);
    expect(sorted.map((r) => r.run_id)).toEqual(["d", "c", "b", "a"]);
  });

  it("infers the approved revision a run was built on", () => {
    expect(inferRunRevision({ created_at: "2026-02-15T00:00:00" }, revisions).version).toBe(2);
    expect(inferRunRevision({ created_at: "2026-01-20T00:00:00" }, revisions).version).toBe(1);
    expect(inferRunRevision({ created_at: "2026-01-01T00:00:00" }, revisions)).toBeNull();
  });

  it("flags runs older than the current approval as stale", () => {
    expect(isRunStale({ created_at: "2026-01-20T00:00:00" }, revisions[1])).toBe(true);
    expect(isRunStale({ created_at: "2026-02-20T00:00:00" }, revisions[1])).toBe(false);
  });
});

describe("purlin & girt prerequisites", () => {
  const row = rowOf([approvedV(1, "2026-01-10T00:00:00"), approvedV(2, "2026-02-10T00:00:00")]);
  const run = (id, status, created_at) => ({ run_id: id, status, created_at });

  it("needs a wind run", () => {
    expect(purlinPrerequisite(row, []).reason).toMatch(/wind-load calculation first/);
  });
  it("waits for a wind run that is still processing", () => {
    expect(purlinPrerequisite(row, [run("w", "processing", "2026-03-01T00:00:00")]).reason).toMatch(/in progress/);
  });
  it("rejects a failed wind run", () => {
    expect(purlinPrerequisite(row, [run("w", "failed", "2026-03-01T00:00:00")]).reason).toMatch(/failed/);
  });
  it("rejects wind runs that predate the current approval", () => {
    const r = purlinPrerequisite(row, [run("w", "completed", "2026-01-20T00:00:00")]);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/predate/);
  });
  it("accepts and returns the newest completed, fresh wind run", () => {
    const r = purlinPrerequisite(row, [
      run("old", "completed", "2026-02-12T00:00:00"),
      run("new", "completed", "2026-03-01T00:00:00"),
      run("busy", "processing", "2026-03-02T00:00:00"),
    ]);
    expect(r.ok).toBe(true);
    expect(r.windRun.run_id).toBe("new");
  });
  it("is blocked when the QRF revision is not approved", () => {
    const pending = rowOf([approvedV(1, "2026-01-10T00:00:00"), v(2, "pending_verification")]);
    expect(purlinPrerequisite(pending, [run("w", "completed", "2026-03-01T00:00:00")]).ok).toBe(false);
  });
});

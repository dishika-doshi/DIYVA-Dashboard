import { describe, expect, it } from "vitest";
import { qrfFileError, readJob, resultFiles, staadErrors, STAAD_DEFAULTS } from "./staadRules";

describe("STAAD generator rules", () => {
  it("accepts only filled .qrf files", () => {
    expect(qrfFileError({ name: "Shed.QRF", size: 10 })).toBe("");
    expect(qrfFileError({ name: "shed.pdf", size: 10 })).not.toBe("");
    expect(qrfFileError({ name: "shed.qrf", size: 0 })).not.toBe("");
    expect(qrfFileError(null)).not.toBe("");
  });

  it("checks the run settings", () => {
    expect(staadErrors(STAAD_DEFAULTS)).toEqual({});
    expect(staadErrors({ ...STAAD_DEFAULTS, projectName: " " })).toHaveProperty("projectName");
    expect(staadErrors({ ...STAAD_DEFAULTS, targetUrMin: "1.2" })).toHaveProperty("targetUrMax");
    expect(staadErrors({ ...STAAD_DEFAULTS, targetUrMin: "" })).toHaveProperty("targetUrMin");
    expect(staadErrors({ ...STAAD_DEFAULTS, maxIterations: "2.5" })).toHaveProperty("maxIterations");
  });

  it("reads both shapes of progress", () => {
    expect(readJob({ data: { status: "running", progress: 40 } }).progress).toBe(40);
    expect(readJob({ data: { status: "running", progress: { completion_percentage: 65 } } }).progress).toBe(65);
    expect(readJob({ data: { status: "completed" } }).progress).toBe(100);
    expect(readJob({ data: { status: "queued" } }).progress).toBe(0);
  });

  it("offers only files with a web address", () => {
    const list = resultFiles({ files: { result_zip: "https://files.test/a.zip", std: "https://files.test/a.std", anl: "javascript:alert(1)" } });
    expect(list.map((f) => f.key)).toEqual(["std", "result_zip"]);
  });
});

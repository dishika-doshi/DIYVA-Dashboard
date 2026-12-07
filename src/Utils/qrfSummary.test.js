import { describe, expect, it } from "vitest";
import { normalizeQrf, flattenQrf, summarizeProcess, humanize } from "./qrfSummary";

const qrf = {
  meta: { QRFNumber: "QRF 148", Location: "Abu road, Rajasthan", ClientName: "" },
  sections: {
    "Building Parameters": [
      { slNo: "1", desc: "Width (m)", details: "34.84 m c/c" },
      { slNo: "2", desc: "Eave height (m)", details: "13.00 m" },
      { slNo: "", desc: "Roof Slope", details: "" },
    ],
  },
  field_mapping_rules: {
    category_3_loads: { "Wind Speed": "44 m/s", Notes: null },
    unrelated: 1,
  },
};

describe("qrfSummary", () => {
  it("merges category rules into the root and drops the rules object", () => {
    const n = normalizeQrf(qrf);
    expect(n.category_3_loads["Wind Speed"]).toBe("44 m/s");
    expect(n.field_mapping_rules).toBeUndefined();
  });

  it("flattens row-style and key/value data into labelled values", () => {
    const flat = flattenQrf(qrf);
    const width = flat.find((e) => e.label === "Width (m)");
    expect(width.value).toBe("34.84 m c/c");
    expect(width.category).toBe("Sections");
    expect(flat.find((e) => e.label === "Wind Speed").category).toBe("3 Loads");
  });

  it("counts filled and missing fields per category", () => {
    const s = summarizeProcess({ process_json: qrf, status: "pending_verification", version: 1, process_type: "qrf" });
    expect(s.hasData).toBe(true);
    const params = s.coverage.categories.find((c) => c.name === "Sections");
    expect(params.total).toBe(3);
    expect(params.missing.map((m) => m.label)).toEqual(["Roof Slope"]);
    expect(s.coverage.filled + s.coverage.missing).toBe(s.coverage.total);
    expect(s.coverage.missing).toBeGreaterThanOrEqual(3); // ClientName, Roof Slope, Notes
  });

  it("detects key values by field name and skips empty ones", () => {
    const s = summarizeProcess({ process_json: qrf });
    const names = s.keyValues.map((k) => k.name);
    expect(names).toEqual(expect.arrayContaining(["Location", "Building width", "Eave height", "Wind speed"]));
    expect(names).not.toContain("Roof slope"); // blank in the data
  });

  it("reports source files, edits and comments from the real record", () => {
    const s = summarizeProcess({
      process_json: { a: { value: "2" } },
      previous_json: { a: { value: "1" } },
      comment_json: { comments: [{ note: "fixed span" }] },
      metadata: { file_count: 2, file_details: [{ filename: "boq.pdf" }, { filename: "qrf.xlsx", is_qrf: true }] },
      status: "approved", approved_at: "2026-02-01T00:00:00", created_at: "2026-01-01T00:00:00",
    });
    expect(s.files.map((f) => f.name)).toEqual(["boq.pdf", "qrf.xlsx"]);
    expect(s.edited).toBe(1);
    expect(s.comments).toBeGreaterThan(0);
    expect(s.timeline.map((t) => t.label)).toContain("Approved");
  });

  it("handles a process with no data yet", () => {
    expect(summarizeProcess({ process_json: {}, status: "processing" }).hasData).toBe(false);
    expect(summarizeProcess(undefined).hasData).toBe(false);
  });

  it("humanizes keys", () => {
    expect(humanize("category_16_special_notes")).toBe("16 Special Notes");
    expect(humanize("roofSlope")).toBe("Roof Slope");
  });
});

import { describe, expect, it } from "vitest";
import { caseLabel, drawWindCase, largestLoad, loadOf, placeFrame, readWindCases, signed } from "./windCases";

const outline = [["left_base", 0, 0], ["left_eave", 0, 15], ["ridge", 16.55, 16.65], ["right_eave", 33.1, 15], ["right_base", 33.1, 0]];
const block = {
  geometry: { frame_outline_m: outline.map(([node, x, y]) => ({ node, x, y })) },
  main_frame_cases: [
    { case_id: "A", wind_angle_deg: 0, wind_direction: "FROM_LEFT", cpi: 0.2, surfaces: [{ surface: "left_column", line_load_kN_m: 3.08 }, { surface: "left_rafter", line_load_kN_m: -7.04 }] },
    { case_id: "B", wind_angle_deg: 0, wind_direction: "FROM_RIGHT", cpi: -0.2, surfaces: [{ surface: "left_column", line_load_kN_m: -0.31 }] },
  ],
  other_cases: [{ title: "Gable", surfaces: [{ surface: "gable_column", net_pressure_kN_m2: -9 }] }],
};

describe("wind load cases", () => {
  it("reads every list of cases and the frame corners", () => {
    const { cases, nodes } = readWindCases(block);
    expect(cases.map((c) => c.key)).toEqual(["A", "B", "other_cases-0"]);
    expect(nodes.ridge).toEqual({ x: 16.55, y: 16.65 });
  });

  it("copes with results that have no cases or no complete outline", () => {
    expect(readWindCases(undefined)).toBeNull();
    expect(readWindCases({ main_frame_cases: [] })).toBeNull();
    expect(readWindCases({ ...block, geometry: { frame_outline_m: [{ node: "ridge", x: 1, y: null }] } }).nodes).toBeNull();
  });

  it("labels cases and numbers", () => {
    expect(block.main_frame_cases.map(caseLabel)).toEqual(["0\u00B0 \u00B7 from left \u00B7 Cpi +0.2", "0\u00B0 \u00B7 from right \u00B7 Cpi \u22120.2"]);
    expect(caseLabel(block.other_cases[0])).toBe("Gable");
    expect([signed(-7.0396), signed(3.08), signed(null)]).toEqual(["\u22127.04", "+3.08", "\u2013"]);
  });

  it("compares only loads with the same unit", () => {
    const { cases } = readWindCases(block);
    expect(largestLoad(cases, "kN/m")).toBe(7.04);
    expect(loadOf(cases[2].surfaces[0])).toEqual({ value: -9, unit: "kN/m\u00B2" });
  });

  it("draws the frame in proportion with every surface facing outward", () => {
    const { corners, surfaces } = placeFrame(readWindCases(block).nodes, { left: 100, top: 50, width: 331, height: 400 });
    expect(corners.right_base.x - corners.left_base.x).toBeCloseTo(331);
    expect(corners.left_base.y - corners.left_eave.y).toBeCloseTo(150);
    expect(surfaces.left_column.out.x).toBeCloseTo(-1);
    expect(surfaces.right_column.out.x).toBeCloseTo(1);
    expect(surfaces.left_rafter.out.y).toBeLessThan(-0.9);
    expect(surfaces.right_rafter.out.y).toBeLessThan(-0.9);
  });

  it("draws a case, and leaves out cases that load no part of the frame", () => {
    const { cases, nodes } = readWindCases(block);
    const texts = (item) => drawWindCase(item, nodes, cases).shapes.filter((s) => s.type === "text").map((s) => s.text);
    expect(texts(cases[0])).toEqual(expect.arrayContaining(["Wind", "+3.08 kN/m", "\u22127.04 kN/m", "(16.55, 16.65)", "Width 33.1 m"]));
    expect(texts({ ...cases[0], wind_angle_deg: 90 })).toContain("Wind along the ridge");
    expect(drawWindCase(cases[2], nodes, cases)).toBeNull();
  });

  it("draws no arrows for a zero load", () => {
    const { cases, nodes } = readWindCases(block);
    const item = { ...cases[0], surfaces: [{ surface: "left_column", line_load_kN_m: 0 }] };
    const { shapes } = drawWindCase(item, nodes, cases);
    expect(shapes.some((s) => s.tone === "in" || s.tone === "out")).toBe(false);
    expect(shapes.some((s) => s.text === "0.00 kN/m")).toBe(true);
  });

  it("tells gable cases apart from main frame cases with the same wind", () => {
    const same = { wind_angle_deg: 90, wind_direction: "FROM_LEFT", cpi: 0.5 };
    expect(caseLabel({ ...same, group: "gable_end_wall_cases" })).toBe("Gable \u00B7 90\u00B0 \u00B7 from left \u00B7 Cpi +0.5");
    expect(caseLabel({ ...same, group: "main_frame_cases" })).toBe("90\u00B0 \u00B7 from left \u00B7 Cpi +0.5");
  });
});

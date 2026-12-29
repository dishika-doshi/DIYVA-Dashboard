import { afterEach, expect, it, vi } from "vitest";

const saved = vi.hoisted(() => ({ texts: [], images: 0 }));
vi.mock("jspdf", async (load) => {
  const { jsPDF } = await load();
  return {
    jsPDF: function Recorder(options) {
      const pdf = new jsPDF(options);
      const { text, addImage } = pdf;
      pdf.text = (value, ...rest) => { saved.texts.push([value].flat().join(" ")); return text.call(pdf, value, ...rest); };
      pdf.addImage = (...args) => { saved.images += 1; return addImage.apply(pdf, args); };
      pdf.save = () => {};
      return pdf;
    },
  };
});
const { downloadWindPdf } = await import("./windPdf");

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
// The API sends the 200 m tiles as links to its own endpoint, which don't look like image files.
const profile = (deg) => ({
  wind_direction_deg: deg, k2: 0.97,
  evidence: { overview: { url: `https://maps.example/overview?d=${deg}` }, tiles: [{ distance_m: 200, url: `http://localhost:8000/api/v1/wind/terrain-tile?d=${deg}` }] },
});
const result = {
  status: "completed",
  result: {
    wind_results: { Vb: 47 },
    terrain_profiles: [0, 90, 180, 270].map(profile),
    wind_load_cases: {
      geometry: { frame_outline_m: [["left_base", 0, 0], ["left_eave", 0, 8], ["ridge", 10, 9], ["right_eave", 20, 8], ["right_base", 20, 0]].map(([node, x, y]) => ({ node, x, y })) },
      main_frame_cases: [{ wind_angle_deg: 0, wind_direction: "FROM_LEFT", cpi: 0.5, surfaces: [{ surface: "left_column", line_load_kN_m: 1.25 }] }],
    },
  },
};
afterEach(() => { saved.texts = []; saved.images = 0; });

it("puts all satellite pictures and the load case drawing in the PDF", async () => {
  const loadImage = vi.fn(async () => ({ data: PIXEL, fmt: "PNG", ratio: 1 }));
  expect(await downloadWindPdf({ result, runId: "r1", loadImage })).toEqual({ images: 8, missing: 0 });
  expect(loadImage).toHaveBeenCalledTimes(8);
  expect(saved.images).toBe(8);
  expect(saved.texts).toEqual(expect.arrayContaining(["Satellite evidence", "Wind load on the frame", "+1.25 kN/m", "Width 20 m"]));
  expect(saved.texts.join(" ")).not.toContain("terrain-tile");
});

it("says how many pictures are missing, and copes with an empty result", async () => {
  expect(await downloadWindPdf({ result, loadImage: async () => null })).toEqual({ images: 8, missing: 8 });
  expect(await downloadWindPdf({ result: {} })).toEqual({ images: 0, missing: 0 });
});

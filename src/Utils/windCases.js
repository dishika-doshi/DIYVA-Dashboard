// Reads `wind_load_cases` from a wind result and works out where to draw each load on the frame.
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const toNumber = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// Corner to corner, in the names the API uses for geometry.frame_outline_m.
const SURFACE_ENDS = {
  left_column: ["left_base", "left_eave"],
  left_rafter: ["left_eave", "ridge"],
  right_rafter: ["ridge", "right_eave"],
  right_column: ["right_eave", "right_base"],
};
const OUTLINE = ["left_base", "left_eave", "ridge", "right_eave", "right_base"];

export const signed = (v, digits = 2) => {
  const n = toNumber(v);
  if (n === null) return "\u2013";
  const size = Math.abs(n).toFixed(digits);
  return Number(size) === 0 ? size : `${n < 0 ? "\u2212" : "+"}${size}`;
};

/** The line load of a surface, or its net pressure when the API gives no line load. */
export const loadOf = (surface) => {
  const line = toNumber(surface.line_load_kN_m);
  return line === null ? { value: toNumber(surface.net_pressure_kN_m2), unit: "kN/m\u00B2" } : { value: line, unit: "kN/m" };
};

const words = (s) => String(s || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const SIDES = { FROM_LEFT: "from left", FROM_RIGHT: "from right" };
export function caseLabel(item) {
  const angle = toNumber(item.wind_angle_deg);
  const cpi = toNumber(item.cpi);
  const parts = [
    /gable/i.test(`${item.group || ""}`) ? "Gable" : "",
    angle === null ? "" : `${angle}\u00B0`,
    SIDES[item.wind_direction] || String(item.wind_direction || "").replace(/_/g, " ").toLowerCase(),
    cpi === null ? "" : `Cpi ${signed(cpi, 1)}`,
  ].filter(Boolean);
  return parts.length > 1 ? parts.join(" \u00B7 ") : item.title || item.case_id || "Load case";
}

/** { cases, nodes, geometry } or null when the result has no load cases. Every list of cases is read, not just the main frame. */
export function readWindCases(block) {
  if (!isObj(block)) return null;
  const cases = Object.entries(block)
    .filter(([, list]) => Array.isArray(list))
    .flatMap(([group, list]) => list.filter((c) => isObj(c) && Array.isArray(c.surfaces) && c.surfaces.length)
      .map((c, i) => ({ ...c, group, key: c.case_id || `${group}-${i}` })));
  if (!cases.length) return null;
  const geometry = isObj(block.geometry) ? block.geometry : {};
  const nodes = {};
  (Array.isArray(geometry.frame_outline_m) ? geometry.frame_outline_m : []).forEach((p) => {
    const x = toNumber(p?.x);
    const y = toNumber(p?.y);
    if (p?.node && x !== null && y !== null) nodes[p.node] = { x, y };
  });
  return { cases, geometry, nodes: OUTLINE.every((n) => nodes[n]) ? nodes : null };
}

/** The largest load of all cases with the same unit, so arrow lengths can be compared between cases. */
export const largestLoad = (cases, unit) =>
  Math.max(0, ...cases.flatMap((c) => c.surfaces.map(loadOf)).filter((l) => l.unit === unit && l.value !== null).map((l) => Math.abs(l.value)));

/**
 * Screen geometry. The frame keeps its true proportions inside `box` ({ left, top, width, height } in pixels).
 * Returns corners in pixels and, per known surface, its ends and the unit vector pointing out of the building.
 */
export function placeFrame(nodes, box) {
  const all = OUTLINE.map((n) => nodes[n]);
  const minX = Math.min(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const spanX = Math.max(...all.map((p) => p.x)) - minX || 1;
  const spanY = Math.max(...all.map((p) => p.y)) - minY || 1;
  const scale = Math.min(box.width / spanX, box.height / spanY);
  const left = box.left + (box.width - spanX * scale) / 2;
  const height = spanY * scale;
  const corners = Object.fromEntries(OUTLINE.map((n) => [n, { x: left + (nodes[n].x - minX) * scale, y: box.top + height - (nodes[n].y - minY) * scale }]));
  const middle = { x: left + (spanX * scale) / 2, y: box.top + height / 2 };
  const surfaces = Object.fromEntries(Object.entries(SURFACE_ENDS).map(([name, [from, to]]) => {
    const a = corners[from];
    const b = corners[to];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let out = { x: (b.y - a.y) / length, y: -(b.x - a.x) / length };
    if (out.x * ((a.x + b.x) / 2 - middle.x) + out.y * ((a.y + b.y) / 2 - middle.y) < 0) out = { x: -out.x, y: -out.y };
    return [name, { a, b, out, length }];
  }));
  return { corners, surfaces, outline: OUTLINE.map((n) => corners[n]), middle, height };
}

/* ---------------- the drawing ---------------- */

const BOX = { left: 210, top: 118, width: 380, height: 260 };
const WIDTH = 800;
const metres = (v) => Number(v.toFixed(2));

/**
 * One case as plain shapes, so the page (SVG) and the PDF draw exactly the same picture:
 * { width, height, shapes }, or null when the case has no surface of this frame. Shapes are
 * line { from, to, tone }, area { points, closed, tone }, dot { at, tone } and text { at, text, anchor, style }.
 */
export function drawWindCase(item, nodes, cases) {
  const { corners, surfaces, outline, middle, height } = placeFrame(nodes, BOX);
  const drawn = item.surfaces.filter((s) => surfaces[s.surface] && loadOf(s).value !== null);
  if (!drawn.length) return null;
  const shapes = [];
  const line = (from, to, tone) => shapes.push({ type: "line", from, to, tone });
  const text = (x, y, value, style = "small", anchor = "middle") => shapes.push({ type: "text", at: { x, y }, text: value, style, anchor });
  const arrow = (from, to, tone) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const u = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
    const base = { x: to.x - u.x * 7, y: to.y - u.y * 7 };
    line(from, base, tone);
    shapes.push({ type: "area", closed: true, tone, points: [to, { x: base.x - u.y * 4, y: base.y + u.x * 4 }, { x: base.x + u.y * 4, y: base.y - u.x * 4 }] });
  };

  // Wind. At 90 degrees it blows along the ridge, so into this section, whatever side the case is named after.
  const angle = toNumber(item.wind_angle_deg);
  if (angle === 90) {
    shapes.push({ type: "dot", at: { x: 34, y: 34 }, radius: 10, tone: "wind" });
    line({ x: 27, y: 27 }, { x: 41, y: 41 }, "wind");
    line({ x: 41, y: 27 }, { x: 27, y: 41 }, "wind");
    text(54, 39, "Wind along the ridge", "value", "start");
  } else if (SIDES[item.wind_direction]) {
    const right = item.wind_direction === "FROM_RIGHT";
    const x = right ? WIDTH - 24 : 24;
    arrow({ x, y: 40 }, { x: x + (right ? -92 : 92), y: 40 }, "wind");
    text(x, 26, "Wind", "value", right ? "end" : "start");
  }

  const ground = BOX.top + height;
  line({ x: corners.left_base.x - 60, y: ground }, { x: corners.right_base.x + 60, y: ground }, "ground");
  shapes.push({ type: "area", closed: true, tone: "fill", points: outline });
  shapes.push({ type: "area", closed: false, tone: "frame", points: outline });

  // Evenly spaced arrows: at the frame for pressure, away from it for suction.
  drawn.forEach((surface) => {
    const { value, unit } = loadOf(surface);
    const { a, b, out, length } = surfaces[surface.surface];
    const inward = surface.arrow ? surface.arrow === "toward_surface" : value > 0;
    const tone = inward ? "in" : "out";
    const largest = largestLoad(cases, unit);
    const reach = 14 + (largest ? Math.abs(value) / largest : 0) * 40;
    const count = Math.max(3, Math.round(length / 34));
    const at = (t, d) => ({ x: a.x + (b.x - a.x) * t + out.x * d, y: a.y + (b.y - a.y) * t + out.y * d });
    const loaded = Math.abs(value) >= 0.005; // shown as 0.00 otherwise, so there is nothing to draw
    if (loaded) line(at(0, reach + 4), at(1, reach + 4), tone);
    for (let i = 0; loaded && i < count; i += 1) {
      const t = (i + 0.5) / count;
      if (inward) arrow(at(t, reach + 4), at(t, 4), tone); else arrow(at(t, 4), at(t, reach + 4), tone);
    }
    const upright = Math.abs(out.x) > Math.abs(out.y);
    const p = at(0.5, reach + (upright ? 14 : 38));
    const anchor = !upright ? "middle" : out.x < 0 ? "end" : "start";
    text(p.x, p.y, `${signed(value)} ${unit}`, "value", anchor);
    text(p.x, p.y + 16, `Cpe ${signed(surface.cpe)} \u00B7 net ${signed(surface.net_cp)}`, "small", anchor);
  });

  OUTLINE.forEach((n) => shapes.push({ type: "dot", at: corners[n], radius: 4.5, tone: "node" }));
  const point = (n) => `(${metres(nodes[n].x)}, ${metres(nodes[n].y)})`;
  text(corners.left_eave.x + 10, corners.left_eave.y + 20, point("left_eave"), "small", "start");
  text(corners.right_eave.x - 10, corners.right_eave.y + 20, point("right_eave"), "small", "end");
  text(corners.ridge.x, corners.ridge.y + 24, point("ridge"));
  text(corners.left_base.x, ground + 20, point("left_base"));
  text(corners.right_base.x, ground + 20, point("right_base"));
  [corners.left_base.x, corners.right_base.x].forEach((x) => line({ x, y: ground + 28 }, { x, y: ground + 38 }, "dim"));
  line({ x: corners.left_base.x, y: ground + 33 }, { x: corners.right_base.x, y: ground + 33 }, "dim");
  text(middle.x, ground + 50, `Width ${metres(nodes.right_base.x - nodes.left_base.x)} m`);

  const cpi = toNumber(item.cpi);
  if (cpi !== null) {
    text(middle.x, middle.y + 14, `Cpi ${signed(cpi, 1)}`, "value");
    text(middle.x, middle.y + 31, cpi < 0 ? "inside air pulls inward" : "inside air pushes outward");
  }
  return { width: WIDTH, height: ground + 60, shapes };
}

/** Table under the drawing. */
export const surfaceTable = (item) => ({
  head: ["Surface", "Cpe", "Net Cp", "Net pressure (kN/m\u00B2)", `Load (${loadOf(item.surfaces[0]).unit})`, "Effect"],
  rows: item.surfaces.map((s) => [
    words(s.surface), signed(s.cpe), signed(s.net_cp), signed(s.net_pressure_kN_m2, 3), signed(loadOf(s).value, 3), words(s.nature),
  ]),
});

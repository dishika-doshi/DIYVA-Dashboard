/* ---- form definition: mirrors DirectWindRequest of the DIY Wind API ---- */

export const NUMBER_FIELDS = {
  building_width: { label: "Building width", unit: "m", hint: "Overall width", rule: "gt0" },
  building_length: { label: "Building length", unit: "m", hint: "Overall length", rule: "gt0" },
  eave_height: { label: "Eave height", unit: "m", hint: "Height at the eave", rule: "gt0" },
  roof_slope_ratio: { label: "Roof slope", unit: "°", hint: "Roof angle in degrees (0–90)", rule: "angle" },
  tributary_bay_spacing: { label: "Bay spacing", unit: "m", hint: "Tributary bay spacing", rule: "gt0" },
  purlin_spacing: { label: "Purlin spacing", unit: "m", hint: "Centre to centre", rule: "gt0" },
  girt_spacing: { label: "Girt spacing", unit: "m", hint: "Centre to centre", rule: "gt0" },
  topography_factor: { label: "Topography factor (K3)", unit: "", hint: "Manually supplied, 1 or more", rule: "min1" },
  design_life: { label: "Design life", unit: "years", hint: "Whole years", rule: "int" },
  opening_pct: { label: "Openings", unit: "%", hint: "Share of wall openings (0–100)", rule: "pct" },
};

// Read-only analysis of a QRF process_json for the Extraction Summary screen.
// Nothing here changes data and nothing is invented: every value shown comes from the
// extraction response, and a field is only flagged using rules the QRF form already applies.

export const CATEGORY_LABELS = {
  category_1_header_metadata: "Header metadata",
  category_2_client_project_info: "Client & project info",
  category_3_building_identification: "Building identification",
  category_4_dimensions_geometry: "Dimensions & geometry",
  category_5_structural_components: "Structural components",
  category_6_sheeting: "Sheeting",
  category_7_pipe_rack_cable_tray: "Pipe rack / cable tray",
  category_8_accessories: "Accessories",
  category_9_crane_details: "Crane details",
  category_10_canopy_details: "Canopy details",
  category_11_mezzanine_floor: "Mezzanine floor",
  category_12_surface_preparation: "Surface preparation",
  category_13_painting_details: "Painting details",
  category_14_additional_structure: "Additional structure",
  category_15_design_data: "Design data",
  category_16_special_notes: "Special notes",
  category_17_quality_specifications: "Quality specifications",
  category_18_material_specification: "Material specification",
  category_19_material_description: "Material description",
  category_20_client_responsibilities: "Client responsibilities",
  category_21_marketing_contact: "Marketing contact",
  category_22_existing_structure: "Existing structure",
};

// Summary sections -> the QRF categories that feed them. Categories not listed here
// (including any added later) fall into "Additional information", so none are dropped.
export const SECTIONS = [
  { id: "overview", title: "Project overview", cats: ["category_1_header_metadata", "category_2_client_project_info"] },
  { id: "building", title: "Building configuration", cats: ["category_3_building_identification"] },
  { id: "dimensions", title: "Dimensions", cats: ["category_4_dimensions_geometry"] },
  { id: "structural", title: "Structural information", cats: ["category_5_structural_components", "category_14_additional_structure", "category_22_existing_structure"] },
  { id: "envelope", title: "Building envelope", cats: ["category_6_sheeting"] },
  { id: "crane", title: "Crane and mezzanine", cats: ["category_9_crane_details", "category_11_mezzanine_floor", "category_10_canopy_details"] },
  { id: "design", title: "Design information", cats: ["category_15_design_data", "category_17_quality_specifications", "category_18_material_specification", "category_19_material_description"] },
];

export const isEmptyOrNA = (v) =>
  v === null ||
  v === undefined ||
  (typeof v === "string" && ["", "NA", "N/A"].includes(v.trim().toUpperCase()));

const humanize = (s) =>
  String(s)
    .replace(/^category_\d+_/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

// Same mandatory rule the QRF form enforces before approval:
// every field of Client & project info + the fields under areas[*] of Dimensions & geometry.
const isMandatory = (catKey, path) =>
  catKey === "category_2_client_project_info" ||
  (catKey === "category_4_dimensions_geometry" && path.includes("areas["));

/** Returns { categories, format } — categories keyed by category_* with their raw value. */
export function readCategories(processJson) {
  if (!processJson || typeof processJson !== "object") return { format: "none", categories: {} };
  const root =
    processJson.output && typeof processJson.output === "object" &&
    Object.keys(processJson.output).some((k) => k.startsWith("category_"))
      ? { ...processJson.output }
      : { ...processJson };
  // Same normalisation the verification screen applies (field_mapping_rules -> root).
  const rules = processJson.field_mapping_rules;
  if (rules && typeof rules === "object") {
    Object.entries(rules).forEach(([k, v]) => {
      if (k.startsWith("category_") && v !== null && v !== undefined) root[k] = v;
    });
  }
  const categories = {};
  Object.keys(root)
    .filter((k) => k.startsWith("category_"))
    .sort((a, b) => parseInt(a.split("_")[1], 10) - parseInt(b.split("_")[1], 10))
    .forEach((k) => (categories[k] = root[k]));
  const format = Object.keys(categories).length
    ? "categorized"
    : processJson.meta && processJson.sections
      ? "legacy"
      : "unknown";
  return { format, categories };
}

function walk(value, path, out) {
  if (Array.isArray(value)) {
    if (value.length === 0) out.push({ path, value: null });
    value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  } else if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) out.push({ path, value: null });
    entries.forEach(([k, v]) => walk(v, path ? `${path}.${k}` : k, out));
  } else {
    out.push({ path, value });
  }
}

const labelFor = (path) =>
  path
    .replace(/\[(\d+)\]/g, (_, n) => ` #${Number(n) + 1}`)
    .split(".")
    .map(humanize)
    .join(" › ");

/** Flat, classified fields of one category. */
export function analyseCategory(catKey, value) {
  const leaves = [];
  walk(value, "", leaves);
  const fields = leaves
    .filter((l) => l.path !== "" || !isEmptyOrNA(l.value))
    .map((l) => {
      const missing = isEmptyOrNA(l.value);
      const mandatory = isMandatory(catKey, `${catKey}.${l.path}`);
      return {
        key: `${catKey}.${l.path}`,
        label: l.path ? labelFor(l.path) : CATEGORY_LABELS[catKey] || humanize(catKey),
        value: missing ? null : l.value,
        raw: l.value,
        missing,
        attention: missing && mandatory,
      };
    });
  const missing = fields.filter((f) => f.missing).length;
  return {
    key: catKey,
    label: CATEGORY_LABELS[catKey] || humanize(catKey),
    fields,
    total: fields.length,
    extracted: fields.length - missing,
    missing,
    attention: fields.filter((f) => f.attention),
  };
}

/** Builds the full summary model from a process_json. */
export function buildSummary(processJson) {
  const { format, categories } = readCategories(processJson);
  const analysed = {};
  Object.entries(categories).forEach(([k, v]) => (analysed[k] = analyseCategory(k, v)));
  const used = new Set();
  const sections = SECTIONS.map((s) => {
    const cats = s.cats.filter((c) => analysed[c]).map((c) => (used.add(c), analysed[c]));
    return { ...s, categories: cats };
  });
  const rest = Object.keys(analysed).filter((c) => !used.has(c)).map((c) => analysed[c]);
  sections.push({ id: "additional", title: "Additional information", categories: rest });

  const all = Object.values(analysed);
  const attention = all.flatMap((c) => c.attention);
  return {
    format,
    sections: sections.filter((s) => s.categories.length),
    totals: {
      categories: all.length,
      fields: all.reduce((n, c) => n + c.total, 0),
      extracted: all.reduce((n, c) => n + c.extracted, 0),
      missing: all.reduce((n, c) => n + c.missing, 0),
      attention: attention.length,
    },
    attention,
    missingByCategory: all.filter((c) => c.missing > 0).map((c) => ({ key: c.key, label: c.label, missing: c.missing, total: c.total })),
  };
}

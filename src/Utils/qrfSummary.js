// Read-only summary of what extraction produced for one processed document.
// Everything here is derived from the real process record (process_json, metadata, …);
// nothing is invented. The QRF layout varies between documents, so the walker is
// schema-agnostic: it flattens whatever structure it is given into labelled values.

export const isBlank = (v) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");

export const humanize = (key) =>
  String(key)
    .replace(/^category[_-]?/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const LABEL_KEYS = ["desc", "description", "label", "name", "parameter", "title", "field", "item"];
const VALUE_KEYS = ["details", "value", "val", "data", "answer"];

/** Same normalisation the verification form applies: category_* rules join the root. */
export function normalizeQrf(json) {
  if (!json || typeof json !== "object") return {};
  const root = JSON.parse(JSON.stringify(json));
  const rules = root.field_mapping_rules;
  if (rules && typeof rules === "object") {
    Object.entries(rules).forEach(([key, value]) => {
      if (key.startsWith("category_") && !isBlank(value)) root[key] = value;
    });
  }
  delete root.field_mapping_rules;
  return root;
}

/** Flattens a QRF object to [{ category, path, label, value }]. */
export function flattenQrf(json) {
  const root = normalizeQrf(json);
  const out = [];

  const walk = (node, category, path, label) => {
    if (Array.isArray(node)) {
      node.forEach((item, i) => walk(item, category, [...path, i], `${label || "Item"} ${i + 1}`));
      return;
    }
    if (node && typeof node === "object") {
      const labelKey = LABEL_KEYS.find((k) => typeof node[k] === "string" && node[k].trim());
      const valueKey = VALUE_KEYS.find((k) => k in node);
      if (labelKey && valueKey) {
        walk(node[valueKey], category, [...path, valueKey], node[labelKey].trim());
        return;
      }
      Object.entries(node).forEach(([k, v]) => walk(v, category, [...path, k], humanize(k)));
      return;
    }
    out.push({ category, path: path.join("."), label: label || "Value", value: node });
  };

  Object.entries(root).forEach(([key, value]) => {
    const primitive = value === null || typeof value !== "object";
    walk(value, primitive ? "General" : humanize(key), [key], humanize(key));
  });
  return out;
}

const KEY_PATTERNS = [
  ["Location", /\b(location|site|place)\b/i],
  ["Building width", /\bwidth\b/i],
  ["Building length", /\blength\b/i],
  ["Eave height", /eave.*height|height.*eave/i],
  ["Roof slope", /roof.*slope|slope/i],
  ["Bay spacing", /bay.*spacing/i],
  ["Wind speed", /wind.*(speed|velocity)/i],
  ["Seismic zone", /seismic|\bzone\b/i],
];

export function detectKeyValues(entries) {
  const found = [];
  for (const [name, re] of KEY_PATTERNS) {
    const hit = entries.find((e) => !isBlank(e.value) && re.test(e.label));
    if (hit) found.push({ name, label: hit.label, value: String(hit.value), category: hit.category });
  }
  return found;
}

const keyOf = (e) => `${e.category}|${e.path}`;

export function summarizeProcess(p) {
  const entries = flattenQrf(p?.process_json);
  const hasData = entries.length > 0;

  const byCategory = new Map();
  entries.forEach((e) => {
    if (!byCategory.has(e.category)) byCategory.set(e.category, []);
    byCategory.get(e.category).push(e);
  });
  const categories = [...byCategory.entries()].map(([name, list]) => {
    const missing = list.filter((e) => isBlank(e.value));
    const filled = list.length - missing.length;
    return {
      name,
      total: list.length,
      filled,
      percent: list.length ? Math.round((filled / list.length) * 100) : 0,
      entries: list,
      missing,
    };
  });
  const total = entries.length;
  const filled = entries.filter((e) => !isBlank(e.value)).length;

  let edited = 0;
  const prev = flattenQrf(p?.previous_json);
  if (prev.length) {
    const prevMap = new Map(prev.map((e) => [keyOf(e), e.value]));
    edited = entries.filter((e) => prevMap.has(keyOf(e)) && prevMap.get(keyOf(e)) !== e.value).length;
  }
  const comments = flattenQrf(p?.comment_json).filter((e) => !isBlank(e.value)).length;

  const meta = p?.metadata || {};
  const files = (meta.file_details || []).map((f) => ({ name: f.filename || f.file_id, isQrf: !!f.is_qrf }));

  const timeline = [
    { label: "Extraction started", at: p?.created_at },
    p?.status && p.status !== "processing"
      ? { label: "Extraction finished", at: p.status === "pending_verification" ? p.updated_at : null }
      : null,
    p?.verified_at ? { label: "Verified", at: p.verified_at, by: p.verified_by } : null,
    p?.approved_at ? { label: "Approved", at: p.approved_at, by: p.approved_by } : null,
  ].filter(Boolean);

  return {
    hasData,
    facts: {
      processId: p?.process_id,
      type: String(p?.process_type || "").toUpperCase(),
      revision: p?.version ?? 1,
      status: p?.status,
      isBot: !!p?.is_bot,
    },
    counts: {
      files: meta.file_count ?? files.length,
      supporting: meta.supporting_files_count ?? null,
      qrfFiles: meta.qrf_files_count ?? null,
    },
    files,
    coverage: { total, filled, missing: total - filled, percent: total ? Math.round((filled / total) * 100) : 0, categories },
    keyValues: detectKeyValues(entries),
    edited,
    comments,
    timeline,
  };
}

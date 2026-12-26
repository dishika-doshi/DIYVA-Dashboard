export const MAX_QRF_MB = 25;
export const STAAD_DEFAULTS = { projectName: "Untitled Project", targetUrMin: "0.85", targetUrMax: "1.05", maxIterations: "10", runOptimization: true };
export const FINISHED = ["completed", "failed", "cancelled"];

export function qrfFileError(file) {
  if (!file) return "Choose a .qrf file.";
  if (!file.name.toLowerCase().endsWith(".qrf")) return "That isn't a .qrf file.";
  if (!file.size) return "This file is empty.";
  if (file.size > MAX_QRF_MB * 1024 * 1024) return `This file is larger than ${MAX_QRF_MB} MB.`;
  return "";
}

const inRange = (value, min, max) => String(value).trim() !== "" && Number(value) >= min && Number(value) <= max;

/** { field: message } for everything that stops a run. UR is the utilization ratio of a steel member. */
export function staadErrors({ projectName, targetUrMin, targetUrMax, maxIterations }) {
  const errors = {};
  if (!projectName.trim()) errors.projectName = "Enter a project name.";
  if (!inRange(targetUrMin, 0, 2)) errors.targetUrMin = "Enter a value from 0 to 2.";
  if (!inRange(targetUrMax, 0, 2)) errors.targetUrMax = "Enter a value from 0 to 2.";
  else if (!errors.targetUrMin && Number(targetUrMin) >= Number(targetUrMax)) errors.targetUrMax = "This must be higher than the minimum.";
  if (!inRange(maxIterations, 1, 50) || !Number.isInteger(Number(maxIterations))) errors.maxIterations = "Enter a whole number from 1 to 50.";
  return errors;
}

/** The status answer in one shape: progress arrives as a number or as { completion_percentage }. */
export function readJob(response) {
  const data = response?.data || response || {};
  const raw = Number(data.progress?.completion_percentage ?? data.progress);
  const status = data.status || "running";
  return {
    status,
    progress: status === "completed" ? 100 : Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 0)),
    step: data.current_step || "",
    error: data.error || "",
  };
}

const FILES = [
  ["std", "STAAD model", ".std"],
  ["anl", "Analysis output", ".anl"],
  ["optimized_std", "Optimized model", ".std"],
  ["result_zip", "All results", ".zip"],
];

/** Result files that came with a usable address, in a fixed order. */
export const resultFiles = (result) =>
  FILES.map(([key, label, type]) => ({ key, label, type, url: result?.files?.[key] })).filter((f) => /^(https?|blob):/i.test(f.url || ""));

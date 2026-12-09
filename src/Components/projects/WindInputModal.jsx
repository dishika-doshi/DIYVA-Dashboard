import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle, ArrowLeft, Building2, Calculator, CheckCircle2, Copy, Download, Grid3x3, Loader2, MapPin, RotateCcw, Wind, X,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  calculateWind, cacheWindResult, isGatewayTimeout, pickRunId, recoverWindRun, saveDirectRun, snapshotWindRunIds, updateDirectRun, waitForWindResults, windApiConfigured,
} from "../../Services/windApi";
import WindResultView from "./WindResultView";
import { NUMBER_FIELDS } from "../../Services/windFields";
import "../../Styles/windModal.css";

/* ---- form definition: mirrors DirectWindRequest of the DIY Wind API ---- */


const GROUPS = [
  { id: "geometry", title: "Building geometry", icon: Building2, keys: ["building_width", "building_length", "eave_height", "roof_slope_ratio"] },
  { id: "framing", title: "Framing", icon: Grid3x3, keys: ["tributary_bay_spacing", "purlin_spacing", "girt_spacing"] },
];

const K4_OPTIONS = [
  { value: "emergency", label: "Emergency", hint: "Post-disaster use" },
  { value: "industrial", label: "Industrial", hint: "Factories, warehouses" },
  { value: "other", label: "Other", hint: "Any other structure" },
];

const DEFAULTS = { k4_structure_class: "industrial", topography_factor: "1", design_life: "50", opening_pct: "0" };
const EMPTY = {
  building_width: "", building_length: "", eave_height: "", roof_slope_ratio: "",
  tributary_bay_spacing: "", purlin_spacing: "", girt_spacing: "", location_description: "",
  ...DEFAULTS,
};

function validate(values) {
  const errors = {};
  for (const [key, def] of Object.entries(NUMBER_FIELDS)) {
    const raw = String(values[key] ?? "").trim();
    if (raw === "") { errors[key] = "Required"; continue; }
    const n = Number(raw);
    if (!Number.isFinite(n)) { errors[key] = "Enter a number"; continue; }
    if (def.rule === "gt0" && n <= 0) errors[key] = "Must be greater than 0";
    if (def.rule === "angle" && (n <= 0 || n > 90)) errors[key] = "Must be above 0 and at most 90";
    if (def.rule === "min1" && n < 1) errors[key] = "Must be at least 1";
    if (def.rule === "int" && (!Number.isInteger(n) || n <= 0)) errors[key] = "Whole number above 0";
    if (def.rule === "pct" && (n < 0 || n > 100)) errors[key] = "Must be between 0 and 100";
  }
  const loc = String(values.location_description ?? "").trim();
  if (loc.length < 3) errors.location_description = "Enter at least 3 characters";
  else if (loc.length > 500) errors.location_description = "At most 500 characters";
  return errors;
}

const toPayload = (v, projectId) => ({
  project_id: projectId,
  ...Object.fromEntries(Object.keys(NUMBER_FIELDS).map((k) => [k, Number(v[k])])),
  location_description: String(v.location_description).trim(),
  k4_structure_class: v.k4_structure_class,
});

/* ---- pieces ---- */

function NumberField({ name, value, error, onChange }) {
  const def = NUMBER_FIELDS[name];
  return (
    <label className="wm-field">
      <span className="wm-lab">{def.label}</span>
      <span className={`wm-input ${error ? "has-err" : ""}`}>
        <input
          type="number" inputMode="decimal" step="any" name={name} value={value}
          aria-invalid={!!error} onWheel={(e) => e.currentTarget.blur()}
          onChange={(e) => onChange(name, e.target.value)}
        />
        {def.unit && <em>{def.unit}</em>}
      </span>
      <small className={error ? "wm-err" : undefined}>{error || def.hint}</small>
    </label>
  );
}

const Section = ({ icon: Icon, title, children }) => (
  <section className="wm-sec">
    <h3><Icon size={14} /> {title}</h3>
    {children}
  </section>
);

/* ---- modal ---- */

function WindInputDialog({ projectId, prefill, resumeRun, onClose, onRunsChanged, onResult }) {
  const [values, setValues] = useState({ ...EMPTY, ...prefill });
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState("");
  const [step, setStep] = useState(resumeRun ? "running" : "form"); // form | running | result | failed
  const [phase, setPhase] = useState("Submitting inputs…");
  const [runId, setRunId] = useState(resumeRun?.run_id || null);
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState("");
  const [submittedInputs, setSubmittedInputs] = useState(resumeRun?.inputs || null);
  const abortRef = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (step !== "running") { setElapsed(0); return undefined; }
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [step]);
  const configured = windApiConfigured();
  const prefilledKeys = useMemo(() => Object.keys(prefill || {}), [prefill]);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  };

  const track = useCallback(async (id) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStep("running");
    setPhase("Calculating wind loads…");
    try {
      const data = await waitForWindResults(id, {
        signal: ctrl.signal,
        onStatus: (state) => setPhase(state === "completed" ? "Collecting results…" : "Calculating wind loads…"),
      });
      onRunsChanged?.(updateDirectRun(id, { status: "completed" }));
      cacheWindResult(id, data);
      if (onResult) { onResult(id); return; } // results open as their own page, not in this window
      setResult(data);
      setStep("result");
    } catch (e) {
      if (e?.name === "AbortError") return;
      onRunsChanged?.(updateDirectRun(id, { status: "failed" }));
      setFailure(e.message || "The wind calculation failed.");
      setStep("failed");
    }
  }, [onRunsChanged, onResult]);

  useEffect(() => {
    if (resumeRun?.run_id) track(resumeRun.run_id);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    setBanner("");
    if (Object.keys(found).length) {
      setBanner("Fix the highlighted fields to continue.");
      document.querySelector(".wm-body")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const payload = toPayload(values, projectId);
    setSubmittedInputs(payload);
    setPhase("Submitting inputs…");
    setStep("running");
    const startedAt = Date.now();
    const known = snapshotWindRunIds(projectId); // started now, finished long before the slow calculate answers
    const watch = new AbortController();
    abortRef.current?.abort();
    abortRef.current = watch;
    try {
      let res;
      // The calculation can run for minutes and the tunnel may cut the request. While it is pending, look for the
      // run it created and follow that run through /status, so a slow answer never leaves this window stuck.
      const post = calculateWind(payload).then((r) => ({ kind: "post", res: r }), (err) => ({ kind: "err", err }));
      const seen = known.then((knownIds) => recoverWindRun(payload, startedAt, { signal: watch.signal, knownIds, initialDelayMs: 12000, intervalMs: 6000, timeoutMs: 3 * 60 * 1000 }))
        .then((run) => ({ kind: "seen", run }), () => ({ kind: "seen", run: null }));
      let first = await Promise.race([post, seen.then((o) => (o.run ? o : new Promise(() => {})))]);
      if (first.kind === "err" && isGatewayTimeout(first.err)) {
        setPhase("The server is taking long. Waiting for the calculation to finish…");
        const o = await seen;
        if (!o.run) throw new Error("The calculation did not finish before the connection timed out. Check the run list in a minute; it may still appear there.");
        first = o;
      }
      watch.abort();
      if (first.kind === "err") throw first.err;
      res = first.kind === "seen" ? { run_id: first.run.run_id } : first.res;
      const id = pickRunId(res);
      if (!id) {
        // No run id: the API answered synchronously, so show what it returned.
        if (res && typeof res === "object" && Object.keys(res).length) {
          const localId = `local-${Date.now()}`;
          cacheWindResult(localId, res);
          onRunsChanged?.(saveDirectRun({ run_id: localId, created_at: new Date().toISOString(), location: payload.location_description, inputs: payload, status: "completed" }));
          if (onResult) { onResult(localId); return; }
          setResult(res); setStep("result"); return;
        }
        throw new Error("The Wind API did not return a run id.");
      }
      setRunId(id);
      onRunsChanged?.(saveDirectRun({
        run_id: id, created_at: new Date().toISOString(), location: payload.location_description, inputs: payload, status: "running",
      }));
      await track(id);
    } catch (err) {
      setStep("form");
      if (err.fieldErrors) setErrors(err.fieldErrors);
      setBanner(err.message || "The calculation could not be started.");
    }
  };

  const json = result ? JSON.stringify(result, null, 2) : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(json); toast.success("Results copied."); } catch { toast.error("Could not copy."); }
  };
  const [pdfBusy, setPdfBusy] = useState(false);
  const download = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const inputs = submittedInputs
        ? Object.entries(submittedInputs)
            .filter(([k]) => !["location_description", "project_id"].includes(k))
            .map(([k, v]) => [
              NUMBER_FIELDS[k]?.label || (k === "k4_structure_class" ? "Structure class (K4)" : k.replace(/_/g, " ")),
              `${String(v)}${NUMBER_FIELDS[k]?.unit ? ` ${NUMBER_FIELDS[k].unit}` : ""}`,
            ])
        : [];
      const { downloadWindPdf } = await import("../../Utils/windPdf");
      await downloadWindPdf({ result, inputs, location: submittedInputs?.location_description || "", runId });
    } catch (err) {
      console.error("Wind PDF export failed:", err);
      toast.error("Could not create the PDF.");
    } finally {
      setPdfBusy(false);
    }
  };
  const backToForm = () => {
    if (submittedInputs) setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(submittedInputs).map(([k, x]) => [k, String(x)])) }));
    setResult(null); setFailure(""); setBanner(""); setStep("form");
  };

  const subtitle = {
    form: "Enter the building and site values the wind calculation needs.",
    running: "Your inputs are with the wind engine.",
    result: runId ? `Run ${String(runId).slice(0, 12)}` : "Calculation complete",
    failed: "The calculation did not finish.",
  }[step];

  return createPortal(
    <motion.div
      className="wm-overlay"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog" aria-modal="true" aria-label="Wind load inputs" className="wm-dialog"
        initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="wm-head">
          <span className="wm-tile"><Wind size={20} /></span>
          <div className="wm-titles">
            <h2>{step === "result" ? "Wind calculation results" : "Wind load inputs"}</h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" className="wm-x" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </header>

        {step === "form" && (
          <form onSubmit={submit} noValidate className="wm-form">
            <div className="wm-body thin-scroll">
              {!configured && (
                <div className="wm-banner is-warn"><AlertCircle size={16} /> The Wind API is not configured. Set <code>VITE_WIND_API_URL</code> and restart the dev server.</div>
              )}
              {banner && <div className="wm-banner is-bad" role="alert"><AlertCircle size={16} /> {banner}</div>}
              {prefilledKeys.length > 0 && !banner && (
                <div className="wm-banner"><CheckCircle2 size={16} /> {prefilledKeys.length} value{prefilledKeys.length > 1 ? "s" : ""} pre-filled from the approved QRF. Review them before calculating.</div>
              )}

              {GROUPS.map((g) => (
                <Section key={g.id} icon={g.icon} title={g.title}>
                  <div className="wm-grid">
                    {g.keys.map((k) => <NumberField key={k} name={k} value={values[k]} error={errors[k]} onChange={set} />)}
                  </div>
                </Section>
              ))}

              <Section icon={MapPin} title="Site & design basis">
                <label className="wm-field">
                  <span className="wm-lab">Location</span>
                  <span className={`wm-input wm-area ${errors.location_description ? "has-err" : ""}`}>
                    <textarea
                      rows={2} maxLength={500} name="location_description" placeholder="e.g. Plot 12, MIDC Industrial Area, Nashik, Maharashtra"
                      value={values.location_description} aria-invalid={!!errors.location_description}
                      onChange={(e) => set("location_description", e.target.value)}
                    />
                  </span>
                  <small className={errors.location_description ? "wm-err" : undefined}>
                    {errors.location_description || `Address or site description used to find wind data · ${values.location_description.length}/500`}
                  </small>
                </label>

                <div className="wm-field">
                  <span className="wm-lab" id="wm-k4">Structure class (K4)</span>
                  <div className="wm-seg" role="radiogroup" aria-labelledby="wm-k4">
                    {K4_OPTIONS.map((o) => (
                      <button
                        key={o.value} type="button" role="radio" aria-checked={values.k4_structure_class === o.value}
                        className={values.k4_structure_class === o.value ? "is-on" : ""}
                        onClick={() => set("k4_structure_class", o.value)}
                      >
                        <b>{o.label}</b><small>{o.hint}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wm-grid">
                  {["topography_factor", "design_life", "opening_pct"].map((k) => (
                    <NumberField key={k} name={k} value={values[k]} error={errors[k]} onChange={set} />
                  ))}
                </div>
              </Section>
            </div>

            <footer className="wm-foot">
              <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => { setValues({ ...EMPTY, ...prefill }); setErrors({}); setBanner(""); }}>
                <RotateCcw size={14} /> Reset
              </button>
              <span className="wm-spacer" />
              <button type="button" className="dx-btn dx-btn-ghost" onClick={onClose}>Cancel</button>
              <button type="submit" className="dx-btn dx-btn-primary" disabled={!configured}>
                <Calculator size={15} /> Calculate
              </button>
            </footer>
          </form>
        )}

        {step === "running" && (
          <>
            <div className="wm-state">
              <span className="wm-spin"><Loader2 size={26} className="tw-animate-spin" /></span>
              <h3>{phase}</h3>
              <p>{elapsed < 20 ? "This usually takes a few seconds." : `Still working (${elapsed}s). Large sites can take a couple of minutes.`} You can close this window; the run stays in the Wind Screen list.</p>
              {runId && <code>{runId}</code>}
            </div>
            <footer className="wm-foot"><span className="wm-spacer" /><button type="button" className="dx-btn dx-btn-ghost" onClick={onClose}>Close</button></footer>
          </>
        )}

        {step === "failed" && (
          <>
            <div className="wm-state">
              <span className="wm-spin is-bad"><AlertCircle size={26} /></span>
              <h3>Calculation failed</h3>
              <p>{failure}</p>
              {runId && <code>{runId}</code>}
            </div>
            <footer className="wm-foot">
              {submittedInputs && <button type="button" className="dx-btn dx-btn-ghost" onClick={backToForm}><ArrowLeft size={14} /> Edit inputs</button>}
              <span className="wm-spacer" />
              <button type="button" className="dx-btn dx-btn-ghost" onClick={onClose}>Close</button>
            </footer>
          </>
        )}

        {step === "result" && (
          <>
            <div className="wm-body thin-scroll">
              {submittedInputs && (
                <Section icon={Building2} title="Inputs used">
                  <div className="wm-chips">
                    {Object.entries(submittedInputs).filter(([k]) => !["location_description", "project_id"].includes(k)).map(([k, v]) => (
                      <span key={k} className="dx-chip">{(NUMBER_FIELDS[k]?.label || (k === "k4_structure_class" ? "Structure class (K4)" : k.replace(/_/g, " ")))}: {String(v)}{NUMBER_FIELDS[k]?.unit ? ` ${NUMBER_FIELDS[k].unit}` : ""}</span>
                    ))}
                  </div>
                  {submittedInputs.location_description && <p className="wm-loc"><MapPin size={13} /> {submittedInputs.location_description}</p>}
                </Section>
              )}
              <Section icon={Wind} title="Results"><WindResultView data={result} /></Section>
            </div>
            <footer className="wm-foot">
              {submittedInputs && <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={backToForm}><ArrowLeft size={14} /> Edit inputs</button>}
              <span className="wm-spacer" />
              <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={copy}><Copy size={14} /> Copy JSON</button>
              <button type="button" className="dx-btn dx-btn-ghost dx-btn-sm" onClick={download} disabled={pdfBusy}>
                {pdfBusy ? <Loader2 size={14} className="tw-animate-spin" /> : <Download size={14} />} Download PDF
              </button>
              <button type="button" className="dx-btn dx-btn-primary" onClick={onClose}>Done</button>
            </footer>
          </>
        )}
      </motion.div>
    </motion.div>,
    document.body
  );
}

/**
 * Modal for the direct wind calculation (DIY Wind API).
 *  - open + no resumeRun: input form -> calculate -> results
 *  - open + resumeRun:    re-opens a past run (resumes polling if it was still running)
 */
export default function WindInputModal({ open, projectId, prefill, resumeRun, onClose, onRunsChanged, onResult }) {
  return (
    <AnimatePresence>
      {open && (
        <WindInputDialog
          key={resumeRun?.run_id || "new"}
          projectId={projectId} prefill={prefill} resumeRun={resumeRun} onClose={onClose} onRunsChanged={onRunsChanged} onResult={onResult}
        />
      )}
    </AnimatePresence>
  );
}

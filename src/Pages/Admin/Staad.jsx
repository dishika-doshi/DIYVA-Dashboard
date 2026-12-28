import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Ban, Boxes, Check, ChevronDown, Copy, Download, FileCheck2, FileUp, Loader2, RefreshCw, RotateCcw, Settings2, Sparkles, Zap } from "lucide-react";
import { toast } from "react-toastify";
import { Field, PageHead, Panel } from "../../Components/Admin/AdminUI";
import { Counted, EASE } from "../../Components/Admin/Motion";
import SteelFrame from "../../Components/Admin/SteelFrame";
import useStaadJob from "../../hooks/useStaadJob";
import { qrfFileError, resultFiles, staadErrors, STAAD_DEFAULTS } from "../../Utils/staadRules";
import { sentence } from "../../Utils/adminFormat";

const size = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

const STAGE_COPY = {
  idle: ["Your building appears here", "Upload a QRF and watch the frame go up as the analysis runs. Drag to turn it."],
  submitting: ["Sending your QRF", "The run starts as soon as the file arrives."],
  queued: ["Waiting for a free slot", "The run starts by itself."],
  completed: ["Your STAAD model is ready", "Download the files below, or start another run."],
  failed: ["The run stopped", ""],
  cancelled: ["Run cancelled", "Change the settings and start again whenever you like."],
  lost: ["Connection lost", "The run may still be going on the server. Reconnect to check."],
};
const RUNNING_COPY = ["Building and analysing the model", "You can leave this page. The run continues and will be here when you return."];

export default function Staad() {
  const job = useStaadJob();
  const picker = useRef(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [form, setForm] = useState(STAAD_DEFAULTS);
  const [advanced, setAdvanced] = useState(false);
  const [over, setOver] = useState(false);
  const errors = staadErrors(form);
  const optionError = errors.targetUrMin || errors.targetUrMax || errors.maxIterations;
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const choose = (picked) => {
    if (!picked) return;
    const problem = qrfFileError(picked);
    setFileError(problem);
    setFile(problem ? null : picked);
  };

  const submit = (e) => {
    e.preventDefault();
    if (optionError) setAdvanced(true);
    if (job.busy || !file || Object.keys(errors).length) return;
    job.start(file, {
      projectName: form.projectName.trim(), targetUrMin: Number(form.targetUrMin), targetUrMax: Number(form.targetUrMax),
      maxIterations: Number(form.maxIterations), runOptimization: form.runOptimization,
    });
  };

  return (
    <div className="ad-page fit-page">
      <PageHead icon={Boxes} title="STAAD generator" text="Submit a QRF to run structural analysis and optimization." />
      <div className="fit-scroll">
      <div className="ad-staad">
        <Panel index={1} title="Generate STAAD model" text="One QRF file makes one model.">
          <form onSubmit={submit} noValidate style={{ display: "grid", gap: 18 }}>
            <Field label="Project name" required error={errors.projectName}>
              <input className="dx-input" value={form.projectName} disabled={job.busy} maxLength={120} onChange={set("projectName")} />
            </Field>

            <div>
              <span className="ad-field-label" id="qrf-label">QRF file<i aria-hidden="true"> *</i></span>
              <input ref={picker} type="file" accept=".qrf" hidden data-testid="qrf-input" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
              <button
                type="button" className="ad-drop dx-gridbg" disabled={job.busy} data-over={over} data-filled={Boolean(file)} aria-invalid={Boolean(fileError)} aria-describedby={fileError ? "qrf-error" : undefined}
                onClick={() => picker.current.click()}
                onDragOver={(e) => { e.preventDefault(); if (!job.busy) setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); if (!job.busy) choose(e.dataTransfer.files?.[0]); }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={file ? file.name : "none"} style={{ position: "relative", display: "grid", justifyItems: "center", gap: 3 }} initial={{ opacity: 0, y: 14, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: EASE }}>
                    {file ? <FileCheck2 size={34} /> : <FileUp size={34} />}
                    <b>{file ? file.name : "Drop a .qrf file or click to choose"}</b>
                    <span>{file ? `${size(file.size)} · click to replace` : "Up to 25 MB"}</span>
                  </motion.span>
                </AnimatePresence>
              </button>
              {fileError && <span id="qrf-error" role="alert" className="ad-field-error">{fileError}</span>}
            </div>

            <div>
              <button type="button" className="ad-more" aria-expanded={advanced} aria-controls="staad-options" onClick={() => setAdvanced((a) => !a)}>
                <Settings2 size={17} /> {advanced ? "Hide" : "Show"} advanced options
                <motion.span animate={{ rotate: advanced ? 180 : 0 }} style={{ display: "flex" }}><ChevronDown size={16} /></motion.span>
              </button>
              <AnimatePresence initial={false}>
                {advanced && (
                  <motion.div id="staad-options" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.42, ease: EASE }} style={{ overflow: "hidden", margin: "0 -5px", padding: "0 5px" }}>
                    <div className="ad-form" style={{ paddingTop: 16, paddingBottom: 5 }}>
                      <Field label="Target UR min" error={errors.targetUrMin} hint="Utilization ratio"><input className="dx-input" type="number" step="0.01" min="0" max="2" value={form.targetUrMin} disabled={job.busy} onChange={set("targetUrMin")} /></Field>
                      <Field label="Target UR max" error={errors.targetUrMax} hint="Utilization ratio"><input className="dx-input" type="number" step="0.01" min="0" max="2" value={form.targetUrMax} disabled={job.busy} onChange={set("targetUrMax")} /></Field>
                      <Field label="Max iterations" error={errors.maxIterations} hint="1 to 50"><input className="dx-input" type="number" step="1" min="1" max="50" value={form.maxIterations} disabled={job.busy} onChange={set("maxIterations")} /></Field>
                      <div>
                        <span className="ad-field-label" id="opt-label">Run optimization</span>
                        <div className="ad-row" style={{ height: 44 }}>
                          <button type="button" role="switch" aria-checked={form.runOptimization} aria-labelledby="opt-label" className="ad-switch" disabled={job.busy} onClick={() => setForm((f) => ({ ...f, runOptimization: !f.runOptimization }))} />
                          <span className="ad-muted" style={{ fontSize: 13.5 }}>{form.runOptimization ? "On" : "Off"}</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button type="submit" className={`dx-btn dx-btn-primary ad-go${file && !job.busy ? " dx-ready" : ""}`} disabled={job.busy || !file || Boolean(errors.projectName)}>
              {job.busy ? <Loader2 size={19} className="dx-spin" /> : <Zap size={19} />}{job.phase === "submitting" ? "Submitting" : job.busy ? "Generating" : "Generate STAAD"}
            </button>
          </form>
        </Panel>
        <RunStage job={job} />
      </div>
      </div>
    </div>
  );
}

function RunStage({ job }) {
  const { phase, busy, progress, files, filesError } = job;
  const [title, text] = STAGE_COPY[phase] || RUNNING_COPY;
  const ready = resultFiles(files);
  const stopped = phase === "failed" || phase === "lost";
  const copyId = async () => {
    try { await navigator.clipboard.writeText(job.jobId); toast.success("Job ID copied."); } catch { toast.error("The job ID couldn't be copied."); }
  };

  return (
    <motion.section className="ad-stagebox" aria-label="Run progress" initial={{ opacity: 0, x: 60, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}>
      <SteelFrame ghost zoom={0.84} shiftY={-0.07} progress={phase === "idle" || phase === "cancelled" ? 0 : progress / 100} live={busy} tone={phase === "completed" ? "ok" : stopped ? "bad" : "steel"} label={`Building model, ${Math.round(progress)}% assembled`} />
      {busy && <span className="ad-scan" aria-hidden="true" />}

      <div className="over top">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={title} role="status" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4, ease: EASE }}>
            <h2>{title}</h2>
            <p>{job.error || text}</p>
          </motion.div>
        </AnimatePresence>
        {phase !== "idle" && phase !== "cancelled" && (
          <motion.div className="ad-pct" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }}>
            <Counted value={progress} format={(v) => Math.round(v)} /><small>%</small>
          </motion.div>
        )}
      </div>

      <div className="over">
        {busy && job.log.length > 0 && (
          <ul className="ad-log">
            <AnimatePresence initial={false}>
              {job.log.map((entry, i) => (
                <motion.li key={entry.at} layout initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                  {i === job.log.length - 1 ? <Loader2 size={15} className="dx-spin" /> : <Check size={15} color="#86efac" />}{sentence(entry.text)}
                  <time>{new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        {busy && <div className="ad-track" role="progressbar" aria-label="Run progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><motion.span initial={false} animate={{ width: `${Math.max(2, progress)}%` }} transition={{ duration: 1.4, ease: EASE }} /></div>}

        {phase === "completed" && (
          <>
            {!files && !filesError && <p className="ad-row"><Loader2 size={17} className="dx-spin" /> Collecting your files</p>}
            {filesError && <p role="alert" className="ad-row" style={{ flexWrap: "wrap" }}><AlertTriangle size={17} /> {filesError} <button type="button" className="ad-glass" onClick={job.reloadFiles}><RefreshCw size={15} /> Try again</button></p>}
            {files && !ready.length && <p className="ad-row"><AlertTriangle size={17} /> The run finished without any files to download.</p>}
            <div className="ad-files">
              {ready.map((f, i) => (
                <motion.div key={f.key} initial={{ opacity: 0, y: 70, rotateX: -50, transformPerspective: 700 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: "spring", stiffness: 190, damping: 18, delay: 0.25 + i * 0.12 }}>
                  <a className="ad-file" href={f.url} target="_blank" rel="noreferrer" download={`${job.projectName || "staad"}${f.key === "optimized_std" ? "-optimized" : ""}${f.type}`}>
                    {f.key === "optimized_std" ? <Sparkles size={21} /> : <FileCheck2 size={21} />}<span><b>{f.label}</b><small>{f.type}</small></span><Download size={18} />
                  </a>
                </motion.div>
              ))}
            </div>
          </>
        )}

        {job.jobId && (
          <div className="ad-row" style={{ marginTop: 18, flexWrap: "wrap" }}>
            <button type="button" className="ad-glass" style={{ height: 38, fontSize: 12.5, padding: "0 13px", maxWidth: "100%" }} onClick={copyId} title="Copy job ID"><span className="ad-ellipsis">Job {job.jobId}</span><Copy size={14} style={{ flexShrink: 0 }} /></button>
            <span style={{ flex: 1 }} />
            {busy && <button type="button" className="ad-glass" disabled={job.cancelling} onClick={job.cancel}><Ban size={16} /> {job.cancelling ? "Cancelling" : "Cancel run"}</button>}
            {phase === "lost" && <button type="button" className="ad-brass" onClick={job.retry}><RefreshCw size={16} /> Reconnect</button>}
            {!busy && <button type="button" className="ad-glass" onClick={job.reset}><RotateCcw size={16} /> Clear run</button>}
          </div>
        )}
      </div>
    </motion.section>
  );
}

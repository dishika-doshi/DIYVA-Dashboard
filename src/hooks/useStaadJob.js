import { useCallback, useEffect, useRef, useState } from "react";
import { cancelStaadJob, downloadStaadResults, getStaadJobStatus, submitQrfToStaad } from "../Services/staadApi";
import { FINISHED, readJob } from "../Utils/staadRules";

const POLL_MS = 3000;
const MAX_MISSES = 4; // status checks that may fail in a row before the run counts as unreachable
const KEY = "diyva.admin.staadJob";
const IDLE = { phase: "idle", jobId: null, projectName: "", progress: 0, log: [], error: "", files: null, filesError: "", cancelling: false };

const remember = (job) => { try { if (job) sessionStorage.setItem(KEY, JSON.stringify(job)); else sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ } };
const remembered = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };

/**
 * One STAAD run: submit, follow, cancel, collect the files. The run lives on the server, so leaving the
 * page or reloading it picks the same run up again.
 * phase: idle | submitting | queued | running | completed | failed | cancelled | lost
 */
export default function useStaadJob() {
  const [job, setJob] = useState(() => {
    const saved = remembered();
    return saved?.jobId ? { ...IDLE, phase: "running", jobId: saved.jobId, projectName: saved.projectName || "" } : IDLE;
  });
  const timer = useRef(null);
  const run = useRef(0); // answers that belong to an earlier run are ignored

  const collect = useCallback(async (id, turn) => {
    setJob((j) => ({ ...j, filesError: "" }));
    try {
      const files = await downloadStaadResults(id);
      if (turn === run.current) setJob((j) => ({ ...j, files }));
    } catch (error) {
      if (turn === run.current) setJob((j) => ({ ...j, filesError: error.message || "The result files didn't load." }));
    }
  }, []);

  const follow = useCallback((id) => {
    const turn = ++run.current;
    let misses = 0;
    clearTimeout(timer.current);
    const check = async () => {
      try {
        const now = readJob(await getStaadJobStatus(id));
        if (turn !== run.current) return;
        misses = 0;
        setJob((j) => ({
          ...j, phase: now.status, progress: now.progress, error: now.status === "failed" ? now.error || "The structural analysis failed." : "",
          cancelling: j.cancelling && !FINISHED.includes(now.status),
          log: now.step && j.log.at(-1)?.text !== now.step ? [...j.log, { text: now.step, at: Date.now() }].slice(-4) : j.log,
        }));
        if (now.status === "completed") collect(id, turn);
        if (FINISHED.includes(now.status)) return;
      } catch (error) {
        if (turn !== run.current) return;
        misses += 1;
        if (misses >= MAX_MISSES) {
          setJob((j) => ({ ...j, phase: "lost", cancelling: false, error: error.message || "The STAAD service can't be reached." }));
          return;
        }
      }
      timer.current = setTimeout(check, POLL_MS);
    };
    check();
  }, [collect]);

  useEffect(() => {
    const saved = remembered();
    if (saved?.jobId) follow(saved.jobId);
    const turns = run;
    return () => { turns.current += 1; clearTimeout(timer.current); };
  }, [follow]);

  const start = useCallback(async (file, options) => {
    const turn = ++run.current;
    clearTimeout(timer.current);
    remember(null);
    setJob({ ...IDLE, phase: "submitting", projectName: options.projectName });
    try {
      const response = await submitQrfToStaad(file, options);
      const jobId = response.data?.job_id || response.job_id;
      if (!jobId) throw new Error("The STAAD service didn't start a run. Please try again.");
      remember({ jobId, projectName: options.projectName });
      if (turn !== run.current) return;
      setJob((j) => ({ ...j, phase: "queued", jobId }));
      follow(jobId);
    } catch (error) {
      if (turn === run.current) setJob((j) => ({ ...j, phase: "failed", error: error.message || "The file couldn't be submitted." }));
    }
  }, [follow]);

  const cancel = useCallback(async () => {
    setJob((j) => ({ ...j, cancelling: true, error: "" }));
    try {
      await cancelStaadJob(job.jobId);
      follow(job.jobId);
    } catch (error) {
      setJob((j) => ({ ...j, cancelling: false, error: error.message || "The run couldn't be cancelled." }));
    }
  }, [follow, job.jobId]);

  const retry = useCallback(() => { setJob((j) => ({ ...j, phase: "running", error: "" })); follow(job.jobId); }, [follow, job.jobId]);
  const reloadFiles = useCallback(() => collect(job.jobId, run.current), [collect, job.jobId]);
  const reset = useCallback(() => { run.current += 1; clearTimeout(timer.current); remember(null); setJob(IDLE); }, []);

  return { ...job, busy: ["submitting", "queued", "running", "processing", "pending"].includes(job.phase) || (Boolean(job.jobId) && ![...FINISHED, "lost"].includes(job.phase)), start, cancel, retry, reloadFiles, reset };
}

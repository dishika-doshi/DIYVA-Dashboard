import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import "../../Styles/extraction.css";

// One short message at a time, each owned by a named AI agent.
const STEPS = [
  { agent: "Intake Agent", msg: "Securing your documents" },
  { agent: "Classifier Agent", msg: "Classifying document types" },
  { agent: "Vision Agent", msg: "Reading drawings and scans" },
  { agent: "Parser Agent", msg: "Extracting tables and parameters" },
  { agent: "Engineering Agent", msg: "Mapping values to QRF fields" },
  { agent: "Code Agent", msg: "Validating against IS codes" },
  { agent: "Reconciler Agent", msg: "Resolving conflicts" },
  { agent: "Review Agent", msg: "Preparing your report" },
];
const DUR = [2300, 2700, 3000, 3200, 3000, 2800, 2600]; // the last message waits for the real result
const LINES = [62, 88, 74, 94, 55, 80, 90, 68, 84, 48, 76, 60];
const R = 70;
const C = 2 * Math.PI * R;
const pad = (n) => String(n).padStart(2, "0");
const ease = [0.22, 1, 0.36, 1];

export default function ExtractionScreen({ ready = false, onClose, onReview }) {
  const [step, setStep] = useState(0);
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const stepStart = useRef(Date.now());
  const t0 = useRef(Date.now());
  const last = STEPS.length - 1;

  useEffect(() => {
    if (done) return undefined;
    let t;
    if (step < last) t = setTimeout(() => { stepStart.current = Date.now(); setStep((s) => s + 1); }, DUR[step]);
    else if (ready) t = setTimeout(() => setDone(true), 1600);
    return () => clearTimeout(t);
  }, [step, ready, done, last]);

  useEffect(() => {
    if (done) { setPct(100); return undefined; }
    const id = setInterval(() => {
      const sub = Math.min(step === last ? 0.85 : 0.98, (Date.now() - stepStart.current) / (DUR[step] || 4000));
      setPct(Math.min(99, ((step + sub) / STEPS.length) * 100));
      setElapsed(Math.floor((Date.now() - t0.current) / 1000));
    }, 150);
    return () => clearInterval(id);
  }, [step, done, last]);

  // Gentle 3D tilt that follows the pointer.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 80, damping: 16 });
  const sy = useSpring(my, { stiffness: 80, damping: 16 });
  const rotY = useTransform(sx, [-1, 1], [-9, 9]);
  const rotX = useTransform(sy, [-1, 1], [7, -7]);
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onLeave = () => { mx.set(0); my.set(0); };

  const cur = STEPS[step];

  return (
    <motion.div
      className={`scr ${done ? "is-done" : ""}`}
      initial={{ opacity: 0, scale: 0.97, filter: "blur(10px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.97, filter: "blur(10px)" }}
      transition={{ duration: 0.7, ease }}
      role="status"
      aria-live="polite"
    >
      <div className="scr-bg" aria-hidden="true"><span /><span /></div>

      <div className="scr-top">
        <span className="scr-brand"><i />AI extraction</span>
        <span className="scr-top-r">
          <span className="scr-time">{pad(Math.floor(elapsed / 60))}:{pad(elapsed % 60)}</span>
          {!done && onClose && <button type="button" onClick={onClose} className="scr-link">Run in background</button>}
        </span>
      </div>

      <div className="scr-main">
        {/* document */}
        <div className="scr-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
          <div className="scr-glow" aria-hidden="true" />
          <motion.div className="scr-tilt" style={{ rotateX: rotX, rotateY: rotY }}>
            <div className="scr-doc">
              <div className="scr-doc-head"><b /><span /><span /></div>
              {LINES.map((w, i) => (
                <div key={i} className="scr-line" style={{ width: `${w}%`, "--i": i }}><u /></div>
              ))}
              <div className="scr-grid2">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
              {!done && <div className="scr-scan" />}
              {done && (
                <motion.div className="scr-seal" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
                  <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 14-17" /></svg>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>

        {/* completion dial + one small status message */}
        <div className="scr-side">
          <div className="scr-dial">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <defs>
                <linearGradient id="scrGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f3dcaa" /><stop offset="1" stopColor="#d9b878" />
                </linearGradient>
              </defs>
              <circle className="ticks" cx="80" cy="80" r="77" />
              <circle className="trk" cx="80" cy="80" r={R} />
              <circle className="bar" cx="80" cy="80" r={R} stroke="url(#scrGold)" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
              <g className="head" style={{ transform: `rotate(${pct * 3.6}deg)` }}><circle cx="80" cy="10" r="4.5" /></g>
            </svg>
            <div className="scr-dial-in">
              <b>{Math.floor(pct)}<small>%</small></b>
            </div>
          </div>

          <div className="scr-status">
            <AnimatePresence mode="wait">
              <motion.div
                key={done ? "done" : step}
                initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
                transition={{ duration: 0.4, ease }}
              >
                <small>{done ? "All agents finished" : cur.agent}</small>
                <span>{done ? "Extraction complete" : cur.msg}</span>
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {done && (
              <motion.div className="scr-actions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.5, ease }}>
                <button type="button" onClick={onClose} className="scr-btn">New upload</button>
                <button type="button" onClick={onReview} className="scr-btn scr-btn--gold">Review results <ArrowRight size={14} /></button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

/* eslint-disable react-refresh/only-export-components */
// Motion pieces of the admin dashboard. Styles: src/Styles/adminPremium.css.
import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1];
export const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LIT = ".ad-lit, .ad-panel, .ad-metric, .ad-card, .ad-company, .page-bar, .ad-hero";
const TILTED = ".ad-metric, .ad-card, .ad-tilt";

/** One listener for the whole admin area: surfaces light up under the pointer and cards lean towards it. */
export function usePointerLight() {
  useEffect(() => {
    if (prefersStill() || !window.matchMedia("(hover: hover)").matches) return undefined;
    let leaning = null;
    let raf = 0;
    const settle = () => { leaning?.style.setProperty("--lean", "0deg"); leaning = null; };
    const onMove = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!(e.target instanceof Element)) return;
        const lit = e.target.closest(LIT);
        const r = lit?.getBoundingClientRect();
        // Lighting a large panel means painting all of it on every move, so only its smaller neighbours light up.
        if (lit && (r.width * r.height < 300000 || lit.matches(".ad-hero"))) {
          lit.style.setProperty("--mx", `${e.clientX - r.left}px`);
          lit.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
        const card = e.target.closest(TILTED);
        if (card !== leaning) settle();
        if (!card) return;
        leaning = card;
        const box = card.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width - 0.5;
        const y = (e.clientY - box.top) / box.height - 0.5;
        card.style.setProperty("--ax", (-y).toFixed(3));
        card.style.setProperty("--ay", x.toFixed(3));
        card.style.setProperty("--lean", `${(Math.hypot(x, y) * 11).toFixed(2)}deg`);
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", settle);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", settle);
    };
  }, []);
}

/** Words rise into place one after another. */
export function RisingText({ text, delay = 0 }) {
  return String(text || "").split(" ").map((word, i) => (
    <span key={`${word}-${i}`} className="ad-word">
      <motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.75, ease: EASE, delay: delay + Math.min(i, 8) * 0.06 }}>{word}</motion.span>{" "}
    </span>
  ));
}

/** A number that counts up when it comes into view, through any formatter. */
export function Counted({ value = 0, format = (v) => Math.round(v).toLocaleString("en-IN"), duration = 1.4 }) {
  const ref = useRef(null);
  const shown = useRef(0);
  const inView = useInView(ref, { once: true });
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!inView) return undefined;
    const controls = animate(shown.current, Number(value) || 0, {
      duration: prefersStill() ? 0 : duration, ease: EASE,
      onUpdate: (v) => { shown.current = v; setNow(v); },
    });
    return () => controls.stop();
  }, [value, inView, duration]);
  return <span ref={ref}>{format(now)}</span>;
}

/** Progress ring with the figure inside. */
export function Ring({ value = 0, size = 46, stroke = 4, label, tone = "brand", children }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - stroke) / 2;
  return (
    <span className={`ad-ring t-${tone}`} style={{ width: size, height: size }} role="img" aria-label={label || `${Math.round(pct)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tone)" strokeWidth={stroke} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
          initial={{ pathLength: 0, opacity: 0 }} whileInView={{ pathLength: pct / 100, opacity: pct ? 1 : 0 }} viewport={{ once: true }} transition={{ duration: 1.3, ease: EASE, delay: 0.15 }}
        />
      </svg>
      <span>{children ?? Math.round(pct)}</span>
    </span>
  );
}

/** Side elevation of a building that draws itself behind a page heading. */
export function Elevation() {
  const draw = (delay, duration = 1.6) => ({ initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration, delay, ease: "easeInOut" } });
  return (
    <svg className="ad-elevation" viewBox="0 0 460 120" fill="none" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
      <motion.path d="M0 112H460" stroke="rgba(246,243,236,.3)" {...draw(0, 1.1)} />
      {[0, 1, 2].map((i) => (
        <motion.path key={i} d={`M${30 + i * 140} 112V52L${100 + i * 140} 20L${170 + i * 140} 52V112`} stroke="rgba(246,243,236,.36)" strokeWidth="1.6" strokeLinejoin="round" {...draw(0.2 + i * 0.18)} />
      ))}
      {[0, 1, 2].map((i) => (
        <motion.path key={i} d={`M${30 + i * 140} 52H${170 + i * 140}M${65 + i * 140} 52V36M${100 + i * 140} 52V20M${135 + i * 140} 52V36M${30 + i * 140} 52L${65 + i * 140} 36L${100 + i * 140} 52L${135 + i * 140} 36L${170 + i * 140} 52`} stroke="rgba(224,192,127,.34)" {...draw(0.7 + i * 0.18, 1.9)} />
      ))}
      <path className="ad-elevation-run" d="M30 112V52L100 20L170 52L240 20L310 52L380 20L450 52V112" stroke="#f0d498" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

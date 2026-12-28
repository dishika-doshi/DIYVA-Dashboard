import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

// One shared listener remembers which way the page last scrolled (works for window or an inner scroll container).
let direction = "down";
let installed = false;
const lastTop = new WeakMap();
function trackScrollDirection() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "scroll",
    (e) => {
      const el = e.target === document ? document.scrollingElement : e.target;
      if (!el || typeof el.scrollTop !== "number") return;
      const y = el.scrollTop;
      const prev = lastTop.has(el) ? lastTop.get(el) : y;
      if (y !== prev) direction = y < prev ? "up" : "down";
      lastTop.set(el, y);
    },
    { capture: true, passive: true }
  );
}

/**
 * Charts show their final state by default. They only play their animation when they scroll into view
 * while the page is being scrolled DOWN (or on first load). `replay` goes from 0 to 1 on that first entry: use it as a React `key`
 * so the chart remounts and animates, and treat `play` (replay > 0) as "animate from zero".
 * `fresh` stays true for ~2.5s after a replay, to time staggered delays without delaying later hover changes.
 */
// `when`: "down" (default) plays only when first reached by scrolling down; "any" plays either way.
export function useReplayInView(amount = 0.35, when = "down") {
  const ref = useRef(null);
  const inView = useInView(ref, { amount, once: true }); // once: rebuilding charts again and again makes scrolling stutter
  const reduced = !!useReducedMotion();
  const [replay, setReplay] = useState(0);
  const [fresh, setFresh] = useState(false);
  const wasInView = useRef(false);

  useEffect(trackScrollDirection, []);

  // Layout effect: the remount happens before the browser paints, so there is no flash of the finished chart.
  useLayoutEffect(() => {
    if (inView && !wasInView.current && (when === "any" || direction === "down") && !reduced) {
      setReplay((r) => r + 1);
      setFresh(true);
    }
    wasInView.current = inView;
  }, [inView, reduced, when]);

  useEffect(() => {
    if (!fresh) return undefined;
    const t = setTimeout(() => setFresh(false), 2500);
    return () => clearTimeout(t);
  }, [fresh, replay]);

  return { ref, inView, replay, fresh, play: replay > 0 && !reduced, reduced };
}

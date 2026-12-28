import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { prefersStill } from "../Admin/Motion";
import { Batch, camera, createRenderer } from "./prefabRenderer";
import { buildScene } from "./prefabScene";

const TRACK = [-8.4, 10.6]; // where 0% and 100% stand on the floor
const TARGET = [1.15, 1.35, 0];
const FRAME = 1000 / 31; // the line moves slowly: 30 pictures a second look the same and leave the page free

/**
 * A working prefab production line: design, cutting, welding, painting and loading.
 * projects: [{ id, title, done (0..100), to }] stand beside the line, as far along as they are complete.
 * stacked: the scene has the whole width to itself instead of sharing it with text on the left.
 */
export default function PrefabLine({ projects = [], stacked = false }) {
  const canvasRef = useRef(null);
  const pins = useRef([]);
  const props = useRef({});
  const redraw = useRef(() => {});
  const [failed, setFailed] = useState(false);
  const shown = [...projects].sort((a, b) => a.done - b.done).slice(0, stacked ? 6 : 8);
  props.current = { shown, stacked };
  useEffect(() => { redraw.current(); });

  useEffect(() => {
    const canvas = canvasRef.current;
    let renderer, still = prefersStill();
    try { renderer = createRenderer(canvas); if (!renderer) { still = true; renderer = createRenderer(canvas, false); } } catch (error) { console.error("The production line couldn't start:", error); }
    if (!renderer) { setFailed(true); return undefined; }

    const batch = new Batch();
    let raf = 0, last = 0, visible = true, sharp = 1, slow = 0, scrolling = 0, width = 1, height = 1, dpr = 1;
    let clock = still ? 26 : 5.7, intro = still ? 1 : 0, leanX = 0, leanY = 0, wantX = 0, wantY = 0;

    const size = () => {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5) * sharp;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    const draw = () => {
      const { shown: list, stacked: wide } = props.current;
      const room = wide ? width : width * 0.66;
      const scale = Math.min(room / 21.6, (height - 34) / 8.9); // room for the crane above and the markers below
      const cam = camera({
        yaw: -0.34 + leanX, pitch: 0.42 + leanY, target: TARGET, w: width, h: height,
        cx: width - room / 2 - (wide ? 0 : 6), cy: Math.max(10 + scale * 4.5, height - 30 - scale * 4), scale,
      });
      buildScene(batch, clock, intro);
      renderer.render(batch, cam, Math.min(1, intro * 1.6), dpr, wide ? [-2, -1] : [width * 0.3, width * 0.44]);
      let before = -99;
      list.forEach((p, i) => {
        const el = pins.current[i];
        if (!el) return;
        let [x, y] = cam.project(TRACK[0] + ((TRACK[1] - TRACK[0]) * p.done) / 100, 0, 3.2);
        x = Math.max(x, before + 38); // close neighbours stand side by side
        before = x;
        el.style.transform = `translate(${x}px, ${y}px)`;
        el.style.opacity = Math.max(0, Math.min(1, intro * 4 - 2.6 - i * 0.12));
        el.dataset.side = x > width - 130 ? "left" : x < 130 ? "right" : "";
      });
    };
    const frame = (now) => {
      raf = 0;
      if (last && now - last < FRAME - 3) { schedule(); return; }
      const gap = last ? (now - last) / 1000 : 0.016, dt = Math.min(gap, 0.05);
      last = now;
      intro = Math.min(1, intro + Math.min(gap, 0.12) / 2.6);
      clock += dt;
      leanX += (wantX - leanX) * Math.min(1, dt * 3);
      leanY += (wantY - leanY) * Math.min(1, dt * 3);
      draw();
      // On a slow graphics chip: first less sharp, and if that isn't enough the line stands still.
      if (gap > 0.045 && gap < 0.4) slow += 1; else slow = Math.max(0, slow - 0.5);
      if (slow > 14) {
        slow = 0;
        if (sharp > 0.6) { sharp *= 0.8; size(); } else if (intro === 1) { still = true; }
      }
      schedule();
    };
    const schedule = () => { if (!raf && visible && !still && !scrolling && !document.hidden) raf = requestAnimationFrame(frame); };
    const paint = () => { if (still && !renderer.gl.isContextLost()) draw(); };
    redraw.current = paint;

    const hero = canvas.closest(".dash-hero") || canvas;
    const onMove = (e) => { if (e.pointerType === "touch") return; const r = hero.getBoundingClientRect(); wantX = ((e.clientX - r.left) / r.width - 0.5) * 0.24; wantY = ((e.clientY - r.top) / r.height - 0.5) * 0.12; };
    // Scrolling gets the whole graphics chip; the line carries on right after.
    const onScroll = () => {
      if (still || intro < 1) return;
      clearTimeout(scrolling);
      scrolling = setTimeout(() => { scrolling = 0; last = 0; schedule(); }, 140);
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onLeave = () => { wantX = 0; wantY = 0; };
    const onLost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; visible = false; };
    const onRestored = () => { renderer = createRenderer(canvas, !still); visible = true; last = 0; paint(); schedule(); };
    const onShow = () => { last = 0; schedule(); };
    const watchSize = new ResizeObserver(() => { size(); draw(); });
    const watchView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; schedule(); });
    size();
    watchSize.observe(canvas);
    watchView.observe(canvas);
    hero.addEventListener("pointermove", onMove);
    hero.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    schedule();
    return () => {
      cancelAnimationFrame(raf);
      watchSize.disconnect();
      watchView.disconnect();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("scroll", onScroll, { capture: true });
      clearTimeout(scrolling);
    };
  }, []);

  if (failed) return null;
  return (
    <div className="dash-line">
      <canvas ref={canvasRef} role="img" aria-label="A prefab production line: steel plate is designed, cut, welded into beams, painted and loaded on a truck" />
      {shown.map((p, i) => (
        <Link key={p.id} ref={(el) => { pins.current[i] = el; }} to={p.to} className="dash-pin" style={{ opacity: 0 }} aria-label={`${p.title}, ${p.done}% complete`}>
          <b>{p.done}%</b><span>{p.title}</span>
        </Link>
      ))}
    </div>
  );
}

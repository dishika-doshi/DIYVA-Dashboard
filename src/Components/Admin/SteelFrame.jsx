import { useEffect, useRef } from "react";

/*
 * A pre-engineered steel building drawn on a canvas: tapered portal frames, purlins, girts and bracing.
 * It goes up frame by frame, turns slowly, can be dragged round, and shows light running down the
 * frames the way load travels to the ground.
 */
const BAYS = 6;
const HALF_SPAN = 5.2;
const EAVE = 4.2;
const RIDGE = 6.1;
const HALF_LENGTH = 9;
const GROW = 0.13; // share of the whole build one member takes
const TAU = Math.PI * 2;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v) => Math.max(0, Math.min(1, v));

function buildMembers() {
  const members = [];
  const frameZ = (i) => -HALF_LENGTH + (i * 2 * HALF_LENGTH) / BAYS;
  const starts = (i) => (i / BAYS) * 0.72;
  for (let i = 0; i <= BAYS; i += 1) {
    const z = frameZ(i);
    const at = starts(i);
    for (const s of [-1, 1]) {
      // Column: slim at the base, deep at the knee. Rafter: deep at the knee, slim at the ridge.
      members.push({ at, a: [[s * HALF_SPAN, 0, z], [s * (HALF_SPAN - 0.28), 0, z]], b: [[s * HALF_SPAN, EAVE, z], [s * (HALF_SPAN - 0.78), EAVE - 0.55, z]] });
      members.push({ at: at + 0.07, a: [[s * HALF_SPAN, EAVE, z], [s * (HALF_SPAN - 0.78), EAVE - 0.55, z]], b: [[0, RIDGE, z], [0, RIDGE - 0.42, z]] });
    }
    if (i === 0) continue;
    const from = frameZ(i - 1);
    for (const s of [-1, 1]) {
      for (const [x, y] of [[HALF_SPAN, 1.5], [HALF_SPAN, 2.9], [HALF_SPAN, EAVE], [HALF_SPAN * 0.66, 4.85], [HALF_SPAN * 0.33, 5.48]]) {
        members.push({ at: at + 0.12, a: [[s * x, y, from]], b: [[s * x, y, z]] });
      }
      if (i === 1 || i === BAYS) {
        members.push({ at: at + 0.14, brace: true, a: [[s * HALF_SPAN, 0, from]], b: [[s * HALF_SPAN, EAVE, z]] });
        members.push({ at: at + 0.14, brace: true, a: [[s * HALF_SPAN, EAVE, from]], b: [[s * HALF_SPAN, 0, z]] });
      }
    }
    members.push({ at: at + 0.12, a: [[0, RIDGE, from]], b: [[0, RIDGE, z]] });
  }
  return members;
}
const MEMBERS = buildMembers();
const LOAD_PATHS = Array.from({ length: BAYS + 1 }, (_, i) => {
  const z = -HALF_LENGTH + (i * 2 * HALF_LENGTH) / BAYS;
  return [-1, 1].map((s) => [[0, RIDGE, z], [s * HALF_SPAN, EAVE, z], [s * HALF_SPAN, 0, z]]);
}).flat();

const TONES = { steel: "226,238,232", ok: "134,239,172", bad: "248,150,140" };

/**
 * progress: 0-1 puts up that share of the steel; leave it out and the building assembles once by itself.
 * ghost: also shows the unbuilt members as a faint drawing. live: faster turning and more light.
 */
export default function SteelFrame({ progress, ghost = false, live = false, tone = "steel", shiftX = 0, shiftY = 0, zoom = 1, className = "", label = "Turning model of a steel building" }) {
  const canvasRef = useRef(null);
  const props = useRef({});
  props.current = { progress, ghost, live, tone, shiftX, shiftY, zoom };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = true;
    let last = 0;
    let built = still ? props.current.progress ?? 1 : 0;
    let yaw = -0.62;
    let pitch = 0.3;
    let spin = 0;
    let drag = null;
    let clock = 0;

    const draw = () => {
      const p = props.current;
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width / 21, height / 11.5) * p.zoom;
      const cx = width * (0.5 + p.shiftX);
      const cy = height * (0.56 + p.shiftY);
      const [sy, cyaw, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      const project = ([x, y, z]) => {
        const rx = x * cyaw + z * sy;
        const rz = z * cyaw - x * sy;
        const ry = y - RIDGE / 2;
        const depth = rz * cp - ry * sp;
        const k = 30 / (30 + depth);
        return [cx + rx * scale * k, cy - (ry * cp + rz * sp) * scale * k, depth];
      };
      const line = (a, b, style, w) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      const colour = TONES[p.tone] || TONES.steel;

      for (let i = -3; i <= 3; i += 1) line(project([i * 3, 0, -12]), project([i * 3, 0, 12]), "rgba(226,238,232,.07)", 1);
      for (let i = -4; i <= 4; i += 1) line(project([-9, 0, i * 3]), project([9, 0, i * 3]), "rgba(226,238,232,.07)", 1);

      const parts = MEMBERS.map((m) => {
        const grown = clamp((built - m.at) / GROW);
        const a = m.a.map(project);
        const b = m.b.map(project);
        return { m, grown, a, b, depth: a[0][2] + b[0][2] };
      }).sort((x, y) => y.depth - x.depth);

      for (const { m, grown, a, b, depth } of parts) {
        const near = clamp(0.5 - depth / 44);
        const web = m.a.length === 2;
        if (p.ghost && grown < 1) {
          ctx.setLineDash([3, 5]);
          line(a[0], b[0], `rgba(${colour},${0.24 + near * 0.3})`, 1);
          ctx.setLineDash([]);
        }
        if (grown <= 0) continue;
        const tip = b.map((end, i) => mix(a[i], end, grown));
        const fresh = grown < 1;
        if (web) {
          ctx.beginPath();
          ctx.moveTo(a[0][0], a[0][1]);
          ctx.lineTo(tip[0][0], tip[0][1]);
          ctx.lineTo(tip[1][0], tip[1][1]);
          ctx.lineTo(a[1][0], a[1][1]);
          ctx.closePath();
          ctx.fillStyle = fresh ? "rgba(224,192,127,.5)" : `rgba(47,164,151,${0.14 + near * 0.3})`;
          ctx.fill();
          ctx.strokeStyle = fresh ? "rgba(240,212,152,.95)" : `rgba(${colour},${0.24 + near * 0.62})`;
          ctx.lineWidth = 1 + near * 0.7;
          ctx.stroke();
        } else {
          line(a[0], tip[0], fresh ? "rgba(240,212,152,.9)" : `rgba(${colour},${(m.brace ? 0.08 : 0.12) + near * 0.3})`, m.brace ? 0.8 : 1);
        }
      }

      if (!still && built > 0.97) {
        LOAD_PATHS.forEach((path, i) => {
          const t = ((clock * (p.live ? 0.5 : 0.26) + i * 0.137) % 1.5) / 1;
          if (t > 1) return;
          const at = (v) => { const q = clamp(v) * 2; return q < 1 ? mix(path[0], path[1], q) : mix(path[1], path[2], q - 1); };
          const head = project(at(t));
          const tail = project(at(t - 0.09));
          const fade = Math.sin(t * Math.PI);
          line(tail, head, `rgba(240,206,138,${0.75 * fade})`, 2.2);
          ctx.fillStyle = `rgba(255,232,184,${fade})`;
          ctx.beginPath();
          ctx.arc(head[0], head[1], 2, 0, TAU);
          ctx.fill();
        });
      }
    };

    const frame = (now) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      clock += dt;
      const p = props.current;
      const target = p.progress ?? 1;
      if (still) built = target;
      else if (p.progress === undefined) built = Math.min(1, built + dt * 0.42);
      else built += (target - built) * Math.min(1, dt * 2.6);
      if (Math.abs(target - built) < 0.002) built = target;
      if (!drag && !still) {
        yaw += dt * (p.live ? 0.3 : 0.13) + spin;
        spin *= 0.94;
      }
      draw();
      schedule();
    };
    const schedule = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

    const size = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    });
    size.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = performance.now(); schedule(); });
    seen.observe(canvas);
    const onVisibility = () => { last = performance.now(); schedule(); };
    document.addEventListener("visibilitychange", onVisibility);

    const down = (e) => { drag = { x: e.clientX, y: e.clientY }; spin = 0; canvas.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return;
      spin = (e.clientX - drag.x) * 0.0045;
      yaw += spin;
      pitch = Math.max(0.06, Math.min(0.95, pitch + (e.clientY - drag.y) * 0.003));
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => { drag = null; };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} role="img" aria-label={label} className={`ad-frame3d ${className}`} />;
}

import { useEffect, useRef, useState } from "react";

import wordmark from "../../assets/brand/wordmark-light.png";
import { DRAW_FS, DRAW_VS, HEIGHT_FS, LIGHT_FS, QUAD_VS } from "./blockWallShaders";

/*
 * A sea of blocks, drawn with WebGL, that rises to form the lettering of the logo.
 * Each frame works out the height of every block, then its shadow, then draws the blocks.
 */
const LETTERS = { x: 12, y: 8, w: 500, h: 221 }; // where "DIY" sits in the logo file
const WIDE = 46; // blocks across the lettering
const HIGH = Math.round((WIDE * LETTERS.h) / LETTERS.w);
const PITCH = 0.86;
const FOCAL = 92;
const MAX_COLS = 200;
const MAX_ROWS = 170;
const BUILT = 6;
const SETTLED = 2; // by now every block on screen is in place
const RIPPLES = 6;
const YAWS = [-0.36, -0.18, 0]; // how far the view swings

function makeProgram(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Shader failed");
  const at = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i += 1) {
    const { name } = gl.getActiveUniform(program, i);
    at[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

/** The lettering, one pixel per block. */
function letterMask(image) {
  const big = document.createElement("canvas");
  big.width = WIDE * 4;
  big.height = HIGH * 4;
  const small = document.createElement("canvas");
  small.width = WIDE;
  small.height = HIGH;
  const bigCtx = big.getContext("2d");
  bigCtx.imageSmoothingQuality = "high";
  bigCtx.drawImage(image, LETTERS.x, LETTERS.y, LETTERS.w, LETTERS.h, 0, 0, big.width, big.height);
  const ctx = small.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(big, 0, 0, WIDE, HIGH);
  const { data } = ctx.getImageData(0, 0, WIDE, HIGH);
  const mask = new Uint8Array(WIDE * HIGH);
  for (let y = 0; y < HIGH; y += 1) for (let x = 0; x < WIDE; x += 1) mask[(HIGH - 1 - y) * WIDE + x] = data[(y * WIDE + x) * 4 + 3];
  return mask;
}

/** focusRef: the area the lettering is fitted to. scene: when it changes, the wall sinks and builds again. */
export default function BlockWall({ focusRef, scene, className = "" }) {
  const canvasRef = useRef(null);
  const rebuild = useRef(() => {});
  const lastScene = useRef(scene);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (lastScene.current !== scene) rebuild.current();
    lastScene.current = scene;
  }, [scene]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) { setFailed(true); return undefined; }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const image = new Image();
    let gone = false;
    let raf = 0;
    let visible = true;
    let ready = false;
    let last = 0;
    let time = still ? 40 : 0;
    let built = still ? BUILT : 0; // seconds into the opening; runs backwards while the wall sinks
    let sinking = false;
    let quality = 1;
    let slow = 0;
    let width = 1;
    let height = 1;
    let view = null; // unit, centre and grid, worked out on resize
    const raised = [0, 0, 0];
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0, px: 0, py: 0 };
    const ripples = Array.from({ length: RIPPLES }, () => [0, 0, -99, 0]);
    let nextRipple = 0;
    let programs;
    let targets;
    let cells;

    const texture = (w, h, format, inner, data, filter) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, gl.UNSIGNED_BYTE, data);
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      return tex;
    };
    const target = () => {
      const tex = texture(MAX_COLS, MAX_ROWS, gl.RGBA, gl.RGBA8, null, gl.NEAREST);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo };
    };
    const setup = () => {
      programs = { height: makeProgram(gl, QUAD_VS, HEIGHT_FS), light: makeProgram(gl, QUAD_VS, LIGHT_FS), draw: makeProgram(gl, DRAW_VS, DRAW_FS) };
      targets = { height: target(), light: target(), mask: texture(WIDE, HIGH, gl.RED, gl.R8, letterMask(image), gl.LINEAR) };
      gl.bindVertexArray(gl.createVertexArray());
      const buffer = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
      cells = buffer(gl.ARRAY_BUFFER, new Uint16Array(1));
      gl.enableVertexAttribArray(0);
      gl.vertexAttribIPointer(0, 1, gl.UNSIGNED_SHORT, 0, 0);
      gl.vertexAttribDivisor(0, 1);
      buffer(gl.ARRAY_BUFFER, new Uint8Array(12).map((_, i) => i));
      gl.enableVertexAttribArray(1);
      gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, 0, 0);
      buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array([0, 4, 8].flatMap((f) => [f, f + 1, f + 2, f, f + 2, f + 3])));
      ready = true;
    };

    const yawNow = () => -0.2 + Math.sin(time * 0.17) * 0.07 + pointer.px * 0.09;
    // Screen point (CSS px) to a place on the ground, in blocks from the middle of the lettering.
    const toGround = (sx, sy, yaw) => {
      const x = (sx - view.cx) / view.unit;
      const y = (view.cy - sy) / view.unit;
      const s = Math.sin(PITCH) - (y * Math.cos(PITCH)) / FOCAL;
      const gy = y / Math.max(0.2, s);
      const gx = x * (1 + (gy * Math.cos(PITCH)) / FOCAL);
      return [gx * Math.cos(yaw) + gy * Math.sin(yaw), gy * Math.cos(yaw) - gx * Math.sin(yaw)];
    };

    const measure = () => {
      const box = canvas.getBoundingClientRect();
      width = Math.max(1, box.width);
      height = Math.max(1, box.height);
      const focus = focusRef?.current?.getBoundingClientRect() || box;
      const unit = Math.max(2, Math.min((focus.width * 0.94) / (WIDE + 6), focus.height / ((HIGH + 10) * Math.sin(PITCH) + 4)));
      view = { unit, cx: focus.left - box.left + focus.width / 2, cy: focus.top - box.top + focus.height / 2 + unit * 2 };
      let [x0, x1, y0, y1] = [0, 0, 0, 0];
      for (const yaw of YAWS) {
        for (const [sx, sy] of [[0, 0], [width, 0], [0, height], [width, height]]) {
          const [x, y] = toGround(sx, sy, yaw);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
      x0 = Math.floor(Math.max(x0 - 3, -MAX_COLS / 2)); y0 = Math.floor(Math.max(y0 - 8, -MAX_ROWS / 2));
      view.origin = [x0, y0];
      view.cols = Math.min(MAX_COLS, Math.ceil(x1 + 3 - x0));
      view.rows = Math.min(MAX_ROWS, Math.ceil(y1 + 3 - y0));
      // Only the blocks that can be on screen, nearest first so hidden ones are skipped cheaply.
      const seenCells = [];
      const [cp, sp] = [Math.cos(PITCH), Math.sin(PITCH)];
      for (let j = 0; j < view.rows; j += 1) {
        for (let i = 0; i < view.cols; i += 1) {
          const [x, y] = [x0 + i + 0.5, y0 + j + 0.5];
          const near = YAWS.some((yaw) => {
            const rx = x * Math.cos(yaw) - y * Math.sin(yaw);
            const ry = y * Math.cos(yaw) + x * Math.sin(yaw);
            const w = 1 + (ry * cp) / FOCAL;
            if (w < 0.15) return false;
            const px = view.cx + (rx * unit) / w;
            const py = view.cy - (ry * sp * unit) / w;
            return px > -3 * unit && px < width + 3 * unit && py > -9 * unit && py < height + 9 * unit;
          });
          if (near) seenCells.push(j * view.cols + i);
        }
      }
      view.count = seenCells.length;
      if (ready) { gl.bindBuffer(gl.ARRAY_BUFFER, cells); gl.bufferData(gl.ARRAY_BUFFER, new Uint16Array(seenCells), gl.STATIC_DRAW); }
      const ratio = Math.min(1.75, window.devicePixelRatio || 1) * quality;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    };

    const draw = () => {
      if (!ready || !view || gl.isContextLost()) return;
      const { cols, rows, origin, unit, cx, cy } = view;
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, cols, rows);

      const h = programs.height;
      gl.useProgram(h.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.height.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets.mask);
      gl.uniform2f(h.at.uOrigin, ...origin);
      gl.uniform2f(h.at.uLetters, WIDE, HIGH);
      gl.uniform1f(h.at.uTime, time);
      gl.uniform1f(h.at.uIntro, built);
      gl.uniform3f(h.at.uRaised, ...raised);
      gl.uniform3f(h.at.uPointer, pointer.x, pointer.y, pointer.power);
      gl.uniform4fv(h.at.uRipples, ripples.flat());
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const l = programs.light;
      gl.useProgram(l.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.light.fbo);
      gl.bindTexture(gl.TEXTURE_2D, targets.height.tex);
      gl.uniform2i(l.at.uGrid, cols, rows);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const d = programs.draw;
      gl.useProgram(d.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.012, 0.075, 0.08, 1);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, targets.light.tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(d.at.uHeights, 0);
      gl.uniform1i(d.at.uLight, 1);
      gl.uniform1i(d.at.uCols, cols);
      gl.uniform2f(d.at.uOrigin, ...origin);
      gl.uniform2f(d.at.uScale, (2 * unit) / width, (2 * unit) / height);
      gl.uniform2f(d.at.uCentre, (2 * cx) / width - 1, 1 - (2 * cy) / height);
      gl.uniform3f(d.at.uView, yawNow(), PITCH, FOCAL);
      gl.uniform1f(d.at.uTime, time);
      gl.drawElementsInstanced(gl.TRIANGLES, 18, gl.UNSIGNED_BYTE, 0, view.count);
    };

    const schedule = () => { if (!raf && ready && visible && !document.hidden && !still) raf = requestAnimationFrame(frame); };
    function frame(now) {
      raf = 0;
      const gap = now - last;
      last = now;
      const dt = Math.min(0.05, gap / 1000 || 0.016);
      time += dt;
      if (sinking) {
        built = Math.max(0, built - dt * 4.5);
        sinking = built > 0;
      } else built = Math.min(BUILT, built + dt);
      // Letters come up one after another once the sea has settled.
      for (let i = 0; i < 3; i += 1) {
        const goal = !sinking && built > 1 + i * 0.3 ? 1 : 0;
        raised[i] += (goal - raised[i]) * Math.min(1, dt * (goal ? 2.6 : 9));
      }
      const ease = Math.min(1, dt * 7);
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      pointer.power += (pointer.target - pointer.power) * Math.min(1, dt * 4);
      for (const r of ripples) r[2] += dt;
      draw();
      // Slower graphics: draw fewer pixels instead of dropping frames.
      slow = gap > 26 && gap < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 30 && quality > 0.7) { quality -= 0.15; slow = 0; measure(); }
      schedule();
    }
    const showStill = () => {
      if (!still) return;
      for (let i = 0; i < 3; i += 1) raised[i] = 1;
      draw();
    };

    rebuild.current = () => { built = Math.min(built, SETTLED); sinking = built > 0; };

    const ripple = (x, y, power) => {
      ripples[nextRipple] = [x, y, 0, power];
      nextRipple = (nextRipple + 1) % RIPPLES;
    };
    const place = (e) => {
      const box = canvas.getBoundingClientRect();
      const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
      return { inside, x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const onMove = (e) => {
      if (!view) return;
      const at = place(e);
      pointer.target = at.inside && e.pointerType !== "touch" ? 1 : 0;
      if (!at.inside) return;
      pointer.px = (at.x / width) * 2 - 1;
      [pointer.tx, pointer.ty] = toGround(at.x, at.y, yawNow());
    };
    const onDown = (e) => {
      if (!view || e.target !== canvas) return;
      const at = place(e);
      ripple(...toGround(at.x, at.y, yawNow()), 1);
    };
    const onLeave = () => { pointer.target = 0; };
    // Typing in the form sends small waves in from the form's side; submitting sends a big one.
    const onInput = () => { if (view) ripple(-WIDE * 0.62, (Math.random() - 0.5) * HIGH * 1.4, 0.5); };
    const onSubmit = () => { if (view) ripple(-WIDE * 0.62, 0, 1.6); };

    const size = new ResizeObserver(() => { measure(); if (still) showStill(); else draw(); });
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = performance.now(); schedule(); });
    const onVisibility = () => { last = performance.now(); schedule(); };
    const onLost = (e) => { e.preventDefault(); ready = false; };
    const start = () => {
      try { setup(); } catch (error) { console.error("Block wall:", error); setFailed(true); return; }
      measure();
      last = performance.now();
      if (still) showStill();
      schedule();
    };

    image.onload = () => { if (!gone) { start(); size.observe(canvas); if (focusRef?.current) size.observe(focusRef.current); seen.observe(canvas); } };
    image.onerror = () => !gone && setFailed(true);
    image.src = wordmark;
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", start);
    document.addEventListener("visibilitychange", onVisibility);
    if (!still) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      document.addEventListener("input", onInput);
      document.addEventListener("submit", onSubmit, true);
    }

    return () => {
      gone = true;
      rebuild.current = () => {};
      ready = false;
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", start);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("input", onInput);
      document.removeEventListener("submit", onSubmit, true);
      if (programs) Object.values(programs).forEach((p) => gl.deleteProgram(p.program));
      if (targets) { [targets.height, targets.light].forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }); gl.deleteTexture(targets.mask); }
    };
  }, [focusRef]);

  if (failed) return null; // the plain teal panel stays
  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}

/**
 * Draws the evidence overlay (direction badge, compass, S -> E corridor) onto a canvas, so it is baked into the
 * images that go into the wind PDF. Mirrors EvidenceOverlay.jsx; sizes scale with the image width.
 */
import { compassLabel } from "./evidenceGeo";

const FONT = "Helvetica, Arial, sans-serif";

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 700, align = "center") {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

function compass(ctx, w) {
  const u = w / 480;
  const d = 52 * u;
  const cx = w - 8 * u - d / 2;
  const cy = 8 * u + d / 2;
  ctx.fillStyle = "rgba(16,22,20,.78)";
  ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = "round"; ctx.lineWidth = 3 * u;
  ctx.strokeStyle = "#ef4444"; ctx.beginPath(); ctx.moveTo(cx, cy - 12 * u); ctx.lineTo(cx, cy); ctx.stroke();
  ctx.strokeStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + 12 * u); ctx.stroke();
  text(ctx, "N", cx, cy - 16 * u, 9 * u, "#ef4444");
  text(ctx, "S", cx, cy + 20 * u, 9 * u, "#ffffff");
  text(ctx, "W", cx - 19 * u, cy + 3.5 * u, 9 * u, "#ffffff");
  text(ctx, "E", cx + 19 * u, cy + 3.5 * u, 9 * u, "#ffffff");
}

function badge(ctx, w, windDeg) {
  const u = w / 480;
  const label = `Direction ${Math.round(windDeg)}\u00B0${compassLabel(windDeg) ? ` \u00B7 ${compassLabel(windDeg)}` : ""}`;
  ctx.font = `700 ${12.5 * u}px ${FONT}`;
  const tw = ctx.measureText(label).width;
  const h = 28 * u;
  const bw = tw + 20 * u;
  ctx.fillStyle = "rgba(16,22,20,.78)";
  pill(ctx, 10 * u, 10 * u, bw, h, 10 * u); ctx.fill();
  text(ctx, label, 10 * u + bw / 2, 10 * u + h / 2 + u, 12.5 * u, "#ffffff");
}

function corridor(ctx, w, h, pins) {
  const u = w / 480;
  const pt = (p) => [(p.x / 100) * w, (p.y / 100) * h];
  const [sx, sy] = pt(pins.start);
  const [ex, ey] = pt(pins.end);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 3 * u;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2 * u;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.restore();
  [[sx, sy, "S", "#10b981"], [ex, ey, "E", "#f59e0b"]].forEach(([x, y, l, c]) => {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 4 * u;
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 12 * u, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(x, y, 12 * u, 0, Math.PI * 2); ctx.stroke();
    text(ctx, l, x, y + 0.5 * u, 11 * u, "#ffffff");
  });
}

/** spec: { compass?: bool, wind?: number, pins?: { start: {x,y}, end: {x,y} } (percent), badge?: bool } */
export function drawEvidenceOverlay(ctx, w, h, spec) {
  if (!spec) return;
  if (spec.pins) corridor(ctx, w, h, spec.pins);
  if (spec.badge && Number.isFinite(spec.wind)) badge(ctx, w, spec.wind);
  if (spec.compass) compass(ctx, w);
}

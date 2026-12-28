// The production line: plate is drawn up, cut, welded into a beam, painted and loaded on a truck.
import { ORIGIN, along, at, turn } from "./prefabRenderer";

export const CYCLE = 5.6; // seconds from one station to the next
const START = -8, STEP = 3.2, BELT = 0.86;
const STEEL = [0.56, 0.63, 0.66, 0.85], DEEP = [0.045, 0.17, 0.17, 0.25], TEAL = [0.05, 0.3, 0.3, 0.25], CREAM = [0.74, 0.69, 0.58, 0.05];
const BRASS = [0.86, 0.5, 0.13, 0.4], RUBBER = [0.03, 0.045, 0.05, 0], CYAN = [0.35, 1, 0.9, 0, 2.2], SKIN = [0.72, 0.5, 0.36, 0], VEST = [0.95, 0.5, 0.12, 0, 0.12];

const clamp = (v) => Math.max(0, Math.min(1, v));
const part = (v, a, b) => clamp((v - a) / (b - a));
const ease = (v) => v * v * (3 - 2 * v);
const land = (v) => 1 - (1 - v) ** 4;
const lerp = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i] ?? 0, t));
const noise = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Three strips that lie flat side by side and stand up into an I-beam. Its length runs along z. */
function beam(b, m, { cut = 1, joined = 1, paint = 0, length = 2.4 }) {
  const colour = blend(STEEL, BRASS, paint), T = 0.075, gap = 0.07 * cut * (1 - joined), web = 0.62, flange = 0.54;
  const q = ease(joined), side = (web + flange) / 2 + gap;
  b.add("box", at(m, -side * (1 - q), T / 2, 0), flange, T, length, colour);
  b.add("box", turn(at(m, 0, lerp(T / 2, T + web / 2, q), 0), 2, (q * Math.PI) / 2), web, T, length, colour);
  b.add("box", at(m, side * (1 - q), lerp(T / 2, web + T * 1.5, q) + Math.sin(q * Math.PI) * 0.35, 0), flange, T, length, colour);
}

const rod = (b, p, q, r, colour) => { const { m, length } = along(p, q); b.add("rod", m, r * 2, length, r * 2, colour); };
const bar = (b, p, q, w, d, colour) => { const { m, length } = along(p, q); b.add("box", m, w, length, d, colour); };

function person(b, m, clock, seed) {
  const sway = Math.sin(clock * 1.4 + seed) * 0.05;
  const body = turn(m, 1, sway * 3);
  for (const s of [-1, 1]) b.add("box", at(body, s * 0.09, 0.22, 0), 0.13, 0.44, 0.16, DEEP);
  b.add("box", at(body, 0, 0.66, 0), 0.36, 0.48, 0.22, VEST);
  for (const s of [-1, 1]) b.add("box", turn(at(body, s * 0.23, 0.66, 0.06), 0, -0.5 + sway * 4 * s), 0.09, 0.42, 0.11, VEST);
  b.add("rod", at(body, 0, 1.02, 0), 0.2, 0.22, 0.2, SKIN);
  b.add("rod", at(body, 0, 1.15, 0), 0.27, 0.11, 0.27, CREAM);
}

/** Sparks thrown from a point; each one lives about half a second. */
function sparks(b, [x, y, z], clock, power, count, warm) {
  for (let i = 0; i < count; i++) {
    const life = (clock * 1.9 + noise(i)) % 1, round = Math.floor(clock * 1.9 + noise(i)), a = noise(i * 3.1 + round) * 6.28, v = 0.5 + noise(i * 7.7 + round) * 1.5;
    const px = x + Math.cos(a) * v * life, pz = z + Math.sin(a) * v * life, py = Math.max(0.05, y + (0.9 + noise(i * 5.3 + round) * 1.4) * life - 3.4 * life * life);
    b.spark(px, py, pz, 0.13 * (1 - life) + 0.03, 1, warm ? 0.62 : 0.8, warm ? 0.22 : 0.55, power * (1 - life));
  }
}

export function buildScene(b, clock, intro) {
  b.clear();
  const cycle = Math.floor(clock / CYCLE), f = clock / CYCLE - cycle;
  const move = ease(part(f, 0, 0.36)), work = part(f, 0.38, 0.96), busy = work > 0 && work < 1;
  // Every station is lowered into place, one after the other.
  const place = (order) => { const t = land(clamp(intro * 2.1 - order * 0.16)); return at(ORIGIN, 0, (1 - t) * 9, 0); };
  const station = (i) => START + i * STEP;

  // Conveyor
  const line = place(0);
  for (const z of [-1, 1]) {
    b.add("box", at(line, -1.55, BELT - 0.14, z * 1.02), 15.7, 0.17, 0.11, TEAL);
    b.add("box", at(line, -1.55, BELT - 0.14, z * 1.085), 15.5, 0.035, 0.03, [...BRASS.slice(0, 4), 0.35]);
    for (let i = 0; i < 6; i++) { b.add("box", at(line, -9 + i * 2.98, (BELT - 0.2) / 2, z * 0.98), 0.13, BELT - 0.2, 0.13, DEEP); }
  }
  for (let i = 0; i < 40; i++) b.add("rod", turn(at(line, -9.25 + i * 0.395, BELT - 0.09, 0), 0, Math.PI / 2), 0.17, 1.95, 0.17, i % 2 ? [0.3, 0.36, 0.38, 0.8] : [0.36, 0.43, 0.45, 0.8]);

  // Pieces on the line: 0 drawing, 1 cutting, 2 welding, 3 painting, 4 waiting for the crane
  for (let i = 0; i < 5; i++) {
    const x = station(i) - STEP * (1 - move);
    if (x < -9.4) continue;
    if (i === 4 && f > 0.5) continue; // on the hook
    const m = at(line, x, BELT, 0);
    if (i === 0) m[7] += (1 - ease(part(f, 0.05, 0.36))) * 0.5;
    beam(b, m, { cut: i < 1 ? 0 : i === 1 ? ease(part(work, 0.35, 1)) : 1, joined: i < 2 ? 0 : i === 2 ? ease(part(work, 0, 0.3)) : 1, paint: i < 3 ? 0 : i === 3 ? ease(part(work, 0.1, 0.9)) : 1 });
  }

  { // 1. Design: the piece is drawn in light above the plate
    const m = place(1), x = station(0), z = -1.75;
    b.add("box", at(m, x, 0.5, z), 1.9, 1, 0.5, DEEP);
    b.add("box", at(m, x, 1.03, z), 2.05, 0.07, 0.62, BRASS);
    const w = 2.3, h = 1.45, y0 = 1.3 + m[7], sheet = (p, q, t = 0.026, c = CYAN) => bar(b, [x + p[0], y0 + p[1], z], [x + q[0], y0 + q[1], z], t, t, c);
    const t = part(f, 0.02, 0.8), path = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h], [-w / 2, 0]];
    path.slice(1).forEach((p, i) => sheet(path[i], p, 0.02, [0.2, 0.7, 0.64, 0, 1.1]));
    // An I-section drawn as one running line, then its dimensions
    const s = [[-0.42, 0.25], [0.42, 0.25], [0.42, 0.38], [0.07, 0.42], [0.07, 1.03], [0.42, 1.07], [0.42, 1.2], [-0.42, 1.2], [-0.42, 1.07], [-0.07, 1.03], [-0.07, 0.42], [-0.42, 0.38], [-0.42, 0.25]];
    const run = t * (s.length - 1);
    for (let i = 0; i < s.length - 1 && i < run; i++) { const k = clamp(run - i), e = [lerp(s[i][0], s[i + 1][0], k), lerp(s[i][1], s[i + 1][1], k)]; sheet(s[i], e, 0.036); if (k < 1) b.spark(x + e[0], y0 + e[1], z + 0.05, 0.7, 0.4, 1, 0.9, 0.9); }
    const d = ease(part(f, 0.6, 0.9)) * 0.475;
    if (d > 0.01) { sheet([0.72, 0.725 - d], [0.72, 0.725 + d], 0.022, [1, 0.74, 0.34, 0, 1.8]); for (const k of [-1, 1]) sheet([0.62, 0.725 + k * d], [0.82, 0.725 + k * d], 0.022, [1, 0.74, 0.34, 0, 1.8]); }
    b.spark(x, y0 + 0.7, z, 3.6, 0.1, 0.45, 0.42, 0.3);
    person(b, turn(at(m, x - 1.55, 0, -1.6), 1, 0.9), clock, 1);
  }

  { // 2. Cutting: a gantry with a laser head runs down one cut and back up the other
    const m = place(2), x = station(1), lane = work < 0.5 ? -0.29 : 0.29, z = work < 0.5 ? lerp(-1.2, 1.2, work * 2) : lerp(1.2, -1.2, work * 2 - 1);
    for (const s of [-1, 1]) for (const k of [-1, 1]) b.add("box", at(m, x + k * 0.85, 1.05, s * 1.48), 0.2, 2.1, 0.24, TEAL);
    for (const s of [-1, 1]) b.add("box", at(m, x, 2.12, s * 1.48), 2, 0.2, 0.3, BRASS);
    for (const k of [-1, 1]) b.add("box", at(m, x + k * 0.85, 2.12, 0), 0.2, 0.2, 2.75, TEAL);
    b.add("box", at(m, x, 2.3, z), 2.05, 0.18, 0.34, CREAM);
    b.add("box", at(m, x + lane, 2.12, z), 0.36, 0.5, 0.4, DEEP);
    b.add("rod", at(m, x + lane, 1.72, z), 0.15, 0.4, 0.15, STEEL);
    if (busy && intro >= 1) {
      rod(b, [x + lane, 1.55, z], [x + lane, BELT + 0.08, z], 0.016, [1, 0.75, 0.4, 0, 5]);
      const flick = 0.8 + 0.2 * Math.sin(clock * 47);
      b.spark(x + lane, BELT + 0.1, z, 1.5, 1, 0.55, 0.2, flick);
      b.lamp(0, x + lane, BELT + 0.35, z, 1.5 * flick);
      sparks(b, [x + lane, BELT + 0.1, z], clock, 0.95, 34, true);
    }
  }

  { // 3. Welding: a robot arm follows the seam
    const m = place(3), x = station(2), base = [x + 0.2, 1.05 + m[7], -2.05], on = part(work, 0.32, 0.4) * part(work, 1, 0.94), trace = ease(part(work, 0.36, 0.96));
    const tip = [lerp(x + 0.5, x + 0.13, on), lerp(2.2, BELT + 0.2, on) + m[7], lerp(-0.7, lerp(-1.05, 1.05, trace), on)];
    b.add("rod", at(m, base[0], 0.2, base[2]), 1.15, 0.4, 1.15, DEEP);
    b.add("rod", at(m, base[0], 0.68, base[2]), 0.62, 0.7, 0.62, BRASS);
    const wrist = [tip[0] + 0.16, tip[1] + 0.52, tip[2] - 0.2], reach = [wrist[0] - base[0], wrist[1] - base[1], wrist[2] - base[2]];
    const L1 = 1.75, L2 = 1.75, far = Math.min(Math.hypot(...reach), L1 + L2 - 0.02), flat = Math.hypot(reach[0], reach[2]) || 1e-3;
    const lift = Math.atan2(reach[1], flat) + Math.acos(clamp((L1 * L1 + far * far - L2 * L2) / (2 * L1 * far)));
    const elbow = [base[0] + (Math.cos(lift) * L1 * reach[0]) / flat, base[1] + Math.sin(lift) * L1, base[2] + (Math.cos(lift) * L1 * reach[2]) / flat];
    const across = [reach[2] / flat, 0, -reach[0] / flat], joint = (p, r, w) => rod(b, p.map((v, i) => v - across[i] * w), p.map((v, i) => v + across[i] * w), r, DEEP);
    bar(b, base, elbow, 0.34, 0.3, BRASS); bar(b, elbow, wrist, 0.25, 0.23, BRASS); bar(b, wrist, tip, 0.1, 0.1, STEEL);
    joint(base, 0.3, 0.25); joint(elbow, 0.25, 0.22); joint(wrist, 0.17, 0.16);
    if (on > 0.9 && intro >= 1) {
      const flick = 0.65 + 0.35 * noise(Math.floor(clock * 30));
      b.spark(...tip, 2.3, 0.5, 0.8, 1, flick); b.spark(...tip, 0.7, 1, 1, 1, 1);
      b.lamp(1, tip[0] + 0.1, tip[1] + 0.3, tip[2], 2.6 * flick);
      sparks(b, tip, clock, 0.9, 40, false);
    }
  }

  { // 4. Painting: a lit booth the beam passes through
    const m = place(4), x = station(3), glow = busy ? 1 : 0.45;
    for (const s of [-1, 1]) for (const k of [-1, 1]) b.add("box", at(m, x + k * 1.15, 1.15, s * 1.55), 0.16, 2.3, 0.16, TEAL);
    b.add("box", at(m, x, 2.4, 0), 2.6, 0.22, 3.4, CREAM);
    b.add("box", at(m, x, 1.2, -1.58), 2.3, 2.2, 0.07, DEEP);
    b.add("box", at(m, x, 0.38, 1.58), 2.3, 0.7, 0.07, TEAL);
    b.add("rod", at(m, x + 0.55, 2.85, -0.7), 0.5, 0.75, 0.5, STEEL);
    b.add("rod", at(m, x + 0.55, 3.26, -0.7), 0.64, 0.1, 0.64, DEEP);
    for (const k of [-0.7, 0, 0.7]) b.add("box", at(m, x + k, 2.26, 0), 0.09, 0.05, 2.7, [1, 0.86, 0.6, 0, 1.2 + glow * 2.4]);
    if (busy && intro >= 1) for (let i = 0; i < 26; i++) {
      const life = (clock * 0.9 + noise(i)) % 1, z = (noise(i * 2.3) - 0.5) * 2.4, s = i % 2 ? 1 : -1;
      b.spark(x + s * lerp(0.95, 0.2, life), BELT + 0.95 - life * 0.45, z, 0.35 + life * 0.6, 1, 0.66, 0.26, 0.2 * Math.sin(life * Math.PI));
    }
  }

  { // 5. Loading: an overhead crane turns the beam and lays it on the truck; three beams make a load
    const m = place(5), from = station(4), to = 9, load = ((cycle % 3) + 3) % 3, y0 = m[7];
    for (const x of [3.55, 11.1]) for (const s of [-1, 1]) { b.add("box", at(m, x, 2, s * 2.05), 0.24, 4, 0.24, TEAL); b.add("box", at(m, x, 0.06, s * 2.05), 0.6, 0.12, 0.6, DEEP); }
    for (const s of [-1, 1]) b.add("box", at(m, 7.32, 4.1, s * 2.05), 7.9, 0.26, 0.24, BRASS);
    const travel = f < 0.38 ? 1 - ease(part(f, 0, 0.32)) : ease(part(f, 0.6, 0.76)), x = lerp(from, to, travel);
    const top = BELT + 0.78, bed = 0.98, slot = (load - 1) * 0.62;
    const hook = f < 0.6 ? lerp(3.2, top, f < 0.5 ? ease(part(f, 0.38, 0.49)) : 1 - ease(part(f, 0.5, 0.6))) : lerp(3.2, bed + 0.78, f < 0.88 ? ease(part(f, 0.76, 0.88)) : 1 - ease(part(f, 0.89, 1)));
    const z = slot * travel;
    b.add("box", at(m, x, 4.32, 0), 0.5, 0.22, 4.35, CREAM);
    b.add("box", at(m, x, 4.12, z), 0.5, 0.3, 0.5, DEEP);
    const spin = (Math.PI / 2) * ease(part(f, 0.58, 0.76)) * (f > 0.38 ? 1 : 0), carry = turn(at(m, x, hook, z), 1, spin);
    for (const k of [-0.7, 0.7]) rod(b, [x, 4 + y0, z], [x + Math.sin(spin) * k, hook + 0.06 + y0, z + Math.cos(spin) * k], 0.016, STEEL);
    b.add("box", at(carry, 0, 0.05, 0), 0.12, 0.1, 1.7, BRASS);
    if (f > 0.5 && f <= 0.885) beam(b, at(carry, 0, -0.78, 0), { paint: 1 });

    // Truck: leaves with a full load at the start of every third cycle, an empty one backs in
    const swap = load === 0 && cycle > 0, away = part(f, 0.02, 0.34), back = part(f, 0.36, 0.72), gone = swap && f < 0.72;
    const drive = gone ? (f < 0.35 ? away * away * 13 : (1 - back) ** 2 * 13) : 0, t = at(m, to + drive, 0, 0);
    const stacked = gone && f < 0.35 ? 3 : load + (f > 0.885 ? 1 : 0);
    b.add("box", at(t, 0, 0.86, 0), 3.5, 0.18, 1.95, DEEP);
    b.add("box", at(t, 0, 0.95, 0.98), 3.5, 0.07, 0.05, [...BRASS.slice(0, 4), 0.3]);
    b.add("box", at(t, 1.78, 1.35, 0), 0.1, 0.9, 1.9, TEAL);
    b.add("box", at(t, 2.5, 1.3, 0), 1.15, 1.25, 1.85, CREAM);
    b.add("box", at(t, 2.4, 2, 0), 0.9, 0.3, 1.7, CREAM);
    b.add("box", at(t, 2.72, 1.58, 0), 0.76, 0.46, 1.89, [0.05, 0.16, 0.18, 0.6]);
    b.add("box", at(t, 0.6, 0.6, 0), 5, 0.2, 0.8, RUBBER);
    for (const k of [-1.25, -0.55, 2.4]) for (const s of [-1, 1]) { const wheel = turn(at(t, k, 0.38, s * 0.82), 0, Math.PI / 2); b.add("rod", wheel, 0.76, 0.3, 0.76, RUBBER); b.add("rod", wheel, 0.34, 0.33, 0.34, STEEL); }
    for (const s of [-1, 1]) { b.add("box", at(t, 3.08, 0.98, s * 0.66), 0.05, 0.16, 0.28, [1, 0.9, 0.65, 0, 2.6]); b.spark(3.12 + to + drive, 0.98 + y0, s * 0.66, 0.9, 1, 0.8, 0.5, 0.4); }
    for (let i = 0; i < stacked; i++) beam(b, turn(at(t, 0, bed, (i - 1) * 0.62), 1, Math.PI / 2), { paint: 1 });
    person(b, turn(at(m, 6.6, 0, 1.75), 1, 2.2), clock, 4);
  }
}

// A small WebGL2 renderer for scenes made of boxes and cylinders: one shadowed sun, two work lights, soft glows.
const FLOATS = 20;
const MAX = 900;
const MAX_GLOWS = 420;
const SHADOW = 1024;

const LIGHT = `
uniform highp sampler2DShadow uShadow;
uniform mat4 uSun;
uniform vec4 uLamp[2];
uniform vec2 uEdge;
// Fades the picture out on the left, where the text stands.
float shown(){ return smoothstep(uEdge.x, uEdge.y, gl_FragCoord.x); }
const vec3 SUN = normalize(vec3(-.42, .8, .5));
const vec3 LAMP0 = vec3(1., .62, .25), LAMP1 = vec3(.5, .8, 1.);
float sunlight(vec3 p, vec3 n){
  vec4 s = uSun * vec4(p + n * .05, 1.); vec3 q = s.xyz * .5 + .5; float l = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) l += texture(uShadow, vec3(q.xy + vec2(x, y) * 1.3 / ${SHADOW}., q.z - .0012));
  return l / 9.;
}`;

const SOLID_VERTEX = `#version 300 es
layout(location=0) in vec3 aCorner; layout(location=1) in vec3 aOwner; layout(location=2) in vec3 aNormal;
layout(location=3) in vec4 m0; layout(location=4) in vec4 m1; layout(location=5) in vec4 m2;
layout(location=6) in vec4 aHalf; layout(location=7) in vec4 aColor;
uniform mat4 uView;
out vec3 vPos, vNormal; out vec4 vColor; out float vMetal;
void main(){
  float bevel = min(.035, .3 * min(aHalf.x, min(aHalf.y, aHalf.z)));
  vec4 p = vec4(aCorner * (aHalf.xyz - bevel * (1. - aOwner)), 1.);
  vPos = vec3(dot(m0, p), dot(m1, p), dot(m2, p));
  vNormal = vec3(dot(m0.xyz, aNormal), dot(m1.xyz, aNormal), dot(m2.xyz, aNormal));
  vColor = aColor; vMetal = aHalf.w;
  gl_Position = uView * vec4(vPos, 1.);
}`;

const SOLID_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos, vNormal; in vec4 vColor; in float vMetal; out vec4 outColor;
uniform vec3 uEye;
${LIGHT}
vec3 room(vec3 d){
  vec3 c = mix(vec3(.03, .09, .09), vec3(.3, .46, .46), smoothstep(-.4, 1., d.y));
  c += vec3(2., 1.75, 1.35) * smoothstep(.62, .8, d.y) * smoothstep(1., .86, d.y) * smoothstep(-.9, .1, -d.x);
  c += vec3(.25, .75, .7) * smoothstep(.5, .95, d.x) * smoothstep(-.2, .3, d.y);
  return c;
}
void main(){
  vec3 n = normalize(vNormal), v = normalize(uEye - vPos), base = vColor.rgb;
  float lit = max(dot(n, SUN), 0.); if (lit > 0.) lit *= sunlight(vPos, n);
  vec3 sky = mix(vec3(.05, .11, .12), vec3(.2, .29, .3), n.y * .5 + .5) * mix(.55, 1., smoothstep(0., 1.4, vPos.y));
  float fresnel = pow(1. - max(dot(n, v), 0.), 4.);
  vec3 diffuse = base * (sky + vec3(1.25, 1.08, .86) * lit) * (1. - vMetal * .5);
  vec3 h = normalize(SUN + v);
  vec3 shine = room(reflect(-v, n)) * mix(vec3(.05), base * 1.15, vMetal) * mix(1., .55 + .45 * lit, .6) + mix(vec3(.12), base, vMetal) * pow(max(dot(n, h), 0.), 46.) * lit * 2.2;
  vec3 c = diffuse + shine + vec3(.32, .6, .56) * fresnel * .32;
  for (int i = 0; i < 2; i++){
    vec3 l = uLamp[i].xyz - vPos; float d2 = dot(l, l);
    c += (base * .8 + .15) * (i == 0 ? LAMP0 : LAMP1) * uLamp[i].w * max(dot(n, normalize(l)) * .8 + .2, 0.) / (.25 + d2);
  }
  c += base * vColor.a;
  c = c * (1. + c * .06) / (1. + c * .42);
  outColor = vec4(pow(c, vec3(1. / 1.9)), 1.) * shown();
}`;

const SHADOW_FRAGMENT = `#version 300 es
precision lowp float; void main(){}`;

const FLOOR_VERTEX = `#version 300 es
uniform mat4 uView; out vec3 vPos;
void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vPos = vec3(p.x * 34. + 1., 0., p.y * 20.); gl_Position = uView * vec4(vPos, 1.); }`;

const FLOOR_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPos; out vec4 outColor; uniform float uIntro;
${LIGHT}
float grid(vec2 p, float size, float w){ vec2 g = abs(fract(p / size - .5) - .5) * size, f = fwidth(p) * w; vec2 l = smoothstep(f, vec2(0.), g); return max(l.x, l.y); }
void main(){
  vec2 q = (vPos.xz - vec2(1.4, 0.)) / vec2(14.5, 6.4);
  float fade = smoothstep(1., .25, length(q)) * uIntro;
  float shade = 1. - sunlight(vPos, vec3(0., 1., 0.));
  vec3 c = vec3(.09, .34, .33) + vec3(.35, .75, .68) * (grid(vPos.xz, 1., 1.) * .09 + grid(vPos.xz, 5., 1.2) * .12);
  // Walkway markings either side of the line
  float edge = abs(abs(vPos.z) - 2.75); float dash = step(.5, fract(vPos.x * .9));
  c += vec3(.95, .68, .3) * smoothstep(.045, .02, edge) * dash * .55 * smoothstep(12.5, 11., abs(vPos.x - 1.));
  vec3 glow = vec3(0.);
  for (int i = 0; i < 2; i++){ vec3 l = uLamp[i].xyz - vPos; glow += (i == 0 ? LAMP0 : LAMP1) * uLamp[i].w * .42 / (.7 + dot(l, l)); }
  float a = fade * .62;
  vec3 lit = c * mix(1., .26, shade);
  outColor = vec4(lit * a + glow * fade, clamp(a + shade * fade * .3, 0., 1.)) * shown();
}`;

const GLOW_VERTEX = `#version 300 es
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aColor;
uniform mat4 uView; uniform float uPixels; out vec4 vColor;
void main(){ gl_Position = uView * vec4(aPos.xyz, 1.); gl_PointSize = clamp(aPos.w * uPixels, 1.5, 400.); vColor = aColor; }`;
const GLOW_FRAGMENT = `#version 300 es
precision mediump float; in vec4 vColor; out vec4 outColor;
void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(1. - d, 0.); outColor = vec4(vColor.rgb * vColor.a * (a * a * .6 + smoothstep(.35, 0., d) * .9), 0.); }`;

function program(gl, vertex, fragment) {
  const id = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id, shader);
  }
  gl.linkProgram(id);
  const at = {};
  const count = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < count; i++) { const { name } = gl.getActiveUniform(id, i); at[name.replace("[0]", "")] = gl.getUniformLocation(id, name); }
  return { id, at };
}

/** A box with chamfered edges; the vertex shader keeps the chamfer the same width at every size. */
function boxMesh() {
  const out = [];
  const unit = (axis, sign) => [0, 1, 2].map((i) => (i === axis ? sign : 0));
  const vertex = (corner, owner, n) => out.push(...corner, ...unit(owner, 1), ...n);
  const quad = (v, n) => [0, 1, 2, 0, 2, 3].forEach((i) => vertex(v[i][0], v[i][1], n));
  const norm = (n) => { const l = Math.hypot(...n); return n.map((x) => x / l); };
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const a = (k + 1) % 3, b = (k + 2) % 3;
    quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => { const c = []; c[k] = s; c[a] = p; c[b] = q; return [c, k]; }), unit(k, s));
    for (const t of [-1, 1]) { // the edge shared by faces k and a
      const n = []; n[k] = s; n[a] = t; n[b] = 0;
      const at = (z) => { const c = []; c[k] = s; c[a] = t; c[b] = z; return c; };
      quad([[at(-1), k], [at(1), k], [at(1), a], [at(-1), a]], norm(n));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) [0, 1, 2].forEach((k) => vertex([x, y, z], k, norm([x, y, z])));
  return new Float32Array(out);
}

/** A cylinder standing on the y axis. */
function rodMesh(sides = 22) {
  const out = [];
  const v = (x, y, z, n) => out.push(x, y, z, 1, 1, 1, ...n);
  for (let i = 0; i < sides; i++) {
    const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
    const [ax, az, bx, bz] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    v(ax, -1, az, [ax, 0, az]); v(bx, -1, bz, [bx, 0, bz]); v(bx, 1, bz, [bx, 0, bz]);
    v(ax, -1, az, [ax, 0, az]); v(bx, 1, bz, [bx, 0, bz]); v(ax, 1, az, [ax, 0, az]);
    for (const y of [-1, 1]) { v(0, y, 0, [0, y, 0]); v(ax, y, az, [0, y, 0]); v(bx, y, bz, [0, y, 0]); }
  }
  return new Float32Array(out);
}

/** The list of shapes one frame is made of. Matrices are 3x4, row by row. */
export class Batch {
  constructor() { this.box = new Float32Array(MAX * FLOATS); this.rod = new Float32Array(MAX * FLOATS); this.glow = new Float32Array(MAX_GLOWS * 8); this.clear(); }
  clear() { this.boxes = 0; this.rods = 0; this.glows = 0; this.lamps = [0, 0, 0, 0, 0, 0, 0, 0]; }
  add(kind, m, w, h, d, [r, g, b, metal = 0, emit = 0]) {
    const list = kind === "box" ? this.box : this.rod;
    const i = kind === "box" ? this.boxes++ : this.rods++;
    if (i >= MAX) return;
    const at = i * FLOATS;
    list.set(m, at);
    list[at + 12] = w / 2; list[at + 13] = h / 2; list[at + 14] = d / 2; list[at + 15] = metal;
    list[at + 16] = r; list[at + 17] = g; list[at + 18] = b; list[at + 19] = emit;
  }
  spark(x, y, z, size, r, g, b, a) { if (this.glows < MAX_GLOWS) this.glow.set([x, y, z, size, r, g, b, a], this.glows++ * 8); }
  lamp(i, x, y, z, power) { this.lamps.splice(i * 4, 4, x, y, z, power); }
}

export const at = (m, x, y, z) => [
  m[0], m[1], m[2], m[0] * x + m[1] * y + m[2] * z + m[3],
  m[4], m[5], m[6], m[4] * x + m[5] * y + m[6] * z + m[7],
  m[8], m[9], m[10], m[8] * x + m[9] * y + m[10] * z + m[11],
];
/** Turns about x (0), y (1) or z (2). */
export const turn = (m, axis, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle), out = m.slice(), p = (axis + 1) % 3, q = (axis + 2) % 3;
  for (let r = 0; r < 12; r += 4) { out[r + p] = m[r + p] * c + m[r + q] * s; out[r + q] = m[r + q] * c - m[r + p] * s; }
  return out;
};
export const ORIGIN = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** The matrix whose y axis runs from a to b, placed halfway. */
export function along(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1e-4, y = d.map((v) => v / l);
  const help = Math.abs(y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  let x = cross(y, help); const lx = Math.hypot(...x); x = x.map((v) => v / lx);
  const z = cross(x, y);
  return { length: l, m: [0, 1, 2].flatMap((i) => [x[i], y[i], z[i], (a[i] + b[i]) / 2]) };
}

const multiply = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function lookFrom(eye, target) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const z = unit(sub(eye, target)), x = unit([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

const DISTANCE = 46;
/** A long-lens camera: `target` lands on pixel [cx, cy] of a w x h view, where one unit is `scale` pixels. */
export function camera({ yaw, pitch, target, w, h, cx, cy, scale }) {
  const eye = [target[0] + Math.sin(yaw) * Math.cos(pitch) * DISTANCE, target[1] + Math.sin(pitch) * DISTANCE, target[2] + Math.cos(yaw) * Math.cos(pitch) * DISTANCE];
  const near = DISTANCE - 26, far = DISTANCE + 40, fx = (2 * scale * DISTANCE) / w, fy = (2 * scale * DISTANCE) / h;
  const lens = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, -((cx / w) * 2 - 1), -(1 - (cy / h) * 2), -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0]);
  const view = multiply(lens, lookFrom(eye, target));
  const project = (x, y, z) => { const v = (r) => view[r] * x + view[4 + r] * y + view[8 + r] * z + view[12 + r], q = v(3); return [((v(0) / q + 1) / 2) * w, ((1 - v(1) / q) / 2) * h]; };
  return { view, eye, project, scale };
}

const SUN_VIEW = (() => {
  const v = lookFrom([1.4 - 0.42 * 24, 0.8 * 24, 0.5 * 24], [1.4, 0, 0]);
  return multiply(new Float32Array([1 / 14, 0, 0, 0, 0, 1 / 9.5, 0, 0, 0, 0, -2 / 50, 0, 0, 0, -1, 1]), v);
})();

/** `gpu: false` also accepts a browser that draws without a graphics chip, which is too slow to animate. */
export function createRenderer(canvas, gpu = true) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, failIfMajorPerformanceCaveat: gpu });
  if (!gl) return null;
  const solid = program(gl, SOLID_VERTEX, SOLID_FRAGMENT), dark = program(gl, SOLID_VERTEX, SHADOW_FRAGMENT);
  const floor = program(gl, FLOOR_VERTEX, FLOOR_FRAGMENT), glow = program(gl, GLOW_VERTEX, GLOW_FRAGMENT);

  const shape = (mesh) => {
    const vao = gl.createVertexArray(), geometry = gl.createBuffer(), instances = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, MAX * FLOATS * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    return { vao, instances, vertices: mesh.length / 9 };
  };
  const box = shape(boxMesh()), rod = shape(rodMesh());
  const empty = gl.createVertexArray(), glowVao = gl.createVertexArray(), glowBuffer = gl.createBuffer();
  gl.bindVertexArray(glowVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_GLOWS * 32, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }

  const map = gl.createTexture(), target = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);

  const drawShapes = (batch) => {
    for (const [kit, count] of [[box, Math.min(MAX, batch.boxes)], [rod, Math.min(MAX, batch.rods)]]) { gl.bindVertexArray(kit.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, kit.vertices, count); }
  };

  return {
    gl,
    /** edge: [from, to] in pixels, where the left side fades in. */
    render(batch, cam, intro, dpr, edge) {
      for (const [kit, data, count] of [[box, batch.box, batch.boxes], [rod, batch.rod, batch.rods]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, kit.instances);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, Math.min(MAX, count) * FLOATS);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(dark.id);
      gl.uniformMatrix4fv(dark.at.uView, false, SUN_VIEW);
      drawShapes(batch);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, map);
      const light = (p) => { gl.useProgram(p.id); gl.uniformMatrix4fv(p.at.uView, false, cam.view); gl.uniformMatrix4fv(p.at.uSun, false, SUN_VIEW); gl.uniform4fv(p.at.uLamp, batch.lamps); gl.uniform2f(p.at.uEdge, edge[0] * dpr, edge[1] * dpr); };
      light(floor);
      gl.uniform1f(floor.at.uIntro, intro);
      gl.depthMask(false);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      light(solid);
      gl.uniform3fv(solid.at.uEye, cam.eye);
      drawShapes(batch);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(glow.id);
      gl.uniformMatrix4fv(glow.at.uView, false, cam.view);
      gl.uniform1f(glow.at.uPixels, cam.scale * dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, glowBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.glow, 0, batch.glows * 8);
      gl.bindVertexArray(glowVao);
      gl.drawArrays(gl.POINTS, 0, batch.glows);
      gl.depthMask(true);
    },
  };
}

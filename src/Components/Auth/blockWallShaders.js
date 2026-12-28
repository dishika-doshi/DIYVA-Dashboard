// GLSL for BlockWall.jsx. Units are blocks; heights are packed into two 8-bit channels (-32 to 32).
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;
const UNPACK = "float unpackH(vec4 t){ return (t.r * 255.0 * 256.0 + t.g * 255.0) / 65535.0 * 64.0 - 32.0; }\n";

export const QUAD_VS = `${HEAD}
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/* Pass 1: height of every block. b = raised letter, a = glow. */
export const HEIGHT_FS = `${HEAD}
uniform sampler2D uMask;
uniform vec2 uOrigin, uLetters;
uniform float uTime, uIntro;
uniform vec3 uRaised, uPointer;
uniform vec4 uRipples[6];
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
void main(){
  vec2 c = floor(gl_FragCoord.xy) + uOrigin + 0.5;
  float t = uTime;
  float sea = 2.9 * sin(c.x * 0.085 + t * 0.55 + sin(c.y * 0.05 + t * 0.2) * 1.4)
            + 2.1 * sin(c.y * 0.13 - t * 0.42 + c.x * 0.035)
            + 0.9 * sin((c.x - c.y) * 0.19 + t * 0.8);
  float h1 = hash(c);
  sea += (h1 - 0.5) * 1.6 + 0.9 * sin(t * 0.7 + h1 * 40.0) + 3.2 * pow(h1, 14.0);

  // Calm water around the lettering, so it reads clearly.
  vec2 q = abs(c) - uLetters * 0.5;
  float away = length(max(q, 0.0));
  float h = mix(sea * 0.24 - 2.2, sea + smoothstep(6.0, 34.0, away) * 3.5, smoothstep(1.0, 15.0, away));

  vec2 uv = c / uLetters + 0.5;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float mask = smoothstep(0.38, 0.62, texture(uMask, uv).r) * inside;
  float up = uv.x < 0.406 ? uRaised.x : uv.x < 0.568 ? uRaised.y : uRaised.z;
  up = clamp(up * 1.25 - h1 * 0.2, 0.0, 1.06);
  h = mix(h, 5.4 + (h1 - 0.5) * 0.3 + 0.35 * sin(c.x * 0.16 - t * 1.1), mask * up);
  h -= mask * (1.0 - min(up, 1.0)) * 1.8; // letters still to come are sunk into the wall

  float glow = 0.0;
  vec2 d = c - uPointer.xy;
  float near = exp(-dot(d, d) / 30.0) * uPointer.z;
  h += near * 4.2 * (1.0 - 0.6 * mask);
  glow += near * 0.8;
  for (int i = 0; i < 6; i++) {
    vec4 r = uRipples[i];
    if (r.w <= 0.0) continue;
    float x = length(c - r.xy) - r.z * 34.0;
    float w = exp(-x * x / 22.0) * exp(-r.z * 1.1) * r.w;
    h += w * 4.0 * (1.0 - 0.5 * mask);
    glow += w * 0.9;
  }
  float land = clamp(uIntro * 1.5 - length(c) * 0.018 - h1 * 0.35, 0.0, 1.0);
  land = 1.0 - pow(1.0 - land, 3.0);
  h -= (1.0 - land) * 24.0;

  float v = clamp((h + 32.0) / 64.0, 0.0, 1.0) * 65535.0;
  o = vec4(floor(v / 256.0) / 255.0, mod(v, 256.0) / 255.0, mask * min(up, 1.0), clamp(glow, 0.0, 1.0));
}`;

/* Pass 2: r = sunlight, g = openness to the sky, ba = slope. */
export const LIGHT_FS = `${HEAD}${UNPACK}
uniform sampler2D uHeights;
uniform ivec2 uGrid;
out vec4 o;
float at(ivec2 p){ return unpackH(texelFetch(uHeights, clamp(p, ivec2(0), uGrid - 1), 0)); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  float h = at(p);
  float sun = 1.0;
  for (int i = 1; i <= 12; i++) {
    float s = float(i);
    sun = min(sun, 1.0 - smoothstep(0.0, 1.6 + s * 0.12, at(p + ivec2(round(vec2(-0.78, 0.62) * s))) - h - s * 0.62));
  }
  float sky = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) sky += clamp((at(p + ivec2(x, y)) - h) * 0.3, 0.0, 1.0);
  vec2 slope = vec2(at(p + ivec2(1, 0)) - at(p - ivec2(1, 0)), at(p + ivec2(0, 1)) - at(p - ivec2(0, 1)));
  o = vec4(sun, 1.0 - sky / 24.0, clamp(slope * 0.12 + 0.5, 0.0, 1.0));
}`;

/* Pass 3: the blocks. 3 faces of 4 corners: top, front, and whichever side faces the viewer. */
export const DRAW_VS = `${HEAD}${UNPACK}
uniform sampler2D uHeights, uLight;
layout(location = 0) in uint aCell; // which block of the grid
layout(location = 1) in uint aCorner;
uniform int uCols;
uniform vec2 uOrigin, uScale, uCentre;
uniform vec3 uView;
out vec2 vUv;
out float vDrop;
flat out vec4 vLight;
flat out vec3 vInfo; // letter, glow, height
flat out vec2 vCell;
flat out int vFace;
const vec2 Q[4] = vec2[4](vec2(0,0), vec2(1,0), vec2(1,1), vec2(0,1));
const float DEEP = 15.0;
void main(){
  ivec2 cell = ivec2(int(aCell) % uCols, int(aCell) / uCols);
  vec4 t = texelFetch(uHeights, cell, 0);
  vLight = texelFetch(uLight, cell, 0);
  vCell = vec2(cell) + uOrigin + 0.5;
  float h = unpackH(t);
  vFace = int(aCorner) / 4;
  if (vFace == 2 && vCell.x < -uView.z * cos(uView.y) * sin(uView.x)) vFace = 3;
  vec2 q = Q[int(aCorner) % 4];
  vec3 p = vFace == 0 ? vec3(q, 0.0) : vFace == 1 ? vec3(q.x, 0.0, q.y - 1.0) : vFace == 2 ? vec3(0.0, q.x, q.y - 1.0) : vec3(1.0, q.x, q.y - 1.0);
  vUv = q;
  vDrop = -p.z * DEEP;
  vInfo = vec3(t.b, t.a, h);
  vec2 g = vCell + (p.xy - 0.5) * 0.9;
  float z = h + p.z * DEEP;
  float cy = cos(uView.x), sy = sin(uView.x), cp = cos(uView.y), sp = sin(uView.y);
  vec2 r = vec2(g.x * cy - g.y * sy, g.y * cy + g.x * sy);
  float depth = r.y * cp - z * sp;
  float w = max(0.1, 1.0 + depth / uView.z);
  vec2 s = vec2(r.x, r.y * sp + z * cp) * uScale;
  const float N = 0.08, F = 5.0;
  gl_Position = vec4(s + uCentre * w, (F + N) / (F - N) * w - 2.0 * F * N / (F - N), w);
}`;

export const DRAW_FS = `${HEAD}
uniform float uTime;
in vec2 vUv;
in float vDrop;
flat in vec4 vLight;
flat in vec3 vInfo;
flat in vec2 vCell;
flat in int vFace;
out vec4 o;
const vec3 DEEP = vec3(0.012, 0.075, 0.08), TEAL = vec3(0.043, 0.231, 0.235), LIFT = vec3(0.105, 0.44, 0.42);
const vec3 CREAM = vec3(0.957, 0.945, 0.918), BRASS = vec3(0.88, 0.70, 0.42), AMBER = vec3(0.62, 0.40, 0.16);
void main(){
  float letter = vInfo.x, glow = vInfo.y, sun = vLight.r, sky = vLight.g;
  vec2 slope = (vLight.ba - 0.5) / 0.12;
  float grain = fract(sin(dot(vCell, vec2(12.9898, 78.233))) * 43758.5453);
  // A slow band of warm light crossing the whole wall.
  float band = pow(0.5 + 0.5 * sin(dot(vCell, vec2(0.045, 0.03)) - uTime * 0.55), 22.0);
  vec3 c;
  if (vFace == 0) {
    vec3 n = normalize(vec3(-slope * 0.32, 1.0));
    vec3 l = normalize(vec3(-0.62, 0.5, 0.62));
    float dif = max(dot(n, l), 0.0) * sun;
    float spec = pow(max(dot(n, normalize(l + vec3(0.0, -0.55, 0.83))), 0.0), 60.0) * sun;
    vec3 sea = mix(TEAL * 0.42, LIFT, clamp(dif * 1.15 - 0.3 + vInfo.z * 0.05, 0.0, 1.0)) * (0.7 + grain * 0.6);
    sea = sea * mix(0.2, 1.0, sky) + spec * vec3(0.5, 0.72, 0.64) + band * sun * BRASS * 0.3 + step(0.93, grain) * BRASS * 0.34 * sun;
    vec3 top = CREAM * (0.58 + 0.5 * dif + 0.03 * grain) + band * vec3(0.16, 0.09, -0.04);
    c = mix(sea, top, letter);
    c = mix(c, BRASS * 1.08, glow * mix(0.85, 0.45, letter));
    vec2 e = min(vUv, 1.0 - vUv);
    float edge = 1.0 - smoothstep(0.0, max(0.09, fwidth(vUv.x) * 1.2), min(e.x, e.y));
    c += edge * mix(vec3(0.05, 0.12, 0.11), vec3(0.05), letter) * (0.4 + sun);
  } else {
    float face = vFace == 1 ? 0.62 : vFace == 2 ? 0.86 : 0.4;
    float fall = exp(-vDrop * 0.34);
    vec3 sea = mix(DEEP * 0.6, TEAL * 1.25, fall) * face;
    // Letters glow like brass from the top edge down.
    vec3 metal = mix(AMBER * 0.35, BRASS, exp(-vDrop * 0.26)) * (face + 0.2) + band * BRASS * 0.3;
    c = mix(sea, metal, letter);
    c = mix(c, BRASS * face * 1.2, glow * fall * 0.8);
  }
  // Warm light spilling from the lettering, then distance haze.
  float far = length(vCell * vec2(0.8, 1.15));
  c = mix(c, DEEP, smoothstep(20.0, 62.0, far) * 0.9 * (1.0 - glow * 0.5));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`;

// What the great spells are drawn with (world/great-view.js): one way of laying light over what
// is behind it, and lights that move on set ways. Shaders alone; no pictures.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { DUG, DUG_PARS } from './land.js';

export const NOISE = `
float h31(vec3 p) { p = fract(p * 0.3183 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.55 * vn(p) + 0.3 * vn(p * 2.1 + 3.7) + 0.15 * vn(p * 4.3 + 9.1); }
`;
// c: the colour (linear), v: how bright, k: how much it hides what is behind it
const OUT = 'gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);\n#include <colorspace_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * v, clamp(k, 0.0, 1.0));';
export const PLAIN = 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// (always turned to the eye)
export const FACING = 'varying vec2 at; void main() { at = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }';
// Lying on the ground as it is by now, down into what was dug (needs a shape of many points: great-view.js `lawn`): over the highest
// of what is about a point, or the sides of a hole would cut through it
const LYING = `${DUG_PARS}
varying vec2 at;
void main() {
  at = position.xy; vec4 w = modelMatrix * vec4(position, 1.0);
  if (dugOn > 0) {
    float s = length(modelMatrix[0].xyz) / 90.0, low = dugThere(w.xz).r;
    low = max(low, max(max(dugThere(w.xz + vec2(s, 0.0)).r, dugThere(w.xz - vec2(s, 0.0)).r), max(dugThere(w.xz + vec2(0.0, s)).r, dugThere(w.xz - vec2(0.0, s)).r)));
    w.y += low;
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export function lying(material) { material.vertexShader = material.vertexShader.replace(PLAIN, LYING); Object.assign(material.uniforms, DUG); return material; }
export const bright = () => 0.6 + 0.8 * THREE.MathUtils.clamp(G.settings.fxBrightness ?? 0.5, 0.1, 1);

export function paint(vertexShader, body, uniforms, more = {}) {
  const u = { t: { value: 0 }, open: { value: 1 }, light: { value: 1 } };
  for (const [k, v] of Object.entries(uniforms)) u[k] = { value: v };
  const kinds = v => (v.isColor || v.isVector3 ? 'vec3' : 'float');
  const pars = Object.entries(u).map(([k, v]) => `uniform ${kinds(v.value)} ${k};`).join('\n');
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: pars + NOISE + vertexShader, fragmentShader: `${pars}\n${NOISE}\n${body.replace('OUT;', OUT)}`,
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...more });
}

// ---- lights moving on set ways, one draw for them all ------------------------------------------------------
export const MOTES = 120;
export const WAYS = {
  // drawn in: round and down to the middle
  hole: 'vec3 way(float p) { float r = mix(reach * (0.55 + 0.45 * s2), 0.35, p * p); float a = s1 * 6.2832 + 7.0 * p * p + p; return vec3(cos(a) * r, mix((s3 - 0.45) * 2.6, 0.0, sqrt(p)), sin(a) * r); }',
  // carried round and up the funnel
  tornado: 'vec3 way(float p) { float r = (0.35 + reach * 0.75 * pow(p, 1.3)) * (0.9 + 0.8 * s2); float a = s1 * 6.2832 + 17.0 * p * (1.2 - 0.4 * p); return vec3(cos(a) * r, p * high * (0.5 + 0.6 * s3), sin(a) * r); }',
  // left behind by the falling rock
  trail: 'vec3 way(float p) { float a = s1 * 6.2832; vec3 side = normalize(cross(back, vec3(0.31, 0.2, 0.93))), up = cross(back, side); return back * p * reach * (0.5 + s2) + (side * cos(a) + up * sin(a)) * (0.75 * (1.0 - p) * s3 + 0.35 * p); }',
  // thrown out of the blast, up and over
  blast: 'vec3 way(float p) { float a = s1 * 6.2832, v = 0.35 + 0.8 * s2; return vec3(cos(a) * reach * p * v, high * (0.6 + 0.9 * s3) * (3.0 * p - 3.4 * p * p), sin(a) * reach * p * v); }',
  // blown along a cone (y: away from the hand)
  jet: 'vec3 way(float p) { float a = s1 * 6.2832 + 2.0 * p, r = (0.05 + reach * p) * sqrt(s2); return vec3(cos(a) * r, p * high, sin(a) * r); }',
  // straight down out of a cloud
  rain: 'vec3 way(float p) { float a = s1 * 6.2832, r = reach * sqrt(s2); return vec3(cos(a) * r + 0.3 * p, high * (1.0 - p), sin(a) * r); }',
  // slowly up from a round of ground, swaying
  rise: 'vec3 way(float p) { float a = s1 * 6.2832 + 0.8 * sin(p * 5.0 + s3 * 9.0), r = reach * sqrt(s2); return vec3(cos(a) * r, high * p * (0.4 + 0.8 * s3), sin(a) * r); }',
  // out of someone, winding, over to a place (back: from the one to the other)
  drain: 'vec3 way(float p) { float a = s1 * 6.2832 + 7.0 * p, w = (0.08 + 0.42 * s2) * sin(p * 3.1416); return back * p + vec3(cos(a) * w, sin(p * 3.1416) * (0.15 + 0.4 * s3) + sin(a) * w, sin(a * 1.3) * w); }',
  // winding round a way (y: along it)
  coil: 'vec3 way(float p) { float a = floor(s1 * 4.0) * 1.5708 + p * high * 1.6 - t * 5.0, r = reach * (0.8 + 0.35 * s2); return vec3(cos(a) * r, p * high, sin(a) * r); }',
  // falling slowly, swaying, as feathers do
  fall: 'vec3 way(float p) { float a = s1 * 6.2832 + 0.9 * sin(p * 6.0 + s3 * 9.0), r = reach * sqrt(s2); return vec3(cos(a) * r, high * (1.0 - p), sin(a) * r); }',
};
export function motes(geometry, way, { count = 80, size = 0.05, reach = 1, high = 1, rate = 0.7, stretch = 0.03, a, b, once = 0, back = new THREE.Vector3(0, 1, 0) }) {
  const m = paint(`
attribute vec4 seed; varying vec2 at; varying float glow, tone;
float s1, s2, s3;
${WAYS[way]}
void main() {
  s1 = seed.y; s2 = seed.z; s3 = seed.w;
  float p = once > 0.5 ? clamp(t * rate * (0.8 + 0.5 * s2), 0.0, 1.0) : fract(t * rate * (0.7 + 0.6 * s2) + s3 * 7.3);
  vec4 here = modelViewMatrix * vec4(way(p), 1.0), next = modelViewMatrix * vec4(way(min(1.0, p + stretch)), 1.0);
  vec2 along = next.xy - here.xy; float l = length(along); along = l > 1e-5 ? along / l : vec2(0.0, 1.0);
  float s = size * (0.6 + 0.9 * s3) * (1.0 - 0.4 * p);
  here.xy += along * (position.y * (s + l)) + vec2(along.y, -along.x) * position.x * s;
  at = position.xy; tone = p; glow = smoothstep(0.0, 0.1, p) * (1.0 - smoothstep(0.75, 1.0, p)) * open * step(seed.x, count - 0.5);
  gl_Position = glow > 0.003 ? projectionMatrix * here : vec4(2.0, 2.0, 2.0, 1.0);
}`, `
varying vec2 at; varying float glow, tone;
void main() {
  float d = max(0.0, 1.0 - length(at)), v = d * d * 1.6 * glow * light, k = v * 0.7;
  if (v < 0.004) discard;
  vec3 c = mix(mix(ca, cb, tone), vec3(1.0), 0.35 * d * d);
  OUT;
}`, { count, size, reach, high, rate, stretch, once, back, ca: a, cb: b });
  const mesh = new THREE.Mesh(geometry, m);
  mesh.frustumCulled = false; mesh.renderOrder = 888;
  return mesh;
}

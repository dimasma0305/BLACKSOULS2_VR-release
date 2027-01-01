// How the cheat magic looks (game/skill-library.js has its numbers, combat/cheat-magic.js says what it does): CHEAT_LOOKS, each a group
// with step(dt, s) as the great spells' looks are (great-view.js), whose own are used where they fit. Shaders on a few plain
// shapes, no pictures. Each has a place in `KINDS`, or its shader is only made in the middle of a fight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORM, GreatView, LIT, LOOKS, between, column, glowing, shell, span, stone, wave } from './great-view.js';
import { clamp01 } from './great-forms.js';
import { FACING, PLAIN, lying, paint } from './spell-paint.js';
import { blastProgress } from '../game/destruction-library.js';
import { smooth } from './cheat-forms.js';
import { powerLooks } from './power-view.js';
import { wonderLooks } from './wonder-view.js';
import { legendLooks } from './legend-view.js';
import { lawLooks } from './law-view.js';

const C = hex => new THREE.Color(hex), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const SOLID = { depthWrite: true };
const set = (m, k, v) => { m.material.uniforms[k].value = v; };

// ---- pieces several are made of ----------------------------------------------------------------------------
// a drawn circle: rings, two stars and a band of signs that writes itself round as it opens
// (flat: it lies on the ground, whatever became of that)
const circle = (v, a, b, { arms = 6, seed = 0, spin = 0.4, runes = 30, order = 884, flat = false } = {}) => v.mesh(flat ? v.lawn : v.square, (flat ? lying : m => m)(paint(PLAIN, `varying vec2 at;
  float line(float d, float w) { return smoothstep(w, 0.0, abs(d)); }
  void main() { float r = length(at); if (r > 1.0) discard;
    float a = atan(at.y, at.x) + t * spin, turnd = fract(atan(at.y, at.x) / 6.2831853 + 0.25), seg = 6.2831853 / arms, n = 0.0;
    float v = line(r - 0.97, 0.016) + 0.75 * line(r - 0.85, 0.01) + 0.7 * line(r - 0.5, 0.012) + 0.5 * line(r - 0.2, 0.014);
    float b1 = mod(a, seg) - seg * 0.5, b2 = mod(a + seg * 0.5, seg) - seg * 0.5; v += (line(r * cos(b1) - 0.84 * cos(seg * 0.5), 0.013) + line(r * cos(b2) - 0.84 * cos(seg * 0.5), 0.013)) * step(r, 0.85);
    v += 0.6 * line(b1 * r, 0.012) * step(0.2, r) * step(r, 0.5);
    float g = fract(a / 6.2831853) * runes, cell = floor(g); vec2 q = vec2(fract(g), (r - 0.865) / 0.09);
    if (q.y > 0.0 && q.y < 1.0) { float s1 = step(abs(q.x - 0.3), 0.08) * step(h31(vec3(cell, 1.0, seed)), 0.75), s2 = step(abs(q.x - 0.7), 0.08) * step(h31(vec3(cell, 2.0, seed)), 0.6), s3 = step(abs(q.y - 0.2 - 0.6 * h31(vec3(cell, 3.0, seed))), 0.11) * step(0.22, q.x) * step(q.x, 0.78); v += max(max(s1, s2), s3) * step(0.12, q.y) * step(q.y, 0.88); }
    n = vn(vec3(at * 4.0, t * 0.7)); v = (v * (0.75 + 0.5 * n) + 0.13 * smoothstep(1.0, 0.1, r)) * smoothstep(0.0, 0.06, open * 1.06 - turnd) * light;
    float k = v * 0.5; vec3 c = mix(ca, cb, clamp(v * 0.6, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, arms, seed, spin, runes })), order, THREE.DoubleSide);
// a ball of fire: roiling, white at heart, with a crown about it
const sun = (v, a, b, calm = 0) => {
  const g = new THREE.Group();
  const ball = v.mesh(v.globe, paint(`varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position * (1.0 + (0.2 - 0.14 * calm) * (vn(position * 2.6 + vec3(0.0, -t * 2.4, seed)) - 0.4)), 1.0); rim = abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    `varying vec3 on; varying float rim; void main() { float n = fbm(on * 2.8 + vec3(seed, -t * 1.9, t * 0.4)), n2 = fbm(on * 7.0 + vec3(0.0, -t * 3.0, seed)); float hot = clamp(n * 0.9 + n2 * 0.4 + rim * 0.5 - 0.45, 0.0, 1.0);
      vec3 c = mix(ca * 0.55, mix(ca, cb, smoothstep(0.2, 0.75, hot)), smoothstep(0.0, 0.3, hot)); c = mix(c, vec3(1.0, 0.98, 0.9), smoothstep(0.62, 1.0, hot + 0.25 * calm)); float v = (0.9 + 0.7 * hot) * mix(1.0, light, 0.6) * open, k = 0.96 * open; OUT; }`, { ca: a, cb: b, seed: Math.random() * 20, calm }), 885);
  const crown = v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at) * 2.6, a = atan(at.y, at.x), ray = fbm(vec3(cos(a) * 2.4, sin(a) * 2.4, r * 1.3 - t * 1.5)), f = max(0.0, 1.0 - (r - 0.85) / 1.7); float v = (pow(f, 2.6) * (0.4 + 1.1 * ray)) * step(r, 2.6) * 0.8 * light * open, k = v * 0.35; vec3 c = mix(ca, cb, clamp(f * f * ray * 1.6, 0.0, 1.0)); OUT; }`, { ca: a, cb: b }), 884);
  crown.scale.setScalar(2.6); g.add(crown, ball); g.ball = ball; g.crown = crown;
  return g;
};
// one bolt from the place it stands on up to another, jagged
const strip = v => v.shape('strip', () => new THREE.PlaneGeometry(2, 1, 1, 26).translate(0, 0.5, 0));
const jag = (v, tint, order = 886) => v.mesh(strip(v), paint(`varying vec2 at; void main() { float y = position.y, amp = wild * sin(y * 3.1416) + 0.04; vec3 off = vec3((vn(vec3(y * 9.0, seed, 1.0)) - 0.5) * 2.0 * amp + (vn(vec3(y * 27.0, seed, 5.0)) - 0.5) * 0.45 * wild, 0.0, (vn(vec3(y * 9.0, seed, 9.0)) - 0.5) * 2.0 * amp); if (y < 0.001) off = vec3(0.0); vec4 mv = modelViewMatrix * vec4(to * y + off, 1.0); mv.x += position.x * wide; at = vec2(position.x, y); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; void main() { float d = abs(at.x), v = (smoothstep(0.16, 0.0, d) * 2.2 + 0.55 * exp(-d * 5.0) * smoothstep(1.0, 0.7, d)) * open * light, k = min(1.0, v) * 0.6; vec3 c = mix(ca, vec3(1.0), smoothstep(0.3, 0.0, d)); OUT; }`, { seed: 0, to: new THREE.Vector3(0, 10, 0), wide: 0.3, wild: 0.9, ca: tint }), order, THREE.DoubleSide);
// crackling at so many a second: its shape changes, and it goes out in between
const crackle = (m, t, i, much = 1) => { const n = Math.floor(t * 17 + i * 0.37); set(m, 'seed', (n * 7.13 + i * 31) % 97); set(m, 'open', ((n * 13 + i * 7) % 5 < 3 ? 1 : 0.15) * much); };
// a stroke of light from one place to another, thin at both ends, running along as `go` goes from 0 to 1
const streak = (v, a, b, order = 889) => v.mesh(v.shape('ribbon', () => new THREE.PlaneGeometry(1, 2, 24, 1).translate(0.5, 0, 0)), paint(`varying vec2 at; void main() { float x = position.x; vec3 p = mix(from, to, x) + bend * (4.0 * x * (1.0 - x)); vec4 mv = modelViewMatrix * vec4(p, 1.0), nx = modelViewMatrix * vec4(mix(from, to, x + 0.02) + bend * (4.0 * (x + 0.02) * (0.98 - x)), 1.0);
    vec2 w = nx.xy / max(0.05, -nx.z) - mv.xy / max(0.05, -mv.z); float l = length(w); w = l > 1e-6 ? w / l : vec2(1.0, 0.0); mv.xy += vec2(-w.y, w.x) * position.y * wide * pow(max(0.0, sin(3.1416 * clamp(x, 0.01, 0.99))), 0.6); at = vec2(x, position.y); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; void main() { float d = abs(at.y), run = smoothstep(go * 1.25, go * 1.25 - 0.1, at.x) * smoothstep(gone * 1.2 - 0.2, gone * 1.2, at.x), v = (smoothstep(0.24, 0.0, d) * 1.9 + 0.6 * exp(-d * 4.0) * smoothstep(1.0, 0.6, d)) * run * light * open, k = min(1.0, v * 0.7) + dark * run * smoothstep(1.0, 0.4, d); vec3 c = mix(ca, cb, smoothstep(0.45, 0.0, d)); OUT; }`,
  { from: new THREE.Vector3(), to: new THREE.Vector3(1, 0, 0), bend: new THREE.Vector3(), wide: 0.05, go: 1, gone: 0, dark: 0, ca: a, cb: b }), order, THREE.DoubleSide);
// a ring of driven air and dust running out over the ground
const gust = (v, a, b) => v.mesh(v.pipe, paint(`varying vec2 at; varying float away; void main() { float a = atan(position.z, position.x), h = position.y; vec4 mv = modelViewMatrix * vec4(cos(a) * (1.0 + 0.12 * h), h * (0.7 + 0.6 * vn(vec3(cos(a) * 5.0, sin(a) * 5.0, t * 3.0))), sin(a) * (1.0 + 0.12 * h), 1.0); at = vec2(a, h); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float away; void main() { float n = fbm(vec3(cos(at.x) * 9.0, sin(at.x) * 9.0, at.y * 2.6 - t * 4.0)), k = smoothstep(0.25, 0.7, n) * pow(1.0 - at.y, 1.3) * open * 0.75 * smoothstep(0.6, 3.5, away), v = k; vec3 c = mix(ca, cb, n) * (0.7 + 0.5 * at.y); OUT; }`, { ca: a, cb: b }), 883, THREE.DoubleSide);
// many small lights at places given to it each frame (put(i, x, y, z, size, turn), done(n)). kind 0: drawn circles facing the eye, 1: darts
const flock = (v, most, kind, a, b) => {
  const g = new THREE.InstancedBufferGeometry(), spot = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage), way = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('spot', spot); g.setAttribute('way', way); g.instanceCount = 0;
  const m = v.mesh(g, kind ? paint(`attribute vec4 spot; attribute vec4 way; varying vec2 at; varying float tone; void main() { vec4 here = modelViewMatrix * vec4(spot.xyz, 1.0), tail = modelViewMatrix * vec4(spot.xyz - way.xyz, 1.0); vec2 w = here.xy - tail.xy; float l = length(w); w = l > 1e-5 ? w / l : vec2(0.0, 1.0); vec4 p = mix(tail, here, position.y * 0.5 + 0.5); p.xy += vec2(w.y, -w.x) * position.x * spot.w + w * position.y * spot.w; at = position.xy; tone = way.w; gl_Position = projectionMatrix * p; }`,
    `varying vec2 at; varying float tone; void main() { float d = abs(at.x) / max(0.08, 0.5 + 0.5 * at.y), v = (smoothstep(0.35, 0.0, d) * 1.7 + 0.6 * exp(-d * 3.5)) * smoothstep(1.0, 0.7, d) * smoothstep(-1.0, 0.6, at.y) * smoothstep(1.0, 0.8, at.y) * light, k = v * 0.6; vec3 c = mix(mix(ca, cb, tone), vec3(1.0), smoothstep(0.4, 0.0, d) * 0.7); OUT; }`, { ca: a, cb: b })
    : paint(`attribute vec4 spot; attribute vec4 way; varying vec2 at; varying float tone; void main() { vec4 mv = modelViewMatrix * vec4(spot.xyz, 1.0); mv.xy += position.xy * spot.w; at = position.xy; tone = way.w; gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float tone; void main() { float r = length(at), a = atan(at.y, at.x) + t * 1.4 + tone * 9.0, seg = 1.0472, b1 = mod(a, seg) - seg * 0.5; float v = (smoothstep(0.06, 0.0, abs(r - 0.9)) + 0.7 * smoothstep(0.05, 0.0, abs(r - 0.62)) + 0.7 * smoothstep(0.05, 0.0, abs(r * cos(b1) - 0.54)) * step(r, 0.9) + 0.5 * exp(-r * 5.0) + 0.12) * smoothstep(1.0, 0.94, r) * light, k = v * 0.5; vec3 c = mix(ca, cb, clamp(v * 0.6 + 0.2 * tone, 0.0, 1.0)); OUT; }`, { ca: a, cb: b }), 887);
  m.own = g;
  m.put = (i, x, y, z, size, wx = 0, wy = 0, wz = 0, tone = 0) => { spot.setXYZW(i, x, y, z, size); way.setXYZW(i, wx, wy, wz, tone); };
  m.done = n => { g.instanceCount = n; m.visible = n > 0; spot.needsUpdate = way.needsUpdate = true; };
  return m;
};
// all about whoever is in it: a sky of its own, r m off. hole: which way its hole lies (doom)
const vault = (v, a, b) => v.mesh(v.shape('vault', () => new THREE.SphereGeometry(1, 48, 32)), paint(`varying vec3 on; void main() { on = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `varying vec3 on; void main() { vec3 d = normalize(on); float ang = acos(clamp(dot(d, hole), -1.0, 1.0)), size = 0.02 + 0.34 * wide; vec3 s = normalize(cross(hole, vec3(0.3, 0.1, 0.94))), q = cross(hole, s); float a = atan(dot(d, q), dot(d, s)) + 1.6 * wide / (ang + 0.15) + t * 0.35;
      float n = fbm(vec3(cos(a) * 2.2, sin(a) * 2.2, ang * 4.5 - t * 0.35)), n2 = fbm(vec3(cos(a) * 5.0, sin(a) * 5.0, ang * 12.0 - t * 0.8)), inside = smoothstep(size + 0.02, size - 0.02, ang) * step(0.001, wide), rim = exp(-abs(ang - size) * 26.0) * step(0.001, wide), near = exp(-max(0.0, ang - size) * 2.6);
      vec3 c = mix(ca * 0.10, ca * 0.55, smoothstep(0.25, 0.75, n) * (0.35 + 0.8 * near)) + cb * smoothstep(0.55, 0.85, n2) * near * 0.4; c = mix(c, vec3(0.0), inside); c += mix(cb, vec3(1.0, 0.9, 0.8), 0.5) * rim * (1.1 + 0.7 * n2) * light;
      float k = open * mix(0.94, 1.0, inside) * smoothstep(-0.3, -0.08, d.y), v = k; OUT; }`, { ca: a, cb: b, hole: new THREE.Vector3(0, 1, 0), wide: 0 }), 872, THREE.BackSide);
// a gate under two roofs that turn up at their ends, skulls heaped at its foot and ribs about its mouth. 1 high, its face along +Z
const skull = r => { const g = new THREE.SphereGeometry(r, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, hole = z > 0 ? Math.exp(-((Math.abs(x) - 0.36) ** 2 + (y + 0.08) ** 2) * 26) + 0.6 * Math.exp(-(x * x * 60 + (y + 0.42) ** 2 * 30)) : 0, k = 1 - 0.5 * hole; p.setXYZ(i, x * r * 0.86 * k, y * r * k, z * r * 1.06 * k); } return g; };
const altar = v => v.shape('altar', () => {
  const parts = [], put = (g, x, y, z, rx = 0, ry = 0, rz = 0) => parts.push(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z));
  const roof = (w, d, y, rise) => { const g = new THREE.BoxGeometry(w, 0.05, d, 18, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2); p.setY(i, p.getY(i) + rise * (0.9 - Math.abs(z)) * 0.9 + 0.13 * Math.abs(x) ** 3 + 0.05 * Math.abs(z) ** 3); } put(g, 0, y, 0); };
  put(new THREE.BoxGeometry(1.15, 0.07, 0.72, 6, 1, 4), 0, 0.035, 0); put(new THREE.BoxGeometry(0.95, 0.06, 0.56, 5, 1, 3), 0, 0.1, 0);
  for (const x of [-0.36, -0.15, 0.15, 0.36]) for (const z of [-0.2, 0.2]) put(new THREE.CylinderGeometry(0.026, 0.034, 0.42, 8, 4), x, 0.33, z);
  put(new THREE.BoxGeometry(0.84, 0.36, 0.05, 4, 3, 1), 0, 0.3, -0.2); roof(1.22, 0.82, 0.55, 0.16); put(new THREE.BoxGeometry(0.62, 0.13, 0.34, 4, 2, 2), 0, 0.7, 0); roof(0.9, 0.58, 0.79, 0.15);
  for (const s of [-1, 1]) { for (const [y, r] of [[0.9, 0.16], [0.68, 0.2]]) put(new THREE.TorusGeometry(r, 0.02, 6, 12, 1.9), s * (y > 0.8 ? 0.36 : 0.5), y, 0, 0, 0, s > 0 ? -0.5 : 1.75); for (let i = 0; i < 5; i++) put(new THREE.TorusGeometry(0.13 + 0.012 * i, 0.011, 5, 10, 2.2), s * 0.02, 0.2 + 0.055 * i, 0.27, 0, s > 0 ? 0 : Math.PI, -0.5); }
  for (let i = 0; i < 46; i++) { const a = i * 2.4, f = 0.45 + 0.24 * ((i * 7) % 10) / 10, r = 0.03 + 0.022 * ((i * 3) % 5) / 5, x = Math.cos(a) * f * 1.15, z = Math.sin(a) * f * 0.85; const turn = Math.atan2(x, z), y = r * 0.9 + 0.05 * (1 - f), face = (g, a, b, c0) => put(g, x + Math.cos(turn) * a + Math.sin(turn) * c0, y + b, z - Math.sin(turn) * a + Math.cos(turn) * c0, 0, turn); face(skull(r), 0, 0, 0); face(new THREE.BoxGeometry(r * 0.95, r * 0.6, r * 0.8, 2, 2, 2), 0, -r * 0.75, r * 0.45); }
  const g = mergeGeometries(parts.map(p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; })); g.computeVertexNormals(); return g;
});
const block = v => v.shape('block', () => {
  const g = new THREE.CylinderGeometry(0.46, 0.56, 1, 6, 6).translate(0, 0.5, 0).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(y * 13 + x * 7 + 1) * Math.cos(z * 9 + y * 5), top = y > 0.99 ? 0.07 * Math.sin(x * 9 + z * 6) : 0; p.setXYZ(i, x * n, y + top, z * n); }
  g.computeVertexNormals(); return g;
});
const lance = v => v.shape('lance', () => { const parts = [new THREE.ConeGeometry(0.075, 1.3, 8, 6).translate(0, 0.65, 0), new THREE.CylinderGeometry(0.075, 0.018, 1.9, 8, 6).translate(0, -0.95, 0), new THREE.TorusGeometry(0.12, 0.018, 6, 18).rotateX(Math.PI / 2).translate(0, -0.05, 0)], g = mergeGeometries(parts); parts.forEach(p => p.dispose()); return g; });
// bright within, its light running along it
const forged = (v, a, b) => paint(FORM, 'varying vec3 on; varying vec3 nrm; varying float edge; void main() { float n = fbm(vec3(on.x * 9.0, on.y * 5.0 - t * 7.0, on.z * 9.0)); vec3 c = mix(vec3(1.0), mix(cb, ca, edge), smoothstep(0.1, 0.8, edge + 0.4 * n - 0.2)); float v = (1.1 + 0.9 * n) * mix(1.0, light, 0.5) * open, k = open; OUT; }', { ca: a, cb: b });
const stoneSkin = (hot, tint) => paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float n = fbm(on * vec3(7.0, 5.0, 7.0)), n2 = fbm(on * 15.0), vein = smoothstep(0.07, 0.0, abs(fbm(on * vec3(4.0, 5.0, 4.0) + 7.0) - 0.5)); vec3 c = mix(vec3(0.1, 0.085, 0.08), vec3(0.42, 0.38, 0.33), n * 0.7 + n2 * 0.4) * sun * 1.25 + (ca * 1.6 + vec3(0.5, 0.35, 0.1)) * vein * hot + ca * hot * hot * 0.5 * edge; float k = open, v = open * (1.0 + 0.5 * hot); OUT; }`, { hot, ca: tint }, SOLID);

// fire and smoke that go up from a great blast: a ball that opens into a rolling cap on a stem. One closed body turned about its axis,
// its folds rolling up, over and in; bright in the folds, then smoke, lit from above, that wears through and is gone (go: 0-1)
const billow = (v, a, b) => v.mesh(v.shape('billow', () => new THREE.PlaneGeometry(1, 1, 88, 84).translate(0.5, 0.5, 0)), paint(`varying vec3 fold; varying vec3 out3; varying vec3 slope; varying float up, away, heat;
  float soft(vec3 p) { return 0.66 * vn(p) + 0.34 * vn(p * 2.3 + 5.1); }
  void main() { float a = position.x * 6.2831853, h = position.y, e = 1.0 - pow(1.0 - go, 2.6), shape = smoothstep(0.03, 0.4, go);
    float q = clamp((h - 0.36) / 0.52, 0.0, 1.0), f = mix(-2.2, 1.5708, q), top = clamp((h - 0.88) / 0.12, 0.0, 1.0), cap = 0.62 + 0.5 * e, high = 0.75 + 2.05 * e;
    vec2 c = vec2((0.56 + 0.46 * cos(f)) * (1.0 - top), 0.5 * sin(f) + 0.06 * top) * cap, n = normalize(vec2(cos(f) * (1.0 - top) + 0.001, sin(f) + top));
    float w = clamp(h / 0.36, 0.0, 1.0), waist = mix(0.95 + 0.35 * e, 0.29 * cap, pow(w, 0.42)); vec2 stem = vec2(waist, (high - 0.4 * cap) * pow(w, 1.5));
    vec2 tree = h < 0.36 ? stem : c + vec2(0.0, high); vec2 tn = h < 0.36 ? normalize(vec2(1.0, 0.55 - 0.5 * w)) : n;
    float s = (h - 0.5) * 3.14159; vec2 ball = vec2(cos(s), 0.62 + sin(s)) * (0.32 + 0.75 * smoothstep(0.0, 0.1, go)), bn = vec2(cos(s), sin(s));
    vec2 p = mix(ball, tree, shape), m = normalize(mix(bn, tn, shape) + 0.0001);
    vec3 dir = vec3(cos(a), 0.0, sin(a)); fold = vec3(cos(a) * 2.5, h * 6.4 - t * (0.95 - 0.55 * go) + seed, sin(a) * 2.5); float d = soft(fold) - 0.42;
    vec3 here = dir * p.x + vec3(0.0, p.y, 0.0) + (dir * m.x + vec3(0.0, m.y, 0.0)) * d * 0.62 * (0.6 + 0.4 * shape); up = here.y; heat = d; out3 = dir * m.x + vec3(0.0, m.y, 0.0);
    // The coarse change in lighting varies with the folds. Interpolate
    // it on the 88 by 84 surface, retaining fine grain per fragment.
    vec3 grain = fold * 1.9;
    slope = vec3(soft(grain + vec3(0.12,0.0,0.0)), soft(grain + vec3(0.0,0.12,0.0)), soft(grain + vec3(0.0,0.0,0.12))) - soft(grain);
    vec4 mv = modelViewMatrix * vec4(here, 1.0); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec3 fold; varying vec3 out3; varying vec3 slope; varying float up, away, heat;
  float soft(vec3 p) { return 0.66 * vn(p) + 0.34 * vn(p * 2.3 + 5.1); }
  void main() { vec3 p = fold * 1.9; float fine = vn(p * 4.7 + 2.0) * 0.6 + vn(p * 10.1 + 7.0) * 0.4 - 0.5, n = soft(p) + 0.2 * fine, wear = smoothstep(0.45, 1.0, go), left = smoothstep(0.0, 0.42, n + 0.42 - wear * 1.45) * (1.0 - 0.35 * wear);
    if (left < 0.02 || away < 1.6 + 2.6 * n) discard;
    vec3 g = slope - 0.2 * fine, nrm = normalize(out3 - 2.6 * g * (1.0 - 0.3 * wear));
    float lit = 0.34 + 0.75 * clamp(dot(nrm, vec3(0.38, 0.82, 0.42)), 0.0, 1.0), fold2 = clamp(1.25 - n * 1.25 - heat * 1.6, 0.0, 1.0);
    float hot = clamp((1.18 - 2.35 * go) + 0.85 * (fold2 - 0.45) - 0.55 * fine - 0.16 * max(0.0, up - 1.0) * (1.0 - go), 0.0, 1.25);
    vec3 smoke = mix(vec3(0.045, 0.036, 0.032), vec3(0.30, 0.265, 0.235), clamp(n * 0.75 + 0.35 * go + heat * 0.7 + 0.5 * fine, 0.0, 1.0)) * lit * (0.55 + 0.45 * day);
    vec3 fire = mix(ca * 0.32, mix(ca, cb, smoothstep(0.45, 0.85, hot)), smoothstep(0.12, 0.55, hot)); fire = mix(fire, vec3(1.0, 0.97, 0.86), smoothstep(0.86, 1.12, hot));
    vec3 c = mix(smoke, fire * mix(1.0, light, 0.4), smoothstep(0.06, 0.34, hot)); float k = left, v = left; OUT; }`, { ca: a, cb: b, go: 0, seed: Math.random() * 20, day: 1 }, { depthWrite: true }), 881, THREE.DoubleSide);

// a skin of light as it is seen from within: a net of six-sided cells that flicker, clear before the eye and bright about the edge of sight
const ward = (v, a, b) => v.mesh(v.globe, paint(`varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); edge = 1.0 - clamp(-normalize(mv.xyz).z, 0.0, 1.0); gl_Position = projectionMatrix * mv; }`,
  `varying vec3 on; varying float edge; float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
  void main() { vec2 p = vec2(atan(on.z, on.x) * 4.4563, on.y * 5.2 / (0.75 + 0.25 * sqrt(max(0.0, 1.0 - on.y * on.y)))), r = vec2(1.0, 1.7320508), h = r * 0.5, g1 = mod(p, r) - h, g2 = mod(p - h, r) - h, g = dot(g1, g1) < dot(g2, g2) ? g1 : g2, id = p - g;
    float d = 0.5 - hex(g), line = smoothstep(0.045, 0.0, d) + 0.35 * smoothstep(0.2, 0.0, d), on1 = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 2.2 + h31(vec3(id, 1.0)) * 40.0), 3.0), sweep = exp(-pow((fract(t * 0.35) * 2.6 - 1.3 - on.y) * 6.0, 2.0));
    float side = smoothstep(0.02, 0.3, edge), v = (line * (0.05 + 0.55 * side) * on1 + side * 0.09 + line * sweep * 0.5 + hit * (line + 0.25) * 0.8) * open * light, k = v * 0.45; vec3 c = mix(ca, cb, clamp(line * on1 * 0.6 + hit, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, hit: 0 }), 885, THREE.DoubleSide);

export const CHEAT_LOOKS = {
  // a great blast: the flash, the cloud that climbs out of it, burning pieces, and dust that rolls out low (s.r: m)
  cloud(v, s) {
    const g = new THREE.Group(), body = billow(v, s.ca, s.cb), dome = shell(v, s.ca, s.cb), glow = glowing(v, s.ca, s.cb, 1), surge = gust(v, C(0x4a3f36), C(0xc8a888)), ring = wave(v, s, 1);
    const bits = v.motes('blast', { count: 120, size: 0.035 * s.r, reach: 2.3, high: 2.2, rate: 0.42, stretch: 0.05, once: 1, a: s.cb, b: s.ca }), rain = v.motes('blast', { count: 70, size: 0.02 * s.r, reach: 3.2, high: 3.1, rate: 0.3, stretch: 0.06, once: 1, a: s.ca, b: s.cb });
    g.add(ring, surge, body, dome, glow, bits, rain);
    for (const part of g.children) part.userData.reflectBlast = true;
    g.step = (dt, o) => {
      const k = clamp01(o.t / o.life), R = o.r, e = 1 - (1 - clamp01(o.t / 1.5)) ** 3; v.tick(g, o.t, 1);
      set(body, 'go', k); set(body, 'day', o.day ?? 1); body.scale.setScalar(R); body.visible = k < 0.995;
      const f = clamp01(1 - o.t / 0.32); dome.visible = glow.visible = f > 0; dome.scale.setScalar(R * (1.9 - 1.2 * f)); set(dome, 'open', f); glow.position.y = R * 0.6; glow.scale.setScalar(R * 3.4); set(glow, 'open', f * 1.4);
      const edge = Math.min(R * 2.9, o.limit ?? Infinity), dust = Math.min(R * (0.5 + 2.2 * e), edge);
      surge.visible = ring.visible = o.t < 1.5; surge.scale.set(dust, R * 0.42 * (1 - 0.5 * e), dust); set(surge, 'open', clamp01(1.5 - o.t) ** 1.2); ring.scale.setScalar(edge); set(ring, 'go', e);
      bits.scale.setScalar(R); rain.scale.setScalar(R);
    };
    return g;
  },
  // strength gathering at a place (s.r: m)
  charge(v, s) {
    const g = new THREE.Group(), glow = glowing(v, s.ca, s.cb, 1), about = v.motes('hole', { count: 60, size: 0.018, reach: 1.1, rate: 1.3, stretch: 0.03, a: s.ca, b: s.cb }); g.add(glow, about);
    g.step = (dt, o) => { const k = span(o, 0.1, 0.2); v.tick(g, o.t, k); glow.scale.setScalar(0.08 + 0.8 * o.r); about.scale.setScalar(0.25 + 1.2 * o.r); };
    return g;
  },
  // a freezing breath from the hand (s.from) to where it ends: thin about the eye, thick far off
  jet(v, s) {
    const g = new THREE.Group(), way = new THREE.Group(), to = new THREE.Vector3(), dim = s.ca.clone().multiplyScalar(0.55);
    const list = [v.motes('jet', { count: 150, size: 0.035, reach: 1, high: 1, rate: 1.9, stretch: 0.04, a: s.cb, b: s.ca }), v.motes('jet', { count: 90, size: 0.3, reach: 1, high: 1, rate: 1.7, stretch: 0.02, a: s.ca.clone().multiplyScalar(0.2), b: dim })], end = wave(v, s, 1);
    g.add(way, end, ...list);
    g.step = (dt, o) => {
      v.tick(g, o.t, span(o, 0.2, 0.3)); end.material.uniforms.go.value = 0.55 + 0.2 * Math.sin(o.t * 6); end.scale.setScalar(1.6);
      const len = between(way, o, o.from, to.set(o.x, o.y + 0.3, o.z), 1);
      for (const m of list) { m.position.copy(way.position); m.quaternion.copy(way.quaternion); m.material.uniforms.high.value = len; m.material.uniforms.reach.value = 0.25 + 0.11 * len; }
    };
    return g;
  },
  // the black hole (great-view.js), for as long as it is held (s.k: its size)
  maw(v, s) {
    const g = LOOKS.hole(v, s), step = g.step;
    g.step = (dt, o) => step(dt, { form: 'hole', t: o.t, k: o.k, life: o.life, x: o.x, y: o.y, z: o.z });
    return g;
  },
  // a ball of fire in the hand and on its way (s.r: m)
  ember(v, s) {
    const g = new THREE.Group(), ball = sun(v, s.ca, s.cb), tail = v.motes('trail', { count: 70, size: 0.16, reach: 2.2, rate: 2.2, stretch: 0.03, a: s.cb, b: s.ca });
    g.add(tail, ball);
    g.step = (dt, o) => {
      v.tick(g, o.t, 1); ball.scale.setScalar(Math.max(0.001, o.r));
      tail.visible = !!o.v; if (o.v) { set(tail, 'back', v1.set(-o.v.x, -o.v.y, -o.v.z).normalize().clone()); tail.scale.setScalar(Math.max(0.3, o.r * 1.6)); }
    };
    return g;
  },
  // circles standing one over the other over a place, and one on the ground that widens (s.high: m to the topmost, s.go: 0-1)
  sigils(v, s) {
    const g = new THREE.Group(), n = s.n || 6, low = circle(v, s.ca, s.cb, { flat: true, arms: 8, seed: 3, runes: 48, spin: 0.15 });
    low.rotation.x = -Math.PI / 2; low.position.y = 0.08; g.add(low);
    const list = Array.from({ length: n }, (_, i) => { const m = circle(v, s.ca, s.cb, { arms: 4 + (i * 2) % 5, seed: i * 5 + 1, runes: 24 + 6 * (i % 3), spin: (i % 2 ? -1 : 1) * (0.5 + 0.25 * i) }); m.rotation.x = -Math.PI / 2; g.add(m); return m; });
    const shaft = column(v, s.ca, s.cb, 0), up = v.motes('hole', { count: 90, size: 0.07, reach: 5, rate: 0.8, stretch: 0.04, a: s.ca, b: s.cb }); g.add(shaft, up);
    g.step = (dt, o) => {
      const k = span(o, 0.15, 0.35); v.tick(g, o.t, k);
      set(low, 'open', k * clamp01(o.go * 3)); low.scale.setScalar(0.4 + (o.wide || 6) * smooth(o.go));
      list.forEach((m, i) => { const at = clamp01(o.go * n - i); m.visible = at > 0; set(m, 'open', at * k); m.position.y = o.high * (0.28 + 0.72 * i / Math.max(1, n - 1)); m.scale.setScalar((1.2 + 0.75 * ((i * 3) % n) * (o.wide || 6) / 8) * (1.35 - 0.35 * at) * (1 + 0.05 * Math.sin(o.t * 9 + i))); });
      set(shaft, 'open', k * o.go * 0.7); shaft.scale.set(0.25 + 0.5 * o.go, o.high * 1.05, 0.25 + 0.5 * o.go); up.position.y = o.high * 0.6; set(up, 'open', k * o.go);
    };
    return g;
  },
  // a wall of wind along the ground (s.wide: half its width, m; s.dx, s.dz)
  gale(v, s) {
    const g = new THREE.Group();
    const front = (r, h, fast, thick) => { const m = v.mesh(v.pipe, paint(`varying vec2 at; varying float away; void main() { float a = atan(position.z, position.x) * 0.36, h = position.y; vec3 p = vec3((cos(a) - 1.0) * 1.3 - 0.35 * h * h * high, h * high * (0.75 + 0.5 * vn(vec3(a * 9.0, t * 4.0, 1.0))), sin(a) / 0.9); p.z *= wide; p.x *= wide * 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); at = vec2(a / 1.13, h); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float away; void main() { float n = fbm(vec3(at.x * 14.0, at.y * 2.0 - t * fast, seed)), n2 = fbm(vec3(at.x * 38.0, at.y * 3.0 - t * fast * 1.6, seed + 4.0)); float k = smoothstep(0.3, 0.72, n * 0.75 + n2 * 0.4) * smoothstep(1.0, 0.65, abs(at.x)) * pow(1.0 - at.y, 0.8) * open * thick * smoothstep(0.5, 2.5, away), v = k * (0.8 + 0.3 * light); vec3 c = mix(ca, cb, n2); OUT; }`, { wide: 4, high: h, fast, thick, seed: r * 9, ca: s.ca, cb: s.cb }), 883, THREE.DoubleSide); m.position.x = -r; return m; };
    const list = [front(0, 1.9, 7, 0.85), front(1.1, 2.6, 5, 0.5), front(2.4, 1.3, 9, 0.6)], dust = v.motes('blast', { count: 120, size: 0.09, reach: 4, high: 1.4, rate: 1.6, stretch: 0.03, a: s.cb, b: s.ca });
    g.add(...list, dust);
    g.step = (dt, o) => { const k = span(o, 0.1, 0.35); g.rotation.y = -Math.atan2(o.dz, o.dx); v.tick(g, o.t, k); for (const m of list) set(m, 'wide', o.wide); dust.scale.set(0.8, 1, o.wide / 4); };
    return g;
  },
  // flowers and light over the ground, as wide as it has grown (s.k: of a garden's own width)
  bloom(v, s) { const g = LOOKS.garden(v, { ...s, form: 'garden' }), step = g.step; g.step = (dt, o) => { step(dt, o); g.scale.set(o.k, 1, o.k); }; return g; },
  // a stroke of lightning out of the sky (s.high: m), or from a place to a place (s.reach: vector from it)
  stroke(v, s) {
    const g = new THREE.Group(), list = [0, 1, 2, 3].map(() => jag(v, s.ca.clone().lerp(s.cb, 0.3))), ring = wave(v, s, 2.4 * s.k), flash = glowing(v, s.ca, s.cb, 3 * s.k);
    g.add(ring, flash, ...list);
    g.step = (dt, o) => {
      const left = clamp01(1 - o.t / (o.life * 0.8)); v.tick(g, o.t, 1);
      list.forEach((m, i) => {
        m.visible = left > 0; set(m, 'seed', o.seed * 9 + i * 31 + Math.floor(o.t * 24) * 3.1); set(m, 'wide', (i ? 0.11 : 0.4) * o.k); set(m, 'wild', i ? 1.4 + 0.5 * i : 0.75);
        m.material.uniforms.to.value.set(i ? Math.sin(i * 2.4 + o.seed) * 2.6 : 0.8 * Math.sin(o.seed * 5), o.high * (i ? 0.85 : 1), i ? Math.cos(i * 2.4 + o.seed) * 2.6 : 0);
        set(m, 'open', left * (0.6 + 0.4 * Math.sin(o.t * 95 + i)) * (i ? 0.55 : 1));
      });
      set(ring, 'go', clamp01(o.t / 0.45)); set(flash, 'open', left ** 2); flash.position.y = 0.4;
    };
    return g;
  },
  // a clock on the ground, its hands standing still or running back (s.speed)
  clock(v, s) { const g = LOOKS.dial(v, { ...s, form: 'dial' }), step = g.step; let h = 0; g.step = (dt, o) => { step(dt, o); h += dt * (o.speed || 0); g.traverse(m => { const u = m.material?.uniforms; if (u?.speed) { u.t.value = h; } }); g.scale.setScalar(o.k); }; return g; },
  // what is drawn before the eye: s.lines [[from, to], …] and s.tip, all places in the world; s.flash: 0-1 as they cut
  brush(v, s) {
    const g = new THREE.Group(), list = [0, 1, 2, 3].map(() => streak(v, s.ca, s.cb, 893)), tip = glowing(v, s.ca, s.cb, 0.05, 893);
    g.add(...list, tip);
    for (const m of [...list, tip]) m.material.depthTest = false;
    g.step = (dt, o) => {
      v.tick(g, o.t, 1);
      const cut = o.flash ?? 0;
      list.forEach((m, i) => { const l = o.lines[i]; m.visible = !!l; if (!l) return; const u = m.material.uniforms; u.from.value.copy(l[0]).sub(g.position); u.to.value.copy(l[1]).sub(g.position); u.wide.value = 0.011 + 0.05 * Math.sin(Math.min(1, cut) * 3.1416); u.gone.value = clamp01(cut * 1.6 - 0.6); u.open.value = 1 + cut; });
      tip.visible = !!o.tip; if (o.tip) tip.position.copy(o.tip).sub(g.position);
    };
    return g;
  },
  // one blade of light gone through the air (s.from, s.to, s.bend: places)
  streak(v, s) {
    const g = new THREE.Group(), m = streak(v, s.ca, s.cb, 890); g.add(m);
    g.step = (dt, o) => { const u = m.material.uniforms, k = o.t / o.life; v.tick(g, o.t, 1); u.from.value.copy(o.from).sub(g.position); u.to.value.copy(o.to).sub(g.position); if (o.bend) u.bend.value.copy(o.bend); u.wide.value = o.wide; u.go.value = o.travel ? clamp01(o.t / (1.25 * o.travel)) : clamp01(k * 2.6); u.gone.value = clamp01((k - 0.4) / 0.6); u.dark.value = o.dark || 0; };
    return g;
  },
  // a black bead before the light, and under it a growing ball of earth (s.high, s.ball: m; s.drop: 0-1 on its way down)
  gather(v, s) {
    const g = new THREE.Group(), bead = v.mesh(v.globe, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), 886), halo = v.mesh(v.square, paint(FACING, 'varying vec2 at; void main() { float r = length(at) * 3.0, a = atan(at.y, at.x), ring = exp(-pow((r - 1.02) * 11.0, 2.0)) * 1.6 + 0.5 * exp(-max(0.0, r - 1.0) * 2.4) * step(0.98, r) * (0.6 + 0.7 * vn(vec3(cos(a) * 4.0, sin(a) * 4.0, t))), v = ring * light * open * smoothstep(3.0, 1.6, r), k = v * 0.4; vec3 c = mix(ca, cb, clamp(ring * 0.7, 0.0, 1.0)); OUT; }', { ca: s.ca, cb: s.cb }), 885);
    const rock = v.mesh(stone(v), stoneSkin(0, s.ca), 882), beam = column(v, s.ca, s.cb, 0), dust = v.motes('hole', { count: 120, size: 0.12, reach: 7, rate: 0.6, stretch: 0.03, a: C(0x9a8468), b: C(0xffd8a0) }), low = circle(v, s.ca, s.cb, { flat: true, arms: 6, seed: 9, runes: 40, spin: -0.2 }), fire = sun(v, s.ca, s.cb), tail = v.motes('trail', { count: 120, size: 0.6, reach: 9, rate: 1.4, stretch: 0.03, a: s.cb, b: s.ca });
    low.rotation.x = -Math.PI / 2; low.position.y = 0.08; tail.material.uniforms.back.value.set(0, 1, 0);
    g.add(low, beam, halo, bead, rock, fire, dust, tail);
    g.step = (dt, o) => {
      const k = span(o, 0.3, 0.3), R = o.ball, y = o.high * (1 - o.drop) + R * 0.4 * o.drop, down = o.drop > 0; v.tick(g, o.t, k);
      for (const m of [rock, dust, tail, fire]) m.position.y = y;
      bead.position.y = halo.position.y = o.high + R + 0.9; bead.scale.setScalar(0.42 * k); halo.scale.setScalar(1.3 * k); bead.visible = halo.visible = beam.visible = !down;
      rock.scale.setScalar(R * 0.92); rock.rotation.set(o.t * 0.35, o.t * 0.5, 0.2); set(rock, 'hot', 0.12 + 0.2 * R / 3.3 + 0.9 * o.burn); set(rock, 'open', 1);
      fire.visible = o.burn > 0.02; fire.scale.setScalar(R * 1.12); set(fire.ball, 'open', 0.55 * o.burn); set(fire.crown, 'open', o.burn);
      dust.visible = !down; dust.scale.setScalar(0.45 + R * 0.35); tail.visible = down; set(tail, 'open', o.burn); tail.scale.setScalar(0.5 + R * 0.4);
      beam.scale.set(0.35 + 0.35 * R, o.high, 0.35 + 0.35 * R); set(beam, 'open', k * 0.8); set(low, 'open', k * (down ? 1 : clamp01(o.t))); low.scale.setScalar(o.wide);
    };
    return g;
  },
  // a sun of one's own, and where it will come down (s.r; s.mark: place, s.wide)
  zenith(v, s) {
    const g = new THREE.Group(), ball = sun(v, s.ca, s.cb, 1), rays = v.motes('hole', { count: 110, size: 0.08, reach: 4.5, rate: 0.9, stretch: 0.04, a: s.ca, b: s.cb }), low = circle(v, s.ca, s.cb, { flat: true, arms: 12, seed: 4, runes: 60, spin: 0.2 }), inner = circle(v, s.ca, s.cb, { arms: 5, seed: 8, runes: 20, spin: -0.7 });
    for (const m of [low, inner]) { m.rotation.x = -Math.PI / 2; g.add(m); }
    g.add(ball, rays);
    g.step = (dt, o) => {
      const k = span(o, 0.2, 0.2); v.tick(g, o.t, k); ball.scale.setScalar(Math.max(0.01, o.r) * (1 + 0.02 * Math.sin(o.t * 21))); rays.visible = !o.thrown; rays.scale.setScalar(0.4 + o.r * 0.5);
      for (const [m, f] of [[low, 1], [inner, 0.45]]) { m.position.set(o.mark.x - o.x, o.mark.y - o.y + 0.1, o.mark.z - o.z); m.scale.setScalar(Math.max(0.01, o.wide * f)); }
    };
    return g;
  },
  // the sky gone red with a hole in it (s.sky, s.hole: 0-1; s.to: which way the hole lies)
  doom(v, s) {
    const g = new THREE.Group(), sky = vault(v, s.ca, s.cb), up = v.motes('rise', { count: 120, size: 0.11, reach: 13, high: 26, rate: 0.35, stretch: 0.02, a: C(0x6a4a3a), b: s.ca }), low = v.floorMark(paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 7.0, t * 0.3)), crack = smoothstep(0.05, 0.0, abs(n - 0.5)), k = smoothstep(1.0, 0.2, r) * open * 0.6, v = crack * smoothstep(1.0, 0.3, r) * open * light; vec3 c = mix(ca * 0.12, mix(ca, cb, crack), crack); OUT; }', { ca: s.ca, cb: s.cb }), 18);
    sky.scale.setScalar(74); g.add(sky, low, up);
    g.step = (dt, o) => { v.tick(g, o.t, 1); set(sky, 'open', o.sky); set(sky, 'wide', o.hole); sky.material.uniforms.hole.value.copy(o.to); sky.position.set(o.eye.x - o.x, o.eye.y - o.y, o.eye.z - o.z); set(up, 'open', o.pull); set(low, 'open', o.sky * o.pull * 0.8); sky.visible = o.sky > 0.004; };
    return g;
  },
  // a house of bone and horn behind its caster (s.high: m; s.dx, s.dz: the way they look), and the ground cut all round it as far as it
  // reaches (s.r). Nothing is closed: the land is seen through it all
  shrine(v, s) {
    const g = new THREE.Group(), house = new THREE.Group(), body = v.mesh(altar(v), paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float n = fbm(on * 9.0), grain = fbm(vec3(on.xz * 22.0, on.y * 5.0)), bone = smoothstep(0.35, 0.7, n), low = smoothstep(0.55, 0.0, on.y);
        vec3 c = mix(vec3(0.05, 0.022, 0.024), vec3(0.36, 0.30, 0.26), bone * (0.5 + 0.5 * grain)) * sun; c *= 0.55 + 0.45 * grain; c += ca * (0.07 * low + 0.3 * pow(edge, 4.0)) + ca * smoothstep(0.016, 0.0, abs(fbm(on * 10.0 + vec3(0.0, -t * 0.2, 0.0)) - 0.5)) * 0.5 * (0.6 + 0.4 * sin(t * 3.0)) * light; float k = open, v = open; OUT; }`, { ca: s.ca }, { depthWrite: true }), 0);
    const land = v.floorMark(paint(PLAIN, `varying vec2 at; float line(vec2 p, float i, float beat) { float w = h31(vec3(i, beat, 1.0)) * 6.283; vec2 m = (vec2(h31(vec3(i, beat, 2.0)), h31(vec3(i, beat, 3.0))) - 0.5) * 1.5, d = vec2(cos(w), sin(w)), q = p - m; float on = dot(q, d), off = abs(dot(q, vec2(-d.y, d.x))); return smoothstep(0.006, 0.0, off) * smoothstep(0.34, 0.1, abs(on)); }
        void main() { float r = length(at); if (r > 1.0) discard; float cut = 0.0; for (int i = 0; i < 7; i++) { float f = float(i), u = t * 2.1 + f * 0.37, beat = floor(u); cut += line(at, f, beat) * pow(1.0 - fract(u), 1.6); }
        float n = fbm(vec3(at * 13.0, t * 0.12)), wet = smoothstep(0.42, 0.7, n) * smoothstep(1.0, 0.5, r), rim = smoothstep(0.02, 0.0, abs(r - 0.985)), v = (cut * 1.5 + rim * 0.5 + 0.10 * wet) * open * light, k = (0.34 * wet + 0.5 * min(1.0, cut) + 0.2 * rim) * open; vec3 c = mix(ca * 0.28, cb, clamp(cut, 0.0, 1.0)); OUT; }`, { ca: s.ca, cb: s.cb }), s.r, 874), petals = v.motes('rise', { count: 90, size: 0.05, reach: 12, high: 7, rate: 0.16, stretch: 0.02, a: s.ca, b: C(0x500808) });
    body.castShadow = true; house.add(body); g.add(house, land, petals);
    const way = new THREE.Vector3(-(s.dx ?? 0), 0, -(s.dz ?? -1)).normalize();
    g.step = (dt, o) => {
      const k = span(o, 0.55, 0.6), up = smooth(clamp01((o.t - (o.let ?? 0)) / 0.7)), high = o.high || 6; v.tick(g, o.t, k); set(body, 'open', 1);
      house.visible = o.let !== undefined || o.form !== 'shrine' || o.t <= 0.1; house.scale.setScalar(high); house.position.copy(way).multiplyScalar(high * 1.35); house.position.y = -high * 1.02 * (1 - Math.min(up, k)) - 0.05; house.rotation.y = Math.atan2(-way.x, -way.z); land.scale.setScalar(o.r);
    };
    return g;
  },
  // two great eyes over a place, looking down on it (s.high; s.face: the way they are turned; s.beat: s since the last blow; s.wide)
  gaze(v, s) {
    const g = new THREE.Group(), eyes = new THREE.Group();
    const eye = side => { const m = v.mesh(v.square, paint(PLAIN, `varying vec2 at; void main() { vec2 p = at * vec2(1.0, 0.72); float lid = open * (0.44 * (1.0 - p.x * p.x) + 0.05 * p.x * side), low = open * 0.3 * (1.0 - p.x * p.x), d = max(p.y - lid, -p.y - low), inside = smoothstep(0.012, -0.012, d), r = length((p - vec2(0.0, -0.05 - 0.03 * hit)) * vec2(1.0, 0.92)), a = atan(p.y + 0.05, p.x), fib = fbm(vec3(cos(a) * 6.0, sin(a) * 6.0, r * 5.0 - t * 0.25)), iris = smoothstep(0.31, 0.295, r), slit = smoothstep(0.02, -0.02, abs(p.x) - (0.035 + 0.02 * hit) * (1.0 - pow(min(1.0, abs(p.y + 0.05) / 0.27), 2.0)));
        vec3 c = mix(vec3(0.09, 0.012, 0.03) + ca * 0.12, mix(cb * 0.4, cb, fib) * (0.7 + 0.9 * fib) * (1.2 - r * 1.8), iris); c += ca * smoothstep(0.03, 0.0, abs(r - 0.3)) * 1.2; c = mix(c, vec3(0.0), slit * iris); c += vec3(1.0) * smoothstep(0.05, 0.02, length(p - vec2(0.09, 0.08))) * 0.9;
        float glow = exp(-max(0.0, d) * 13.0) * smoothstep(1.0, 0.75, max(abs(at.x), abs(at.y))) * open, v = inside * (0.85 + 0.35 * light) + (1.0 - inside) * glow * (0.55 + 0.9 * hit) * light, k = max(inside * 0.98, glow * 0.5); c = mix(mix(ca, cb, glow * 0.35), c, inside); if (v + k < 0.004) discard; OUT; }`, { ca: s.ca, cb: s.cb, side, hit: 0 }), 886, THREE.DoubleSide); m.scale.set(2.5, 2.5, 1); m.position.x = side * 2.9; m.rotation.z = -side * 0.12; eyes.add(m); return m; };
    const pair = [eye(-1), eye(1)], press = column(v, s.ca, s.cb, 0), ring = wave(v, s, 1), low = circle(v, s.ca, s.cb, { flat: true, arms: 7, seed: 12, runes: 36, spin: 0.25 });
    low.rotation.x = -Math.PI / 2; low.position.y = 0.08; g.add(eyes, press, ring, low);
    g.step = (dt, o) => {
      const k = span(o, 0.4, 0.45), hit = Math.exp(-o.beat * 4); v.tick(g, o.t, k);
      eyes.position.y = o.high + 0.15 * Math.sin(o.t * 1.3) - 0.5 * hit; eyes.quaternion.setFromUnitVectors(Z, v1.copy(o.face).normalize()); v2.set(0, 1, 0).applyQuaternion(eyes.quaternion); eyes.scale.setScalar(o.k);
      for (const m of pair) { set(m, 'hit', hit); set(m, 'open', smooth(k * 1.1) * (1 - 0.9 * Math.exp(-((o.t % 3.7 - 3.5) ** 2) * 260))); }
      press.scale.set(o.wide, o.high, o.wide); set(press, 'open', k * (0.16 + 1.1 * hit)); ring.scale.setScalar(o.wide * 1.7); set(ring, 'go', clamp01(o.beat / 0.5)); low.scale.setScalar(o.wide); set(low, 'open', k);
    };
    return g;
  },
  // a spear of lightning (s.way: where it points; s.go: 0-1 how far it is made; s.set: it stands in the ground)
  spear(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), shaft = v.mesh(lance(v), forged(v, s.ca, s.cb), 886), bolts = [0, 1, 2, 3, 4].map(() => jag(v, s.ca)), glow = glowing(v, s.ca, s.cb, 1.6), about = v.motes('hole', { count: 80, size: 0.05, reach: 2.4, rate: 1.3, stretch: 0.04, a: s.ca, b: s.cb }), tail = v.motes('trail', { count: 90, size: 0.12, reach: 6, rate: 2.4, stretch: 0.03, a: s.cb, b: s.ca });
    const rings = Array.from({ length: s.n || 7 }, (_, i) => circle(v, s.ca, s.cb, { arms: 3 + i % 4, seed: i * 3, runes: 18 + 3 * i, spin: (i % 2 ? -1 : 1) * (0.9 + 0.3 * i) }));
    body.add(shaft, glow, ...bolts); rings.forEach(m => { m.rotation.x = -Math.PI / 2; body.add(m); }); g.add(body, about, tail);
    g.step = (dt, o) => {
      const k = span(o, 0.08, 0.3), big = 0.5 + 0.9 * o.go; v.tick(g, o.t, k);
      body.quaternion.setFromUnitVectors(v3.set(0, 1, 0), v1.copy(o.way).normalize()); shaft.scale.set(big, big * (0.25 + 0.75 * clamp01(o.go * 2)), big);
      bolts.forEach((m, i) => { const a = i * 1.257 + Math.floor(o.t * 9) * 0.7; m.position.set(Math.cos(a) * 0.05, -1.6 * big + i * 0.55 * big, Math.sin(a) * 0.05); m.material.uniforms.to.value.set(Math.cos(a) * 0.5 * big, (0.7 + 0.2 * i) * big, Math.sin(a) * 0.5 * big); set(m, 'wide', 0.035 * big); set(m, 'wild', 0.35); crackle(m, o.t, i, k * (0.4 + 0.6 * o.go)); });
      rings.forEach((m, i) => { const at = clamp01(o.go * rings.length - i); m.visible = at > 0 && !o.flies; set(m, 'open', at * k); m.position.y = -1.9 * big + i * 0.62 * big; m.scale.setScalar((0.3 + 0.13 * ((i * 5) % 7)) * big * (1.5 - 0.5 * at)); });
      glow.scale.setScalar(1.2 * big); about.visible = !o.flies; set(about, 'open', k * o.go); tail.visible = !!o.flies && !o.set; tail.material.uniforms.back.value.copy(v1).negate();
    };
    return g;
  },
  // circles hung in the air, and what they loose (s.list: [{ x, y, z, at }], s.darts: [{ p, v, seed }])
  stars(v, s) {
    const g = new THREE.Group(), rings = flock(v, 48, 0, s.ca, s.cb), darts = flock(v, 48, 1, s.ca, s.cb); g.add(rings, darts);
    g.step = (dt, o) => {
      v.tick(g, o.t, 1); let n = 0;
      for (const c of o.list) { const age = o.t - c.at, k = smooth(age / 0.18) * (c.out ? clamp01(1 - (o.t - c.out) / 0.22) : 1); if (k > 0.01) rings.put(n++, c.x - o.x, c.y - o.y, c.z - o.z, 0.27 * k * (c.out ? 1.4 : 1), 0, 0, 0, c.tone); }
      rings.done(n); n = 0;
      for (const d of o.darts) darts.put(n++, d.p.x - o.x, d.p.y - o.y, d.p.z - o.z, 0.055, d.v.x * 0.055, d.v.y * 0.055, d.v.z * 0.055, d.tone);
      darts.done(n);
    };
    return g;
  },
  // power drawn in about oneself, and circles on the way down (s.go; s.to: where; s.fall: on the way)
  nadir(v, s) {
    const g = new THREE.Group(), drawn = v.motes('hole', { count: 120, size: 0.06, reach: 5, rate: 1.1, stretch: 0.05, a: s.ca, b: s.cb }), low = circle(v, s.ca, s.cb, { flat: true, arms: 5, seed: 21, runes: 44, spin: 0.6 }), bolts = [0, 1, 2, 3, 4, 5].map(() => jag(v, s.cb)), rings = Array.from({ length: s.n || 5 }, (_, i) => circle(v, s.ca, s.cb, { arms: 4 + i % 3, seed: i * 4 + 2, runes: 26, spin: (i % 2 ? -1 : 1) * (0.8 + 0.3 * i) }));
    low.rotation.x = -Math.PI / 2; g.add(drawn, low, ...bolts, ...rings);
    g.step = (dt, o) => {
      const k = span(o, 0.15, 0.3); v.tick(g, o.t, k); set(drawn, 'open', k * (0.3 + 0.7 * o.go)); drawn.visible = !o.fall; drawn.position.set(o.eye.x - o.x, o.eye.y - o.y - 0.5, o.eye.z - o.z);
      low.position.set(o.to.x - o.x, o.to.y - o.y + 0.1, o.to.z - o.z); low.scale.setScalar(1 + 5 * o.go);
      // (over the ground about the feet)
      bolts.forEach((m, i) => { const a = i * 1.047 + Math.floor(o.t * 11) * 0.9, r = 1 + 2.6 * o.go; m.visible = !o.fall && o.go > 0.1; m.position.set(Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5); m.material.uniforms.to.value.set(Math.cos(a) * r, 0.1 + 0.5 * o.go, Math.sin(a) * r); set(m, 'wide', 0.05); set(m, 'wild', 0.4); crackle(m, o.t, i, k); });
      v1.set(o.eye.x, o.eye.y, o.eye.z); v2.set(o.to.x, o.to.y, o.to.z).sub(v1); const far = v2.length() || 1; v2.divideScalar(far);
      rings.forEach((m, i) => { const at = clamp01(o.go * rings.length - i); m.visible = at > 0 && far > 4; m.position.copy(v1).addScaledVector(v2, far * (0.3 + 0.62 * i / rings.length)).sub(v3.set(o.x, o.y, o.z)); m.quaternion.setFromUnitVectors(Z, v2); m.scale.setScalar(0.9 + 0.5 * i); set(m, 'open', at * k * 0.8); });
    };
    return g;
  },
  // light closed about oneself (s.parry: s since it turned something back)
  bubble(v, s) {
    const g = new THREE.Group(), skin = ward(v, s.ca, s.cb), low = circle(v, s.ca, s.cb, { flat: true, arms: 6, seed: 7, runes: 24, spin: 0.8 }), ring = wave(v, s, 2.4); low.rotation.x = -Math.PI / 2; low.position.y = -1.3; ring.position.y = -1.28; g.add(skin, low, ring);
    g.step = (dt, o) => { const k = span(o, 0.09, 0.2), hit = Math.exp(-(o.parry ?? 9) * 5); v.tick(g, o.t, k); set(skin, 'hit', hit); skin.scale.setScalar(o.k * (0.7 + 0.3 * k) * (1 + 0.06 * hit)); set(low, 'open', k); low.scale.setScalar(o.k * 1.05); set(ring, 'go', clamp01(o.t / 0.4)); };
    return g;
  },
  // posts of stone out of the ground (s.list: [{ x, z, y, t, k, a, lean }], s.high)
  rampart(v, s) {
    const g = new THREE.Group(), list = s.list.map(p => { const m = v.mesh(block(v), stoneSkin(0, s.ca), 882); m.rotation.set(p.lean, p.a, p.lean * 0.7); g.add(m); return m; });
    g.step = (dt, o) => {
      v.tick(g, o.t, 1);
      list.forEach((m, i) => { const p = o.list[i], age = o.t - p.t, up = clamp01(age / 0.22), over = up < 1 ? up * (1.2 - 0.2 * up) : 1 + 0.05 * Math.exp(-(age - 0.22) * 7) * Math.cos((age - 0.22) * 26), h = o.high * p.k * over * smooth((o.life - o.t) / 0.7) * (p.gone ? 0 : 1); m.visible = h > 0.03; m.position.set(p.x - o.x, p.y - o.y - 0.05, p.z - o.z); m.scale.set(1.02 * p.k, h, 1.02 * p.k); set(m, 'hot', Math.exp(-Math.max(0, age) * 2.6) * 0.9); });
    };
    return g;
  },
  // air and dust driven out over the ground (s.r: how far, m)
  shock(v, s) {
    const g = new THREE.Group(), wall = gust(v, C(0x6f6456).lerp(s.ca, 0.18), C(0xe2d6c2).lerp(s.cb, 0.25)), ring = wave(v, s, 1); g.add(wall, ring);
    g.step = (dt, o) => { const k = clamp01(o.t / o.life), e = blastProgress(k); v.tick(g, o.t, (1 - k) ** 1.3); wall.scale.set(0.4 + o.r * e, (o.tall || 2.2) * (1 - 0.4 * k), 0.4 + o.r * e); ring.scale.setScalar(o.r * 1.1); set(ring, 'go', e); set(ring, 'open', 1); };
    return g;
  },
  ...powerLooks({ circle, streak, flock, jag, crackle, gust, lance }),
  ...wonderLooks({ circle, streak, gust }),
  ...legendLooks({ circle, streak, jag, crackle, gust }),
  ...lawLooks({ circle, streak, gust }),
};
// one of each, made ready while nothing happens (the great spells' own forms that are used here are made there)
export const KINDS = Object.keys(CHEAT_LOOKS);

export class CheatView extends GreatView {
  look(s) { return (CHEAT_LOOKS[s.form] || LOOKS[s.form])(this, s); }
  drop(g, form) { g.traverse(o => { if (o.own) o.own.dispose(); }); super.drop(g, form && KINDS.includes(form) ? null : form); }
  // its look is another's from here on
  shed(s) { const g = this.shown.get(s); if (g) { this.shown.delete(s); this.drop(g); } }
  sample(form) {
    if (this.kept.has(form)) return this.kept.get(form);
    const at = new THREE.Vector3(0, 1, -2), s = { form, obj: null, t: 0.1, k: 1, r: 1, x: 0, y: 0, z: 0, life: 1, ca: C(0xffc890), cb: C(0xffffff), arms: 5, turn: 1, seed: 0.4, n: 2, high: 4, wide: 2, go: 0.5, ball: 1, drop: 0, burn: 0.5, dx: 0, dz: -1,
      day: 1, lines: [[new THREE.Vector3(), at]], from: new THREE.Vector3(), to: at, eye: at, way: at, face: at, mark: at, beat: 0, sky: 1, hole: 1, pull: 1, list: [{ x: 1, z: 0, y: 0, t: 0, at: 0, k: 1, a: 0, lean: 0, tone: 0 }], darts: [], kit: [], join: 0.8, dash: 1, let: 0, len: 9, power: 1, own: true, hold: true, stay: 3,
      path: [at.clone(), new THREE.Vector3(0, 1, -3)], spikes: [], ice: [], bound: [], ghosts: [], shells: [], stage: 1, stride: 1, tilt: 1, tall: 3, reach: 4, born: 1, v: new THREE.Vector3(0, 0, -5), end: at };
    let g = null;
    try { g = CHEAT_LOOKS[form](this, s); g.step(0, s); } catch { /* it asks for more than there is */ }
    this.kept.set(form, g);
    return g;
  }
}

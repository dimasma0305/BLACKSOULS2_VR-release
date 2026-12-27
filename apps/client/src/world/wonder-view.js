// How the eight wonders look (combat/wonder-magic.js says what they do): made of the same pieces as the rest of the cheat book, which
// cheat-view.js hands over (kit). Shaders and plain shapes only, no pictures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowing, shell, span, wave } from './great-view.js';
import { clamp01 } from './great-forms.js';
import { PLAIN, lying, paint } from './spell-paint.js';
import { smooth } from './cheat-forms.js';

const C = hex => new THREE.Color(hex), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const set = (m, k, v) => { m.material.uniforms[k].value = v; };
const plain = p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; };
const merged = (parts, kinds) => { const g = mergeGeometries(parts.map((p, i) => { const q = plain(p); q.setAttribute('kind', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(kinds?.[i] || 0), 1)); return q; })); g.computeVertexNormals(); return g; };
const rand = (i, k) => { const v = Math.sin(i * 12.9898 * k + k * 78.233) * 43758.5453; return v - Math.floor(v); };
// the way a face looks, whatever moved it (flat: as cut stone and ice are)
const FACET = 'normalize(cross(dFdx(here), dFdy(here)))';
// a line of places given in the world, evenly, into n of them about the look's own middle
const along = (list, out, mid) => { const n = out.length, last = list.length - 1; for (let i = 0; i < n; i++) { const w = i / (n - 1) * last, a = Math.floor(w), b = Math.min(last, a + 1); out[i].copy(list[a]).lerp(list[b], w - a).sub(mid); } };
const PATH = n => `uniform vec3 path[${n}]; vec3 spot(float w) { w = clamp(w, 0.0, 1.0) * ${(n - 1).toFixed(1)}; float i = floor(w), f = w - i; int a = int(i); vec3 p0 = path[max(a - 1, 0)], p1 = path[a], p2 = path[min(a + 1, ${n - 1})], p3 = path[min(a + 2, ${n - 1})]; return 0.5 * (2.0 * p1 + (p2 - p0) * f + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f * f + (3.0 * p1 - p0 - 3.0 * p2 + p3) * f * f * f); }`;
const paths = (m, n) => { m.uniforms.path = { value: Array.from({ length: n }, () => new THREE.Vector3()) }; return m; };

// ---- shapes ---------------------------------------------------------------------------------------------------
// a long pipe, its rings close together where it begins
const shaft = v => v.shape('shaft', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 30, true).translate(0, 0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) ** 2.4); return g; });
// a wave seen from its side: up its back, over, and down its hollow face (x: the way it runs)
const swell = v => v.shape('swell', () => {
  const line = new THREE.CatmullRomCurve3([[-2.3, -0.12], [-1.5, 0.16], [-0.85, 0.52], [-0.35, 0.88], [0.05, 1], [0.42, 0.92], [0.6, 0.72], [0.5, 0.62], [0.2, 0.68], [-0.02, 0.45], [0.02, 0.2], [0.3, -0.12]].map(([x, y]) => new THREE.Vector3(x, y, 0))), W = 84, N = 34, pts = line.getPoints(N), pos = [], at = [], index = [];
  for (let i = 0; i <= W; i++) for (let j = 0; j <= N; j++) { pos.push(pts[j].x, pts[j].y, i / W * 2 - 1); at.push(i / W * 2 - 1, j / N); }
  for (let i = 0; i < W; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(index); return g;
});
// an old tree 1 high: a trunk that twists, roots, boughs; and where its leaves are
const BOUGHS = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + 0.4, y = 0.42 + 0.052 * i, l = 0.34 - 0.017 * i; return { a, y, l, end: [Math.cos(a) * l, y + 0.1 + 0.12 * rand(i + 1, 1), Math.sin(a) * l] }; });
const tube = (pts, r0, r1, seg = 10, round = 7) => {
  const line = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(line, seg, 1, round, false), p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { line.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * i / seg; for (let j = 0; j <= round; j++) { const k = i * (round + 1) + j; v1.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v1.x, v1.y, v1.z); } }
  return g;
};
const tree = v => v.shape('oldtree', () => merged([
  tube([[0, -0.08, 0], [0.012, 0.14, 0.01], [-0.02, 0.34, 0.02], [0.02, 0.56, -0.02], [0, 0.78, 0.01], [0.01, 0.95, 0]], 0.082, 0.014, 20, 11),
  tube([[0.05, -0.06, 0], [-0.05, 0.1, 0.05], [-0.02, 0.26, -0.06], [0.055, 0.42, 0]], 0.04, 0.012, 14, 7),
  ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.047 + 0.3; return tube([[Math.cos(a) * 0.04, 0.13, Math.sin(a) * 0.04], [Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1], [Math.cos(a) * 0.19, 0.012, Math.sin(a) * 0.19], [Math.cos(a + 0.2) * 0.28, -0.04, Math.sin(a + 0.2) * 0.28]], 0.036, 0.008, 8, 6); }),
  ...BOUGHS.map(b => tube([[0, b.y - 0.03, 0], [Math.cos(b.a) * b.l * 0.45, b.y + 0.02, Math.sin(b.a) * b.l * 0.45], b.end], 0.024, 0.006, 8, 5))]));
const LEAVES = 150;
const crown = v => v.shape('crown', () => {
  const g = new THREE.InstancedBufferGeometry(), spot = new Float32Array(LEAVES * 4);
  for (let i = 0; i < LEAVES; i++) { const b = BOUGHS[i % 10] || { end: [0, 0.95, 0] }, r = 0.13 * Math.cbrt(rand(i + 1, 2)), a = 6.28 * rand(i + 1, 3), u = rand(i + 1, 4) * 2 - 1, f = Math.sqrt(1 - u * u); spot.set([b.end[0] + Math.cos(a) * f * r * 1.25, b.end[1] + 0.03 + u * r * 0.75, b.end[2] + Math.sin(a) * f * r * 1.25, 0.05 + 0.045 * rand(i + 1, 5)], i * 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4)); g.instanceCount = LEAVES; return g;
});
const coil = v => v.shape('coil', () => merged([0, 1].map(k => tube(Array.from({ length: 22 }, (_, i) => { const a = i * 0.72 + k * 3.14, h = i / 21; return [Math.cos(a) * (0.52 - 0.16 * h), h, Math.sin(a) * (0.52 - 0.16 * h)]; }), 0.075, 0.03, 60, 6))));
// a head with its mouth open, its nose along -Z. kind: 0 hide, 1 horn and tooth, 2 eye, 3 the throat
const head = v => v.shape('wyrmhead', () => {
  const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), parts = [], kinds = [], put = (k, g) => { parts.push(g); kinds.push(k); };
  put(0, at(new THREE.SphereGeometry(0.5, 14, 10).scale(0.95, 0.74, 1.15), 0, 0.12, 0.1)); put(0, at(new THREE.CylinderGeometry(0.2, 0.42, 1.25, 9).scale(1, 1, 0.62), 0, 0.16, -0.85, -Math.PI / 2)); put(0, at(new THREE.SphereGeometry(0.21, 10, 8).scale(1.05, 0.72, 0.9), 0, 0.2, -1.42));
  put(0, at(new THREE.CylinderGeometry(0.13, 0.34, 1.2, 8).scale(1, 1, 0.4), 0, -0.36, -0.68, -Math.PI / 2 - 0.36)); put(3, at(new THREE.SphereGeometry(0.27, 10, 8).scale(1, 0.7, 1.5), 0, -0.08, -0.35));
  for (const s of [-1, 1]) {
    put(1, tube([[s * 0.24, 0.38, 0.15], [s * 0.42, 0.72, 0.6], [s * 0.5, 0.82, 1.15], [s * 0.42, 1.08, 1.7]], 0.115, 0.012, 14, 7)); put(1, tube([[s * 0.4, 0.05, 0.3], [s * 0.72, 0.06, 0.7], [s * 0.84, 0.2, 1.15]], 0.09, 0.01, 8, 6));
    put(1, tube([[s * 0.12, 0.28, -1.45], [s * 0.45, 0.3, -1.3], [s * 0.75, 0.05, -0.7], [s * 0.95, 0.12, 0.05]], 0.022, 0.006, 12, 5));
    put(0, at(new THREE.SphereGeometry(0.16, 8, 6).scale(1.2, 0.5, 1.8), s * 0.27, 0.43, -0.2, 0.2)); put(2, at(new THREE.SphereGeometry(0.085, 8, 6).scale(0.8, 0.8, 1.5), s * 0.36, 0.3, -0.33));
    for (let i = 0; i < 5; i++) { put(1, at(new THREE.ConeGeometry(0.035, 0.17 - 0.014 * i, 5), s * (0.15 + 0.035 * i), -0.0, -1.38 + 0.2 * i, Math.PI)); put(1, at(new THREE.ConeGeometry(0.03, 0.13, 5), s * (0.1 + 0.035 * i), -0.44 + 0.055 * i, -1.16 + 0.17 * i)); }
  }
  return merged(parts, kinds);
});
// ice: a bundle of six-sided needles, and one great piece to stand in
const needle = (r, h, x = 0, z = 0, lean = 0, way = 0) => { const g = mergeGeometries([plain(new THREE.CylinderGeometry(r * 0.72, r, h * 0.72, 6).translate(0, h * 0.36, 0)), plain(new THREE.ConeGeometry(r * 0.72, h * 0.28, 6).translate(0, h * 0.86, 0))]); return g.rotateX(lean).rotateY(way).translate(x, 0, z); };
const needles = v => v.shape('needles', () => merged([needle(0.2, 1.5), needle(0.15, 1.05, 0.2, 0.08, 0.4, 1.2), needle(0.13, 0.85, -0.2, 0.1, 0.5, -1.4), needle(0.12, 0.7, 0.02, -0.2, 0.55, 3), needle(0.1, 0.6, -0.08, 0.24, 0.65, 0.2)]));
const casing = v => v.shape('casing', () => merged([needle(0.95, 1.25), needle(0.5, 0.95, 0.62, 0.2, 0.3, 1.4), needle(0.5, 0.8, -0.6, 0.28, 0.34, -1.3), needle(0.45, 0.72, 0.05, -0.66, 0.34, 3.1)]));
// a sword 1 long, standing on its guard
const sword = v => v.shape('greatsword', () => {
  const blade = new THREE.CylinderGeometry(0.0235, 0.027, 0.9, 4, 12).scale(1, 1, 0.3).translate(0, 0.45, 0), tip = new THREE.ConeGeometry(0.0235, 0.1, 4).scale(1, 1, 0.3).translate(0, 0.95, 0);
  return merged([blade, tip, tube([[-0.052, 0.016, 0], [-0.026, 0, 0], [0, -0.004, 0], [0.026, 0, 0], [0.052, 0.016, 0]], 0.0062, 0.0045, 14, 7), new THREE.CylinderGeometry(0.0065, 0.0075, 0.1, 8).translate(0, -0.055, 0), new THREE.OctahedronGeometry(0.015).translate(0, -0.113, 0), new THREE.OctahedronGeometry(0.02).scale(1, 1.5, 0.7)], [0, 0, 1, 1, 2, 2]);
});
const PETALS = 860;
const petal = v => v.shape('petal', () => {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, 2, 4), seed = new Float32Array(PETALS * 4);
  for (let i = 0; i < PETALS; i++) for (let k = 0; k < 4; k++) seed[i * 4 + k] = rand(i + 1, k + 1);
  g.setAttribute('position', p.attributes.position); g.setIndex(p.index); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = PETALS; return g;
});

// ---- skins ----------------------------------------------------------------------------------------------------
const pour = (v, a, b, hard, fast) => v.mesh(shaft(v), paint(`varying vec2 at; varying float rim, away; void main() { float far = position.y * len, r = wide * smoothstep(-0.6, 7.0, far) * (1.0 + 0.10 * sin(far * 1.7 - t * 34.0) + 0.12 * (vn(vec3(position.xz * 2.0, far * 0.6 - t * 14.0)) - 0.5)); vec4 mv = modelViewMatrix * vec4(position.x * r, far, position.z * r, 1.0); at = vec2(atan(position.z, position.x), far); away = length(mv.xyz); rim = abs(dot(normalize(normalMatrix * vec3(position.x, 0.0, position.z)), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float rim, away; void main() { float n = fbm(vec3(cos(at.x) * 2.2, sin(at.x) * 2.2, at.y * 0.5 - t * fast)), line = pow(vn(vec3(cos(at.x) * 7.0, sin(at.x) * 7.0, at.y * 0.22 - t * fast * 0.8)), 2.0), body = mix((0.25 * n + 0.95 * line) * smoothstep(0.0, 0.5, rim), 0.55 + 0.6 * pow(rim, 0.7), hard); float v = body * open * light * mix(1.0, 1.5, hard) * smoothstep(0.7, 2.6, away), k = min(1.0, body * open) * mix(0.35, 0.9, hard) * smoothstep(0.7, 2.6, away); vec3 c = mix(mix(ca, cb, line), vec3(1.0), hard * smoothstep(0.15, 0.7, rim)); OUT; }`, { ca: a, cb: b, len: 10, wide: 1, hard, fast }), 888, THREE.DoubleSide);
const water = (a, b) => paint(`attribute vec2 along; varying vec2 at; varying vec3 here; varying float up, away; void main() { at = along; float u = along.x, side = 1.0 - pow(abs(u), 3.0) * 0.85, roll = vn(vec3(u * wide * 0.55, t * 1.1, 2.0)), high = tall * side * (0.78 + 0.44 * roll); vec3 p = vec3(position.x * high * 0.62 - u * u * wide * 0.22 + 0.5 * roll, position.y * high, position.z * wide);
    float n = vn(vec3(p.z * 1.3, along.y * 9.0 - t * 3.0, t)) - 0.5; p.x += n * 0.32 * side; p.y += n * 0.2 * side * step(0.05, along.y); up = position.y; vec4 mv = modelViewMatrix * vec4(p, 1.0); here = (modelMatrix * vec4(p, 1.0)).xyz; away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying vec3 here; varying float up, away; void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; float z = at.x * wide, fine = vn(vec3(z * 6.0, at.y * 46.0 - t * 5.0, t * 1.4)), web = 1.0 - abs(2.0 * fbm(vec3(z * 1.7, at.y * 17.0 - t * 1.9, t * 0.5)) - 1.0);
    n = normalize(n + 0.5 * (fine - 0.5)); float fres = pow(1.0 - max(0.0, dot(n, eye)), 3.0), sun = max(0.0, dot(n, normalize(vec3(0.36, 0.86, 0.36)))), thin = smoothstep(0.35, 1.0, up), foam = smoothstep(0.80, 1.02, up + 0.34 * (fine - 0.5) + 0.2 * (web - 0.6)) + smoothstep(0.93, 1.0, web) * (0.35 + 0.4 * up) + smoothstep(0.10, 0.0, up) * (0.4 + 0.6 * fine);
    vec3 c = mix(ca * 0.30, ca * 0.9 + vec3(0.0, 0.10, 0.07), thin * (0.45 + 0.55 * sun)); c = mix(c, vec3(0.34, 0.52, 0.62), fres * 0.32); c += pow(sun, 30.0) * 0.22; c = mix(c, cb * (0.62 + 0.38 * sun), clamp(foam, 0.0, 1.0)); float ends = smoothstep(1.0, 0.86, abs(at.x)), k = open * ends * mix(0.9, 0.97, clamp(foam, 0.0, 1.0)) * smoothstep(0.5, 1.8, away), v = k; OUT; }`, { ca: a, cb: b, tall: 3, wide: 6 }, { depthWrite: true, side: THREE.DoubleSide });
const bark = () => paint(`varying vec3 on, here; varying vec3 nrm; void main() { on = position; vec3 p = position; float h = max(0.0, p.y); p.xz += sway * h * h * vec2(sin(t * 1.3 + seed), cos(t * 1.1 + seed)); vec4 w = modelMatrix * vec4(p, 1.0); here = w.xyz; nrm = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 on, here; varying vec3 nrm; void main() { float a = atan(on.z, on.x), groove = vn(vec3(a * 5.0 + on.y * 5.0, on.y * 26.0, seed)), fine = fbm(here * vec3(5.0, 2.2, 5.0)), moss = smoothstep(0.45, 0.75, fine + 0.35 * nrm.y), sun = 0.36 + 0.64 * max(0.0, dot(nrm, vec3(0.36, 0.86, 0.36)));
    vec3 c = mix(vec3(0.045, 0.028, 0.017), vec3(0.20, 0.135, 0.085), groove * 0.7 + fine * 0.4); c = mix(c, vec3(0.055, 0.12, 0.028), moss * 0.42) * (sun * 1.15); c = mix(c, vec3(0.012), char0) + vec3(1.0, 0.28, 0.04) * char0 * smoothstep(0.62, 0.75, fine) * 1.4; c += vec3(0.35, 0.75, 0.12) * fresh * smoothstep(0.55, 0.8, groove * fine * 1.9) * 0.4; float k = open, v = open; OUT; }`, { seed: 0, sway: 0.03, char0: 0, fresh: 0 }, { depthWrite: true });
const leaves = (a, b) => paint(`attribute vec4 spot; varying vec2 at; varying float tone, up; void main() { at = position.xy; tone = fract(spot.x * 37.0 + spot.z * 91.0); up = spot.y; vec3 p = spot.xyz; float h = max(0.0, p.y); p.xz += sway * h * h * vec2(sin(t * 1.3 + seed), cos(t * 1.1 + seed)); p.y += 0.004 * sin(t * 2.4 + tone * 40.0); vec4 mv = modelViewMatrix * vec4(p, 1.0); float a = tone * 6.28 + 0.12 * sin(t * 1.7 + tone * 20.0), ca1 = cos(a), sa = sin(a); mv.xy += mat2(ca1, sa, -sa, ca1) * position.xy * spot.w * out1 * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float tone, up; void main() { vec2 q = at * 2.6, id = floor(q); float d = 9.0, lit = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = id + vec2(float(i), float(j)), o = g + 0.5 + 0.7 * (vec2(h31(vec3(g, tone * 9.0 + 1.0)), h31(vec3(g, tone * 9.0 + 2.0))) - 0.5); if (length(o / 2.6) > 0.82) continue; float w = 6.28 * h31(vec3(g, tone * 9.0 + 3.0)); vec2 e = q - o; e = vec2(e.x * cos(w) + e.y * sin(w), -e.x * sin(w) + e.y * cos(w)); float l = length(e * vec2(1.0, 2.1)) - 0.62; if (l < d) { d = l; lit = h31(vec3(g, tone * 9.0 + 4.0)) - 0.35 * smoothstep(0.06, 0.0, abs(e.y)); } }
    if (d > 0.0) discard; vec3 c = mix(ca * 0.16, mix(ca, cb, 0.22) * 0.62, clamp(0.15 + 0.55 * lit + 0.35 * at.y * 0.5 + 0.5 * (up - 0.55), 0.0, 1.0)); c = mix(c, vec3(0.02, 0.012, 0.008), char0); float k = 1.0, v = 1.0; OUT; }`, { ca: a, cb: b, seed: 0, sway: 0.03, out1: 1, char0: 0 }, { depthWrite: true });
const hide = (a, b) => paint(`attribute float kind; varying vec3 on, here; varying float what; void main() { on = position; what = kind; vec4 w = modelMatrix * vec4(position, 1.0); here = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 on, here; varying float what; void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; float rim = pow(1.0 - max(0.0, dot(n, eye)), 2.0), sun = 0.35 + 0.65 * max(0.0, dot(n, vec3(0.36, 0.86, 0.36))), f = fbm(on * 4.0 + vec3(0.0, 0.0, t * 1.6)), crack = smoothstep(0.05, 0.0, abs(fbm(on * 5.0 + 3.0) - 0.5));
    vec3 c = vec3(0.030, 0.020, 0.045) * sun + ca * (rim * 0.75 + crack * (0.35 + 0.5 * f)); if (what > 0.5) c = mix(vec3(0.32, 0.25, 0.33), vec3(0.75, 0.66, 0.70), sun) * (0.35 + 0.65 * sun) + ca * rim * 0.4; if (what > 1.5) c = mix(cb, vec3(1.0), 0.45) * 1.6; if (what > 2.5) c = mix(ca, cb, f) * (1.0 + f) * 1.3; float k = open, v = open; OUT; }`, { ca: a, cb: b }, { depthWrite: true, side: THREE.DoubleSide });
const N = 26;
// its body along the way it came, thick behind the head and thin at the tail. flame: the fire about it
const body = (v, a, b, flame) => v.mesh(v.shape('serpent', () => new THREE.CylinderGeometry(1, 1, 1, 14, 120, true).translate(0, 0.5, 0)), paths(paint(`${PATH(N)} varying vec3 on; varying float rim, girth; varying vec3 here, nrm; void main() { float w = position.y, q = w * born; vec3 p = spot(q), n = spot(q + 0.012) - spot(q - 0.012); n = length(n) > 1e-4 ? normalize(n) : vec3(0.0, 0.0, 1.0); vec3 s = cross(n, vec3(0.0, 1.0, 0.0)); s = length(s) > 1e-3 ? normalize(s) : vec3(1.0, 0.0, 0.0); vec3 u = cross(s, n); float bend = smoothstep(0.02, 0.35, w); p += s * sin(w * 15.0 - t * 5.0) * 0.75 * bend + u * cos(w * 11.0 - t * 4.0) * 0.4 * bend;
    float a = atan(position.z, position.x), fin = pow(max(0.0, sin(a)), 14.0) * (0.35 + 0.65 * abs(fract(w * 46.0) - 0.5) * 2.0), r = 0.66 * smoothstep(-0.05, 0.07, w) * pow(1.0 - w, 0.62) * (0.82 + 0.35 * smoothstep(0.0, 0.25, w) * smoothstep(0.7, 0.3, w)); float grow = flame > 0.5 ? 1.45 + 1.1 * vn(vec3(cos(a) * 1.8, sin(a) * 1.8 - t * 2.2, w * 17.0 - t * 5.0)) : 1.0 + 1.1 * fin; girth = w; vec3 out1 = s * cos(a) + u * sin(a); p += out1 * (r * grow + flame * 0.04); on = vec3(cos(a), w, sin(a)); nrm = out1; vec4 mv = modelViewMatrix * vec4(p, 1.0); here = (modelMatrix * vec4(p, 1.0)).xyz; rim = abs(dot(normalize(normalMatrix * out1), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
  flame ? `varying vec3 on; varying float rim, girth; varying vec3 here, nrm; void main() { float n = fbm(vec3(on.x * 1.9, on.z * 1.9 - t * 1.8, girth * 22.0 - t * 5.0)), n2 = fbm(vec3(on.x * 4.0, on.z * 4.0, girth * 50.0 - t * 9.0)), f = smoothstep(0.52, 0.84, n * 0.75 + n2 * 0.35) * smoothstep(0.0, 0.5, rim) * smoothstep(1.0, 0.75, girth), hot = smoothstep(0.52, 0.8, n2); float v = f * open * light * 0.9, k = f * open * 0.85; vec3 c = mix(vec3(0.02, 0.0, 0.05), mix(ca * 0.8, cb, hot * hot), smoothstep(0.2, 0.75, hot + 0.25 * f)); OUT; }`
    : `varying vec3 on; varying float rim, girth; varying vec3 here, nrm; void main() { vec2 q = vec2(atan(on.z, on.x) * 3.82, girth * 95.0); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - 0.5; float scale = smoothstep(0.62, 0.30, length(f * vec2(1.0, 0.95) + vec2(0.0, 0.16))), belly = smoothstep(-0.55, -0.85, on.z), sun = 0.35 + 0.65 * max(0.0, dot(nrm, vec3(0.36, 0.86, 0.36))), hot = smoothstep(0.55, 0.8, fbm(vec3(on.xz * 1.6, girth * 20.0 - t * 2.6)));
      vec3 c = mix(vec3(0.012, 0.008, 0.02), vec3(0.085, 0.055, 0.13), scale) * sun * 1.3; c = mix(c, vec3(0.20, 0.13, 0.19) * sun, belly * 0.8); c += ca * ((1.0 - scale) * hot * 0.9 + pow(1.0 - rim, 3.0) * 0.45) + cb * (1.0 - scale) * hot * hot * 0.4; float k = open, v = open; OUT; }`, { ca: a, cb: b, born: 1, flame }, { depthWrite: !flame }), N), flame ? 886 : 882, THREE.DoubleSide);
const ice = (a, b) => paint(`varying vec3 on, here; void main() { on = position; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); here = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 on, here; void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; float rim = pow(1.0 - max(0.0, dot(n, eye)), 2.2), sun = max(0.0, dot(n, normalize(vec3(0.36, 0.86, 0.36)))), f = fbm(here * 2.6), line = smoothstep(0.035, 0.0, abs(vn(here * vec3(5.0, 1.6, 5.0)) - 0.5)); vec3 c = mix(ca * 0.30, mix(ca, cb, 0.55), 0.25 + 0.6 * sun + 0.25 * f); c = mix(c, cb, clamp(rim * 0.85 + line * 0.35 + smoothstep(0.86, 1.0, sun) * 0.6, 0.0, 1.0)); float k = open * mix(0.66, 0.96, clamp(rim + 0.35 * f, 0.0, 1.0)), v = k; OUT; }`, { ca: a, cb: b }, { depthWrite: true, side: THREE.DoubleSide });
const forged = (a, b) => paint(`attribute float kind; varying vec3 on, here; varying float what; void main() { on = position; what = kind; vec4 w = modelMatrix * vec4(position, 1.0); here = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  `varying vec3 on, here; varying float what; void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; float near = smoothstep(1.6, 3.6, distance(cameraPosition, here)), rim = pow(1.0 - max(0.0, dot(n, eye)), 2.0), sun = 0.4 + 0.6 * max(0.0, dot(n, vec3(0.36, 0.86, 0.36))), run = fbm(vec3(on.x * 60.0, on.y * 26.0 - t * 2.2, 1.0)), cell = floor(on.y * 46.0), sign1 = step(abs(on.x), 0.0062) * step(0.06, on.y) * step(on.y, 0.80) * step(0.28, fract(on.y * 46.0)) * step(0.35, h31(vec3(cell, floor(on.x * 480.0), 3.0))) * step(what, 0.5);
    float ridge = smoothstep(0.0035, 0.0, abs(on.x)), keen = smoothstep(0.017, 0.0235, abs(on.x)); vec3 c = mix(vec3(0.10, 0.105, 0.13), vec3(0.50, 0.51, 0.56), sun * sun) + ca * (0.10 * run + 0.28 * rim) + mix(ca, cb, 0.5) * keen * (0.35 + 0.3 * run) + vec3(0.12) * ridge; c = mix(c, mix(ca, vec3(1.0, 0.95, 0.8), 0.4) * (1.3 + 0.6 * sin(t * 5.0 - on.y * 30.0)), sign1); if (what > 0.5) c = mix(vec3(0.30, 0.17, 0.05), vec3(1.0, 0.74, 0.30), sun * sun) + ca * rim * 0.5; if (what > 1.5) c = mix(ca, vec3(1.0), 0.45) * 1.4; float k = open * near * smoothstep(grown1 + 0.004, grown1 - 0.02, on.y), v = k; if (k < 0.02) discard; OUT; }`, { ca: a, cb: b, grown1: 1 }, { depthWrite: true, side: THREE.DoubleSide });
const NP = 14;
const storm = (a, b) => paths(paint(`${PATH(NP)} attribute vec4 seed; varying vec2 at; varying float tone, face; varying vec3 here; void main() { float s1 = seed.x, s2 = seed.y, s3 = seed.z, s4 = seed.w, trail = step(0.62, s4), lag = trail * pow((s4 - 0.62) / 0.38, 1.3), a = s1 * 6.2832 + t * (3.0 + 5.0 * s2) * (1.0 - 0.6 * trail), b1 = s3 * 6.2832 + t * (1.2 + 2.0 * s1), r = wide * mix(pow(s2, 0.42), 0.16 + 0.42 * s2, trail) * (1.0 + burst * (2.0 + 5.0 * s3));
    vec3 p = spot(lag) + vec3(cos(a) * cos(b1 * 0.5), 0.75 * sin(b1), sin(a) * cos(b1 * 0.5)) * r; p.y -= burst * burst * 2.2 * s2; float spin = t * (5.0 + 9.0 * s3) + s1 * 40.0, c1 = cos(spin), s5 = sin(spin), c2 = cos(a), s6 = sin(a); vec3 q = vec3(position.x, position.y, 0.32 * (position.x * position.x * 4.0 - 0.4) - 0.25 * position.y * position.y) * (0.085 + 0.075 * s2) * (1.0 + trail * 0.2) * (1.0 - burst * 0.6);
    q = vec3(q.x, q.y * c1 - q.z * s5, q.y * s5 + q.z * c1); q = vec3(q.x * c2 - q.z * s6, q.y, q.x * s6 + q.z * c2); at = position.xy * 2.0; tone = s3; vec4 w = modelMatrix * vec4(p + q, 1.0); here = w.xyz; face = length((viewMatrix * w).xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
`varying vec2 at; varying float tone, face; varying vec3 here; void main() { float e = 0.50 + 0.46 * at.y - 0.24 * at.y * at.y - 0.10, notch = smoothstep(0.16, 0.0, abs(at.x)) * 0.17; if (abs(at.x) > e || at.y > 0.98 - notch || face < 0.45) discard; vec3 n = ${FACET}; float sun = 0.55 + 0.45 * abs(dot(n, normalize(vec3(0.36, 0.86, 0.36)))); vec3 c = mix(ca, cb, 0.22 + 0.45 * tone + 0.25 * at.y) * sun; c = mix(c, vec3(1.0), smoothstep(0.80, 1.0, sun) * 0.45 + step(e - 0.10, abs(at.x)) * 0.35); float k = open, v = open; OUT; }`, { ca: a, cb: b, wide: 2, burst: 0 }, { depthWrite: true, side: THREE.DoubleSide }), NP);

// kit: { circle, streak, gust } of cheat-view.js
export const wonderLooks = ({ circle, streak, gust }) => ({
  // light drawn to a circle in the air, and poured out of it (s.from, s.way, s.len, s.r, s.go; s.let once it goes; s.end)
  lastlight(v, s) {
    const g = new THREE.Group(), core = pour(v, s.ca, s.cb, 1, 9), skin = pour(v, s.ca, s.cb, 0, 6), out = pour(v, C(0x2048ff), s.ca, 0, 4), ball = glowing(v, s.ca, s.cb, 1, 889), rings = [0, 1, 2].map(i => circle(v, s.ca, s.cb, { arms: 6 + i, seed: 60 + i, runes: 24 + 10 * i, spin: i % 2 ? -1.1 : 0.8, order: 890 }));
    const inward = v.motes('hole', { count: 110, size: 0.03, reach: 1.9, rate: 1.5, stretch: 0.06, a: s.ca, b: s.cb }), hit = glowing(v, s.ca, s.cb, 1, 887), burst = v.motes('blast', { count: 120, size: 0.09, reach: 2.6, high: 2, rate: 1.9, stretch: 0.05, a: s.cb, b: C(0xff9040) }), ring = wave(v, s, 1);
    g.add(out, skin, core, ball, inward, hit, burst, ring, ...rings);
    g.step = (dt, o) => {
      const k = span(o, 0.12, 0.3), goes = o.let !== undefined, a = goes ? o.t - o.let : 0, fat = goes ? clamp01(a / 0.08) * k * (1 + 0.5 * Math.exp(-a * 9)) : 0; v.tick(g, o.t, k); q1.setFromUnitVectors(UP, v1.copy(o.way).normalize());
      [[core, 0.5], [skin, 0.95], [out, 1.5]].forEach(([m, w]) => { m.visible = goes; m.quaternion.copy(q1); set(m, 'len', Math.max(0.1, o.len || 0.1)); set(m, 'wide', Math.max(0.001, o.r * w * fat)); });
      rings.forEach((m, i) => { m.quaternion.setFromUnitVectors(Z, v1); m.position.copy(v1).multiplyScalar(0.7 + 0.9 * i); const on = clamp01(o.go * 3 - i * 0.75); m.scale.setScalar((0.26 + 0.24 * i) * (0.6 + 0.4 * on) * (goes ? 1 + 0.35 * o.go : 1)); set(m, 'open', on * k); m.visible = on > 0; });
      ball.position.copy(v1).multiplyScalar(0.7); ball.scale.setScalar(goes ? 0.3 + 0.35 * o.r : 0.12 + 0.4 * o.go); inward.visible = !goes; inward.position.copy(ball.position); inward.scale.setScalar(0.35 + 0.6 * o.go);
      const at = goes && o.end; hit.visible = !!at; burst.visible = ring.visible = !!at && !!o.what && o.what !== 'out'; if (at) { hit.position.copy(at).sub(g.position); hit.scale.setScalar(o.r * fat / (1 + 0.5 * Math.exp(-a * 9)) * (4.2 + 0.7 * Math.sin(o.t * 50))); burst.position.copy(hit.position); burst.scale.setScalar(0.5 + o.r); ring.position.copy(hit.position); ring.scale.setScalar(2.4 + 3 * o.r); set(ring, 'go', (o.t * 2.6) % 1); }
    };
    return g;
  },
  // the sea on its feet (s.wide: half its width, s.tall, s.dx, s.dz)
  surge(v, s) {
    const g = new THREE.Group(), sea = v.mesh(swell(v), water(s.ca, s.cb), 881), spray = v.motes('blast', { count: 120, size: 0.13, reach: 2, high: 1.1, rate: 1.4, stretch: 0.03, a: s.cb, b: C(0x9fd0dc) }), drops = v.motes('blast', { count: 120, size: 0.05, reach: 3, high: 1.7, rate: 1.1, stretch: 0.05, a: s.cb, b: s.cb }), froth = v.motes('blast', { count: 100, size: 0.3, reach: 2.2, high: 0.35, rate: 1.2, stretch: 0.02, a: C(0x7fa8b2), b: C(0xbfd8de) });
    g.add(sea, froth, spray, drops);
    g.step = (dt, o) => { const k = span(o, 0.2, 0.5), H = Math.max(0.05, o.tall), W = o.wide; g.rotation.y = -Math.atan2(o.dz, o.dx); v.tick(g, o.t, k); set(sea, 'open', 1); set(sea, 'tall', H); set(sea, 'wide', W); sea.visible = H > 0.12; spray.position.set(0.3 * H, H * 0.86, 0); spray.scale.set(0.5, 0.7, W * 0.42); drops.position.set(0.4 * H, H * 0.8, 0); drops.scale.set(0.8, 1, W * 0.3); froth.position.set(0.6, 0.15, 0); froth.scale.set(0.8, 1, W * 0.4); const go = o.go * k; set(spray, 'open', go); set(drops, 'open', go); set(froth, 'open', 0.6 * go); };
    return g;
  },
  // where a forest will stand (s.r), the forest (s.list: { x, y, z, t, high, a, lean, burnt }) and those it holds (s.bound)
  grove(v, s) {
    const g = new THREE.Group(), mark = circle(v, s.ca, s.cb, { flat: true, arms: 7, seed: 71, runes: 40, spin: 0.25 }), up = v.motes('rise', { count: 110, size: 0.05, reach: 1, high: 3, rate: 0.6, stretch: 0.02, a: s.ca, b: s.cb }), fall = v.motes('fall', { count: 110, size: 0.07, reach: 1.2, high: 7, rate: 0.16, stretch: 0.01, a: s.ca, b: s.cb }), trees = [], arms = [];
    mark.rotation.x = -Math.PI / 2; mark.position.y = 0.09; g.add(mark, up, fall);
    const plant = i => { const o = new THREE.Group(), wood = v.mesh(tree(v), bark(), 0), leaf = v.mesh(crown(v), leaves(s.ca, s.cb), 0); wood.castShadow = true; o.add(wood, leaf); o.wood = wood; o.leaf = leaf; for (const m of [wood, leaf]) set(m, 'seed', i * 1.7); g.add(o); return o; };
    const hold = () => { const m = v.mesh(coil(v), bark(), 0); set(m, 'sway', 0); g.add(m); return m; };
    // (one of each at once, for their shaders)
    if (s.t <= 0.1 && !s.held) { trees.push(plant(0)); arms.push(hold()); }
    g.step = (dt, o) => {
      const goes = o.let !== undefined, a = goes ? o.t - o.let : 0, k = span(o, 0.15, 0.6), left = goes ? smooth((o.life - o.t) / 1.6) : 1; v.tick(g, o.t, k);
      mark.scale.setScalar(Math.max(0.1, o.r)); set(mark, 'open', k * (goes ? clamp01(1 - a / 1.2) : clamp01(o.t * 1.6))); up.scale.set(o.r, 1, o.r); set(up, 'open', k * clamp01(goes ? 1.6 - a * 0.5 : 0.7)); fall.scale.set(o.r, 1, o.r); set(fall, 'open', goes ? clamp01(a - 0.6) * left * 0.9 : 0);
      if (goes) o.list.forEach((q, i) => {
        const m = trees[i] ||= plant(i), e = (a - q.t) / 0.55, rise = e <= 0 ? 0 : 1 - (1 - clamp01(e)) ** 3 * Math.cos(clamp01(e) * 5), gone = q.burnt === undefined ? 0 : clamp01((a - q.burnt) / 3.4), h = q.high; m.visible = e > 0 && gone < 1;
        m.position.set(q.x - g.position.x, q.y - g.position.y - h * 1.1 * (1 - rise * left) - h * smooth((gone - 0.6) / 0.4), q.z - g.position.z); m.rotation.set(q.lean * 0.6 * rise, q.a, q.lean); m.scale.set(h * 1.12, h, h * 1.12);
        for (const w of [m.wood, m.leaf]) { set(w, 'char0', clamp01(gone * 2.2)); set(w, 'sway', 0.035 + 0.1 * Math.exp(-Math.max(0, e) * 1.1)); set(w, 'open', 1); } set(m.wood, 'fresh', Math.exp(-Math.max(0, a - q.t) * 0.9)); set(m.leaf, 'out1', smooth((e - 0.35) / 1.6) * left * (1 - smooth(gone * 1.8)));
      });
      if (goes) o.bound.forEach((q, i) => { const m = arms[i] ||= hold(), e = a - q.t, rise = 1 - (1 - clamp01(e / 0.4)) ** 3, off = q.free === undefined ? 1 : clamp01(1 - (a - q.free) / 0.5); m.visible = off > 0; m.position.set(q.x - g.position.x, (q.e?.lift || 0) * 0.7 - 0.1, q.z - g.position.z); m.scale.set(1.1 + 0.2 * q.h, (q.h * 0.8 + 0.5) * rise * off, 1.1 + 0.2 * q.h); set(m, 'fresh', 0.5); set(m, 'open', 1); });
    };
    return g;
  },
  // a dragon (s.path: where its head has been, the last first; s.v; s.born: 0-1; s.gone1: when it burst)
  wyrm(v, s) {
    const g = new THREE.Group(), skin = body(v, s.ca, s.cb, 0), fire = body(v, s.ca, s.cb, 1), face = v.mesh(head(v), hide(s.ca, s.cb), 883), mane = v.motes('trail', { count: 120, size: 0.24, reach: 4.4, rate: 1.7, stretch: 0.03, a: s.ca, b: C(0x14041f) }), sparks = v.motes('trail', { count: 90, size: 0.05, reach: 6, rate: 1.3, stretch: 0.05, a: s.cb, b: s.ca }), glow = glowing(v, s.ca, s.cb, 2.4);
    g.add(skin, fire, face, mane, sparks, glow); const way = new THREE.Vector3(0, 0, -1);
    g.step = (dt, o) => {
      const k = span(o, 0.2, 0.6); v.tick(g, o.t, k); for (const m of [skin, fire]) { along(o.path, m.material.uniforms.path.value, g.position); set(m, 'born', Math.max(0.02, o.born * (o.gone1 === undefined ? 1 : Math.max(0, 1 - (o.t - o.gone1) / 0.45)))); } set(skin, 'open', 1); set(fire, 'open', k);
      way.lerp(v1.copy(o.v).normalize(), Math.min(1, 0.02 + dt * 12)).normalize(); face.visible = o.gone1 === undefined; set(face, 'open', 1); face.up.set(0, 1, 0); m4.lookAt(v2.set(0, 0, 0), way, UP); face.quaternion.setFromRotationMatrix(m4); face.scale.setScalar(1.12 * smooth(o.t / 0.4)); face.position.copy(way).multiplyScalar(0.25);
      for (const m of [mane, sparks]) { m.material.uniforms.back.value.copy(way).negate(); m.visible = face.visible; } glow.visible = face.visible; set(glow, 'open', 0.45 * k);
    };
    return g;
  },
  // the cold: how far it has come (s.reach), what stands up in it (s.spikes, s.ice), and the snap (s.let)
  zero(v, s) {
    const g = new THREE.Group(), MOST = 96, some = (shape, n) => { const m = new THREE.InstancedMesh(shape, ice(s.ca, s.cb), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 882; m.count = 0; return m; }, spikes = some(needles(v), MOST), cases = some(casing(v), 24), sign = circle(v, s.ca, s.cb, { flat: true, arms: 6, seed: 82, runes: 60, spin: 0.12 }), mist = v.motes('rise', { count: 120, size: 0.42, reach: 1, high: 0.7, rate: 0.28, stretch: 0.01, a: C(0x3f6f8c), b: C(0xa8d4e8) }), snow = v.motes('fall', { count: 120, size: 0.035, reach: 1, high: 3.4, rate: 0.3, stretch: 0.02, a: s.cb, b: s.cb }), dome = shell(v, s.ca, s.cb), rim = gust(v, C(0x6fa8c4), s.cb);
    sign.rotation.x = -Math.PI / 2; sign.position.y = 0.08; g.add(spikes, cases, sign, mist, snow, dome, rim);
    g.step = (dt, o) => {
      const k = span(o, 0.2, 0.5), snap = o.let !== undefined, a = snap ? o.t - o.let : 0, r = Math.max(0.2, o.reach); v.tick(g, o.t, k); sign.scale.setScalar(r * 1.02); set(sign, 'open', k * (snap ? clamp01(1 - a / 0.3) : 1)); mist.scale.set(r, 1, r); snow.scale.set(r, 1, r); set(mist, 'open', 0.42 * k);
      const put = (m, list, most, fn) => { let n = 0; for (const q of list) { if (q.gone || n >= most) continue; const e = 1 - (1 - clamp01((o.t - q.at) / 0.28)) ** 3; m.setMatrixAt(n++, m4.compose(v1.set(q.x - g.position.x, q.y - g.position.y - 0.05, q.z - g.position.z), q1.setFromAxisAngle(UP, q.a ?? 1.1), fn(q, Math.max(0.001, e)))); } m.count = n; m.visible = n > 0 || o.t <= 0.11 && !o.held; m.instanceMatrix.needsUpdate = true; set(m, 'open', 1); };
      put(spikes, o.spikes, MOST, (q, e) => one.set(q.k, q.k * e, q.k)); put(cases, o.ice, 24, (q, e) => one.set(q.r * 1.5 * (0.5 + 0.5 * e), q.h * 1.02 * e, q.r * 1.5 * (0.5 + 0.5 * e)));
      const e = 1 - (1 - clamp01(a / 0.5)) ** 2.2; dome.visible = snap && a < 0.55; dome.scale.setScalar(Math.max(0.1, r * 1.1 * e)); set(dome, 'open', (1 - e) * 1.2); rim.scale.set(r * (snap ? 1 + 0.2 * e : 1), snap ? 1.2 + 1.8 * e : 0.55, r * (snap ? 1 + 0.2 * e : 1)); set(rim, 'open', k * (snap ? 1 - e : 0.65));
    };
    return g;
  },
  // a sword of s.len m, leaning at s.tilt over the ground ahead (s.dx, s.dz). s.fell: when it came down
  heaven(v, s) {
    const g = new THREE.Group(), arm = new THREE.Group(), steel = v.mesh(sword(v), forged(s.ca, s.cb), 884), halo = v.mesh(v.shape('leaf', () => new THREE.PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0)), paint(`varying vec2 at; varying float away; void main() { at = vec2(position.x * 2.0, position.y); vec4 mv = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); away = length(mv.xyz); vec4 up = modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0); vec2 w = normalize(up.xy + 1e-5); mv.xy += vec2(w.y, -w.x) * position.x * wide; gl_Position = projectionMatrix * mv; }`, `varying vec2 at; varying float away; void main() { float d = abs(at.x), n = fbm(vec3(at.x * 3.0, at.y * 9.0 - t * 3.0, 0.0)), v = smoothstep(4.0, 16.0, away) * (exp(-d * 5.0) * 0.35 + 0.35 * n * exp(-d * 2.4)) * smoothstep(1.0, 0.6, d) * smoothstep(1.0, 0.94, at.y) * smoothstep(0.0, 0.05, at.y) * open * light, k = v * 0.35; vec3 c = mix(ca, cb, exp(-d * 6.0)); OUT; }`, { ca: s.ca, cb: s.cb, wide: 4 }), 883, THREE.DoubleSide);
    // the light it leaves in the air it came through
    const fan = v.mesh(v.shape('fan', () => new THREE.PlaneGeometry(1, 1, 30, 1).translate(0.5, 0.5, 0)), paint(`varying vec2 at; void main() { at = position.xy; float a = mix(from1, to1, position.x), r = len * (0.12 + 0.88 * position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, sin(a) * r, 0.0, 1.0); }`, `varying vec2 at; void main() { float n = fbm(vec3(at.y * 16.0, at.x * 2.0, seed)), v = pow(at.x, 1.6) * (0.25 + 1.0 * smoothstep(0.35, 0.8, n)) * smoothstep(0.0, 0.25, at.y) * smoothstep(1.0, 0.97, at.y) * open * light, k = v * 0.45; vec3 c = mix(ca, cb, n * at.x + 0.3 * at.y); OUT; }`, { ca: s.ca, cb: s.cb, from1: 1.7, to1: 0, len: 10, seed: 3 }), 886, THREE.DoubleSide);
    const ring = circle(v, s.ca, s.cb, { arms: 8, seed: 91, runes: 36, spin: 0.5 }), up = v.motes('rise', { count: 100, size: 0.05, reach: 2.4, high: 6, rate: 0.7, stretch: 0.06, a: s.ca, b: s.cb }), line = streak(v, s.ca, s.cb, 887);
    ring.rotation.x = -Math.PI / 2; arm.add(steel, halo); g.add(arm, fan, ring, up, line);
    g.step = (dt, o) => {
      const k = span(o, 0.15, 0.7), L = Math.max(0.5, o.len), goes = o.let !== undefined, since = o.fell ? o.t - o.fell : 0; g.rotation.y = -Math.atan2(o.dz, o.dx); v.tick(g, o.t, k); arm.rotation.z = o.tilt - Math.PI / 2; steel.scale.set(L * 0.95, L - 4, L * 0.95); steel.position.y = 4; arm.position.x = 9 * smooth((o.tilt - 0.35) / 1.1); steel.rotation.y = 0; halo.scale.set(1, L, 1); set(halo, 'wide', L * 0.1); set(halo, 'open', k * (o.fell ? Math.exp(-since * 1.5) : 0.45 + 0.55 * (o.go ?? 1))); set(steel, 'open', k);
      ring.position.y = -1; ring.scale.setScalar(1.2 + 1.8 * (o.go ?? 1)); set(ring, 'open', k * (goes ? clamp01(1 - (o.t - o.let) / 0.5) : 1)); set(up, 'open', k * (goes ? 0.3 : 0.9)); up.position.y = -1;
      fan.visible = goes && o.t - o.let > 0.2 && since < 0.5; set(fan, 'from1', 1.72); set(fan, 'to1', o.tilt); set(fan, 'len', L); set(fan, 'open', clamp01(1 - since / 0.5) * 0.9);
      line.visible = !!o.fell && since < 1; const u = line.material.uniforms; u.from.value.set(0, -0.7, 0); u.to.value.set(L * 1.05, Math.sin(o.tilt) * L - 0.6, 0); u.wide.value = 0.9; u.go.value = clamp01(since / 0.1); u.gone.value = clamp01((since - 0.15) / 0.8);
    };
    return g;
  },
  // petals about a place and on the way there (s.path, s.r); s.let: they fly apart
  petals(v, s) {
    const g = new THREE.Group(), all = v.mesh(petal(v), storm(s.ca, s.cb), 884), air = v.motes('coil', { count: 70, size: 0.03, reach: 1.5, high: 1, rate: 0.8, stretch: 0.09, a: s.ca, b: s.cb }), glow = glowing(v, s.ca, s.cb, 1); g.add(all, air, glow);
    g.step = (dt, o) => { const k = span(o, 0.15, 0.4), gone = o.let === undefined ? 0 : clamp01((o.t - o.let) / 1.1), r = o.r * smooth(o.t / 0.5); v.tick(g, o.t, k); along(o.path, all.material.uniforms.path.value, g.position); all.material.uniforms.path.value[0].set(0, 0, 0); set(all, 'open', 1); set(all, 'wide', Math.max(0.05, r)); set(all, 'burst', gone < 1 ? 1 - (1 - gone) ** 2 : 1); all.visible = gone < 1; glow.scale.setScalar(r * 2.1); set(glow, 'open', 0.22 * (1 - gone)); air.position.y = -0.8 * r; air.scale.setScalar(Math.max(0.05, r * 0.7)); set(air, 'open', 0.5 * (1 - gone)); };
    return g;
  },
  // a place without weight (s.reach, s.go), and the moment it has it again (s.slam)
  drift(v, s) {
    const g = new THREE.Group(), sign = circle(v, s.ca, s.cb, { flat: true, arms: 5, seed: 95, runes: 44, spin: -0.2 }), up = v.motes('rise', { count: 120, size: 0.06, reach: 1, high: 9, rate: 0.22, stretch: 0.03, a: s.ca, b: s.cb }), dust = v.motes('rise', { count: 110, size: 0.14, reach: 1, high: 6, rate: 0.15, stretch: 0.01, a: C(0x54483c), b: C(0x8a7c6a) }), down = v.motes('rain', { count: 120, size: 0.06, reach: 1, high: 11, rate: 2.6, stretch: 0.08, a: s.cb, b: s.ca });
    const rings = [0, 1, 2, 3].map(() => v.mesh(v.square, paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), v = (smoothstep(0.035, 0.0, abs(r - 0.95)) + 0.35 * exp(-abs(r - 0.95) * 22.0)) * (0.55 + 0.6 * vn(vec3(at * 5.0, t))) * smoothstep(1.0, 0.985, r) * open * light, k = v * 0.4; vec3 c = mix(ca, cb, 0.5); OUT; }', { ca: s.ca, cb: s.cb }), 885, THREE.DoubleSide)), floor = v.mesh(v.lawn, lying(paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 5.0, t * 0.4)), v = smoothstep(1.0, 0.7, r) * (0.10 + 0.22 * smoothstep(0.45, 0.75, n)) * open * light, k = v * 0.6; vec3 c = mix(ca, cb, n); OUT; }', { ca: s.ca, cb: s.cb })), 880, THREE.DoubleSide);
    for (const m of [sign, floor, ...rings]) m.rotation.x = -Math.PI / 2; sign.position.y = floor.position.y = 0.08; g.add(floor, sign, up, dust, down, ...rings);
    g.step = (dt, o) => { const k = span(o, 0.2, 0.3), r = Math.max(0.2, o.reach), slam = o.let !== undefined, a = slam ? o.t - o.let : 0; v.tick(g, o.t, k); for (const m of [sign, floor]) m.scale.setScalar(r); for (const m of [up, dust, down]) m.scale.set(r, 1, r); set(sign, 'open', k); set(up, 'open', slam ? 0 : k); set(dust, 'open', slam ? 0 : 0.5 * k); set(down, 'open', slam ? clamp01(1 - a / 0.6) : 0); rings.forEach((m, i) => { const w = (o.t * 0.16 + i / 4) % 1; m.position.y = slam ? Math.max(0.1, 9 * w - a * 60) : 9 * w; m.scale.setScalar(r * (1 - 0.12 * w)); set(m, 'open', slam ? clamp01(1 - a / 0.3) : k * Math.sin(w * 3.1416) * 0.55 * (o.go ?? 1)); }); };
    return g;
  },
});

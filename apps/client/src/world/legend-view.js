// How the ten legends look (combat/legend-magic.js says what they do): made of the same pieces as the rest of the cheat book, which
// cheat-view.js hands over (kit). Shaders and plain shapes only, no pictures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORM, LIT, glowing, span, wave } from './great-view.js';
import { clamp01 } from './great-forms.js';
import { PLAIN, lying, paint } from './spell-paint.js';
import { smooth } from './cheat-forms.js';

const C = hex => new THREE.Color(hex), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), m4 = new THREE.Matrix4(), one = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), AHEAD = new THREE.Vector3(0, 0, -1);
const set = (m, k, v) => { m.material.uniforms[k].value = v; };
const rand = (i, k) => { const v = Math.sin(i * 12.9898 * k + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const strip = p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; };
// several shapes in one, each with its own number for the shader (limb: which part it is, how far down that part)
const joined = (parts, limbs = null) => mergeGeometries(parts.map((p, i) => { const q = strip(p), n = q.attributes.position.count, w = limbs?.[i] || [0, 0], a = new Float32Array(n * 2); for (let j = 0; j < n; j++) { a[j * 2] = w[0]; a[j * 2 + 1] = w[1]; } q.setAttribute('limb', new THREE.BufferAttribute(a, 2)); return q; }));
const FACET = 'normalize(cross(dFdx(here), dFdy(here)))';

// ---- shapes ---------------------------------------------------------------------------------------------------
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z);
const bone = (r0, r1, a, b, seg = 9) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), l = from.distanceTo(to), g = new THREE.CylinderGeometry(r1, r0, l, seg, 3).translate(0, l / 2, 0); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize())).translate(...a); };
// a heavy figure 1 high that walks along -Z. limb: 0 body, 1/2 its legs, 3/4 its arms, 5 its head; the second number: 1 under the knee or elbow
export const walker = v => v.shape('walker', () => {
  const parts = [], limbs = [], put = (l, d, g) => { parts.push(g); limbs.push([l, d]); };
  put(0, 0, ball(0.12, 0, 0.53, 0, 1.05, 0.8, 0.8)); put(0, 0, ball(0.13, 0, 0.64, -0.005, 1.0, 1.0, 0.76)); put(0, 0, ball(0.15, 0, 0.755, 0, 1.18, 0.82, 0.8)); put(0, 0, ball(0.075, -0.075, 0.775, -0.075, 1.1, 0.8, 0.7)); put(0, 0, ball(0.075, 0.075, 0.775, -0.075, 1.1, 0.8, 0.7)); put(0, 0, bone(0.06, 0.05, [0, 0.82, 0], [0, 0.89, -0.015]));
  put(5, 0, ball(0.066, 0, 0.94, -0.02, 0.9, 1.1, 1.05)); put(5, 0, ball(0.044, 0, 0.905, -0.05, 1, 0.7, 1)); put(5, 0, ball(0.05, 0, 0.955, 0.03, 1.1, 1.05, 0.9));
  for (const s of [-1, 1]) {
    const leg = s < 0 ? 1 : 2, arm = s < 0 ? 3 : 4;
    put(0, 0, ball(0.075, s * 0.18, 0.79, 0, 1, 0.95, 0.95));
    put(leg, 0, bone(0.084, 0.055, [s * 0.075, 0.5, 0], [s * 0.085, 0.27, 0])); put(leg, 1, ball(0.05, s * 0.085, 0.27, -0.005)); put(leg, 1, bone(0.056, 0.034, [s * 0.085, 0.26, 0.008], [s * 0.088, 0.05, 0.005])); put(leg, 1, ball(0.05, s * 0.086, 0.18, 0.02, 0.9, 1.5, 0.9)); put(leg, 1, ball(0.052, s * 0.09, 0.025, -0.035, 0.85, 0.55, 1.75));
    put(arm, 0, bone(0.055, 0.04, [s * 0.2, 0.78, 0], [s * 0.245, 0.585, 0])); put(arm, 1, ball(0.041, s * 0.245, 0.585, 0)); put(arm, 1, bone(0.044, 0.028, [s * 0.245, 0.58, 0], [s * 0.255, 0.4, -0.03])); put(arm, 1, ball(0.042, s * 0.256, 0.365, -0.035, 0.75, 1.2, 0.95));
  }
  return joined(parts, limbs);
});
// how its limbs go (ph: rad of its stride), for the vertex shaders
const WALK = `attribute vec2 limb; vec3 turnX(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 walked(vec3 p, float ph, float much) { float side = limb.x < 1.5 || limb.x > 2.5 && limb.x < 3.5 ? 1.0 : -1.0, w = ph + (side > 0.0 ? 0.0 : 3.14159265);
  if (limb.x > 0.5 && limb.x < 2.5) { float knee = -0.95 * max(0.0, cos(w)) - 0.08; if (limb.y > 0.5) p = turnX(p, vec3(p.x, 0.27, 0.0), knee * much); p = turnX(p, vec3(p.x, 0.5, 0.0), 0.5 * sin(w) * much); }
  else if (limb.x > 2.5 && limb.x < 4.5) { if (limb.y > 0.5) p = turnX(p, vec3(p.x, 0.585, 0.0), (0.45 + 0.2 * sin(w)) * much); p = turnX(p, vec3(p.x, 0.78, 0.0), -0.42 * sin(w) * much); }
  else { p = turnX(p, vec3(0.0, 0.5, 0.0), -0.09 * much); }
  p.y += 0.012 * cos(ph * 2.0) * much; p.x += 0.02 * cos(ph) * much * step(0.2, p.y); return p; }`;
// a closed hand, its knuckles along -Z, its wrist behind
const fist = v => v.shape('greatfist', () => {
  const parts = [ball(0.5, 0, 0, 0.05, 1.02, 0.9, 0.98), bone(0.34, 0.3, [0, 0, 0.3], [0, 0, 1.05], 16)];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.265, d = -0.42 + 0.05 * Math.abs(i - 1.2); parts.push(ball(0.165, x, 0.2, d, 1, 1, 1), at(new THREE.CapsuleGeometry(0.14, 0.24, 5, 12), x, 0.02, d - 0.1), at(new THREE.CapsuleGeometry(0.125, 0.18, 5, 12), x, -0.2, d + 0.06, Math.PI / 2 - 0.2)); }
  parts.push(at(new THREE.CapsuleGeometry(0.135, 0.3, 5, 12), 0.3, -0.24, -0.3, Math.PI / 2, 0.95), ball(0.17, 0.46, -0.1, -0.02, 1, 1, 1.4));
  return joined(parts);
});
const thorn = v => v.shape('thorn', () => {
  const one1 = (r, h, x, z, lean, way) => { const g = new THREE.ConeGeometry(r, h, 7, 6).translate(0, h / 2, 0).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h, n = 1 + 0.22 * Math.sin(y * 17 + p.getX(i) * 9) * (1 - y); p.setXYZ(i, p.getX(i) * n + 0.10 * y * y, p.getY(i), p.getZ(i) * n); } return at(g, x, 0, z, lean, way); };
  return joined([one1(0.24, 1, 0, 0, 0, 0), one1(0.15, 0.62, 0.17, 0.06, 0.3, 1.2), one1(0.13, 0.5, -0.17, 0.1, 0.36, -1.5), one1(0.11, 0.42, 0.02, -0.18, 0.4, 3)]);
});
// its mouth along -Z
const barrel = v => v.shape('barrel', () => joined([at(new THREE.CylinderGeometry(0.36, 0.5, 2.5, 14, 4), 0, 0, -0.7, -Math.PI / 2), at(new THREE.TorusGeometry(0.4, 0.1, 7, 16), 0, 0, -1.95), at(new THREE.TorusGeometry(0.47, 0.07, 6, 16), 0, 0, -0.9), at(new THREE.TorusGeometry(0.5, 0.08, 6, 16), 0, 0, 0.1), ball(0.5, 0, 0, 0.5, 1, 1, 0.8), ball(0.16, 0, 0, 1)]));
const cradle = v => v.shape('cradle', () => joined([at(new THREE.BoxGeometry(0.3, 1.5, 1.3, 2, 4, 3), -0.68, 0.75, 0), at(new THREE.BoxGeometry(0.3, 1.5, 1.3, 2, 4, 3), 0.68, 0.75, 0), at(new THREE.BoxGeometry(1.9, 0.5, 2, 4, 2, 4), 0, 0.2, 0), at(new THREE.ConeGeometry(0.5, 1.1, 6), 1, 0.4, 0.5, 0.3), at(new THREE.ConeGeometry(0.5, 1, 6), -1, 0.35, -0.5, -0.3)]));
// a giant from the waist up, 1 = 1 m, open before the one who stands in it: a spine, ribs, shoulders and a helm with a crown
const torso = v => v.shape('torso', () => {
  const parts = [], curve = (pts, r, seg = 22) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 7, false);
  for (let i = 0; i < 8; i++) parts.push(ball(0.24, 0, 0.5 + i * 0.52, 1.95 - 0.12 * Math.sin(i * 0.5), 1, 0.8, 0.9));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 1.2 + i * 0.52, w = 1.75 + 0.35 * Math.sin((i + 0.6) * 0.55), f = 1.15 + 0.1 * i; parts.push(curve([[s * 0.15, y + 0.25, 1.9], [s * w * 0.85, y + 0.3, 1.35], [s * w * 1.15, y + 0.02, 0], [s * w * 0.9, y - 0.3, -f], [s * (0.95 - 0.04 * i), y - 0.4, -f - 0.4]], 0.07)); }
  for (const s of [-1, 1]) { parts.push(curve([[s * 0.2, 4.7, 1.4], [s * 1.4, 4.95, 0.9], [s * 2.6, 4.75, 0.3]], 0.2)); parts.push(ball(0.78, s * 2.75, 4.65, 0.2, 1.05, 0.85, 1)); parts.push(at(new THREE.ConeGeometry(0.3, 1.3, 7), s * 3.1, 5.4, 0.25, 0, 0, -s * 0.45)); }
  parts.push(bone(0.42, 0.34, [0, 4.5, 1.1], [0, 5.5, 0.6], 12), ball(0.72, 0, 6.05, 0.3, 0.9, 1.08, 1.02), ball(0.46, 0, 5.62, -0.12, 1, 0.75, 0.9), at(new THREE.TorusGeometry(0.7, 0.09, 7, 26), 0, 6.3, 0.3, Math.PI / 2 - 0.12));
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 - 1.57; parts.push(at(new THREE.ConeGeometry(0.12, 0.65 + (i === 0 ? 0.45 : 0), 5), Math.cos(a) * 0.72, 6.65 + (i === 0 ? 0.2 : 0), 0.3 + Math.sin(a) * 0.72)); }
  return joined(parts);
});
// an arm that ends in a fist, 3.4 long along -Z, and - the right one - what it holds, 9 long beyond it
const reach = (v, sword) => v.shape(sword ? 'swordarm' : 'freearm', () => joined([bone(0.5, 0.36, [0, 0, 0], [0, -0.1, -1.7], 12), ball(0.4, 0, -0.1, -1.7), bone(0.42, 0.3, [0, -0.1, -1.7], [0, 0, -3.2], 12), ball(0.48, 0, 0, -3.5, 1, 0.9, 1.1),
  ...(sword ? [at(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 8), 0, 0, -3.6, Math.PI / 2), at(new THREE.BoxGeometry(2.1, 0.2, 0.26), 0, 0, -4.35), at(new THREE.CylinderGeometry(0.36, 0.42, 7.4, 4, 8).scale(1, 1, 0.28), 0, 0, -8.05, -Math.PI / 2, 0, 0), at(new THREE.ConeGeometry(0.36, 1.3, 4).scale(1, 1, 0.28), 0, 0, -12.4, -Math.PI / 2)] : [])]));
const coin = v => v.shape('coin', () => joined([new THREE.CylinderGeometry(1, 1, 0.16, 26).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.92, 0.1, 6, 26), new THREE.CylinderGeometry(0.5, 0.5, 0.22, 5).rotateX(Math.PI / 2)]));
const PATCH = 26, TONGUES = 5;
const tongues = v => { const g = new THREE.InstancedBufferGeometry(), n = PATCH * TONGUES + 60, spot = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), mood = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('spot', spot); g.setAttribute('mood', mood); g.instanceCount = 0; void v; return { g, spot, mood, n }; };

// ---- skins ----------------------------------------------------------------------------------------------------
// light that has a body: clear in the middle, bright at its edge, running upward. near: how close to the eye it is not drawn
const spectral = (a, b, near = 2.2) => paint(`varying vec3 on, here; varying float rim, away; void main() { on = position; vec4 w = modelMatrix * vec4(position, 1.0), mv = viewMatrix * w; here = w.xyz; away = length(mv.xyz); rim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
  `varying vec3 on, here; varying float rim, away; void main() { float n = fbm(here * vec3(1.6, 1.1, 1.6) - vec3(0.0, t * 1.7, 0.0)), line = smoothstep(0.05, 0.0, abs(fbm(here * 1.9 + vec3(0.0, -t * 0.8, 3.0)) - 0.5)), e = pow(rim, 1.8), clear = smoothstep(near1 * 0.45, near1, away) * mix(1.0, smoothstep(-1.9, -0.5, on.z), front); float v = (0.05 + 0.62 * e + 0.42 * line * n + 0.12 * n + struck * (0.35 + e)) * open * light * clear, k = (0.13 + 0.42 * e + 0.2 * n) * open * clear; vec3 c = mix(ca, cb, clamp(e * 0.6 + line * 0.8 + struck * 0.5, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, near1: near, struck: 0, front: 0 });
// a straight line of light as wide at the hand as far off (cheat-view.js's streak is drawn out to nothing at both ends)
const line = (v, a, b, order) => v.mesh(v.shape('shotline', () => new THREE.PlaneGeometry(1, 2, 40, 1).translate(0.5, 0, 0)), paint(`varying vec2 at; varying float far; void main() { float x = position.x * position.x, y = min(1.0, x + 0.01); vec4 mv = modelViewMatrix * vec4(to * x, 1.0), nx = modelViewMatrix * vec4(to * (x + 0.01), 1.0); vec2 w = nx.xy / max(0.05, -nx.z) - mv.xy / max(0.05, -mv.z); float l = length(w); w = l > 1e-6 ? w / l : vec2(1.0, 0.0); far = length(to) * x; mv.xy += vec2(-w.y, w.x) * position.y * (wide + 0.0035 * length(mv.xyz)) * smoothstep(-0.4, 1.6, far); at = vec2(x, position.y); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float far; void main() { float d = abs(at.y), n = vn(vec3(far * 0.7 - t * 60.0, at.y * 3.0, 1.0)), run = smoothstep(go, go - 0.06, at.x), v = (smoothstep(0.34, 0.12, d) * 1.7 + 0.75 * exp(-d * 3.2) * smoothstep(1.0, 0.55, d) * (0.6 + 0.7 * n)) * run * light * open, k = min(1.0, v * 0.75); vec3 c = mix(ca, cb, smoothstep(0.42, 0.10, d)); OUT; }`, { to: new THREE.Vector3(0, 0, -1), wide: 0.1, go: 1, ca: a, cb: b }), order, THREE.DoubleSide);
const steelEdge = (a, b) => paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { float n = fbm(on * vec3(2.0, 2.0, 1.2) + vec3(0.0, 0.0, t * 5.0)), blade = smoothstep(-4.5, -5.2, on.z); float v = (0.12 + 0.9 * pow(edge, 1.6) + 0.55 * blade * (0.45 + 0.8 * n)) * open * light, k = (0.2 + 0.4 * edge + 0.35 * blade) * open; vec3 c = mix(ca, cb, clamp(0.75 * blade + 0.5 * edge * n, 0.0, 1.0)); OUT; }`, { ca: a, cb: b });
const rubber = (a, b) => paint(`varying vec3 on, nrm; varying float edge, away; void main() { on = position; vec3 p = position; p *= 1.0 + 0.05 * sin(t * 19.0 + position.z * 6.0) * wobble; vec4 mv = modelViewMatrix * vec4(p, 1.0); nrm = normalize(mat3(modelMatrix) * normal); edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec3 on, nrm; varying float edge, away; void main() { ${LIT} float shine = pow(max(0.0, dot(nrm, normalize(vec3(0.3, 0.9, 0.3)))), 26.0), n = vn(on * 5.0); vec3 c = mix(ca * 0.55, mix(ca, cb, 0.45), sun * (0.85 + 0.2 * n)) + cb * pow(edge, 3.0) * 0.35 + vec3(1.0) * shine * 0.75; float k = open * smoothstep(0.25, 0.7, away), v = k; if (k < 0.02) discard; OUT; }`, { ca: a, cb: b, wobble: 0.3 }, { depthWrite: true });
// stone as it is made: cut faces, and what made it still glowing in its seams (hot)
const RAW = `vec3 rock(vec3 here, vec3 n, float hot, vec3 a) { float sun = 0.36 + 0.64 * max(0.0, dot(n, vec3(0.36, 0.86, 0.36))), f = fbm(here * 2.6), f2 = fbm(here * 9.0), seam = smoothstep(0.045, 0.0, abs(fbm(here * 1.7 + 5.0) - 0.5)); vec3 c = mix(vec3(0.10, 0.085, 0.07), vec3(0.40, 0.355, 0.30), 0.65 * f + 0.45 * f2) * sun * 1.15; return c * (1.0 - 0.5 * seam) + a * seam * hot * 2.4 + a * hot * hot * 0.25; }`;
const rocky = (a, inst) => paint(`varying vec3 here; void main() { vec4 w = modelMatrix * ${inst ? 'instanceMatrix * ' : ''}vec4(position, 1.0); here = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 here; ${RAW} void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; vec3 c = rock(here, n, hot, ca); float k = open, v = open; OUT; }`, { ca: a, hot: 0 }, { depthWrite: true, side: THREE.DoubleSide });
const colossus = (a, b) => paint(`${WALK} varying vec3 here, on; varying float edge; void main() { on = position; vec3 p = walked(position, ph, 1.0); vec4 w = modelMatrix * vec4(p, 1.0), mv = viewMatrix * w; here = w.xyz; edge = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec3 here, on; varying float edge; void main() { vec3 n = ${FACET}, eye = normalize(cameraPosition - here); if (dot(n, eye) < 0.0) n = -n; vec3 q = on * vec3(24.0, 11.0, 24.0); float fibre = vn(vec3(q.x * 1.4, q.y * 0.55, q.z * 1.4) + seed), f = fbm(on * 13.0 + seed), sun = 0.32 + 0.68 * max(0.0, dot(n, vec3(0.36, 0.86, 0.36))), rim = pow(1.0 - max(0.0, dot(n, eye)), 2.4), seam = smoothstep(0.045, 0.0, abs(fbm(on * 8.0 + seed + 2.0) - 0.5));
    vec3 c = mix(vec3(0.15, 0.055, 0.04), vec3(0.47, 0.25, 0.18), 0.6 * fibre + 0.45 * f) * sun * 1.15; c = mix(c, vec3(0.62, 0.52, 0.44) * sun, smoothstep(0.62, 0.8, f) * 0.5); c += ca * seam * (0.5 + 0.5 * sin(t * 2.0 + seed)) * 0.8 + mix(ca, cb, 0.5) * rim * 0.28;
    vec2 e = vec2(abs(on.x) - 0.024, on.y - 0.945); float eyes = smoothstep(0.013, 0.006, length(e)) * step(on.z, -0.05); c = mix(c, vec3(1.0, 0.9, 0.55) * 1.8, eyes); float mouth = smoothstep(0.006, 0.0, abs(on.y - 0.895 - 0.2 * on.x * on.x)) * step(abs(on.x), 0.036) * step(on.z, -0.06); c = mix(c, vec3(0.03, 0.0, 0.0), mouth * 0.9);
    // (it steps over the one who called it: seen through from close by, and up out of the ground)
    float k = open * smoothstep(0.8, 3.2, edge) * smoothstep(-0.02, 0.02, rise - on.y), v = k; if (k < 0.03) discard; OUT; }`, { ca: a, cb: b, ph: 0, seed: 0, rise: 1 }, { depthWrite: true });
const ghost = (a, b) => paint('varying float edge, up; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); up = position.y; edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }', 'varying float edge, up; void main() { float n = vn(vec3(up * 9.0 - t * 9.0, up * 3.0, 1.0)), v = (0.10 + 0.8 * pow(edge, 1.5)) * (0.6 + 0.6 * n) * open * light, k = v * 0.5; vec3 c = mix(ca, cb, edge); OUT; }', { ca: a, cb: b });
const black = (a, b) => paint(`attribute vec4 spot; attribute vec2 mood; varying vec2 at; varying float tone, fade; void main() { at = position.xy; tone = fract(mood.x); fade = mood.y; vec4 mv = modelViewMatrix * vec4(spot.xyz, 1.0); if (mood.x > 5.0) mv.xyz *= 1.0 - min(0.5, 1.3 / length(mv.xyz)); vec4 up = modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0); float h = spot.w * (1.7 + 0.5 * sin(t * 5.0 + tone * 40.0)); vec2 sway = vec2(sin(t * 3.0 + tone * 30.0) * 0.16 * position.y * position.y * spot.w, 0.0); mv.xyz += up.xyz * position.y * h; mv.xy += vec2(position.x * spot.w, 0.0) + sway; gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float tone, fade; void main() { float y = at.y, n = fbm(vec3(at.x * 1.7 + tone * 20.0, y * 2.1 - t * 1.9, tone * 9.0)), n2 = vn(vec3(at.x * 5.0 + tone * 7.0, y * 6.0 - t * 4.2, tone * 5.0)), w = (1.0 - y) * (0.55 + 0.45 * smoothstep(0.0, 0.22, y)) + 0.05, d = abs(at.x + (n - 0.5) * 0.9 * y) / w, f = 1.0 - d - 0.75 * y * y + (n - 0.42) * 1.15 + (n2 - 0.5) * 0.35;
    float foot0 = smoothstep(0.0, 0.14, y + 0.10 * (n2 - 0.5)), body = foot0 * smoothstep(0.10, 0.30, f) * fade, lip = foot0 * smoothstep(0.05, 0.20, f) * smoothstep(0.52, 0.22, f) * fade; if (body + lip < 0.02) discard; vec3 c = mix(vec3(0.004, 0.0, 0.006), mix(ca, cb, 0.35 * n2 + 0.5 * smoothstep(0.32, 0.18, f)), lip * 0.92); float k = max(body * 0.97, lip * 0.6) * open, v = max(body, lip * (0.8 + 0.6 * light)) * open; OUT; }`, { ca: a, cb: b });
// the air as a pane of glass: long cracks out from where it was struck, short ones between them, and nothing behind the holes
const pane = (v, a, b) => v.mesh(v.square, paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), run = grown1 * 1.05; if (r > 1.0) discard; float near = 1.0, near2 = 1.0;
  for (int i = 0; i < 13; i++) { float q = float(i), w = (q + 0.75 * h31(vec3(q, seed, 1.0))) * 0.4833, bend = (vn(vec3(r * 5.0, q * 7.0, seed)) - 0.5) * 0.62 * r + (vn(vec3(r * 17.0, q * 7.0, seed + 4.0)) - 0.5) * 0.14 * r, d = a - w - bend; d = abs(mod(d + 3.14159, 6.28318) - 3.14159) * r; float len = 0.5 + 0.5 * h31(vec3(q, seed, 2.0)); d += step(len, r) * 9.0; near = min(near, d); }
  for (int j = 1; j < 6; j++) { float q = float(j), ring = 0.13 * q + 0.018 * q * q, part = floor((a + 3.14159) * (3.0 + q)), d = abs(r - ring - (h31(vec3(part, q, seed)) - 0.5) * 0.10 - (fract((a + 3.14159) * (3.0 + q)) - 0.5) * 0.07 * (h31(vec3(part, q, seed + 3.0)) - 0.5)); d += step(0.62, h31(vec3(part, q, seed + 6.0))) * 9.0; near2 = min(near2, d); }
  float on1 = smoothstep(run, run - 0.12, r), wide = 0.0065 * (1.0 - 0.5 * r), crack = smoothstep(wide * 1.6, wide * 0.4, near) + 0.7 * smoothstep(0.005, 0.0015, near2), halo = exp(-near * 60.0) * 0.28 + exp(-near2 * 90.0) * 0.10, shard = h31(vec3(floor((a + 3.14159) * 2.069), floor(r * 6.5), seed)), glass = (0.015 + 0.05 * shard) * smoothstep(1.0, 0.4, r), hole = smoothstep(0.085, 0.045, r + 0.04 * (vn(vec3(at * 13.0, seed)) - 0.5));
  float fade = pow(1.0 - gone, 1.4), v = ((crack * 1.15 + halo) + glass) * on1 * fade * open * light, k = min(1.0, crack * 0.75 + glass * 0.6) * on1 * fade * open; vec3 c = mix(ca, cb, clamp(crack + 0.3 * halo, 0.0, 1.0)); c = mix(c, vec3(0.012, 0.01, 0.03), hole); k = max(k, hole * on1 * fade * open * 0.96); v = mix(v, k, hole); OUT; }`, { ca: a, cb: b, seed: 1, grown1: 0, gone: 0 }), 889, THREE.DoubleSide);

// kit: { circle, streak, jag, crackle, gust } of cheat-view.js
export const legendLooks = ({ circle, streak, jag, crackle, gust }) => ({
  // power about a fist (s.go), and the cracks in the air it left (s.let, s.way)
  rift(v, s) {
    const g = new THREE.Group(), panes = [0, 1, 2].map(i => { const m = pane(v, s.ca, s.cb); set(m, 'seed', 3.7 * i + 1.3 + s.seed); return m; }), knot = glowing(v, s.ca, s.cb, 0.6), inward = v.motes('hole', { count: 60, size: 0.014, reach: 1, rate: 1.5, stretch: 0.02, a: s.ca, b: s.cb }), arcs = [0, 1, 2, 3].map(() => jag(v, s.ca)), glass = v.motes('blast', { count: 90, size: 0.035, reach: 4.2, high: 1.2, rate: 0.6, stretch: 0.02, a: s.cb, b: s.ca, once: 1 });
    g.add(...panes, knot, inward, ...arcs, glass);
    g.step = (dt, o) => {
      const gone = o.let !== undefined, a = gone ? o.t - o.let : 0, k = span(o, 0.12, 0.4); v.tick(g, o.t, k); v1.copy(o.way).normalize();
      knot.visible = inward.visible = !gone; knot.scale.setScalar(0.12 + 0.34 * o.go); inward.scale.setScalar(0.25 + 0.3 * o.go);
      arcs.forEach((m, i) => { m.visible = !gone; const w = i * 1.7 + o.t * 2; m.material.uniforms.to.value.set(Math.cos(w) * 0.5, Math.sin(w * 1.3) * 0.45, Math.sin(w) * 0.5).multiplyScalar(0.4 + 0.8 * o.go); set(m, 'wide', 0.02); set(m, 'wild', 0.12); crackle(m, o.t, i, k * o.go); });
      panes.forEach((m, i) => { m.visible = gone; m.quaternion.setFromUnitVectors(Z, v1).multiply(q2.setFromEuler(e1.set([0, 0.42, -0.5][i], [0, -0.55, 0.6][i], i * 1.3))); m.position.copy(v1).multiplyScalar(0.25 * i); m.scale.setScalar((1.7 + 2.3 * o.go) * [1, 0.62, 0.5][i] * (1 + 0.03 * a)); set(m, 'grown1', 1 - (1 - clamp01((a - 0.04 * i) / 0.24)) ** 3); set(m, 'gone', smooth((a - 0.45) / 1.5)); });
      glass.visible = gone; glass.material.uniforms.t.value = Math.max(0, a); set(glass, 'open', gone ? clamp01(2.2 - a) : 0);
    };
    return g;
  },
  // a giant of light from the waist up about the caster (s.dx, s.dz; s.swing: { t, at, heavy, side, roll }; s.hit)
  guardian(v, s) {
    const g = new THREE.Group(), all = new THREE.Group(), trunk = v.mesh(torso(v), spectral(s.ca, s.cb), 884, THREE.DoubleSide), arms = [-1, 1].map(w => { const m = v.mesh(reach(v, w > 0), w > 0 ? steelEdge(s.ca, s.cb) : spectral(s.ca, s.cb), 885, THREE.DoubleSide); m.position.set(w * 2.75, 4.6, 0.1); return m; });
    const eyes = [-1, 1].map(w => { const m = glowing(v, s.cb, C(0xffffff), 0.42, 887); m.position.set(w * 0.26, 6.02, -0.5); return m; }), up = v.motes('rise', { count: 70, size: 0.03, reach: 3.4, high: 6.5, rate: 0.3, stretch: 0.008, a: s.ca, b: s.cb }), ring = circle(v, s.ca, s.cb, { flat: true, arms: 7, seed: 31, runes: 40, spin: 0.18 }), arc = streak(v, s.ca, s.cb, 888), way = [new THREE.Vector3(0.3, 0.2, -1), new THREE.Vector3(0.35, 0.85, -0.2)], dir = new THREE.Vector3();
    set(trunk, 'front', 1); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; ring.scale.setScalar(3); all.add(trunk, ...arms, ...eyes); g.add(all, up, ring, arc);
    // where the sword points: at its side, drawn back, through and over
    const aim = (w, out) => {
      const rest = v2.set(0.62, 0.62, -0.48); if (!w) return out.copy(rest).normalize();
      const f = w.t / w.at, back = smooth(f / 0.5), go = clamp01((w.t - w.at * 0.5) / (w.at * 0.62)), end = clamp01((w.t - w.at * 1.12) / 0.42), from = w.heavy ? v3.set(0.1, 1, 0.35) : v3.set(w.side * 1.0, 0.18 + w.roll * w.side * 0.8, -0.18), to = w.heavy ? one.set(0, -0.62, -1) : one.set(-w.side * 1.0, -0.2 - w.roll * w.side * 0.8, -0.35);
      if (f < 0.5) return out.copy(rest).lerp(from, back).normalize();
      out.copy(from).lerp(to, go * go * (3 - 2 * go)); if (!w.heavy) out.z -= 1.4 * Math.sin(go * Math.PI); return out.normalize().lerp(rest, smooth(end)).normalize();
    };
    g.step = (dt, o) => {
      const k = span(o, 0.5, 0.7), rise = smooth(o.t / 0.7) * (o.spent ? 0.6 + 0.4 * k : 1); g.rotation.y = Math.atan2(-(o.dx || 0), -(o.dz ?? -1)); v.tick(g, o.t, k); all.position.y = (rise - 1) * 5 + 0.08 * Math.sin(o.t * 1.4); const hit = Math.exp(-Math.max(0, o.t - (o.hit ?? -9)) * 5);
      set(trunk, 'struck', hit); set(arms[0], 'struck', hit); aim(o.swing, dir); way[1].lerp(dir, Math.min(1, dt * (o.swing ? 40 : 5)) || 1).normalize(); way[0].lerp(v2.set(-0.35, hit > 0.2 ? 0.5 : -0.35, -0.85), Math.min(1, dt * 7) || 1).normalize();
      arms.forEach((m, i) => { m4.lookAt(v3.set(0, 0, 0), way[i], Math.abs(way[i].y) > 0.96 ? Z : UP); m.quaternion.setFromRotationMatrix(m4); });
      ring.scale.setScalar(3 * rise); const w = o.swing, u = arc.material.uniforms; arc.visible = !!w && !w.heavy && w.t > w.at * 0.6; if (arc.visible) { const a = w.side, h = 2.4; u.from.value.set(a * 9, h + w.roll * a * 4, -4.5); u.to.value.set(-a * 9, h - w.roll * a * 4, -4.5); u.bend.value.set(0, 0, -5.5); u.wide.value = 0.75; u.go.value = clamp01((w.t - w.at * 0.6) / 0.14); u.gone.value = clamp01((w.t - w.at) / 0.4); }
    };
    return g;
  },
  // light that rises from one's feet, and where one was a moment ago (s.ghosts: { x, y, z, a, t, side })
  trance(v, s) {
    const g = new THREE.Group(), up = v.motes('rise', { count: 40, size: 0.009, reach: 1.5, high: 1.5, rate: 0.6, stretch: 0, a: s.ca, b: s.cb }), ring = circle(v, s.ca, s.cb, { flat: true, arms: 3, seed: 12, runes: 18, spin: 0.9 }), shades = Array.from({ length: 8 }, () => { const m = v.mesh(walker(v), ghost(s.ca, s.cb), 885); m.scale.setScalar(1.8); return m; }), pulse = wave(v, s, 1.6);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.scale.setScalar(0.95); pulse.scale.setScalar(1.8); g.add(up, ring, pulse, ...shades);
    g.step = (dt, o) => { const k = span(o, 0.2, 0.5); v.tick(g, o.t, k); set(up, 'open', 0.75 * k); set(ring, 'open', 0.7 * k); set(pulse, 'go', (o.t * 0.5) % 1); set(pulse, 'open', 0.5 * k); const list = o.ghosts || []; shades.forEach((m, i) => { const q = list[list.length - 1 - i], e = q ? (o.t - q.t) / 0.7 : 2; m.visible = !!q && e >= 0 && e < 1 || o.t <= 0.1; if (!q) return; m.position.set(q.x - g.position.x + Math.cos(q.a) * q.side * 0.25 * e, q.y - g.position.y, q.z - g.position.z); m.rotation.set(0, q.a + Math.PI, 0.12 * q.side); set(m, 'open', k * Math.max(0, 1 - e) ** 1.3); }); };
    return g;
  },
  // a fist on an arm that stretches (s.from, s.way, s.r; s.let; s.back: how far it has come back) and the place that bounces (s.at: { x, y, z, r, t })
  elastic(v, s) {
    const g = new THREE.Group(), hand = v.mesh(fist(v), rubber(s.ca, s.cb), 0), arm = v.mesh(v.shape('sleeve', () => new THREE.CylinderGeometry(1, 1, 1, 18, 24, true).translate(0, 0.5, 0)), paint(`varying vec3 nrm; varying float w, away; void main() { w = position.y; float r = mix(thin, wide * 0.55, w * w) * (1.0 + 0.14 * sin(w * len * 5.0 - t * 30.0) * wobble); vec4 mv = modelViewMatrix * vec4(position.x * r, position.y * len, position.z * r, 1.0); nrm = normalize(mat3(modelMatrix) * normal); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`, `varying vec3 nrm; varying float w, away; void main() { ${LIT} float ring = smoothstep(0.3, 0.5, abs(fract(w * len * 1.6) - 0.5)); vec3 c = mix(ca * 0.55, mix(ca, cb, 0.45), sun) * (0.86 + 0.14 * ring); float k = open * smoothstep(0.35, 1.0, away), v = k; if (k < 0.02) discard; OUT; }`, { ca: s.ca, cb: s.cb, len: 1, thin: 0.07, wide: 1, wobble: 0.3 }, { depthWrite: true }), 0, THREE.DoubleSide);
    const field = v.mesh(v.lawn, lying(paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > 1.0) discard; float beat = fract(age / 0.62), run = smoothstep(0.10, 0.0, abs(r - beat)) * (1.0 - beat), rings = 0.5 + 0.5 * sin(r * 34.0 - t * 9.0), n = vn(vec3(at * 7.0, t)), edge = smoothstep(1.0, 0.93, r), rim = smoothstep(0.05, 0.0, abs(r - 0.96)); float k = (0.30 + 0.22 * smoothstep(0.35, 0.65, rings) + 0.35 * run + 0.5 * rim) * edge * open, v = k * mix(0.75, 1.25, light * 0.6); vec3 c = mix(ca * 0.8, cb, 0.5 * smoothstep(0.35, 0.65, rings) + 0.6 * run + 0.12 * n); OUT; }`, { ca: s.ca, cb: s.cb, age: 0 })), 880, THREE.DoubleSide), pop = v.motes('blast', { count: 90, size: 0.09, reach: 1, high: 2.4, rate: 0.9, stretch: 0.02, a: s.ca, b: s.cb });
    hand.castShadow = true; field.rotation.x = -Math.PI / 2; g.add(arm, hand, field, pop);
    g.step = (dt, o) => {
      const k = span(o, 0.1, 0.6), back = o.back || 0; v.tick(g, o.t, k); v1.copy(o.way).normalize(); const hold = o.let === undefined, tip = v2.set(0, 0, 0); if (!hold && back > 0) tip.copy(o.from).sub(g.position).multiplyScalar(smooth(back));
      const fast = !hold && !o.at, r = o.r * (hold ? 1 : 1 - 0.95 * smooth(back)); hand.visible = arm.visible = back < 0.8; hand.position.copy(tip); hand.quaternion.setFromUnitVectors(AHEAD, v1); const squash = o.at ? Math.exp(-(o.t - o.at.t) * 14) : 0; hand.scale.set(r * (1 + 0.35 * squash), r * (1 + 0.35 * squash), r * (fast ? 1.25 : 1 - 0.45 * squash)); set(hand, 'wobble', fast ? 0.7 : 0.3 + squash); set(hand, 'open', 1);
      v3.copy(o.from).sub(g.position); const to = tip.clone().addScaledVector(v1, -0.8 * r), d = to.clone().sub(v3), len = Math.max(0.05, d.length()); arm.position.copy(v3); arm.quaternion.setFromUnitVectors(UP, d.normalize()); set(arm, 'len', len); set(arm, 'wide', r); set(arm, 'wobble', fast ? 1 : 0.25 + back); set(arm, 'open', 1);
      const f = o.at; field.visible = pop.visible = !!f || o.t <= 0.1; if (f) { const a = o.t - f.t, big = f.r * (1 - (1 - clamp01(a / 0.4)) ** 3 * Math.cos(clamp01(a / 0.4) * 7)); field.position.set(f.x - g.position.x, f.y - g.position.y + 0.07, f.z - g.position.z); field.scale.setScalar(Math.max(0.1, big)); set(field, 'age', a); set(field, 'open', clamp01((o.life - o.t) / 0.7)); pop.position.copy(field.position); pop.scale.set(f.r, 1, f.r); set(pop, 'open', clamp01((o.life - o.t) / 0.7) * 0.8); }
    };
    return g;
  },
  // a sign on whatever it was put (s.set), that beats faster the longer it is there
  mine(v, s) {
    const g = new THREE.Group(), sign = v.mesh(v.square, paint(`varying vec2 at; void main() { at = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xyz *= 1.0 - 0.45 / max(1.0, length(mv.xyz)); mv.xy += position.xy * size * (0.9 + 0.1 * length(mv.xyz) * 0.25); gl_Position = projectionMatrix * mv; }`, `varying vec2 at; void main() { float r = length(at * vec2(1.12, 0.92)); if (r > 1.0) discard; float whorl = 0.5 + 0.5 * sin((r + 0.09 * at.y + 0.05 * sin(at.x * 5.0 + 1.0)) * 34.0), line = smoothstep(0.55, 0.85, whorl) * smoothstep(1.0, 0.86, r), beat = pow(0.5 + 0.5 * cos(t * 6.283), 6.0), core = exp(-r * 5.0), v = (line * (0.55 + 0.7 * beat) + core * (0.4 + 1.2 * beat) + 0.8 * smoothstep(0.06, 0.0, abs(r - 0.93))) * open * light, k = v * 0.55; vec3 c = mix(ca, cb, clamp(core + 0.5 * line * beat, 0.0, 1.0)); OUT; }`, { ca: s.ca, cb: s.cb, size: 0.2 }), 889), glow = glowing(v, s.ca, s.cb, 0.9), sparks = v.motes('rise', { count: 26, size: 0.03, reach: 0.35, high: 0.9, rate: 0.8, stretch: 0.03, a: s.ca, b: s.cb });
    // (a bomb that is not seen is no fun: it shows through what it sits in)
    sign.material.depthTest = false; g.add(glow, sign, sparks);
    g.step = (dt, o) => { const k = span(o, 0.12, 0.2), beat = Math.max(0, Math.cos(o.t * 6.283)) ** 6; v.tick(g, o.t, k); set(sign, 'size', o.set ? 0.26 + 0.05 * beat : 0.07); glow.scale.setScalar(o.set ? 0.7 + 0.5 * beat : 0.25); set(glow, 'open', k * (0.35 + 0.5 * beat)); sparks.visible = !!o.set || o.t <= 0.1; };
    return g;
  },
  // a room of clear blue (s.reach), with lines that pass through it
  chamber(v, s) {
    const g = new THREE.Group(), dome = v.mesh(v.globe, paint(`varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); edge = 1.0 - abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`, `varying vec3 on; varying float edge; void main() { float a = atan(on.z, on.x), lat = smoothstep(0.030, 0.0, abs(fract(on.y * 7.0 - t * 0.12) - 0.5)), lon = smoothstep(0.022, 0.0, abs(fract(a * 3.8197 + 0.25 * sin(on.y * 6.0 + t * 0.3)) - 0.5)) * (1.0 - on.y * on.y), n = fbm(on * 3.0 + vec3(0.0, t * 0.15, 0.0)), scan = exp(-pow((on.y - fract(t * 0.22) * 1.3) * 16.0, 2.0)), foot = exp(-max(0.0, on.y) * 9.0); float v = ((lat * 0.30 + lon * 0.24) * (0.4 + n) + 0.10 * smoothstep(0.35, 0.9, edge) + scan * 0.34 + foot * 0.36) * step(-0.02, on.y) * open * light, k = (0.05 + v * 0.45) * step(-0.02, on.y) * open; vec3 c = mix(ca, cb, clamp(lat + scan + 0.4 * foot, 0.0, 1.0)); OUT; }`, { ca: s.ca, cb: s.cb }), 879, THREE.DoubleSide), floor = v.mesh(v.lawn, lying(paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > 1.0) discard; vec2 q = abs(fract(at * size * 0.5) - 0.5); float grid = smoothstep(0.485, 0.5, max(q.x, q.y)), rim = smoothstep(0.02, 0.0, abs(r - 0.985)), run = exp(-pow((r - fract(t * 0.3)) * 14.0, 2.0)); float v = (grid * (0.10 + 0.5 * run) + rim * 1.1 + 0.03) * open * light, k = v * 0.5; vec3 c = mix(ca, cb, rim + run * 0.6); OUT; }`, { ca: s.ca, cb: s.cb, size: 5 })), 878, THREE.DoubleSide), dust = v.motes('rise', { count: 90, size: 0.03, reach: 1, high: 5, rate: 0.12, stretch: 0.01, a: s.ca, b: s.cb });
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.06; g.add(dome, floor, dust);
    g.step = (dt, o) => { const k = span(o, 0.15, 0.45), shut = o.closed ? 1 - 0.35 * smooth(1 - (o.life - o.t) / 0.5) : 1, r = Math.max(0.2, o.reach) * shut; v.tick(g, o.t, k); dome.scale.setScalar(r); floor.scale.setScalar(r); set(floor, 'size', r); dust.scale.set(r, 1, r); set(dust, 'open', 0.7 * k); };
    return g;
  },
  // black fire in patches (s.list: { x, y, z, r, t, until, a }) and on whoever caught it (s.on: e -> until)
  blackfire(v, s) {
    const g = new THREE.Group(), { g: shape, spot, mood, n: most } = tongues(v), all = v.mesh(shape, black(s.ca, s.cb), 886), eye = glowing(v, s.ca, s.cb, 0.35), here = new THREE.Vector3(), ash = v.motes('rise', { count: 80, size: 0.05, reach: 1, high: 3, rate: 0.4, stretch: 0.03, a: s.ca, b: C(0x0a0208) });
    all.own = shape; g.add(all, eye, ash);
    g.step = (dt, o) => {
      const k = span(o, 0.05, 0.3); v.tick(g, o.t, k); eye.visible = !!o.held; let n = 0; const put = (x, y, z, r, tone, fade) => { if (n < most) { spot.setXYZW(n, x - g.position.x, y - g.position.y, z - g.position.z, r); mood.setXY(n++, tone, fade); } };
      let fx = 0, fz = 0, fy = 0; const list = o.list || [];
      list.forEach((q, i) => { const e = smooth((o.t - q.t) / 0.35) * smooth((q.until - o.t) / 1.2); fx += q.x; fy += q.y; fz += q.z; for (let j = 0; j < TONGUES; j++) { const a = (q.a ?? i) + j * 2.4, d = j ? q.r * 0.62 : 0; put(q.x + Math.cos(a) * d, q.y - 0.12, q.z + Math.sin(a) * d, (q.r ?? 1) * (j ? 0.52 + 0.2 * rand(j + 1, 3) : 0.78) * (0.35 + 0.65 * e), (i * 0.37 + j * 0.21) % 1, e); } });
      for (const [e, till] of o.on || []) { if (!e.worldPos || e.hidden) continue; e.worldPos(here); const h = e.h || 1.8, f = smooth((till - o.t) / 0.8); for (let j = 0; j < 6; j++) { const a = j * 1.9 + 1, w = 0.28 + (e.hr || 0) * 0.7; put(here.x + Math.cos(a) * w, here.y + (e.hover || 0) + h * (0.05 + 0.12 * j), here.z + Math.sin(a) * w, h * (0.27 - 0.018 * j), 10 + (j * 0.23 + 0.1) % 1, f); } }
      shape.instanceCount = n; all.visible = n > 0; spot.needsUpdate = mood.needsUpdate = true;
      ash.visible = list.length > 0; if (list.length) { ash.position.set(fx / list.length - g.position.x, fy / list.length - g.position.y, fz / list.length - g.position.z); ash.scale.set(2.6, 1, 2.6); set(ash, 'open', 0.8 * k); }
    };
    return g;
  },
  // a coin that spins between arcs (s.go), and the line it leaves (s.let, s.len, s.way, s.wide)
  rail(v, s) {
    const g = new THREE.Group(), money = v.mesh(coin(v), paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float shine = pow(max(0.0, dot(nrm, normalize(vec3(0.3, 0.8, 0.5)))), 12.0); vec3 c = mix(vec3(0.42, 0.24, 0.05), vec3(1.0, 0.78, 0.32), sun * sun) + vec3(1.0, 0.95, 0.8) * shine + ca * hot * (0.4 + edge); float k = open, v = open; OUT; }`, { ca: s.ca, hot: 0 }, { depthWrite: true }), 0), arcs = Array.from({ length: 6 }, () => jag(v, s.cb)), glow = glowing(v, s.ca, s.cb, 0.7), beams = [0, 1].map(i => line(v, i ? s.ca : s.cb, i ? s.cb : C(0xffffff), 890 - i)), rings = [0, 1, 2, 3, 4].map(i => circle(v, s.ca, s.cb, { arms: 6, seed: 20 + i, runes: 20, spin: 2 })), bolts = Array.from({ length: 5 }, () => jag(v, s.cb));
    g.add(money, ...arcs, glow, ...beams, ...rings, ...bolts);
    g.step = (dt, o) => {
      const gone = o.let !== undefined, a = gone ? o.t - o.let : 0, k = span(o, 0.08, 0.25); v.tick(g, o.t, k); v1.copy(o.way).normalize();
      money.visible = !gone || a < 0.02 || o.t <= 0.1; const hop = Math.abs(Math.sin(Math.min(o.t, 0.5) * 6.283)) * 0.16; money.position.set(0, 0.05 + hop, 0); money.rotation.set(o.t * 21, 0.4, 0); money.scale.setScalar(0.045); set(money, 'hot', o.go ?? 1);
      glow.position.copy(money.position); glow.scale.setScalar(gone ? 0.9 * Math.exp(-a * 9) : 0.15 + 0.5 * o.go); glow.visible = !gone || a < 0.6;
      arcs.forEach((m, i) => { m.visible = !gone; const w = i * 1.05 + Math.floor(o.t * 14) * 1.3, r = 0.18 + 0.55 * o.go; m.position.copy(money.position); m.material.uniforms.to.value.set(Math.cos(w) * r, Math.sin(w * 1.7) * r * 0.8, Math.sin(w) * r); set(m, 'wide', 0.012 + 0.01 * o.go); set(m, 'wild', 0.09); crackle(m, o.t, i, k * (0.25 + 0.75 * o.go)); });
      beams.forEach((m, i) => { m.visible = gone && a < 1; if (!gone) return; const u = m.material.uniforms; u.to.value.copy(v1).multiplyScalar(o.len); u.wide.value = o.wide * [0.34, 1][i] * (1 + 0.6 * Math.exp(-a * 12)) * (1 - 0.65 * clamp01(a / 0.9)); u.go.value = o.travel / o.len; u.open.value = Math.max(0, 1 - a / [0.85, 0.65][i]) ** 1.4 * [1.3, 0.8][i]; });
      rings.forEach((m, i) => { const far = 2.5 + i * i * 2.2 + i * 2; m.visible = gone && a < 0.8 && far <= o.travel; if (!m.visible) return; m.quaternion.setFromUnitVectors(Z, v1); m.position.copy(v1).multiplyScalar(far); m.scale.setScalar((0.5 + 0.35 * i) * (0.4 + 3.2 * (1 - Math.exp(-a * 5)))); set(m, 'open', Math.max(0, 1 - a / 0.7) * 1.1); });
      bolts.forEach((m, i) => { m.visible = gone && o.travel > 1 && a < 0.7; if (!m.visible) return; const f = rand(i + 1 + Math.floor(o.t * 11), 3), l = Math.min(9, o.travel * 0.3); m.position.copy(v1).multiplyScalar(1 + f * Math.max(0, o.travel * 0.6 - l)); m.material.uniforms.to.value.copy(v1).multiplyScalar(l); set(m, 'wide', 0.05); set(m, 'wild', 0.55); crackle(m, o.t, i, Math.max(0, 1 - a / 0.7)); });
    };
    return g;
  },
  // where the ground will rise (s.r, s.stage), and what it became: thorns (s.list), a fist (s.fist), a cannon (s.gun, s.shells)
  forge(v, s) {
    const g = new THREE.Group(), MOST = 40, sign = circle(v, s.ca, s.cb, { flat: true, arms: 4, seed: 53, runes: 28, spin: 0.7 }), arcs = [0, 1, 2, 3, 4].map(() => jag(v, s.ca)), thorns = new THREE.InstancedMesh(thorn(v), rocky(s.ca, true), MOST), hand = v.mesh(fist(v), rocky(s.ca, false), 0), gun = v.mesh(barrel(v), rocky(s.ca, false), 0), base = v.mesh(cradle(v), rocky(s.ca, false), 0), shot = Array.from({ length: 4 }, () => v.mesh(v.shape('shot', () => joined([new THREE.IcosahedronGeometry(0.36, 1)])), rocky(s.ca, false), 0));
    thorns.instanceMatrix.setUsage(THREE.DynamicDrawUsage); thorns.frustumCulled = false; thorns.count = 0; sign.rotation.x = -Math.PI / 2; sign.position.y = 0.08; for (const m of [thorns, hand, gun, base]) m.castShadow = true; g.add(sign, thorns, hand, gun, base, ...arcs, ...shot);
    g.step = (dt, o) => {
      const k = span(o, 0.08, 0.3), goes = o.let !== undefined, a = goes ? o.t - o.let : 0, left = goes ? smooth((o.life - o.t) / 0.5) : 1, hot = Math.exp(-a * 1.5), up = (t, d = 0.2) => { const e = clamp01(t / d); return (e < 1 ? e * (1.25 - 0.25 * e) : 1 + 0.06 * Math.exp(-(t - d) * 8)) * left; }; v.tick(g, o.t, k);
      sign.scale.setScalar(o.r * (goes ? 1 + a : 1)); set(sign, 'open', goes ? clamp01(1 - a / 0.6) : k); arcs.forEach((m, i) => { m.visible = !goes || a < 0.5; const w = i * 1.257 + o.t, r = o.r * 0.9; m.position.set(Math.cos(w) * r, 0.08, Math.sin(w) * r); const w2 = w + 1.2 + Math.sin(o.t * 5 + i); m.material.uniforms.to.value.set(Math.cos(w2) * r - m.position.x, 0.25 + 0.5 * rand(i + Math.floor(o.t * 9), 2), Math.sin(w2) * r - m.position.z); set(m, 'wide', 0.03); set(m, 'wild', 0.25); crackle(m, o.t, i, goes ? 1 - a * 2 : 0.9); });
      let n = 0; for (const q of o.list || []) { const e = up(a - q.t); if (a <= q.t && goes || n >= MOST || !goes || q.gone) continue; q1.setFromAxisAngle(UP, q.way ?? 0).multiply(q2.setFromEuler(e1.set(q.lean || 0, 0, 0))).multiply(q2.setFromAxisAngle(UP, q.a)); thorns.setMatrixAt(n++, m4.compose(v1.set(q.x - g.position.x, q.y - g.position.y - 0.15, q.z - g.position.z), q1, one.set(q.high * 0.75, Math.max(0.01, q.high * e), q.high * 0.75))); }
      thorns.count = n; thorns.visible = n > 0 || o.t <= 0.1; thorns.instanceMatrix.needsUpdate = true; set(thorns, 'hot', hot); set(thorns, 'open', 1);
      const f = o.fist; hand.visible = !!f && !f.gone && a > 0.02 || o.t <= 0.1; if (f) { const h = f.high, e = up(a - 0.04, 0.18); hand.rotation.set(Math.PI / 2, 0, 0); hand.rotation.order = 'YXZ'; hand.rotation.y = f.a; hand.scale.set(h * 0.42, h * 0.42, h * 0.52); hand.position.set(0, h * (0.60 * e - 0.36), 0); set(hand, 'hot', hot); set(hand, 'open', 1); }
      const c = o.gun; gun.visible = base.visible = !!c && !c.gone || o.t <= 0.1; if (c) { const e = up(o.t - c.born, 0.45), y = c.y - g.position.y + (e - 1) * 2.4; base.position.set(c.x - g.position.x, y, c.z - g.position.z); base.rotation.y = Math.atan2(-c.way.x, -c.way.z); gun.quaternion.setFromUnitVectors(AHEAD, c.way); base.scale.setScalar(0.72); gun.scale.setScalar(0.72); gun.position.set(base.position.x, y + 1.08, base.position.z).addScaledVector(c.way, -0.55 * c.kick); for (const m of [gun, base]) { set(m, 'hot', Math.max(hot, 0.7 * c.kick)); set(m, 'open', 1); } }
      shot.forEach((m, i) => { const q = o.shells?.[i]; m.visible = !!q && !q.over; if (m.visible) { m.position.copy(q.p).sub(g.position); m.rotation.set(o.t * 9, o.t * 7, 0); set(m, 'hot', 0.9); set(m, 'open', 1); } });
    };
    return g;
  },
  // giants in a row (s.list: { x, y, z, h, go, t, gone }; s.stride: m to a step; s.wayX, s.wayZ)
  march(v, s) {
    const g = new THREE.Group(), many = Math.max(1, (s.list || []).length), all = Array.from({ length: many }, (_, i) => { const o = new THREE.Group(), m = v.mesh(walker(v), colossus(s.ca, s.cb), 0), steam = v.motes('rise', { count: 46, size: 0.09, reach: 0.24, high: 0.7, rate: 0.22, stretch: 0.02, a: C(0x6a5a52), b: C(0xc8bcb0) }); m.castShadow = true; set(m, 'seed', i * 3.1 + 0.7); steam.position.y = 0.55; o.add(m, steam); o.body = m; o.steam = steam; g.add(o); return o; }), dust = gust(v, C(0x5a4c40), C(0xb8a894));
    g.add(dust);
    g.step = (dt, o) => {
      const k = span(o, 0.1, 1); v.tick(g, o.t, k); const turn = Math.atan2(-(o.wayX || 0), -(o.wayZ ?? -1));
      all.forEach((m, i) => { const q = o.list[i]; if (!q) return; const up = smooth((o.t - q.t) / 1), down = q.gone ? smooth((o.t - q.gone) / 1.5) : 0; m.visible = down < 1 && (!q.t || o.t > q.t); m.position.set(q.x - g.position.x, q.y - g.position.y - (q.h || 1) * (0.62 * (1 - up) + 1.02 * down), q.z - g.position.z); m.scale.setScalar(q.h || 1); m.rotation.y = turn; set(m.body, 'ph', Math.PI * (q.go || 0) / (o.stride || 1)); set(m.body, 'rise', 2); set(m.body, 'open', 1); set(m.steam, 'open', 0.3 * (1 - down)); set(m.steam, 'size', 0.17 * (q.h || 1)); });
      const a = o.t / 2.4; dust.visible = a < 1; dust.scale.set(3 + (o.tall || 5) * 1.4 * a, 1.6, 3 + (o.tall || 5) * 1.4 * a); set(dust, 'open', Math.max(0, 1 - a));
    };
    return g;
  },
});

// How the weapon arts are drawn (world/art-moves.js says what each is made of): the way a blade went, in eight manners, and what
// is seen beside it - weapons of light that hang, fall, whirl, are thrown or fly off, thin cuts that open late, light standing up
// along a line, a point that bores, a ring where it strikes, petals. Shaders on plain shapes made here; no pictures.
// Places in here are to one who strikes: x to the right, y up, z back to them, (0, 0, 0) at the feet of whoever is struck.
import * as THREE from 'three';
import { LAND, clamp01, strokesOf } from './great-forms.js';
import { BLADE, drawn } from './art-moves.js';
import { FACING, PLAIN, paint } from './spell-paint.js';

const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color(0xffffff), DUST = new THREE.Color(0x8c7a64), PI = Math.PI;
const out3 = k => 1 - (1 - k) ** 3, smooth = k => k * k * (3 - 2 * k);
export const facing = s => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-s.dz, 0, s.dx), UP, new THREE.Vector3(-s.dx, 0, -s.dz)));

// ---- the way a blade went ----------------------------------------------------------------------------------
// a bow from one end (0) to the other (1), sharp at both, its outer edge the blade's. go 0-1: how far the blade is; open: how much
// is left of it; wide: how broad; span: how far round (rad); look: art-moves.js BLADE
const ARC = 'varying vec2 at; void main() { float u = position.x + 0.5, a = (u - 0.5) * span, thick = wide * pow(max(0.0, sin(u * 3.14159)), 0.6), r = 1.0 - (0.5 - position.y) * thick; at = vec2(u, position.y + 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, cos(a) * r - 0.62, 0.0, 1.0); }';
const WAY = `varying vec2 at; void main() {
  float head = go * 1.05, behind = head - at.x, on = smoothstep(0.0, 0.012, behind), gone = 1.0 - open, top = 1.0, kind = floor(look + 0.5);
  if (kind == 2.0) top = 1.0 - 0.13 * fract(at.x * 34.0);
  if (kind == 5.0) top = 0.50 + 0.75 * fbm(vec3(at.x * 9.0 - t * 5.0, at.x * 3.0, t * 6.0 + seed));
  if (kind == 7.0) top = 0.86 + 0.5 * (vn(vec3(at.x * 26.0, floor(t * 26.0), seed)) - 0.5) + 0.25 * (vn(vec3(at.x * 70.0, floor(t * 26.0), seed)) - 0.5);
  float y = at.y / top; if (y > 1.0) discard;
  float streak = fbm(vec3(at.x * 3.0 + seed, y * 15.0, seed)), left = smoothstep(gone * 1.5 - 0.35, gone * 1.5, streak * 0.75 + 0.35 * y + 0.12), late = mix(0.5, 1.0, exp(-behind * 1.6));
  float edge = smoothstep(0.72, 0.88, y) * smoothstep(1.0, 0.985, y), body = smoothstep(0.0, 0.7, y) * (0.5 + 0.8 * streak), tip = smoothstep(0.07, 0.0, behind) * smoothstep(0.0, 0.25, y) * step(go, 0.999);
  vec3 c = mix(ca * (0.55 + 0.6 * streak), vec3(1.0), clamp(edge * 0.95 + tip + 0.25 * streak * y, 0.0, 1.0)); float shine = 0.75 + 0.75 * edge + 0.8 * tip, hide = 1.0;
  if (kind == 1.0) { edge = smoothstep(0.80, 0.90, y) * smoothstep(1.0, 0.99, y); body = smoothstep(0.0, 0.25, y) * (0.75 + 0.5 * streak); c = mix(ca * (0.25 + 0.9 * pow(y, 2.0) + 0.35 * streak), mix(cb, vec3(1.0), 0.6), clamp(edge + tip, 0.0, 1.0)); shine = 0.8 + 0.8 * edge + tip; }
  else if (kind == 2.0) { edge = smoothstep(0.80, 0.95, y); body *= 0.55 + 0.6 * smoothstep(0.2, 0.8, fract(at.x * 34.0 + y * 1.5)); c = mix(ca * (0.6 + 0.8 * streak), cb, clamp(edge + tip, 0.0, 1.0)); }
  else if (kind == 3.0) { edge = smoothstep(0.86, 0.94, y) + 0.7 * smoothstep(0.10, 0.03, abs(y - 0.12)); body = smoothstep(0.02, 0.2, y); c = mix(ca * 0.26, mix(ca, cb, 0.55), clamp(edge + tip, 0.0, 1.0)); shine = 0.35 + 1.4 * clamp(edge + tip, 0.0, 1.0); hide = 0.85; }
  else if (kind == 4.0) { float line = smoothstep(0.35, 0.95, sin((y + 0.10 * fbm(vec3(at.x * 4.0, seed, t * 2.0))) * 34.0)); edge = line * smoothstep(0.1, 0.9, y); body *= 0.22; c = mix(ca, cb, 0.35 + 0.65 * line); shine = 0.75; hide = 0.55; }
  else if (kind == 5.0) { float heat = smoothstep(1.0, 0.15, y); edge = 0.0; body = smoothstep(0.0, 0.12, y) * (0.65 + 0.5 * streak); c = mix(ca, mix(cb, vec3(1.0), 0.5), clamp(heat * (0.6 + 0.6 * streak) + tip, 0.0, 1.0)); shine = 1.15; hide = 0.7; }
  else if (kind == 6.0) { edge = smoothstep(0.86, 0.93, y); body = 0.3 * pow(y, 4.0); c = mix(ca, vec3(1.0), clamp(edge + tip, 0.0, 1.0)); shine = 1.0 + 0.9 * edge; hide = 0.6; }
  else if (kind == 7.0) { edge = smoothstep(0.80, 0.95, y); float arc = smoothstep(0.05, 0.0, abs(y - 0.35 - 0.5 * vn(vec3(at.x * 14.0, floor(t * 22.0), seed + 4.0)))); body = 0.25 * y + arc; c = mix(ca, vec3(1.0), clamp(edge + arc * 0.8 + tip, 0.0, 1.0)); shine = 0.9 + 0.9 * edge + 0.5 * arc; hide = 0.6; }
  float k = clamp(edge + body * 0.8 + tip, 0.0, 1.0) * on * left * late, v = k * shine * light; k *= hide; OUT; }`;
const BROAD = { steel: 0.5, heavy: 0.82, saw: 0.5, dark: 0.62, wind: 0.78, flame: 0.8, thin: 0.5, thunder: 0.6 };
// one stroke: { roll, side, k, look, span, lean, y, wait }
export function stroke(v, s, o, size, quick = 0.14, stay = 0.45) {
  const flip = new THREE.Group(), turned = new THREE.Group(), g = flip, list = [], level = Math.cos(o.roll) ** 2;
  const bow = (k, wide, late, off) => {
    const m = v.mesh(v.shape('bow', () => new THREE.PlaneGeometry(1, 1, 48, 6)), paint(ARC, WAY, { go: 0, wide, span: o.span || 2.7, look: BLADE[o.look] ?? 0, seed: s.seed * 3.1 + o.roll * 5 + off, ca: s.ca.clone().lerp(WHITE, 0.08), cb: s.cb }), 886, THREE.DoubleSide);
    // (it bows away from one who strikes, as an arm's swing does: a level one lies flat)
    m.rotation.x = -(o.lean ?? 0.8 + 0.5 * level); m.position.set(0, off, -off); turned.add(m); list.push({ m, k, late });
  };
  bow(1, BROAD[o.look] ?? 0.5, 0, 0);
  if (o.look !== 'thin') bow(0.82, (BROAD[o.look] ?? 0.5) * 0.4, 0.05, 0.1);
  turned.rotation.z = o.roll; flip.scale.x = o.side; flip.position.y = o.y || 0; flip.add(turned);
  g.go = t => { for (const { m, k, late } of list) { const at = t - late, on = clamp01(at / quick), gone = clamp01((at - quick) / stay), u = m.material.uniforms; m.visible = at > 0 && gone < 1; u.go.value = on; u.open.value = 1 - gone; m.scale.setScalar(size * o.k * k * (0.9 + 0.12 * out3(on) + 0.08 * gone)); } };
  return g;
}

// ---- weapons of light --------------------------------------------------------------------------------------
// each as an outline, 1 high from the hand's end (y 0) to the point (y 1); the guillotine's edge is at y 0
const OUTLINE = {
  sword: [[-0.012, 0], [0.012, 0], [0.012, 0.2], [0.13, 0.205], [0.13, 0.235], [0.034, 0.24], [0.03, 0.88], [0, 1], [-0.03, 0.88], [-0.034, 0.24], [-0.13, 0.235], [-0.13, 0.205], [-0.012, 0.2]],
  greatsword: [[-0.014, 0], [0.014, 0], [0.014, 0.22], [0.16, 0.2], [0.17, 0.235], [0.06, 0.27], [0.055, 0.4], [0.066, 0.62], [0.056, 0.88], [0, 1], [-0.056, 0.88], [-0.066, 0.62], [-0.055, 0.4], [-0.06, 0.27], [-0.17, 0.235], [-0.16, 0.2], [-0.014, 0.22]],
  katana: [[-0.012, 0], [0.012, 0.002], [0.006, 0.22], [0.04, 0.222], [0.04, 0.238], [0.012, 0.24], [0.0, 0.5], [0.012, 0.78], [0.05, 1], [-0.006, 0.93], [-0.026, 0.75], [-0.034, 0.5], [-0.018, 0.24], [-0.045, 0.238], [-0.045, 0.222], [-0.02, 0.22]],
  spear: [[-0.011, 0], [0.011, 0], [0.011, 0.68], [0.06, 0.71], [0.022, 0.745], [0.045, 0.82], [0, 1], [-0.045, 0.82], [-0.022, 0.745], [-0.06, 0.71], [-0.011, 0.68]],
  arrow: [[-0.05, 0], [0, 0.05], [0.05, 0], [0.05, 0.16], [0.01, 0.2], [0.01, 0.86], [0.05, 0.84], [0, 1], [-0.05, 0.84], [-0.01, 0.86], [-0.01, 0.2], [-0.05, 0.16]],
  axe: [[-0.018, 0], [0.018, 0], [0.018, 0.62], [0.12, 0.66], [0.24, 0.54], [0.33, 0.62], [0.37, 0.78], [0.33, 0.94], [0.24, 1], [0.12, 0.88], [0.018, 0.9], [0.018, 0.97], [-0.018, 0.97], [-0.018, 0.9], [-0.11, 0.84], [-0.11, 0.72], [-0.018, 0.68]],
  scythe: [[-0.014, 0], [0.014, 0], [0.014, 0.88], [0.12, 0.93], [0.28, 0.91], [0.42, 0.82], [0.54, 0.64], [0.46, 0.88], [0.32, 1], [0.12, 1.03], [-0.03, 0.98]],
  guillotine: [[-0.5, 0.3], [0.5, 0], [0.5, 1], [0.3, 1], [0.26, 0.9], [-0.26, 0.9], [-0.3, 1], [-0.5, 1]],
  shield: [[0, 0], [0.2, 0.16], [0.36, 0.44], [0.4, 0.86], [0.2, 0.92], [0, 1], [-0.2, 0.92], [-0.4, 0.86], [-0.36, 0.44], [-0.2, 0.16]],
};
export const KINDS = Object.keys(OUTLINE);
const solid = kind => () => {
  const shape = new THREE.Shape(OUTLINE[kind].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.009, bevelOffset: -0.004, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -0.006);
};
const ghost = (v, s, kind) => v.mesh(v.shape(`spirit-${kind}`, solid(kind)), paint('varying vec3 on; varying float rim, flat_; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); flat_ = abs(normal.z); rim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
  `varying vec3 on; varying float rim, flat_; void main() { float n = fbm(vec3(on.x * 14.0, on.y * 5.0 - t * 1.4, seed)), gone = 1.0 - open, rag = vn(vec3(on.xy * vec2(46.0, 34.0), seed + 3.0)) * 0.7 + 0.3 * vn(vec3(on.xy * 110.0, seed)); if (rag < gone * 1.05 - 0.05 || on.y > go * 1.15) discard;
    float burn = smoothstep(0.10, 0.0, rag - gone * 1.05 + 0.05) * step(0.01, gone) * 0.6, rise = smoothstep(0.12, 0.0, go * 1.15 - on.y) * step(go, 0.99), edge = 1.0 - smoothstep(0.2, 0.6, flat_), grain = 0.5 + 0.5 * sin(on.y * 9.0 + on.x * 26.0 + n * 5.0 - t * 5.0);
    float fade = 1.0 - 0.75 * gone, hot = clamp(edge * 0.85 + burn + rise + 0.22 * pow(grain, 6.0) + 0.4 * pow(rim, 3.0), 0.0, 1.0), v = (0.3 + 0.35 * n + 0.45 * hot) * light * faint * fade, k = (0.62 + 0.25 * hot) * faint * fade; vec3 c = mix(ca * (0.55 + 0.7 * n), cb, hot * 0.85); OUT; }`,
  { go: 0, seed: Math.random() * 9, faint: 1, ca: s.ca, cb: s.cb }), 885, THREE.DoubleSide);
const SPIN = new THREE.Quaternion(), LIE = new THREE.Vector3(), AX = new THREE.Vector3();
// what each does: (m: the weapon, t: s since it is there, o: { up (the height struck at), far (m to whoever strikes), hold (s it is
// drawn back), i }, d: art-moves.js spirits) - it places m, and says how much of it is left (0-1)
export const DOES = {
  // raised before one, and brought down: along the line of a cut, or onto whoever is there (ahead: m nearer to them)
  chop(m, t, o, d) {
    const k = clamp01((t - o.hold) / 0.15), a = -0.12 - 0.1 * clamp01(t / Math.max(0.01, o.hold)) + (1.72 + (d.over || 0)) * k * k, w = o.w, near = d.ahead || 0;
    m.position.set(w * (0.62 - 0.5 * k), Math.max(0.8, o.up - 0.3) * (1 - 0.35 * k) + 0.25, o.far - 1 - near); m.rotation.set(-a, w * 0.9 * (1 - k * 0.9), 0, 'YXZ'); m.scale.setScalar(d.size);
    return 1 - clamp01((t - o.hold - 0.22) / 0.4);
  },
  // it hangs over them, and drops
  fall(m, t, o, d) {
    const k = clamp01((t - o.hold) / 0.14), pommel = d.kind === 'pommel', y = d.high * (1 - k * k) + (k >= 1 ? 0.03 * Math.exp(-(t - o.hold - 0.14) * 9) * Math.sin(t * 60) : 0) - (pommel ? 0 : 0.35 * k);
    m.position.set(0, y, -(o.open ? d.beyond || 0 : 0)); m.rotation.set(0, o.w * d.yaw + (1 - clamp01(t / Math.max(0.01, o.hold))) * 0.5, 0); m.scale.setScalar(d.size);
    return 1 - clamp01((t - o.hold - 0.5) / 0.5);
  },
  // swung right round one, at arm's length
  whirl(m, t, o, d) {
    const k = clamp01(t / d.time), a = o.w * (smooth(k) * d.turns * 2 * PI - 0.9) - o.i * o.w * 0.22;
    const b = a + o.w * 1.05;
    // (it leads with the edge, the point trailing: seen from within, all of its length goes by)
    LIE.set(Math.sin(a), 0, -Math.cos(a)); AX.set(-Math.sin(b), 0.1 * Math.sin(a), Math.cos(b)).negate().normalize(); m.position.set(LIE.x * 1.5, 0.95 + 0.22 * Math.sin(a), o.far + LIE.z * 1.5); m.quaternion.setFromUnitVectors(UP, AX); SPIN.setFromAxisAngle(UP, a + PI / 2); m.quaternion.multiply(SPIN); m.scale.setScalar(d.size);
    return (1 - clamp01((t - d.time) / 0.3)) * (1 - o.i * 0.3);
  },
  // thrown from over one's shoulders, one after another: it goes in, and stays a moment
  fly(m, t, o, d) {
    const at = t - o.i * 0.07, k = clamp01((at - 0.12) / 0.13), b = (o.i / Math.max(1, d.n - 1) - 0.5) * 2.4, from = LIE.set(Math.sin(b) * 2.3, o.up + 0.9 + 1.5 * Math.cos(b), o.far * 0.55 + 0.6);
    AX.set(Math.sin(o.i * 2.4) * 0.35, Math.max(0.35, o.up * (0.5 + 0.35 * Math.cos(o.i * 1.9))), -0.25 + 0.3 * Math.cos(o.i * 4)).sub(from); const far = AX.length(); AX.divideScalar(far);
    m.position.copy(from).addScaledVector(AX, k * k * far - d.size); m.quaternion.setFromUnitVectors(UP, AX); m.scale.setScalar(d.size);
    return at < 0 ? 0 : clamp01(at / 0.05) * (1 - clamp01((at - 0.42) / 0.35));
  },
  // struck out of a hand: up and away, turning
  toss(m, t, o, d) {
    const at = t - 0.1, w = o.w * (d.side || 1);
    m.position.set(w * (0.3 + 1.5 * at), o.up + 4.4 * at - 4.6 * at * at, -0.5 - 0.9 * at); m.rotation.set(at * 5, at * 2.5, -w * at * 13); m.scale.setScalar(d.size);
    return at < 0 ? 0 : 1 - clamp01((at - 0.6) / 0.4);
  },
  // nailed into the ground about them, aslant
  plant(m, t, o, d) {
    const at = t - 0.06 - o.i * 0.06, k = clamp01(at / 0.1), a = o.i * 2 * PI / d.n + 0.5, r = 0.62; AX.set(-Math.cos(a) * 0.42, -1, -Math.sin(a) * 0.42).normalize();
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r).addScaledVector(AX, 0.28 - d.size - 3.5 * (1 - k)); m.quaternion.setFromUnitVectors(UP, AX); m.scale.setScalar(d.size);
    return at < 0 ? 0 : 1 - clamp01((at - 0.85) / 0.4);
  },
  // gone through them: the blade seen on the way, again and again
  dash(m, t, o, d) {
    const at = t - o.i * 0.04, k = clamp01(at / 0.1), z = o.far * 0.7 - k * (o.far * 0.7 + 1.6 - o.i * 0.9);
    m.position.set(o.w * 0.25, o.up - 0.1, z + d.size * 0.5); AX.set(-o.w * 0.35, 0.12, -1).normalize(); m.quaternion.setFromUnitVectors(UP, AX); m.scale.setScalar(d.size);
    return at < 0 ? 0 : (1 - clamp01((at - 0.12) / 0.3)) * (1 - 0.22 * o.i);
  },
  // a hook drawn in across, level
  reap(m, t, o, d) {
    const k = clamp01((t - o.hold) / 0.18), a = o.w * (1.25 - 2.1 * smooth(k)); m.position.set(Math.sin(a) * 0.5, o.up + 0.3, o.far * 0.3); AX.set(Math.sin(a), 0.02, -Math.cos(a)).normalize();
    m.quaternion.setFromUnitVectors(UP, AX); SPIN.setFromAxisAngle(UP, o.w > 0 ? a + PI : a); m.quaternion.multiply(SPIN); m.scale.setScalar(d.size);
    return 1 - clamp01((t - o.hold - 0.16) / 0.25);
  },
};
function spirits(v, s, d) {
  const g = new THREE.Group(), n = d.does === 'whirl' ? 3 : d.does === 'fly' || d.does === 'plant' || d.does === 'dash' ? d.n : 1, pommel = d.kind === 'pommel', hold = drawn(s), w = s.turn < 0 ? -1 : 1;
  const list = Array.from({ length: n }, () => { const m = ghost(v, s, pommel ? 'greatsword' : d.kind); g.add(m); return m; });
  g.go = (t, up, far) => list.forEach((m, i) => { const left = DOES[d.does](m, t - (d.wait || 0), { up, far, hold, i, w, open: !s.foe }, d), u = m.material.uniforms; m.visible = left > 0.01; u.open.value = d.does === 'whirl' && i ? 1 - (1 - left) * 0.6 : left; u.faint.value = d.does === 'whirl' && i ? 0.5 - 0.15 * i : 1; u.go.value = hold ? clamp01((t - (d.wait || 0)) / (hold * 0.6)) : 1; });
  return g;
}

// ---- cuts that open late ---------------------------------------------------------------------------------
const CUTS = {
  web: () => Array.from({ length: 11 }, (_, i) => { const a = i * 2.39996, y = ((i * 0.618) % 1) * 1.7 - 0.75, l = 1.1 + 0.7 * ((i * 0.37) % 1), t = ((i * 0.83) % 1) * 2.4 - 1.2; return [[Math.cos(a) * 0.35 - Math.cos(t) * l, y - Math.sin(t) * l * 0.7, Math.sin(a) * 0.4 - 0.3], [Math.cos(a) * 0.35 + Math.cos(t) * l, y + Math.sin(t) * l * 0.7, Math.sin(a) * 0.4 + 0.3], i * 0.018]; }),
  star: () => Array.from({ length: 5 }, (_, i) => { const p = j => [Math.sin(j * 4 * PI / 5) * 1.05, Math.cos(j * 4 * PI / 5) * 1.05, 0.25]; return [p(i), p(i + 1), 0.08 + i * 0.1]; }),
  neck: () => [[[-1.9, 0.62, 0.2], [1.9, 0.5, 0.2], 0], [[1.5, 0.66, 0.1], [-1.5, 0.42, 0.1], 0.05]],
  draw: () => [[[-2.9, -1.5, 0.7], [2.9, 1.75, -0.5], 0.24]],
  bloom: () => Array.from({ length: 8 }, (_, i) => { const a = i * PI / 8 + 0.2, l = i % 2 ? 1 : 1.6; return [[-Math.cos(a) * l, -Math.sin(a) * l, 0.15], [Math.cos(a) * l, Math.sin(a) * l, 0.15], i * 0.02]; }),
  triangle: () => { const p = [[0, 1.15, 0.2], [-1.15, -0.7, 0.2], [1.15, -0.7, 0.2]]; return [0, 1, 2].map(i => [p[i], p[(i + 1) % 3], i * 0.045]); },
};
export const cutsOf = kind => CUTS[kind]();
const cutShape = kind => () => {
  const list = cutsOf(kind), a = [], b = [], c = [], when = [], index = [];
  list.forEach(([p, q, t], i) => { for (const [x, y] of [[0, -1], [1, -1], [0, 1], [1, 1]]) { a.push(...p); b.push(...q); c.push(x, y, 0); when.push(t); } index.push(...[0, 1, 2, 2, 1, 3].map(j => i * 4 + j)); });
  const g = new THREE.BufferGeometry(); for (const [name, l, n] of [['position', c, 3], ['from', a, 3], ['to', b, 3], ['when', when, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
  g.setIndex(index); return g;
};
const glints = (v, s, kind) => v.mesh(v.shape(`cuts-${kind}`, cutShape(kind)), paint('attribute vec3 from, to; attribute float when; varying vec2 at; varying float age; void main() { vec4 a = modelViewMatrix * vec4(from, 1.0), b = modelViewMatrix * vec4(to, 1.0), p = mix(a, b, position.x); vec2 l = normalize(b.xy - a.xy + vec2(1e-5)); at = vec2(position.x, position.y); age = go - when; p.xy += vec2(-l.y, l.x) * position.y * 0.055; gl_Position = projectionMatrix * p; }',
  `varying vec2 at; varying float age; void main() { float run = clamp(age / 0.07, 0.0, 1.0), left = 1.0 - smoothstep(0.12, 0.5, age), taper = pow(max(0.0, sin(clamp(at.x, 0.0, 1.0) * 3.14159)), 0.5), d = abs(at.y) / max(0.02, taper * (0.35 + 0.65 * left)), on = step(at.x, run) * step(0.0, age); if (on * left < 0.004) discard;
    float core = smoothstep(0.38, 0.10, d), v = (core * 1.9 + smoothstep(1.0, 0.2, d) * 0.7) * on * left * light, k = v * 0.6; vec3 c = mix(ca, vec3(1.0), core); OUT; }`, { go: -1, ca: s.ca }), 890, THREE.DoubleSide);

// ---- light standing up along the line of a great cut, one after another -------------------------------------
const spouts = (v, s, { n, high }) => v.mesh(v.shape(`spouts-${n}`, () => {
  const p = [], when = [], index = []; for (let i = 0; i < n; i++) { for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(x, y, 0); when.push((i + 0.5) / n); } index.push(...[0, 1, 2, 2, 1, 3].map(j => i * 4 + j)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('when', new THREE.Float32BufferAttribute(when, 1)); g.setIndex(index); return g;
}), paint('attribute float when; varying vec2 at; varying float age, no, near; void main() { age = go - when * len / fast; no = when * 17.0; at = position.xy; float up = clamp(age / 0.10, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(0.0, position.y * high * (0.7 + 0.5 * fract(no * 3.7)) * up, -when * len, 1.0); near = smoothstep(0.6, 3.5, -mv.z); mv.x += position.x * 0.62 * (0.8 + 0.4 * fract(no * 1.9)); gl_Position = age > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }',
  `varying vec2 at; varying float age, no, near; void main() { float left = 1.0 - smoothstep(0.12, 0.65, age), n = fbm(vec3(at.x * 3.0, at.y * 3.0 - age * 6.0, no)), thin = 0.10 + 0.55 * (1.0 - at.y) * left, d = abs(at.x) / thin, body = smoothstep(1.0, 0.0, d + 0.6 * (n - 0.5)) * smoothstep(1.0, 0.55, at.y + 0.3 * (n - 0.5)), v = body * (0.55 + 0.9 * smoothstep(0.5, 0.0, d)) * left * light * (0.3 + 0.7 * near), k = v * 0.55; if (k < 0.004) discard; vec3 c = mix(ca, mix(cb, vec3(1.0), 0.5), smoothstep(0.75, 0.1, d)); OUT; }`,
  { go: -1, len: 8, fast: LAND.cut.speed, high, ca: s.ca, cb: s.cb }), 885, THREE.DoubleSide);

// ---- a point that bores in, turning ------------------------------------------------------------------------
const drill = (v, s) => v.mesh(v.pipe, paint('varying vec2 at; varying float rim; void main() { float h = position.y, a = atan(position.z, position.x), turn = a + h * 9.0 - t * 26.0, r = (1.0 - h) * (0.55 + 0.45 * pow(0.5 + 0.5 * sin(turn * 2.0), 2.0)); vec4 mv = modelViewMatrix * vec4(cos(a) * r, h, sin(a) * r, 1.0); at = vec2(turn, h); rim = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
  `varying vec2 at; varying float rim; void main() { float ridge = pow(0.5 + 0.5 * sin(at.x * 2.0), 3.0), on = step(at.y, go) * smoothstep(0.0, 0.25, at.y), n = vn(vec3(at.x * 2.0, at.y * 9.0, t * 6.0)), left = smoothstep((1.0 - open) * 1.2 - 0.2, (1.0 - open) * 1.2, n), k = (0.26 + 0.65 * ridge) * on * left, v = k * (0.6 + 1.3 * ridge) * light; vec3 c = mix(ca * 0.8, vec3(1.0), ridge * (0.45 + 0.5 * at.y)); OUT; }`, { go: 0, ca: s.ca }), 886, THREE.DoubleSide);

// ---- where it strikes --------------------------------------------------------------------------------------
const pane = (v, s, bind) => v.mesh(v.square, paint(PLAIN, bind
  ? 'varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), shut = 0.36 + 0.6 * (1.0 - go), ring = smoothstep(0.05, 0.0, abs(r - shut)) + 0.6 * smoothstep(0.03, 0.0, abs(r - shut * 0.82)), link = step(0.45, fract(a * 3.8197 + t)) * smoothstep(0.10, 0.0, abs(r - shut * 0.91)), v = (ring + link * 0.8) * open * light * smoothstep(1.0, 0.9, r), k = v * 0.6; vec3 c = mix(ca, cb, ring); OUT; }'
  : 'varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), n = fbm(vec3(at * 4.0, t * 2.0)), front = go * 0.95, band = smoothstep(0.16, 0.0, abs(r - front)) * (0.4 + 0.9 * n), ray = pow(abs(cos(a * 5.5 + n)), 18.0) * smoothstep(front, front * 0.3, r) * smoothstep(1.0, 0.2, r), v = (band + ray * 0.7) * (1.0 - go) * open * light * smoothstep(1.0, 0.85, r), k = v * 0.65; vec3 c = mix(ca, cb, clamp(band, 0.0, 1.0)); OUT; }',
  { go: 0, ca: s.ca.clone().lerp(WHITE, bind ? 0.1 : 0.35), cb: s.cb }), 884, THREE.DoubleSide);
const star = (v, s) => v.mesh(v.square, paint(FACING, 'varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x) + 0.4, ray = pow(abs(cos(a * 3.0)), 30.0) * smoothstep(1.0, 0.05, r), v = (ray * 0.9 + 1.6 * pow(max(0.0, 1.0 - r * 1.7), 2.0)) * open * light * 1.4, k = v * 0.5; vec3 c = mix(ca, vec3(1.0), smoothstep(0.7, 0.0, r)); OUT; }', { ca: s.cb }), 889);
const PETALS = { petal: { count: 44, size: 0.05, rate: 0.5, stretch: 0.012 }, leaf: { count: 60, size: 0.045, rate: 0.75, stretch: 0.02 }, feather: { count: 40, size: 0.055, rate: 0.4, stretch: 0.03 } };

// everything an art shows beside its strokes: a group with go(s)
export function beside(v, s) {
  const M = s.move, g = new THREE.Group(), parts = [], hold = drawn(s), up = s.up ?? 1.1, far = Math.max(1.4, s.me && s.hit ? Math.hypot(s.me.x - s.hit.x, s.me.z - s.hit.z) : 2.2), high = Math.max(0.6, s.form === 'thrust' || s.form === 'sweep' || s.form === 'cut' ? 1.15 : up);
  const put = (m, go) => { g.add(m); parts.push(go); return m; }, fell = hold + (LAND[s.form]?.fall || 0.05);
  g.quaternion.copy(facing(s));
  const cuts = strokesOf(s.form, s, s.n || 1);
  for (const d of M.spirits || []) {
    if (d.each) cuts.slice(0, 4).forEach(c => { const m = put(spirits(v, { ...s, turn: c.side, move: { draw: 0.09 }, quick: false }, d), t => m.go(t - c.wait + 0.2, high, far)); m.rotation.z = -c.side * Math.max(0, PI / 2 + c.roll) * 0.8; });
    else { const m = put(spirits(v, s, d), t => m.go(t, high, far)); }
  }
  if (hold > 0.12) { const m = put(v.motes('hole', { count: 46, size: 0.016, reach: 1.1, high: 1, rate: 1 / hold, stretch: 0.03, once: 1, a: s.ca, b: s.cb }), t => { m.visible = t < hold * 1.1; }); m.position.set(0.3 * (s.turn || 1), 1.35, far - 2.1); }
  if (M.glints) { const m = put(glints(v, s, M.glints), t => { m.material.uniforms.go.value = t - (M.late || (M.glints === 'draw' ? 0 : fell)); }); m.position.y = M.glints === 'draw' ? 1.3 : high; if (s.turn < 0) m.scale.x = -1; }
  if (M.spouts && s.form === 'cut') { const m = put(spouts(v, s, M.spouts), t => { const u = m.material.uniforms; u.go.value = t - hold; u.len.value = s.len || 6; }); m.position.set(0, 0.02, far - 0.6); }
  if (M.drill) { const m = put(drill(v, s), t => { const u = m.material.uniforms; u.go.value = clamp01(t / 0.16) * 1.05; u.open.value = 1 - clamp01((t - 0.3) / 0.35); m.visible = t < 0.65; }); m.position.set(0.25, high + 0.1, far - 0.7); m.rotation.x = -PI / 2; m.scale.set(0.42, far + 0.6, 0.42); }
  if (M.burst) {
    const bind = M.burst === 'bind', m = put(pane(v, s, bind), t => { const k = clamp01((t - fell) / (bind ? 0.35 : 0.5)), u = m.material.uniforms; m.visible = t > fell && (bind || k < 1); u.go.value = bind ? smooth(k) : out3(k); u.open.value = bind ? 1 - clamp01((t - 1) / 0.35) : 1; });
    m.rotation.x = -PI / 2; m.position.y = 0.08; m.scale.setScalar(bind ? 1.5 : 2.7);
    if (!bind) { const w = put(pane(v, s, false), t => { const k = clamp01((t - fell) / 0.32); w.visible = t > fell && k < 1; w.material.uniforms.go.value = out3(k); w.material.uniforms.open.value = 1; }); w.position.y = high; w.scale.setScalar(1.7); const f = put(star(v, s), t => { const k = clamp01((t - fell) / 0.2); f.visible = t > fell && k < 1; f.scale.setScalar(0.5 + 1.1 * k); f.material.uniforms.open.value = 1 - k; }); f.position.y = high; }
  }
  if (M.motes) { const m = put(v.motes('fall', { ...PETALS[M.motes], reach: 1.9, high: 2.3, once: 1, a: s.ca, b: s.cb }), t => { const u = m.material.uniforms; m.visible = t > fell; u.t.value = Math.max(0, t - fell); u.open.value = clamp01((s.life - t) / 0.4); }); m.position.y = 0.05; }
  if (M.gust) { const m = put(v.motes('tornado', { count: 90, size: 0.045, reach: 2.6, high: 1.7, rate: 1.1, stretch: 0.05, once: 1, a: s.cb, b: DUST }), t => { m.visible = t > fell; m.material.uniforms.t.value = Math.max(0, t - fell); m.material.uniforms.open.value = clamp01((s.life - t) / 0.5); }); m.position.z = s.form === 'sweep' ? far : 0; }
  g.go = o => { const h = o.hit || o; g.position.set(h.x - o.x, h.y - o.y, h.z - o.z); for (const go of parts) go(o.t); };
  return g;
}
// one of each thing in here, only for their shaders (great-view.js sample)
export function samples(v, s) {
  const g = new THREE.Group();
  g.add(stroke(v, s, { roll: -0.5, side: 1, k: 1, look: 'steel' }, 1), ghost(v, s, 'sword'), glints(v, s, 'star'), spouts(v, s, { n: 6, high: 3 }), drill(v, s), pane(v, s, true), pane(v, s, false), star(v, s));
  g.step = () => {};
  return g;
}

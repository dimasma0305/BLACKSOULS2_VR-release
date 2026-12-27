// How the great spells look (world/great-forms.js has their numbers, combat/great-spells.js says what they do): LOOKS, one
// for each form - a group with step(dt, s) -, in the colours of the skill's own signature (s.ca, s.cb: spellart.js), its arms
// and its turn. Shaders on a few plain shapes; no lights and no pictures, nothing over the status window (order < 900).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAST, FORMS, GIFT, LAND, clamp01, holeSize, starAt, strokesOf } from './great-forms.js';
import { ARMS } from './arms-looks.js';
import { beside, samples, stroke } from './art-view.js';
import { beat } from './art-moves.js';
import { FACING, MOTES, PLAIN, bright, lying, motes, paint } from './spell-paint.js';

const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const C = hex => new THREE.Color(hex);
const SOLID = { depthWrite: true };
// a solid thing lit from above and a little from one side
export const FORM = 'varying vec3 on; varying vec3 nrm; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); nrm = normalize(mat3(modelMatrix) * normal); edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }';
export const LIT = 'float sun = 0.42 + 0.58 * max(0.0, dot(nrm, vec3(0.36, 0.86, 0.36)));';
const SHELL = 'varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); rim = 1.0 - abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }';
// comes in `a` s, goes in the last `b` s
export const span = (s, a = 0.2, b = 0.4) => Math.min(1, s.t / a) * clamp01((s.life - s.t) / b);

// one of each plain light, spark, smoke and line that skills throw about by the dozen (combat.js spawnGlow and the like). They
// are made and done away with as they come, and with the last of a kind its shader would go too
export function plainLights() {
  const g = new THREE.Group(), map = new THREE.DataTexture(new Uint8Array(4), 1, 1), quad = new THREE.PlaneGeometry(1, 1), line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]);
  map.needsUpdate = true; map.colorSpace = THREE.SRGBColorSpace;
  const look = { transparent: true, depthWrite: false, toneMapped: false };
  for (const fog of [true, false]) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ ...look, map, fog })), new THREE.Line(line, new THREE.LineBasicMaterial({ ...look, fog })));
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) for (const m of [map, null]) g.add(new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ ...look, side, map: m })));
  g.add(new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ toneMapped: false })));
  return g;
}

export class GreatView {
  constructor(parent) {
    this.root = new THREE.Group(); this.root.name = 'great-spells';
    parent.add(this.root);
    this.shown = new Map(); this.kept = new Map(); this.made = {};
    this.square = this.shape('square', () => new THREE.PlaneGeometry(2, 2));
    this.lawn = this.shape('lawn', () => new THREE.PlaneGeometry(2, 2, 90, 90));
    this.globe = this.shape('globe', () => new THREE.SphereGeometry(1, 32, 22));
    this.disc = this.shape('disc', () => new THREE.RingGeometry(0.12, 1, 72, 4));
    this.pipe = this.shape('pipe', () => new THREE.CylinderGeometry(1, 1, 1, 36, 22, true).translate(0, 0.5, 0));
    this.dots = this.shape('dots', () => {
      const g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(MOTES * 4);
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
      for (let i = 0; i < MOTES; i++) { seed[i * 4] = i; for (let k = 1; k < 4; k++) { const v = Math.sin(i * 12.9898 * k + k * 78.233) * 43758.5453; seed[i * 4 + k] = v - Math.floor(v); } }
      g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = MOTES;
      return g;
    });
  }
  shape(name, make) { return (this.made[name] ||= make()); }
  mesh(geometry, material, order, side = null) {
    const m = new THREE.Mesh(geometry, material);
    if (side !== null) material.side = side;
    m.renderOrder = order; m.frustumCulled = false;
    return m;
  }
  // lying on the floor, `size` m round
  floorMark(material, size, order = 880) {
    const m = this.mesh(this.lawn, lying(material), order, THREE.DoubleSide);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.scale.setScalar(size);
    return m;
  }
  motes(way, more) { return motes(this.dots, way, more); }
  tick(g, t, open) {
    const light = bright();
    g.traverse(o => { const u = o.material?.uniforms; if (u) { u.t.value = t; u.open.value = open; u.light.value = light; } });
  }
  // (one of each is put by: its shaders are not made anew the next time)
  drop(g, form) {
    g.removeFromParent();
    if (form && !this.kept.has(form)) { this.kept.set(form, g); return; }
    g.traverse(o => { if (o.isMesh) o.material.dispose(); });
  }
  // a form as it might be, only for its shaders (great-spells.js prepare). null: there is none that can be made so
  sample(form) {
    if (this.kept.has(form)) return this.kept.get(form);
    if (form === 'plain') { const g = plainLights(); this.kept.set(form, g); return g; }
    const s = { form, obj: { mp_cost: 0, repeats: 1, id: 0, damage: {} }, t: 0.1, k: 1, x: 0, y: 0, z: 0, life: 1, ca: C(0xffc890), cb: C(0xffffff), arms: 5, turn: 1, seed: 0.4, emblem: 0, dx: 0, dz: -1, n: 2, up: 1.1, len: 6, from: new THREE.Vector3(0, 1, 0), to: { x: 0, y: 1, z: -2 }, list: [{ x: 1, z: 0, y: 0, t: 0, k: 1, a: 0, lean: 0 }] };
    let g = null;
    try { g = form === 'arts' ? samples(this, s) : LOOKS[form](this, s); } catch { /* it asks for more than there is */ }
    this.kept.set(form, g);
    return g;
  }
  // a form as it is drawn, and what the skill shows of its own beside it (art-view.js)
  look(s) {
    const g = LOOKS[s.form](this, s);
    if (!s.move || s.move.plain) return g;
    const more = beside(this, s), step = g.step;
    g.add(more); g.step = (dt, o) => { step(dt, o); more.go(o); };
    return g;
  }
  update(dt, live) {
    for (const [s, g] of this.shown) if (!live.includes(s)) { this.shown.delete(s); this.drop(g, s.form); }
    for (const s of live) {
      let g = this.shown.get(s);
      if (!g) { this.shown.set(s, g = this.look(s)); this.root.add(g); }
      g.position.set(s.x, s.y, s.z);
      g.step(dt, s);
    }
  }
  dispose() {
    for (const g of [...this.shown.values(), ...this.kept.values()]) this.drop(g);
    this.shown.clear(); this.kept.clear();
    for (const g of Object.values(this.made)) g.dispose();
    this.made = {};
    this.root.removeFromParent();
  }
}

// ---- pieces several are made of ----------------------------------------------------------------------------
// a column standing up from the floor (scaled: width, height, width): flames, or - fire 0 - light
export const column = (v, a, b, fire = 0, order = 884) => v.mesh(v.pipe, paint(`varying vec2 at; varying float rim, far; void main() {
    float h = position.y, a = atan(position.z, position.x), r = mix(1.0, (1.12 - 0.55 * h) * (0.8 + 0.4 * vn(vec3(cos(a) * 1.5, sin(a) * 1.5 + seed, h * 3.0 - t * 3.0))), fire); vec3 p = vec3(cos(a) * r, h, sin(a) * r);
    vec4 mv = modelViewMatrix * vec4(p, 1.0); at = vec2(a, h); far = length(mv.xyz); rim = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float rim, far; void main() { float h = at.y, n = fbm(vec3(cos(at.x) * 1.7 + seed, sin(at.x) * 1.7, h * 3.2 - t * (0.5 + 2.6 * fire))), n2 = fbm(vec3(cos(at.x) * 5.0, sin(at.x) * 5.0 + seed, h * 8.0 - t * (0.8 + 4.0 * fire)));
    float flame = smoothstep(h * 0.75 - 0.05, h * 0.75 + 0.3, n * 0.75 + n2 * 0.35 - 0.08) * smoothstep(1.0, 0.7, h), shine = pow(1.0 - h, 1.3) * (0.45 + 0.7 * n), body = mix(shine * 0.62 * rim * rim, flame * smoothstep(0.0, 0.55, rim), fire) * (0.06 + 0.94 * smoothstep(1.2, 4.0, far));
    float v = body * open * light * (1.0 + 0.6 * fire), k = min(1.0, body * open * mix(0.45, 0.85, fire)); vec3 c = mix(ca, cb, clamp(n2 * 1.3 - 0.25 + 0.5 * (1.0 - h), 0.0, 1.0)); c = mix(c, vec3(1.0, 0.97, 0.88), fire * 0.55 * smoothstep(0.55, 0.8, n) * (1.0 - h)); OUT; }`,
  { ca: a, cb: b, fire, seed: Math.random() * 20 }), order, THREE.DoubleSide);
// a ring running out over the floor (go: 0-1), with the skill's arms in it
export const wave = (v, s, size, a = s.ca, b = s.cb) => v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > min(1.0, go + 0.12)) discard; float a = atan(at.y, at.x), n = fbm(vec3(at * 6.0, t)), ring = smoothstep(0.12, 0.0, abs(r - go)) * (0.6 + 0.8 * n);
    float ray = pow(abs(cos(a * arms * 0.5 + turn * (r * 3.0 - t))), 14.0) * smoothstep(go, go * 0.25, r) * 0.7, v = (ring + ray + 0.25 * smoothstep(go, 0.0, r)) * (1.0 - go * go) * open * light * smoothstep(1.0, 0.9, r), k = v * 0.6; vec3 c = mix(ca, cb, clamp(ring * 0.7 + n * 0.4, 0.0, 1.0)); OUT; }`,
  { ca: a, cb: b, arms: s.arms, turn: s.turn, go: 0 }), size);
// a thin bubble, brightest at its edge
export const shell = (v, a, b, order = 885) => v.mesh(v.globe, paint(SHELL, `varying vec3 on; varying float rim; void main() { if (on.y < -0.45) discard; float n = fbm(on * 3.0 + vec3(0.0, -t * 0.8, 0.0)), cell = smoothstep(0.06, 0.0, abs(fbm(on * 4.5 + 3.0) - 0.5));
    float v = (pow(rim, 2.2) * (0.6 + 0.8 * n) + cell * (0.07 + 0.35 * rim)) * open * light * smoothstep(-0.45, 0.0, on.y), k = v * 0.5; vec3 c = mix(ca, cb, clamp(n + pow(rim, 4.0) * 0.5, 0.0, 1.0)); OUT; }`, { ca: a, cb: b }), order, THREE.DoubleSide);
export const glowing = (v, a, b, size, order = 883) => { const m = v.mesh(v.square, paint(FACING, 'varying vec2 at; void main() { float r = length(at), v = pow(max(0.0, 1.0 - r), 2.4) * 1.3 * light * open, k = v * 0.5; vec3 c = mix(ca, cb, v); OUT; }', { ca: a, cb: b }), order); m.scale.setScalar(size); return m; };
// mist lying in soft heaps
const heaps = (v, a, b, r, thick) => [[0, 0.5, 0, 0.75, 0.7], [0.55, 0.4, 0.2, 0.55, 0.55], [-0.5, 0.42, 0.35, 0.55, 0.6], [0.1, 0.4, -0.6, 0.55, 0.5], [-0.35, 0.85, -0.25, 0.42, 0.45]].map(([x, y, z, w, h], i) => {
  const m = v.mesh(v.globe, paint(`varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position * (0.85 + 0.35 * vn(position * 2.0 + seed + t * 0.3)), 1.0); rim = abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    `varying vec3 on; varying float rim; void main() { float n = fbm(on * 2.2 + vec3(seed, t * 0.35, t * 0.2)), k = smoothstep(0.1, 0.9, rim * 0.8 + (n - 0.5) * 0.9) * thick * open, v = k * (0.7 + 0.3 * light); vec3 c = mix(ca, cb, smoothstep(0.3, 0.75, n)); OUT; }`, { ca: a, cb: b, seed: i * 4 + 1, thick }), 882);
  m.position.set(x * r, y * r * 0.6, z * r); m.scale.set(w * r, h * r * 0.75, w * r); return m;
});
// signs going round: 0 swords, 1 shields, 2 stars, 3 wings, 4 each in turn
const signs = (v, a, b, kind, n, { reach = 1.15, high = 1, size = 0.3, spin = 0.9 } = {}) => v.mesh(v.dots, paint(`attribute vec4 seed; varying vec2 at; varying float id, show; void main() {
    float i = seed.x, a = i / count * 6.2832 + t * spin, come = clamp(open * 1.7 - 0.7 * i / count, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(cos(a) * reach, high + sink * t + 0.1 * sin(t * 2.2 + i * 2.1), sin(a) * reach, 1.0);
    mv.xy += position.xy * size * (0.5 + 0.5 * come); at = position.xy; id = i; show = come * step(i, count - 0.5); gl_Position = show > 0.01 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
  `varying vec2 at; varying float id, show; float box(vec2 p, vec2 s) { vec2 d = abs(p) - s; return max(d.x, d.y); }
  void main() { vec2 p = at; float w = kind > 3.5 ? mod(id, 4.0) : kind, d;
    if (w < 0.5) d = min(min(max(abs(p.x) - 0.12 * smoothstep(0.98, 0.55, p.y), box(p - vec2(0.0, 0.28), vec2(0.2, 0.68))), box(p + vec2(0.0, 0.42), vec2(0.36, 0.06))), box(p + vec2(0.0, 0.66), vec2(0.06, 0.2)));
    else if (w < 1.5) d = max(abs(p.x) - 0.62 * sqrt(clamp((p.y + 0.92) / 1.0, 0.0, 1.0)), p.y - 0.72);
    else if (w < 2.5) { float a = atan(p.x, p.y); d = length(p) - (0.36 + 0.5 * pow(abs(cos(a * 2.5)), 5.0)); }
    else { vec2 q = vec2(p.x + 0.25 * p.y * p.y, p.y); d = abs(q.x) - 0.3 * sqrt(max(0.0, 1.0 - q.y * q.y)) * (0.8 + 0.2 * sin(q.y * 22.0)); }
    float line = smoothstep(0.09, 0.0, abs(d + 0.03)), fill = smoothstep(0.02, -0.04, d), v = (line * 1.2 + fill * 0.55 + 0.3 * exp(-max(0.0, d) * 7.0) * smoothstep(1.0, 0.7, length(at))) * show * light, k = max(fill * 0.7, v * 0.5) * show; if (v < 0.004) discard; vec3 c = mix(ca, cb, line * 0.8 + 0.2 * at.y); OUT; }`,
  { ca: a, cb: b, kind, count: n, reach, high, size, spin, sink: 0 }), 886);
const spike = v => v.shape('spike', () => {
  const parts = [[0, 0, 0.46, 1, 0], [0.42, 0.1, 0.24, 0.55, 0.3], [-0.3, 0.32, 0.22, 0.46, -0.32], [-0.18, -0.38, 0.2, 0.4, -0.2]].map(([x, z, r, h, lean]) => { const c = new THREE.ConeGeometry(r, h, 6, 5).translate(0, h / 2, 0); c.rotateZ(-lean); return c.translate(x, 0, z); });
  const out = mergeGeometries(parts); parts.forEach(p => p.dispose());
  const p = out.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), n = 1 + 0.16 * Math.sin(y * 17 + p.getX(i) * 9) * Math.cos(p.getZ(i) * 11); p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); }
  out.computeVertexNormals(); return out;
});
export const stone = v => v.shape('stone', () => {
  const g = new THREE.IcosahedronGeometry(1.05, 3), p = g.attributes.position, q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); q.multiplyScalar(1 + 0.2 * (Math.sin(q.x * 3.1 + 1) * Math.sin(q.y * 2.7 + 2) * Math.sin(q.z * 3.4) + 0.5 * Math.sin(q.x * 6.3 + q.y * 5.1) * Math.sin(q.z * 7.1 + 1))); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); return g;
});
// points standing up out of the ground, of ice or of stone
const spikes = (v, s, ice) => {
  const g = new THREE.Group(), items = s.list.map(p => {
    const m = v.mesh(spike(v), paint(FORM, ice ? `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float n = fbm(on * vec3(5.0, 3.0, 5.0)), vein = smoothstep(0.05, 0.0, abs(fbm(on * vec3(4.0, 7.0, 4.0) + 7.0) - 0.5)); vec3 c = mix(ca * 0.45, cb, clamp(n * 0.6 + edge * 0.75 + vein * 0.5, 0.0, 1.0)) * (0.6 + 0.6 * sun) + cb * hot; float k = 0.9 * open, v = k; OUT; }`
      : `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float n = fbm(on * vec3(7.0, 5.0, 7.0)), vein = smoothstep(0.06, 0.0, abs(fbm(on * vec3(4.0, 9.0, 4.0) + 7.0) - 0.5)) * hot; vec3 c = mix(vec3(0.1, 0.085, 0.08), vec3(0.4, 0.36, 0.32), n) * sun * 1.3 + ca * vein * 1.4; float k = open, v = open; OUT; }`, { hot: 1, ca: s.ca, cb: s.cb }, SOLID), 882);
    m.position.set(p.x - s.x, p.y - s.y, p.z - s.z); m.rotation.set(p.lean, p.a, p.lean * 0.6); g.add(m);
    return m;
  });
  g.step = (dt, o) => {
    v.tick(g, o.t, 1);
    items.forEach((m, i) => {
      const p = o.list[i], age = o.t - p.t, rise = o.rise || LAND.quake.rise, up = age < 0 ? 0 : Math.min(1, age / rise);
      const over = up < 1 ? up * (1.25 - 0.25 * up) : 1 + 0.06 * Math.exp(-(age - rise) * 6) * Math.cos((age - rise) * 24), h = (o.high || LAND.quake.high) * p.k * over * (1 - clamp01((o.t - o.life + 0.45) / 0.45));
      m.position.set(p.x - o.x, p.y - o.y, p.z - o.z);
      m.visible = h > 0.02; m.scale.set(1.15 * p.k, h, 1.15 * p.k); m.material.uniforms.hot.value = Math.exp(-Math.max(0, age) * 2.4) * (ice ? 0.6 : 1);
    });
  };
  return g;
};
// something drawn along +y put between two places (from: world; s: where it ends)
export const between = (o, s, from, to, wide) => { const way = v2.copy(to).sub(from), len = way.length() || 0.01; o.position.copy(from).sub(v1.set(s.x, s.y, s.z)); o.quaternion.setFromUnitVectors(UP, way.normalize()); o.scale.set(wide, len, wide); return len; };
const darkness = (v, s) => {
  const g = new THREE.Group(), mid = new THREE.Group();
  // (the light it bends: a thin burning ring round it, and the world dark about that)
  const halo = v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at) * 3.2, a = atan(at.y, at.x), ring = exp(-pow((r - 0.66) * 13.0, 2.0)) * 1.5 + 0.55 * exp(-max(0.0, r - 0.66) * 3.4) * step(0.62, r);
    float dark = smoothstep(3.1, 0.6, r) * 0.72, v = ring * light * (0.75 + 0.35 * sin(a + t * 0.8)) * open * smoothstep(3.2, 1.8, r), k = dark * open; vec3 c = mix(ca, vec3(1.0, 0.82, 0.55), smoothstep(0.9, 0.3, abs(r - 0.66) * 4.0)); OUT; }`, { ca: s.ca }), 881);
  halo.scale.setScalar(3.2);
  const core = v.mesh(v.globe, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), 882);
  core.scale.setScalar(0.62);
  const disc = v.mesh(v.disc, paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x) + t * 1.5 / (r * r + 0.12) * 0.55, n = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, r * 9.0 - t * 1.3)), n2 = fbm(vec3(cos(a) * 9.0, sin(a) * 9.0, r * 22.0));
    float body = smoothstep(0.27, 0.36, r) * pow(max(0.0, 1.0 - r), 0.8), v = body * (0.35 + 2.2 * n * n + 0.7 * n2 * n) * (1.0 + 0.45 * cos(atan(at.y, at.x))) * 1.7 * light * open, k = v * 0.85;
    vec3 c = mix(vec3(1.0, 0.86, 0.6), mix(vec3(0.95, 0.34, 0.2), ca, smoothstep(0.55, 0.95, r)), smoothstep(0.3, 0.62, r)); OUT; }`, { ca: s.ca }), 883, THREE.DoubleSide);
  disc.scale.setScalar(2.5); disc.rotation.set(-Math.PI / 2 + 0.3, 0.12, 0);
  const drawn = v.motes('hole', { count: 110, size: 0.045, reach: CAST.hole.reach, rate: 0.7, stretch: 0.03, a: s.ca, b: C(0xffd9a0) });
  const shade = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), w = sin(a * arms + log(max(r, 0.02)) * 7.0 + t * 5.0), k = smoothstep(1.0, 0.05, r) * 0.62 * open, v = smoothstep(0.55, 1.0, w) * smoothstep(1.0, 0.45, r) * smoothstep(0.06, 0.3, r) * 0.5 * open * light; vec3 c = ca; OUT; }`, { ca: s.ca, arms: s.arms }), CAST.hole.reach * 0.8);
  mid.add(halo, core, disc, drawn); g.add(shade, mid);
  g.step = (dt, o) => {
    const small = o.form === 'implode', k = Math.max(0.001, holeSize(o.t, o.life)) * (small ? 0.42 : o.k);
    mid.position.y = small ? o.up : CAST.hole.high; mid.scale.setScalar(k * (1 + 0.025 * Math.sin(o.t * 17))); disc.rotation.z += dt * 0.25;
    v.tick(g, o.t, k); shade.scale.setScalar(CAST.hole.reach * (small ? 0.3 : 0.8));
  };
  return g;
};
const dialFace = `float hand(float a, float l, float w) { vec2 d = vec2(cos(a), sin(a)); float u = dot(at, d); return smoothstep(w, w * 0.4, abs(at.x * d.y - at.y * d.x)) * step(0.0, u) * smoothstep(l, l - 0.03, u); }`;
const dial = (v, s, speed) => {
  const g = new THREE.Group(), R = FORMS[s.form].reach;
  const face = v.floorMark(paint(PLAIN, `varying vec2 at; ${dialFace} void main() { float r = length(at), a = atan(at.y, at.x), tick = abs(fract(a / 6.2831853 * 12.0 + 0.5) - 0.5) * r, small = abs(fract(a / 6.2831853 * 60.0 + 0.5) - 0.5) * r;
    float v = smoothstep(0.018, 0.0, abs(r - 0.96)) + 0.7 * smoothstep(0.012, 0.0, abs(r - 0.72)) + smoothstep(0.09, 0.05, tick) * step(0.76, r) * step(r, 0.92) + 0.4 * smoothstep(0.12, 0.05, small) * step(0.87, r) * step(r, 0.93) + hand(-t * speed + 1.57, 0.68, 0.022) + hand(-t * speed / 12.0 + 0.6, 0.45, 0.034) + 0.3 * exp(-r * 3.0);
    v *= light * open; float k = v * 0.65 + 0.2 * open * smoothstep(1.0, 0.8, r); vec3 c = mix(ca, cb, min(1.0, v * 0.6)); OUT; }`, { speed, ca: s.ca, cb: s.cb }), R);
  const about = v.motes(speed > 3 ? 'rise' : 'fall', { count: 60, size: 0.04, reach: R * 0.9, high: 2, rate: speed > 3 ? 1.6 : 0.3, stretch: speed > 3 ? 0.08 : 0.01, a: s.ca, b: s.cb });
  g.add(face, about);
  g.step = (dt, o) => { v.tick(g, o.t, span(o, 0.2, 0.6)); face.scale.setScalar(R * (0.5 + 0.5 * o.k)); };
  return g;
};

// ---- each form ---------------------------------------------------------------------------------------------
export const LOOKS = {
  ...ARMS,
  hole: darkness, implode: darkness,
  breath(v, s) {
    const g = new THREE.Group(), jet = new THREE.Group(), B = CAST.breath, hot = s.ca.r > s.ca.b ? 1 : 0;
    const mist = (wide, fast, thick) => v.mesh(v.pipe, paint(`varying vec2 at; varying float rim; void main() { float h = position.y, a = atan(position.z, position.x), r = wide * (0.03 + pow(h, 1.15)); vec4 mv = modelViewMatrix * vec4(cos(a) * r, h, sin(a) * r, 1.0); at = vec2(a, h); rim = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float rim; void main() { float a = at.x + t * 1.3, n = fbm(vec3(cos(a) * 1.8, sin(a) * 1.8, at.y * 5.0 - t * fast)), n2 = fbm(vec3(cos(a) * 5.0, sin(a) * 5.0, at.y * 13.0 - t * fast * 1.7));
        float body = smoothstep(0.26, 0.58, n * 0.8 + n2 * 0.4) * (0.55 + 0.45 * smoothstep(0.0, 0.5, rim)) * smoothstep(1.0, 0.75, at.y) * smoothstep(0.02, 0.2, at.y) * open, k = min(1.0, body * thick), v = k * mix(0.75 + 0.25 * light, light, hot); vec3 c = mix(ca, cb, smoothstep(0.25, 0.85, n2)); c = mix(c, vec3(1.0, 0.95, 0.8), hot * smoothstep(0.5, 0.0, at.y) * n); OUT; }`, { wide, fast, thick, ca: s.ca, cb: s.cb, hot }), 884, THREE.DoubleSide);
    const sparks = v.motes('jet', { count: 120, size: 0.03, reach: 1, high: 1, rate: 1.8, stretch: 0.03, a: s.ca, b: s.cb }), puffs = v.motes('jet', { count: 110, size: 0.34, reach: 1, high: 1, rate: 2.2, stretch: 0.02, a: s.cb, b: s.ca }), pool = wave(v, s, 1);
    jet.add(mist(0.62, 7, 1.25), mist(1, 5, 0.85)); g.add(pool, jet, puffs, sparks);
    const to = new THREE.Vector3();
    g.step = (dt, o) => {
      v.tick(g, o.t, span(o, 0.2, 0.35)); pool.material.uniforms.go.value = 0.55 + 0.2 * Math.sin(o.t * 6);
      const w = B.reach * o.k, len = between(jet, o, o.from, to.set(o.x, o.y + 0.3, o.z), w);
      for (const m of [sparks, puffs]) { m.position.copy(jet.position); m.quaternion.copy(jet.quaternion); m.material.uniforms.high.value = len; m.material.uniforms.reach.value = w * 0.85; } pool.scale.setScalar(w * 1.4);
    };
    return g;
  },
  tornado(v, s) {
    const g = new THREE.Group(), W = CAST.tornado, a = C(0x7c705e).lerp(s.ca, 0.25), b = C(0xd6ccb8).lerp(s.cb, 0.4);
    // (thin about the eye: one who stands in it must still see out)
    const funnel = (wide, fast, thick) => v.mesh(v.pipe, paint(`varying vec2 at; varying float rim, away; void main() { float h = position.y, a = atan(position.z, position.x), r = wide * (0.16 + 0.84 * pow(h, 1.5) + 0.3 * exp(-h * 14.0)) * (1.0 + 0.09 * sin(a * 2.0 + t * fast + h * 9.0));
        vec3 p = vec3(cos(a) * r + 0.32 * h * sin(t * 1.7 + h * 3.1), h * high, sin(a) * r + 0.32 * h * cos(t * 1.4 + h * 2.6)); vec4 mv = modelViewMatrix * vec4(p, 1.0); at = vec2(a, h); rim = 1.0 - abs(dot(normalize(normalMatrix * vec3(cos(a), -0.25, sin(a))), normalize(mv.xyz))); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float rim, away; void main() { float a = at.x + t * fast - at.y * 7.0, h = at.y, n = fbm(vec3(cos(a) * 1.7, sin(a) * 1.7, h * 5.0 - t * 1.1)), n2 = fbm(vec3(cos(a) * 4.0, sin(a) * 4.0, h * 26.0 - t * 2.0));
        float k = smoothstep(0.24, 0.58, n * 0.7 + n2 * 0.45) * (0.72 + 0.4 * rim) * smoothstep(1.0, 0.72, h) * smoothstep(0.0, 0.03, h) * thick * open * mix(0.14, 1.0, smoothstep(1.5, 5.5, away)), v = k; vec3 c = mix(ca, cb, clamp(n2 * 1.3 - 0.2 + hot * (0.6 - h), 0.0, 1.0)) * (0.35 + 0.95 * n * n2 * 2.0) * (1.0 + hot * 1.5 * light); OUT; }`, { wide, fast, thick, high: W.high, ca: a, cb: b, hot: 0 }), 881, THREE.DoubleSide);
    const layers = [funnel(W.reach * 0.62, 9, 1.25), funnel(W.reach * 0.95, 6.5, 0.95), funnel(W.reach * 1.35, 4.5, 0.55)];
    const dust = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x) - t * 5.0 + r * 5.0, n = fbm(vec3(cos(a) * 2.0, sin(a) * 2.0, r * 5.0 - t)), k = smoothstep(1.0, 0.35, r) * smoothstep(0.32, 0.7, n) * 0.75 * open, v = k; vec3 c = mix(ca, cb, n) * 0.85; OUT; }`, { ca: a, cb: b }), W.reach * 1.5);
    g.add(dust, ...layers, v.motes('tornado', { count: 110, size: 0.05, reach: W.reach, high: W.high, rate: 0.5, stretch: 0.02, a, b }));
    g.step = (dt, o) => {
      const k = span(o, 0.6, 0.7), z = o.k, near = 1 - Math.exp(-dt * 5);
      if (o.want) { a.lerp(o.want[0], near); b.lerp(o.want[1], near); for (const m of layers) m.material.uniforms.hot.value += (({ fire: 1, thunder: 0.9, ice: 0.45 }[o.whirl] || 0.25) - m.material.uniforms.hot.value) * near; }
      g.scale.set((0.4 + 0.6 * k) * z, (0.3 + 0.7 * k) * (0.5 + 0.5 * z), (0.4 + 0.6 * k) * z); v.tick(g, o.t, k);
    };
    return g;
  },
  inferno(v, s) {
    const g = new THREE.Group(), F = CAST.inferno, fires = [];
    for (const [at, d, n] of F.rings) for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + d * 2 + s.seed, m = column(v, s.ca, s.cb, 1), h = d ? 2 + 1.4 * Math.abs(Math.sin(i * 2.7 + s.seed)) : 5.2;
      m.position.set(Math.cos(a) * d * F.reach * s.k, 0, Math.sin(a) * d * F.reach * s.k); g.add(m); fires.push({ m, at: at + 0.02 * i, h: h * (0.6 + 0.4 * s.k), w: (d ? 0.62 : 1.15) * s.k });
    }
    const floor = wave(v, s, F.reach * 1.35 * s.k), embers = v.motes('blast', { count: 120, size: 0.1, reach: F.reach * 1.3, high: 5.5, rate: 0.6, stretch: 0.03, a: s.cb, b: s.ca });
    g.add(floor, embers);
    g.step = (dt, o) => {
      v.tick(g, o.t, span(o, 0.1, 0.5)); floor.material.uniforms.go.value = Math.min(0.92, o.t / 0.7); embers.scale.setScalar(o.k);
      for (const f of fires) { const age = o.t - f.at, up = clamp01(age / 0.16) * (1 - 0.35 * clamp01((age - 0.5) / 1.2)); f.m.visible = up > 0.01; f.m.scale.set(f.w * (0.6 + 0.4 * up), f.h * up, f.w * (0.6 + 0.4 * up)); }
    };
    return g;
  },
  pillar(v, s) {
    const g = new THREE.Group(), fire = column(v, s.ca, s.cb, 1), floor = wave(v, s, 1.7 * s.k), embers = v.motes('rise', { count: 70, size: 0.07, reach: 0.7, high: 3, rate: 1.1, stretch: 0.04, a: s.cb, b: s.ca });
    g.add(floor, fire, embers);
    g.step = (dt, o) => { const up = clamp01(o.t / 0.12) * (1 - 0.4 * clamp01((o.t - 0.3) / 0.9)); v.tick(g, o.t, span(o, 0.05, 0.5)); fire.scale.set(0.46 * o.k, 2.6 * o.k * up + 0.01, 0.46 * o.k); floor.material.uniforms.go.value = clamp01(o.t / 0.6); };
    return g;
  },
  thunder(v, s) {
    const g = new THREE.Group(), Z = CAST.thunder, cloud = new THREE.Group(), R = Z.wide * 1.25;
    const puffs = [[0, 0, 0, 0.82, 1.1, 0], [0.5, 0.15, 0.25, 0.5, 0.85, 4], [-0.46, 0.1, -0.28, 0.52, 0.9, 8], [-0.15, 0.5, 0.42, 0.45, 0.9, 12], [0.22, 0.55, -0.42, 0.46, 0.95, 16]].map(([x, y, z, w, h, seed]) => {
      const m = v.mesh(v.globe, paint(`varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.3 * vn(position * 2.2 + seed + t * 0.3)), 1.0); rim = abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
        `varying vec3 on; varying float rim; void main() { float n = fbm(on * 2.4 + seed + vec3(t * 0.2, 0.0, t * 0.15)), k = smoothstep(0.02, 0.6, rim + (n - 0.5) * 0.5) * 0.93 * open, v = k; vec3 c = mix(vec3(0.035, 0.04, 0.06), vec3(0.24, 0.27, 0.34), clamp(n * 0.7 + on.y * 0.55, 0.0, 1.0)) + mix(cb, vec3(0.8, 0.85, 1.0), 0.5) * flash * (0.25 + n) * smoothstep(0.7, -0.6, on.y); OUT; }`, { seed, flash: 0, cb: s.cb }), 881);
      m.position.set(x * R, y, z * R); m.scale.set(w * R, h, w * R); cloud.add(m); return m;
    });
    cloud.position.y = Z.high;
    const strip = v.shape('strip', () => new THREE.PlaneGeometry(2, 1, 1, 26).translate(0, 0.5, 0));
    const bolts = Array.from({ length: 6 }, () => v.mesh(strip, paint(`varying vec2 at; void main() { float y = position.y, amp = wild * (1.0 - y) * step(0.001, y) + 0.1; vec3 p = vec3((vn(vec3(y * 9.0, seed, 1.0)) - 0.5) * 2.0 * amp + (vn(vec3(y * 27.0, seed, 5.0)) - 0.5) * 0.5, y * high, (vn(vec3(y * 9.0, seed, 9.0)) - 0.5) * 2.0 * amp); if (y < 0.001) p = vec3(0.0); vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.x += position.x * wide; at = vec2(position.x, y); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; void main() { float d = abs(at.x), v = (smoothstep(0.16, 0.0, d) * 2.2 + 0.55 * exp(-d * 5.0) * smoothstep(1.0, 0.7, d)) * open * light, k = min(1.0, v) * 0.6; vec3 c = mix(ca, vec3(1.0), smoothstep(0.3, 0.0, d)); OUT; }`, { seed: 0, high: Z.high, wide: 0.3, wild: 0.9, ca: s.cb }), 886, THREE.DoubleSide));
    const shade = v.floorMark(paint(PLAIN, 'varying vec2 at; void main() { float k = smoothstep(1.0, 0.3, length(at)) * 0.42 * open, v = 0.0; vec3 c = vec3(0.0); OUT; }', {}), R * 1.1), mark = wave(v, s, 1.8 * s.k);
    g.add(shade, mark, cloud, ...bolts);
    g.step = (dt, o) => {
      const k = span(o, 0.45, 0.4), z = o.k;
      v.tick(g, o.t, k);
      // (it gathers over what stands there, however high)
      const over = Math.max(Z.high, (o.over || 0) + 2.6); cloud.position.y = over;
      cloud.scale.set(z * (0.4 + 0.6 * k), 0.4 + 0.6 * k, z * (0.4 + 0.6 * k));
      let glow = 0;
      // (each stroke: the great one and a thin branch beside it)
      bolts.forEach((m, i) => {
        const b = o.bolts[o.bolts.length - 1 - (i >> 1)], age = b ? o.t - b.t : 9, u = m.material.uniforms;
        m.visible = age < 0.32;
        if (!m.visible) return;
        m.position.set(b.x - o.x, b.y - o.y, b.z - o.z);
        u.high.value = over - (b.y - o.y);
        u.seed.value = b.seed + (i & 1) * 31 + Math.floor(age * 22) * 3.1; u.open.value = (1 - age / 0.32) * (0.65 + 0.35 * Math.sin(age * 90)) * (i & 1 ? 0.55 : 1); u.wide.value = (i & 1 ? 0.12 : 0.36) * z; u.wild.value = i & 1 ? 2 : 0.8;
        glow = Math.max(glow, 1 - age / 0.32);
      });
      const last = o.bolts.at(-1); mark.visible = !!last;
      if (last) { mark.position.set(last.x - o.x, last.y - o.y + 0.06, last.z - o.z); mark.material.uniforms.go.value = clamp01((o.t - last.t) / 0.5); }
      for (const p of puffs) p.material.uniforms.flash.value += (glow - p.material.uniforms.flash.value) * Math.min(1, dt * 30);
    };
    return g;
  },
  glacier(v, s) {
    const g = spikes(v, s, true), step = g.step, frost = v.motes('rise', { count: 90, size: 0.035, reach: 2.4, high: 1.8, rate: 0.4, stretch: 0.01, a: s.ca, b: s.cb });
    g.add(frost);
    g.step = (dt, o) => { step(dt, o); frost.material.uniforms.open.value = span(o, 0.4, 0.6); };
    return g;
  },
  quake: (v, s) => spikes(v, s, false),
  beam(v, s) {
    const g = new THREE.Group(), jet = new THREE.Group();
    const tube = (wide, core) => v.mesh(v.pipe, paint(`varying vec2 at; varying float rim; void main() { float h = position.y, a = atan(position.z, position.x), r = wide * (smoothstep(0.0, 0.4, h) * 0.86 + 0.14) * (1.0 + 0.1 * sin(h * 40.0 - t * 30.0)); vec4 mv = modelViewMatrix * vec4(cos(a) * r, h, sin(a) * r, 1.0); at = vec2(a, h); rim = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float rim; void main() { float n = fbm(vec3(cos(at.x) * 2.0, sin(at.x) * 2.0, at.y * 14.0 - t * 12.0)), body = mix(pow(rim, 1.5) * (0.25 + 0.9 * n), smoothstep(0.1, 0.6, rim), core) * open, v = body * light * (0.8 + 0.7 * core), k = body * (0.4 + 0.5 * core); vec3 c = mix(mix(ca, cb, n), vec3(1.0), core * 0.7 * rim); OUT; }`, { wide, core, ca: s.ca, cb: s.cb }), 884 + core, THREE.DoubleSide);
    const coil = v.motes('coil', { count: 120, size: 0.05, reach: 0.6, high: 10, rate: 0.7, stretch: 0.012, a: s.ca, b: s.cb }), end = glowing(v, s.ca, s.cb, 1.6), near = glowing(v, s.ca, s.cb, 0.5);
    jet.add(tube(0.42, 1), tube(1, 0)); g.add(jet, coil, end, near);
    const to = new THREE.Vector3();
    g.step = (dt, o) => {
      const k = span(o, 0.12, 0.3), len = between(jet, o, o.from, to.set(o.x, o.y, o.z), 0.5 * o.k * (o.scope === 1 ? 0.7 : 1) * (0.3 + 0.7 * k));
      v.tick(g, o.t, k); coil.position.copy(jet.position); coil.quaternion.copy(jet.quaternion); near.position.copy(jet.position);
      coil.material.uniforms.high.value = len; coil.material.uniforms.reach.value = 0.6 * o.k; end.scale.setScalar((1.5 + 0.25 * Math.sin(o.t * 40)) * o.k);
    };
    return g;
  },
  rain(v, s) {
    const g = new THREE.Group(), D = CAST.rain;
    const items = s.list.map(() => {
      const lance = v.mesh(v.globe, paint(SHELL, 'varying vec3 on; varying float rim; void main() { float e = pow(rim, 1.6), v = (0.35 + 1.1 * e) * open * light, k = 0.9 * open; vec3 c = mix(mix(ca * 0.35, cb, 1.0 - rim), vec3(1.0), 0.5 * smoothstep(0.3, -1.0, on.y)); OUT; }', { ca: s.ca, cb: s.cb }), 885), trail = v.motes('rise', { count: 26, size: 0.07, reach: 0.12, high: 2.6, rate: 2, stretch: 0.05, a: s.cb, b: s.ca }), mark = wave(v, s, 1.3 * s.k);
      g.add(lance, trail, mark); return { lance, trail, mark };
    });
    g.step = (dt, o) => {
      v.tick(g, o.t, 1);
      items.forEach((m, i) => {
        const p = o.list[i], k = (o.t - p.t) / D.fall, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z;
        const seen = k > 0 && k < 1.5, h = Math.max(0.55, D.high * (1 - clamp01(k)) + 0.55), fade = k < 1 ? clamp01(k * 4) : 1 - clamp01((k - 1) * 2);
        m.lance.visible = m.trail.visible = seen; m.lance.position.set(x, y + h, z); m.lance.scale.set(0.17 * o.k, 1.25 * o.k, 0.17 * o.k); m.trail.position.set(x, y + h, z); m.lance.material.uniforms.open.value = m.trail.material.uniforms.open.value = fade;
        m.mark.visible = k > 1; m.mark.position.set(x, y + 0.06, z); m.mark.material.uniforms.go.value = clamp01((k - 1) * D.fall / 0.5);
      });
    };
    return g;
  },
  stars(v, s) {
    const g = new THREE.Group(), S = CAST.stars, back = new THREE.Vector3(...S.from).normalize();
    const items = s.list.map(p => {
      const body = new THREE.Group(), rock = v.mesh(stone(v), paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { float n = fbm(on * 2.6 + 4.0), crack = smoothstep(0.1, 0.0, abs(n - 0.5)), lead = pow(max(0.0, dot(nrm, -back)), 1.4); vec3 c = mix(ca * 0.12 * (0.6 + n), cb, clamp(crack * 0.9 + lead * 0.85, 0.0, 1.0)) + vec3(1.0) * lead * crack; float v = 1.0, k = 1.0; OUT; }`, { back, ca: s.ca, cb: s.cb }, SOLID), 882);
      rock.scale.setScalar(0.62 * s.k); body.add(rock, glowing(v, s.ca, s.cb, 2.6 * s.k, 881), v.motes('trail', { count: 90, size: 0.4, reach: 6, rate: 1.6, stretch: 0.05, a: s.cb, b: s.ca, back }));
      const mark = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), ring = smoothstep(0.035, 0.0, abs(r - mix(0.96, 0.12, go))) + 0.4 * smoothstep(0.02, 0.0, abs(r - 0.97)), v = (ring + 0.55 * go * go * smoothstep(1.0, 0.0, r)) * light * (0.5 + 0.5 * go), k = v * 0.6; vec3 c = mix(ca, cb, go * (1.0 - r)); OUT; }`, { ca: s.ca, cb: s.cb, go: 0 }), S.reach * s.k);
      g.add(body, mark); return { body, rock, mark, p };
    });
    g.step = (dt, o) => {
      v.tick(g, o.t, 1);
      for (const { body, rock, mark, p } of items) {
        const t = o.t - p.t, seen = t > 0 && t < S.fall;
        body.visible = mark.visible = seen;
        if (!seen) continue;
        body.position.fromArray(starAt(t)).add(v1.set(p.x - o.x, p.y - o.y, p.z - o.z)); rock.rotation.x += dt * 3; rock.rotation.z += dt * 2;
        mark.position.set(p.x - o.x, p.y - o.y + 0.06, p.z - o.z); mark.material.uniforms.go.value = t / S.fall;
      }
    };
    return g;
  },
  // where a star struck
  blast(v, s) {
    const g = new THREE.Group(), R = LAND.blast.reach * s.k;
    const ball = v.mesh(v.globe, paint(`varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.16 * vn(position * 3.0 + t * 2.0)), 1.0); rim = abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      `varying vec3 on; varying float rim; void main() { float n = fbm(on * 3.2 + vec3(0.0, -t * 1.6, 0.0)), left = 1.0 - go, v = smoothstep(go * 0.8 - 0.1, go * 0.8 + 0.15, n * 0.75 + left * 0.42) * (0.8 + 0.5 * rim) * step(-0.12, on.y), k = v * 0.9; vec3 c = mix(ca * 0.15, mix(ca, mix(cb, vec3(1.0), 0.4), smoothstep(0.45, 0.8, n + 0.3 * left)), smoothstep(1.0, 0.25, go + 0.4 * n)); v *= mix(1.0, light, left); OUT; }`, { ca: s.ca, cb: s.cb, go: 0 }), 884, THREE.DoubleSide);
    const ring = wave(v, s, R * 1.7);
    g.add(ring, ball, v.motes('blast', { count: 110, size: 0.12, reach: R * 1.5, high: 4.5, rate: 0.85, stretch: 0.03, once: 1, a: s.cb, b: s.ca }));
    g.step = (dt, o) => { const k = o.t / o.life, e = 1 - (1 - k) ** 3; v.tick(g, o.t, 1); ball.material.uniforms.go.value = k; ring.material.uniforms.go.value = e; ball.scale.set(R * (0.3 + 0.6 * e), R * (0.3 + 0.8 * e), R * (0.3 + 0.6 * e)); };
    return g;
  },
  // dark wings
  swarm(v, s) {
    const g = new THREE.Group(), W = CAST.swarm;
    const birds = v.mesh(v.dots, paint(`attribute vec4 seed; varying vec2 at; varying float tone, show; void main() { float b = t * (2.2 + 2.4 * seed.y) + seed.z * 6.28; vec3 p = vec3(sin(b + seed.w * 6.28) * reach * (0.35 + 0.8 * seed.y), 1.2 + 0.9 * sin(b * 1.3 + seed.w * 20.0) + 0.7 * (seed.z - 0.5), cos(b * 1.1 + seed.y * 6.28) * reach * (0.35 + 0.8 * seed.w));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float size = 0.16 + 0.14 * seed.w; mv.xy += position.xy * vec2(size * 1.5, size) * open; at = vec2(position.x, position.y - 0.7 * abs(position.x) * sin(t * (16.0 + 9.0 * seed.y) + seed.z * 30.0)); tone = seed.w; show = step(seed.x, 89.5); gl_Position = show > 0.5 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `varying vec2 at; varying float tone, show; void main() { float x = abs(at.x), wing = smoothstep(0.05, -0.03, abs(at.y + 0.1 * x) - 0.3 * (1.0 - x) * (0.45 + 0.55 * x) - 0.03), body = smoothstep(0.02, -0.04, length(at * vec2(4.5, 1.7)) - 0.55), k = max(wing, body) * open; if (k < 0.03) discard; float eye = smoothstep(0.05, 0.02, length(vec2(x - 0.05, at.y - 0.18))), v = k; vec3 c = mix(ca * 0.12, ca * 0.6, tone * (1.0 - x)) + cb * eye * light * 2.0; OUT; }`, { reach: W.reach, ca: s.ca, cb: s.cb }), 884);
    const under = v.floorMark(paint(PLAIN, 'varying vec2 at; void main() { float n = fbm(vec3(at * 3.0, t * 1.4)), k = smoothstep(1.0, 0.2, length(at)) * (0.25 + 0.5 * n) * open, v = k * 0.35; vec3 c = ca; OUT; }', { ca: s.ca }), W.reach * 1.2);
    g.add(under, birds, v.motes('hole', { count: 40, size: 0.05, reach: W.reach, rate: 0.6, stretch: 0.03, a: s.ca, b: s.cb }));
    g.children.at(-1).position.y = 1.2;
    g.step = (dt, o) => { v.tick(g, o.t, span(o, 0.25, 0.4)); birds.scale.setScalar(o.k); };
    return g;
  },
  moon(v, s) {
    const g = new THREE.Group(), M = CAST.moon, disc = new THREE.Group();
    const ball = v.mesh(v.globe, paint(SHELL, `varying vec3 on; varying float rim; void main() { float n = fbm(on * 2.6 + 2.0), pit = smoothstep(0.55, 0.3, n), lit = pow(rim, 1.6); vec3 c = mix(vec3(0.02, 0.008, 0.03), ca * 0.5, pit * 0.5) + mix(ca, cb, 0.5) * lit * light * 1.2; float k = open, v = open; OUT; }`, { ca: s.ca, cb: s.cb }), 883);
    const rays = v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at) * 3.0, a = atan(at.y, at.x), n = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, t * 0.5)), v = exp(-max(0.0, r - 0.95) * 2.6) * step(0.9, r) * (0.5 + 0.9 * n) * open * light * smoothstep(3.0, 1.6, r), k = v * 0.4 + 0.4 * open * smoothstep(2.8, 0.8, r); vec3 c = mix(ca, cb, exp(-max(0.0, r - 0.95) * 6.0)); OUT; }`, { ca: s.ca, cb: s.cb }), 882);
    rays.scale.setScalar(3); disc.add(ball, rays); disc.position.y = M.high;
    const up = v.motes('rise', { count: 110, size: 0.06, reach: 1.1, high: M.high * 0.85, rate: 0.9, stretch: 0.05, a: s.ca, b: s.cb }), pool = wave(v, s, M.reach);
    g.add(pool, disc, up);
    g.step = (dt, o) => { const k = span(o, 0.5, 0.4); v.tick(g, o.t, k); disc.scale.setScalar(0.85 * o.k * (0.3 + 0.7 * k)); disc.rotation.y += dt * 0.4; pool.material.uniforms.go.value = 0.85 - 0.5 * ((o.t * 0.8) % 1); };
    return g;
  },
  // its life over to the one who took it
  drain(v, s) {
    const g = new THREE.Group(), back = new THREE.Vector3(), stream = v.motes('drain', { count: 120, size: 0.075, rate: 1.1, stretch: 0.05, a: s.ca, b: s.cb, back }), at = glowing(v, s.ca, s.cb, 0.9), here = glowing(v, s.ca, s.cb, 0.4);
    g.add(stream, at, here);
    g.step = (dt, o) => { const to = o.to || o; back.set(to.x - o.x, to.y - o.y - o.up, to.z - o.z); stream.position.y = at.position.y = o.up; here.position.set(back.x, back.y + o.up, back.z); v.tick(g, o.t, span(o, 0.12, 0.45)); };
    return g;
  },
  nova(v, s) {
    const g = new THREE.Group(), ring = wave(v, s, 1), dome = shell(v, s.ca, s.cb), rays = column(v, s.ca, s.cb, 0), out = v.motes('blast', { count: 90, size: 0.08, reach: 1, high: 1.6, rate: 1.3, stretch: 0.04, once: 1, a: s.cb, b: s.ca });
    g.add(ring, rays, dome, out);
    g.step = (dt, o) => {
      const k = o.t / o.life, e = 1 - (1 - k) ** 3, R = LAND.nova.reach * o.k;
      v.tick(g, o.t, 1 - k * k); ring.material.uniforms.go.value = e; ring.scale.setScalar(R * 1.25); dome.scale.setScalar(R * (0.15 + 0.85 * e)); rays.scale.set(R * 0.3 * (1 - k), R * 1.7, R * 0.3 * (1 - k)); out.scale.setScalar(R);
    };
    return g;
  },
  curse(v, s) {
    const g = new THREE.Group(), ring = wave(v, s, 1), dark = v.floorMark(paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), n = fbm(vec3(at * 4.0, t)), k = smoothstep(1.0, 0.2, r) * (0.35 + 0.4 * n) * open, v = pow(abs(cos(a * arms * 0.5 - t * turn)), 30.0) * smoothstep(1.0, 0.3, r) * open * light * 0.8; vec3 c = ca; OUT; }', { ca: s.ca, arms: s.arms, turn: s.turn }), 1);
    const marks = signs(v, s.ca, s.cb, s.emblem, 4 + (s.arms & 1), { reach: 0.85, high: 2.3, size: 0.32, spin: -1.6 }), chains = v.motes('fall', { count: 80, size: 0.05, reach: 1, high: 2.6, rate: 0.9, stretch: 0.08, a: s.cb, b: s.ca });
    marks.material.uniforms.sink.value = -1; g.add(dark, ring, marks, chains);
    g.step = (dt, o) => { const R = LAND.curse.reach * o.k; v.tick(g, o.t, span(o, 0.12, 0.5)); dark.scale.setScalar(R); ring.scale.setScalar(R * 1.1); ring.material.uniforms.go.value = 1 - 0.85 * clamp01(o.t / 0.8); };
    return g;
  },
  cloud(v, s) {
    const g = new THREE.Group(), R = LAND.cloud.reach, puffs = heaps(v, s.ca.clone().multiplyScalar(0.45), s.cb, R, 0.62), bubbles = v.motes('rise', { count: 70, size: 0.06, reach: R * 0.9, high: 1.7, rate: 0.5, stretch: 0.005, a: s.cb, b: s.ca });
    g.add(...puffs, bubbles);
    g.step = (dt, o) => { const k = span(o, 0.35, 0.9); v.tick(g, o.t, k); g.scale.setScalar(o.k * (0.6 + 0.4 * k)); };
    return g;
  },
  slumber(v, s) {
    const g = new THREE.Group(), R = LAND.slumber.reach, puffs = heaps(v, s.ca.clone().multiplyScalar(0.7), s.cb, R, 0.34), ring = wave(v, s, R), down = v.motes('fall', { count: 90, size: 0.06, reach: R * 0.85, high: 2.8, rate: 0.35, stretch: 0.004, a: s.cb, b: s.ca });
    g.add(ring, ...puffs, down);
    g.step = (dt, o) => { v.tick(g, o.t, span(o, 0.4, 0.8)); g.scale.setScalar(o.k); ring.material.uniforms.go.value = 0.5 + 0.35 * Math.sin(o.t * 2.2); };
    return g;
  },
  dial: (v, s) => dial(v, s, 1.1), haste: (v, s) => dial(v, s, 15),
  // a crescent flying off, tilted as the cut is, and the line it leaves on the ground
  cut(v, s) {
    const g = new THREE.Group(), K = LAND.cut, great = (s.obj?.mp_cost || 0) >= 25, lines = strokesOf('cut', s), drawnAt = new Set();
    const list = lines.map(l => {
      const body = new THREE.Group(), a = l.yaw || 0, dx = s.dx * Math.cos(a) - s.dz * Math.sin(a), dz = s.dz * Math.cos(a) + s.dx * Math.sin(a), flat = Math.abs(Math.sin(l.roll)) < 0.3;
      body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-dz, 0, dx), UP, new THREE.Vector3(-dx, 0, -dz)));
      // (the blade's way, going on along the line)
      const moon = stroke(v, s, { ...l, lean: 1.0, wait: 0 }, (great ? 2.6 : 1.55), 0.1, 1); body.add(moon); g.add(body);
      let line = null;
      if (!flat && !drawnAt.has(a)) {
        drawnAt.add(a);
        line = v.mesh(v.square, paint('varying vec2 at; void main() { at = vec2(position.x * 0.5 + 0.5, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          `varying vec2 at; void main() { float n = fbm(vec3(at.x * 60.0, at.y * 2.0, t * 3.0)), run = step(at.x, go), d = abs(at.y + 0.25 * (n - 0.5)), tip = exp(-max(0.0, go - at.x) * 14.0) * run, v = (smoothstep(0.35, 0.0, d) * (0.5 * run + 1.6 * tip) + exp(-d * 4.0) * 0.5 * tip) * open * light, k = v * 0.6; vec3 c = mix(ca, vec3(1.0, 0.96, 0.92), clamp(tip + 0.4 * smoothstep(0.12, 0.0, d), 0.0, 1.0)); OUT; }`, { go: 0, ca: s.ca }), 885, THREE.DoubleSide);
        line.rotation.set(-Math.PI / 2, 0, Math.PI / 2); line.position.set(0, 0.12, -s.len / 2); line.scale.set(s.len / 2, great ? 0.5 : 0.28, 1); body.add(line);
      }
      return { l, moon, line };
    });
    g.step = (dt, o) => {
      v.tick(g, o.t, clamp01((o.life - o.t) / 0.6));
      for (const { l, moon, line } of list) {
        const t = o.t - l.wait, go = t * K.speed / o.len, high = o.high ?? (great ? K.high : 1.4), end = 0.1 + o.len / K.speed;
        // (it is swung before one, then goes, and is gone a moment after it came to the end)
        moon.go(t < 0 ? 0 : 0.0001 + Math.min(t, 0.1) + 0.95 * clamp01((t - end) / 0.28)); moon.position.set(0, high, -(0.7 + Math.max(0, Math.min(1.1, go) - 0.05) * o.len)); moon.visible = t > 0;
        if (line) { line.visible = t > 0; line.material.uniforms.go.value = go; }
      }
    };
    return g;
  },
  // round and through everyone about one: a hard bright ring drawn by the blade, that hangs and breaks up
  sweep(v, s) {
    const g = new THREE.Group(), R = LAND.sweep.reach * (s.k || 1);
    const blade = v.mesh(v.disc, paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x) * turn, head = go * 6.6 - 0.3, tail = mod(head - a, 6.2831853), on = step(tail, go * 6.6), n = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, r * 14.0)), gone = 1.0 - open;
        float left = smoothstep(gone * 1.4 - 0.3, gone * 1.4, n * 0.8 + 0.25), body = smoothstep(0.55, 0.92, r) * (0.3 + 0.75 * n), edge = smoothstep(0.90, 0.935, r) * smoothstep(0.985, 0.965, r), tip = smoothstep(0.22, 0.0, tail) * smoothstep(0.45, 0.7, r) * step(go, 0.99);
        float k = clamp(body * 0.8 + edge + tip, 0.0, 1.0) * on * left * smoothstep(1.0, 0.98, r) * mix(0.5, 1.0, exp(-tail * 0.5)), v = k * (0.75 + 0.7 * edge + 0.8 * tip) * light; vec3 c = mix(ca * (0.6 + 0.6 * n), vec3(1.0), clamp(edge + tip, 0.0, 1.0)); OUT; }`, { go: 0, turn: s.turn, ca: s.ca }), 885, THREE.DoubleSide);
    blade.rotation.set(-Math.PI / 2, 0.1 * s.turn, Math.atan2(-s.dz, s.dx) - s.turn * 1.4); blade.position.y = 0.95; const dust = wave(v, s, R);
    // (seen from within: the same ring standing, a hand high)
    const band = v.mesh(v.pipe, paint('varying vec2 at; void main() { float a = atan(position.z, position.x); at = vec2(a, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `varying vec2 at; void main() { float a = -at.x * turn, head = go * 6.6 - 0.3, tail = mod(head - a, 6.2831853), on = step(tail, go * 6.6), n = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, at.y * 5.0)), gone = 1.0 - open;
        float left = smoothstep(gone * 1.4 - 0.3, gone * 1.4, n * 0.8 + 0.25), edge = smoothstep(0.16, 0.05, abs(at.y - 0.5)), body = smoothstep(0.5, 0.1, abs(at.y - 0.5)) * (0.35 + 0.9 * n), tip = smoothstep(0.2, 0.0, tail) * smoothstep(0.5, 0.2, abs(at.y - 0.5)) * step(go, 0.99), k = clamp(edge + body * 0.8 + tip, 0.0, 1.0) * on * left * mix(0.5, 1.0, exp(-tail * 0.4)), v = k * (0.7 + 0.8 * edge) * light; vec3 c = mix(ca * (0.6 + 0.6 * n), vec3(1.0), clamp(edge + tip, 0.0, 1.0)); OUT; }`, { go: 0, turn: s.turn, ca: s.ca }), 886, THREE.DoubleSide);
    band.position.y = 0.72; band.rotation.y = blade.rotation.z; g.add(blade, band, dust);
    g.step = (dt, o) => { const k = o.t / o.life; v.tick(g, o.t, 1 - k ** 3); band.material.uniforms.go.value = clamp01(o.t / 0.26); band.material.uniforms.open.value = clamp01((o.life - o.t) / 0.5); band.scale.set(R * 0.95, 0.46, R * 0.95); blade.material.uniforms.go.value = clamp01(o.t / 0.26); blade.material.uniforms.open.value = clamp01((o.life - o.t) / 0.5); blade.scale.setScalar(R * (0.94 + 0.08 * k)); dust.material.uniforms.go.value = k; };
    return g;
  },
  // the point driven home, as often as it strikes: a long bright spike, the air ringing off it
  thrust(v, s) {
    const g = new THREE.Group(), n = Math.min(6, s.n || 1), every = beat(s, LAND.thrust.every), five = s.move?.star, from = new THREE.Vector3(), to = new THREE.Vector3();
    const list = Array.from({ length: n }, (_, i) => {
      const jet = new THREE.Group(), lance = v.mesh(v.pipe, paint(`varying vec2 at; varying float rim; void main() { float h = position.y, a = atan(position.z, position.x), r = (0.10 + 0.90 * smoothstep(0.0, 0.62, h)) * pow(max(0.0, (1.0 - h) / 0.38), 0.75); if (h < 0.62) r = 0.10 + 0.90 * smoothstep(0.0, 0.62, h); vec4 mv = modelViewMatrix * vec4(cos(a) * r, h, sin(a) * r, 1.0); at = vec2(a, h); rim = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
        `varying vec2 at; varying float rim; void main() { float n = fbm(vec3(cos(at.x) * 2.5, sin(at.x) * 2.5, at.y * 3.0 - t * 9.0)), on = smoothstep(go - 0.9, go - 0.1, at.y) * step(at.y, go), left = smoothstep((1.0 - open) * 1.3 - 0.3, (1.0 - open) * 1.3, n + 0.2 * at.y), core = max(pow(rim, 2.5), smoothstep(0.35, 0.9, at.y) * 0.8), k = clamp(core + 0.3 + 0.4 * n, 0.0, 1.0) * on * left, v = k * (0.8 + 0.9 * core) * light; vec3 c = mix(ca, vec3(1.0), clamp(core * 1.1 * at.y + 0.15, 0.0, 1.0)); OUT; }`, { go: 0, ca: s.ca }), 885, THREE.DoubleSide);
      const rings = [0.45, 0.72, 0.95].map(h => { const m = v.mesh(v.disc, paint(PLAIN, `varying vec2 at; void main() { float r = length(at), w = fbm(vec3(at * 4.0, seed)), k = smoothstep(0.16, 0.0, abs(r - 0.84)) * (0.35 + 0.9 * w) * open, v = k * light; vec3 c = mix(ca, vec3(1.0), 0.55); OUT; }`, { ca: s.ca, seed: h * 9 + i }), 886, THREE.DoubleSide); m.rotation.x = Math.PI / 2; m.position.y = h; m.userData.h = h; return m; });
      jet.add(lance, ...rings); g.add(jet);
      return { jet, lance, rings, x: five ? 0.5 * Math.sin(i * 2.5133) : n > 1 ? 0.24 * Math.sin(i * 2.4 + 0.6) : 0, y: five ? 0.45 * Math.cos(i * 2.5133) + 0.1 : n > 1 ? 0.2 * Math.cos(i * 1.9) : 0 };
    });
    g.step = (dt, o) => {
      v.tick(g, o.t, 1);
      list.forEach((q, i) => {
        const t = o.t - i * every, k = clamp01(t / 0.1); q.jet.visible = t > 0;
        if (t <= 0) return;
        const wide = 0.15, len = between(q.jet, o, from.set(o.x - o.dz * (0.42 + q.x) + o.dx * 0.6, o.y - 0.3 + q.y, o.z + o.dx * (0.42 + q.x) + o.dz * 0.6), to.set(o.x + o.dx * o.len - o.dz * q.x * 0.5, o.y - 0.25 + q.y * 0.4, o.z + o.dz * o.len + o.dx * q.x * 0.5), wide);
        q.lance.material.uniforms.go.value = 0.2 + 0.85 * k; q.lance.material.uniforms.open.value = clamp01(1 - (t - 0.12) / 0.32);
        for (const m of q.rings) { const u = clamp01((t - 0.09 * m.userData.h) / 0.35); m.visible = u > 0 && u < 1; m.scale.set((0.25 + 0.75 * u) / wide * 0.75, (0.25 + 0.75 * u) / wide * 0.75, 1 / len); m.material.uniforms.open.value = (1 - u) ** 1.5; }
      });
    };
    return g;
  },

  // ---- those that help ----------------------------------------------------------------------------------------
  // flowers where one stands, and what was broken there grows back
  garden(v, s) {
    const g = new THREE.Group(), B = GIFT.garden;
    const flowers = [0, 1].map(i => v.mesh(v.dots, paint(`attribute vec4 seed; varying vec2 at; varying vec3 hue; varying float kind; void main() {
        float a = seed.y * 6.2832 + turned, r = 0.45 + (reach - 0.45) * sqrt(seed.z), size = 0.2 + 0.24 * seed.w, come = clamp(open * 2.2 - seed.z * 1.1, 0.0, 1.0); come = come * (1.0 + 0.5 * sin(come * 3.1416)); vec4 mv = modelViewMatrix * vec4(cos(a) * r, 0.0, sin(a) * r, 1.0); float h = position.y * 0.5 + 0.5; mv.x += position.x * size * 0.55 * come + 0.07 * h * sin(t * 1.8 + seed.w * 20.0); mv.y += h * size * 2.0 * come; mv.z += 0.03;
        at = position.xy; kind = seed.w; float f = fract(seed.y * 7.7 + turned); hue = f < 0.45 ? cb : f < 0.7 ? vec3(0.98, 0.94, 0.9) : f < 0.85 ? vec3(0.62, 0.8, 1.0) : vec3(1.0, 0.72, 0.8); gl_Position = come > 0.01 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `varying vec2 at; varying vec3 hue; varying float kind; void main() { vec2 p = vec2(at.x, at.y - 0.42); float a = atan(p.y, p.x), r = length(p), petal = 0.5 * (0.68 + 0.32 * cos(a * (kind < 0.5 ? 6.0 : 8.0))), flower = smoothstep(0.02, -0.02, r - petal), eye = smoothstep(0.17, 0.13, r), stem = step(abs(at.x + 0.08 * sin(at.y * 3.0)), 0.05) * step(at.y, 0.3), leaf = step(length((vec2(abs(at.x) - 0.24, at.y + 0.55 + 0.2 * at.x)) * vec2(1.0, 2.4)), 0.25); if (flower + stem + leaf < 0.5) discard;
        vec3 c = mix(vec3(0.1, 0.36, 0.07) * (0.7 + 0.4 * at.y), hue * (0.62 + 0.6 * r), flower); c = mix(c, vec3(0.98, 0.7, 0.08), eye); float k = 1.0, v = 1.0; OUT; }`, { reach: B.reach, turned: i * 2.1 + s.seed, cb: s.cb }, SOLID), 881));
    const glow = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 5.0, t * 0.4)), ring = smoothstep(0.08, 0.0, abs(r - min(1.0, open * 1.1))) * (1.0 - open), k = smoothstep(1.0, 0.25, r) * (0.22 + 0.4 * n) * open + ring * 0.6, v = k * light * 0.8; vec3 c = mix(ca, cb, n); OUT; }`, { ca: s.ca, cb: s.cb }), B.reach * 1.05);
    const light = column(v, s.ca, s.cb, 0), pollen = v.motes('rise', { count: 110, size: 0.04, reach: B.reach, high: 2.4, rate: 0.28, stretch: 0.01, a: s.cb, b: C(0xfff6d0) });
    g.add(glow, ...flowers, pollen, light);
    g.step = (dt, o) => { const k = span(o, 0.9, 1.2), flash = Math.exp(-o.t * 1.7); v.tick(g, o.t, k); light.material.uniforms.open.value = flash * Math.min(1, o.t * 8); light.scale.set(1.3, 4.5, 1.3); };
    return g;
  },
  // light from above and white feathers: someone stands again
  dawn(v, s) {
    const g = new THREE.Group(), R = GIFT.dawn.reach, shaft = column(v, s.ca, s.cb, 0), inner = column(v, s.cb, s.cb, 0), ring = wave(v, s, R * 1.4), feathers = signs(v, s.ca, s.cb, 3, 14, { reach: 1.4, high: 3.4, size: 0.2, spin: 0.7 });
    feathers.material.uniforms.sink.value = -0.95; g.add(ring, shaft, inner, feathers, v.motes('rise', { count: 100, size: 0.06, reach: R * 0.7, high: 4, rate: 0.6, stretch: 0.03, a: s.ca, b: s.cb }));
    g.step = (dt, o) => { const k = span(o, 0.4, 0.8); v.tick(g, o.t, k); shaft.scale.set(R * 0.75, 9, R * 0.75); inner.scale.set(R * 0.35, 11, R * 0.35); ring.material.uniforms.go.value = clamp01(o.t / 1.2); };
    return g;
  },
  // clear water welling up
  spring(v, s) {
    const g = new THREE.Group(), R = GIFT.spring.reach;
    const pool = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 3.5, t * 0.6)), web = smoothstep(0.1, 0.0, abs(fbm(vec3(at * 5.0 + n, t * 0.5)) - 0.5)), rip = smoothstep(0.8, 1.0, sin(r * 22.0 - t * 7.0)) * smoothstep(1.0, 0.1, r), edge = smoothstep(open * (0.85 + 0.15 * n), open * 0.7, r), v = (0.3 + 0.8 * web + 0.6 * rip) * edge * light * 0.8, k = edge * 0.55; vec3 c = mix(ca, cb, clamp(web + rip * 0.6, 0.0, 1.0)); OUT; }`, { ca: s.ca, cb: s.cb }), R);
    const up = v.motes('rise', { count: 110, size: 0.06, reach: R * 0.75, high: 2.3, rate: 0.6, stretch: 0.02, a: s.ca, b: s.cb }), jet = v.motes('blast', { count: 70, size: 0.05, reach: R * 0.6, high: 1.6, rate: 0.9, stretch: 0.05, a: s.cb, b: s.ca });
    g.add(pool, up, jet);
    g.step = (dt, o) => { v.tick(g, o.t, span(o, 0.5, 0.7)); g.scale.setScalar(o.k); };
    return g;
  },
  // a clean light washing outward
  cleanse(v, s) {
    const g = new THREE.Group(), R = GIFT.cleanse.reach, ring = wave(v, s, R), second = wave(v, s, R, s.cb, s.ca), curtain = column(v, s.ca, s.cb, 0), up = v.motes('rise', { count: 90, size: 0.06, reach: 0.9, high: 2.4, rate: 1, stretch: 0.03, a: s.cb, b: s.ca });
    g.add(ring, second, curtain, up);
    g.step = (dt, o) => { const k = o.t / o.life, e = 1 - (1 - k) ** 2; v.tick(g, o.t, 1 - k * k); ring.material.uniforms.go.value = e; second.material.uniforms.go.value = clamp01(e * 1.3 - 0.35); curtain.scale.set(R * e * o.k + 0.1, 0.9 * (1 - k) + 0.05, R * e * o.k + 0.1); g.children[0].scale.setScalar(R * o.k); second.scale.setScalar(R * o.k); };
    return g;
  },
  // swords, shields, stars or wings round one, as the blessing is
  bless(v, s) {
    const g = new THREE.Group(), n = s.emblem === 4 ? 8 : 6, ring = wave(v, s, 1.7), marks = signs(v, s.ca, s.cb, s.emblem, n, { reach: GIFT.bless.reach, high: 0.95, size: 0.27, spin: 1.1 * s.turn }), light = column(v, s.ca, s.cb, 0), up = v.motes('rise', { count: 80, size: 0.045, reach: 0.9, high: 2.2, rate: 0.8, stretch: 0.04, a: s.ca, b: s.cb });
    g.add(ring, light, marks, up);
    g.step = (dt, o) => { const k = span(o, 0.35, 0.6); v.tick(g, o.t, k); g.scale.setScalar(0.6 + 0.4 * o.k); ring.material.uniforms.go.value = 0.6 + 0.3 * clamp01(o.t / 0.5); light.material.uniforms.open.value = Math.exp(-o.t * 1.4) * Math.min(1, o.t * 9); light.scale.set(1, 2.6, 1); };
    return g;
  },
  // a skin of light - or of stone - about one
  ward(v, s) {
    const g = new THREE.Group(), skin = shell(v, s.ca, s.cb), ring = wave(v, s, 1.5), rocks = Array.from({ length: s.ca.g > s.ca.b && s.ca.r > 0.4 ? 7 : 0 }, (_, i) => { const m = v.mesh(stone(v), paint(FORM, `varying vec3 on; varying vec3 nrm; varying float edge; void main() { ${LIT} float n = fbm(on * 3.0); vec3 c = mix(vec3(0.14, 0.12, 0.1), vec3(0.5, 0.45, 0.38), n) * sun * 1.3 + ca * 0.5 * edge * light; float k = open, v = open; OUT; }`, { ca: s.ca }, SOLID), 882); m.scale.setScalar(0.1 + 0.05 * (i % 3)); return m; });
    g.add(ring, skin, ...rocks);
    g.step = (dt, o) => {
      const k = span(o, 0.3, 0.6); v.tick(g, o.t, k); skin.position.y = 0.9; skin.scale.set(1.15 * o.k, 1.25 * o.k, 1.15 * o.k); ring.material.uniforms.go.value = clamp01(o.t / 0.6);
      rocks.forEach((m, i) => { const a = i / rocks.length * 6.283 + o.t * 1.6 * o.turn; m.position.set(Math.cos(a) * 1.1, 0.75 + 0.4 * (i % 3) + (1 - k) * -0.6, Math.sin(a) * 1.1); m.rotation.set(o.t + i, o.t * 1.3, i); });
    };
    return g;
  },
};

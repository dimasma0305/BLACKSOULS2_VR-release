// How the three laws look (combat/law-magic.js says what they do): a sky that comes down, a place that is folded, a moment that comes
// round again. Of the same pieces as the rest of the cheat book (cheat-view.js hands them over). Shaders and plain shapes, no pictures.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { span, wave } from './great-view.js';
import { clamp01 } from './great-forms.js';
import { PLAIN, lying, paint } from './spell-paint.js';
import { smooth } from './cheat-forms.js';
import { walker } from './legend-view.js';

const set = (m, k, v) => { m.material.uniforms[k].value = v; };
const ALL = 6, v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

// the land as it is weighed upon: a net of lines drawn in to the middle, that sinks there
const net = (v, a, b) => v.mesh(v.lawn, lying(paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > 1.0) discard; vec2 q = at / (0.35 + 0.65 * r) * (1.0 + 0.10 * sin(t * 1.3)); vec2 g = abs(fract(q * 7.0) - 0.5); float n = vn(vec3(at * 5.0, t * 0.4)), wire = max(smoothstep(0.475, 0.497, g.x), smoothstep(0.475, 0.497, g.y)) * (1.0 - 0.55 * r), fall = smoothstep(0.10, 0.0, abs(r - 1.0 + fract(t * 0.55))) * r, rim = smoothstep(0.035, 0.0, abs(r - 0.975));
  float v = (0.62 * wire * (0.5 + 0.8 * n) * go + 0.30 * fall * go + 0.95 * rim) * open * light * smoothstep(0.0, 1.0, (distance(at, eye.xy) - eye.z * 2.5) / (eye.z * 7.0)), k = min(1.0, v * 0.5 + (0.30 + 0.22 * go) * smoothstep(1.0, 0.75, r) * open); vec3 c = mix(ca, cb, clamp(rim + 0.5 * wire, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, go: 0, eye: new THREE.Vector3(9, 9, 0.1) })), 880, THREE.DoubleSide);
// what comes down: a dark sky as wide as that, its edge alight, bending as it falls (seen from under it and from beside it)
const lid = (v, a, b) => v.mesh(v.lawn, paint(`varying vec2 at; varying float away; void main() { at = position.xy; float r = length(at); vec3 p = vec3(at, -0.16 * (1.0 - r * r) * bend); vec4 mv = modelViewMatrix * vec4(p, 1.0); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float away; void main() { float r = length(at); if (r > 1.0) discard; float a = atan(at.y, at.x), n = fbm(vec3(cos(a) * r * 3.0, sin(a) * r * 3.0, t * 0.5)), swirl = fbm(vec3(cos(a + r * 5.0 - t * 0.8) * 2.4, sin(a + r * 5.0 - t * 0.8) * 2.4, r * 3.0)), rim = smoothstep(0.07, 0.0, abs(r - 0.96)), halo = pow(r, 7.0), ring = smoothstep(0.03, 0.0, abs(fract(r * 5.0 + t * 0.35) - 0.5) * 0.4) * r;
  float near = smoothstep(1.2, 4.5, away), v = (0.95 * rim * (0.7 + 0.6 * n) + 0.34 * halo * swirl + 0.16 * ring * swirl) * open * light * near, k = min(1.0, (0.62 + 0.25 * swirl) * smoothstep(1.0, 0.86, r) + 0.6 * rim) * open * near; vec3 c = mix(ca, cb, clamp(rim * 0.9 + 0.35 * swirl * halo, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, bend: 1 }), 887, THREE.DoubleSide);
// all that falls straight down there
const heavyRain = (v, a, b) => { const n = 150, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) seed[i] = Math.abs(Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed3', new THREE.InstancedBufferAttribute(seed, 3)); g.instanceCount = n;
  const m = v.mesh(g, paint(`attribute vec3 seed3; varying vec2 at; varying float away; void main() { float r = sqrt(seed3.x) * wide, a = seed3.y * 6.2831853, f = fract(seed3.z + t * (1.1 + 0.9 * seed3.x)); vec4 mv = modelViewMatrix * vec4(cos(a) * r, max(0.0, high * (1.0 - f) + position.y * 2.6), sin(a) * r, 1.0); away = length(mv.xyz); mv.x += position.x * 0.022; at = position.xy; gl_Position = projectionMatrix * mv; }`,
    `varying vec2 at; varying float away; void main() { float v = (1.0 - abs(at.x)) * smoothstep(0.0, 0.25, at.y) * smoothstep(1.0, 0.3, at.y) * 0.75 * open * light * smoothstep(3.0, 7.0, away), k = v * 0.6; vec3 c = mix(ca, cb, 0.6); OUT; }`, { ca: a, cb: b, wide: 6, high: 12 }), 886, THREE.DoubleSide); m.frustumCulled = false; return m; };

// a door in the air: an upright oval, what is at the other end drawn in to its middle, and a bright torn edge
const door = (v, a, b) => v.mesh(v.square, paint(`varying vec2 at; varying float away; void main() { at = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
  `varying vec2 at; varying float away; void main() { float r = length(at); if (r > 1.0) discard; float a = atan(at.y, at.x), tear = 0.80 * wide1 + 0.045 * (fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, t * 0.9)) - 0.5), in1 = smoothstep(tear, tear - 0.02, r), d = r / max(0.05, tear), turn1 = a + 2.2 / (0.25 + d) + t * 0.7, arm = fbm(vec3(cos(turn1) * 1.8, sin(turn1) * 1.8, d * 3.4 - t * 0.6)), star = smoothstep(0.80, 0.97, vn(vec3(cos(turn1) * d * 21.0, sin(turn1) * d * 21.0, floor(t * 0.7)))), edge = exp(-abs(r - tear) * 26.0), wisp = exp(-max(0.0, r - tear) * 9.0) * step(tear, r) * fbm(vec3(cos(a) * 5.0, sin(a) * 5.0, r * 6.0 - t * 2.4));
  float near = smoothstep(0.35, 1.3, away), v = (in1 * (0.10 + 0.75 * pow(arm, 1.7) * d + 0.55 * star * (1.0 - d) + 0.5 * exp(-d * 6.0)) + 1.25 * edge + 0.55 * wisp + 0.7 * lit * in1) * open * light * near, k = min(1.0, in1 * 0.93 + edge * 0.8 + wisp * 0.25) * open * near; vec3 c = mix(ca * 0.7, cb, clamp(edge + 0.7 * star + arm * arm * 0.7 + lit, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, wide1: 1, lit: 0 }), 887, THREE.DoubleSide);
// where the place was taken hold of and drawn shut: rings that run in (out 0) or open (out 1)
const crease = (v, a, b) => v.mesh(v.square, paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > 1.0) discard; float p = mix(1.0 - go, go, out1), a = atan(at.y, at.x), n = fbm(vec3(cos(a) * 4.0, sin(a) * 4.0, r * 5.0 - t * 5.0)), rings = 0.0; for (int i = 0; i < 4; i++) { float q = p * (1.0 - 0.19 * float(i)); rings += smoothstep(0.035, 0.0, abs(r - q)) * (1.0 - 0.2 * float(i)); }
  float heart = exp(-r * 9.0) * (1.0 - go), v = (rings * (0.5 + n) * smoothstep(1.0, 0.9, r) + heart * 1.4) * (1.0 - go * go) * open * light, k = min(1.0, v * 0.55); vec3 c = mix(ca, cb, clamp(rings * 0.6 + heart, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, go: 0, out1: 0 }), 888, THREE.DoubleSide);

// a dial that lies about one's feet; its hand goes back a little each time a move comes round (back: 0-1, how lately)
const dial = (v, a, b) => v.mesh(v.lawn, lying(paint(PLAIN, `varying vec2 at; void main() { float r = length(at); if (r > 1.0) discard; float a = atan(at.x, at.y), seg = 6.2831853 / 12.0, b1 = abs(mod(a + seg * 0.5, seg) - seg * 0.5) * r, mark = smoothstep(0.018, 0.004, b1) * step(0.80, r) * step(r, 0.92), fine = smoothstep(0.010, 0.002, abs(mod(a + seg * 0.1, seg * 0.2) - seg * 0.1) * r) * step(0.87, r) * step(r, 0.92), rim = smoothstep(0.014, 0.0, abs(r - 0.96)) + 0.6 * smoothstep(0.009, 0.0, abs(r - 0.76));
  float w = t * 1.2 - back * 2.1, d1 = mod(a - w + 3.14159265, 6.2831853) - 3.14159265, h1 = smoothstep(0.016, 0.004, abs(d1) * r) * step(0.30, r) * step(r, 0.74), trail = smoothstep(0.0, 1.0, back) * smoothstep(2.4, 0.0, abs(d1 - 1.2)) * step(0.0, d1) * step(r, 0.74) * step(0.30, r) * 0.35;
  float v = (rim + mark + 0.5 * fine + 1.2 * h1 + trail) * (0.55 + 0.6 * back) * smoothstep(0.24, 0.34, r) * open * light, k = v * 0.45; vec3 c = mix(ca, cb, clamp(h1 + mark * 0.5 + back * 0.4, 0.0, 1.0)); OUT; }`, { ca: a, cb: b, back: 0 })), 884, THREE.DoubleSide);
// one of those one was, that lifts its right arm and brings it down (swing: 0-1). bare: only what hides its own far side
const POSE = 'attribute vec2 limb; vec3 tilt(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); } vec3 posed(vec3 p) { float up = 2.75 - 2.2 * smoothstep(0.0, 1.0, swing); if (limb.x > 3.5 && limb.x < 4.5) { if (limb.y > 0.5) p = tilt(p, vec3(p.x, 0.585, 0.0), 0.35); p = tilt(p, vec3(p.x, 0.78, 0.0), up); } else if (limb.x > 2.5 && limb.x < 3.5) p = tilt(p, vec3(p.x, 0.78, 0.0), 0.55); else if (limb.x > 0.5 && limb.x < 2.5) p = tilt(p, vec3(p.x, 0.5, 0.0), limb.x < 1.5 ? 0.42 : -0.34); return p; }';
const shade = (v, a, b) => {
  const body = v.mesh(walker(v), paint(`${POSE} varying float edge, up, away; void main() { vec4 mv = modelViewMatrix * vec4(posed(position), 1.0); up = position.y; away = length(mv.xyz); edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    `varying float edge, up, away; void main() { float n = vn(vec3(up * 9.0 - t * 7.0, up * 3.0, 1.0)), near = smoothstep(0.7, 1.4, away), v = (0.22 + 1.0 * pow(edge, 1.7)) * (0.7 + 0.5 * n) * open * light * near, k = (0.52 + 0.3 * edge) * open * near; vec3 c = mix(ca, cb, edge * edge); OUT; }`, { ca: a, cb: b, swing: 0 }), 886);
  const mask = v.mesh(walker(v), paint(`${POSE} varying float away; void main() { vec4 mv = modelViewMatrix * vec4(posed(position), 1.0); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`, 'varying float away; void main() { if (away < 1.0) discard; float v = 0.0, k = 0.0; vec3 c = vec3(0.0); OUT; }', { swing: 0 }, { depthWrite: true, colorWrite: false }), 885);
  const g = new THREE.Group(); g.add(mask, body); return Object.assign(g, { body, mask });
};
// the stroke of one that comes round again: a crescent, in the plane the first was made in
const arc = (v, a, b) => v.mesh(v.shape('echoarc', () => { const n = 26, p = [], ix = []; for (let i = 0; i <= n; i++) for (const k of [0, 1]) p.push(i / n, k, 0); for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }),
  paint(`varying vec2 at; varying float away; void main() { at = position.xy; float a = (position.x - 0.5) * 2.5, r = mix(0.72 + 0.26 * abs(position.x - 0.5) * 2.0, 1.0, position.y); vec4 mv = modelViewMatrix * vec4(sin(a) * r, 0.0, -cos(a) * r, 1.0); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    `varying vec2 at; varying float away; void main() { float run = smoothstep(go * 1.4, go * 1.4 - 0.25, at.x) * smoothstep(go * 1.9 - 1.1, go * 1.9 - 0.8, at.x), e = pow(at.y, 2.2), v = (e * 2.2 + 0.3) * run * sin(3.1416 * clamp(at.x, 0.02, 0.98)) * open * light * smoothstep(0.35, 1.0, away), k = v * 0.55; vec3 c = mix(ca, cb, e); OUT; }`, { ca: a, cb: b, go: 0 }), 888, THREE.DoubleSide);

export const lawLooks = ({ circle, gust }) => ({
  // a stretch of land under a sky that is let down (s.r: how far, m; s.go: 0-1; s.let, s.high: 1 up - 0 down; s.down: when)
  crush(v, s) {
    const g = new THREE.Group(), floor = net(v, s.ca, s.cb), sky = lid(v, s.ca, s.cb), rain = heavyRain(v, s.ca, s.cb), wall = gust(v, new THREE.Color(0x4a3f38), new THREE.Color(0xa89880));
    floor.rotation.x = sky.rotation.x = -Math.PI / 2; floor.position.y = 0.08; g.add(floor, sky, rain, wall);
    g.step = (dt, o) => {
      const k = span(o, 0.3, 0.8), r = o.r || 1, tall = o.c?.tall || 30, on = o.down ? o.t - o.down : -1, high = Math.min(tall, 9 + r * 0.8) * (o.high ?? 1); v.tick(g, o.t, k);
      // (faint about one's own feet; eye: where one stands on it, and one meter)
      const e0 = G.three?.camera?.getWorldPosition(v2); if (e0) floor.material.uniforms.eye.value.set((e0.x - g.position.x) / r, (g.position.z - e0.z) / r, 1 / r);
      floor.scale.setScalar(r); set(floor, 'go', o.go || 0); set(floor, 'open', k * (on < 0 ? 1 : Math.max(0, 1 - on / 1.6)));
      sky.scale.set(r * 1.02, r * 1.02, r * 0.9); sky.position.y = high + 0.4; set(sky, 'bend', o.high ?? 1); set(sky, 'open', on < 0 ? k * (0.35 + 0.6 * smooth(o.go || 0)) * smooth(o.t / 0.6) : 0.7 * Math.max(0, 1 - on / 0.18)); sky.visible = on < 0.18;
      set(rain, 'wide', r * 0.95); set(rain, 'high', Math.max(1.5, high)); set(rain, 'open', on < 0 ? k * (0.25 + 0.75 * (o.go || 0)) : 0); rain.visible = on < 0;
      wall.visible = on >= 0 && on < 1.3 || o.t <= 0.1; if (on >= 0) { const e = clamp01(on / 1.3); wall.scale.set(r * (0.8 + 0.75 * Math.sqrt(e)), 2.4 + 2.6 * e, r * (0.8 + 0.75 * Math.sqrt(e))); set(wall, 'open', (1 - e) ** 1.4); }
    };
    return g;
  },
  // in the hand a small thing that is always turning inside out, and at the other end where one will be (s.to; s.two: the doors)
  fold(v, s) {
    const g = new THREE.Group(), core = door(v, s.ca, s.cb), ring = circle(v, s.ca, s.cb, { flat: true, arms: 4, seed: 21, runes: 16, spin: 1.4 }), post = door(v, s.ca, s.cb);
    ring.rotation.x = -Math.PI / 2; g.add(core, ring, post);
    g.step = (dt, o) => {
      const k = span(o, 0.08, 0.12), h = o.held === false ? 0 : 1; v.tick(g, o.t, k); core.scale.setScalar(0.10 + 0.05 * (o.go || 0)); core.rotation.set(o.t * 2.1, o.t * 3.3, 0); set(core, 'wide1', 1);
      const to = o.to; ring.visible = !!to && !!h; post.visible = ring.visible && !!o.two || o.t <= 0.1;
      if (to) { v1.set(to.x - g.position.x, to.y - g.position.y, to.z - g.position.z); ring.position.copy(v1); ring.position.y += 0.07; ring.scale.setScalar(0.85 + 0.25 * (o.go || 0)); post.position.copy(v1); post.position.y += 1.2; post.scale.set(0.6, 1.2, 1); post.rotation.y = Math.atan2(-v1.x, -v1.z); set(post, 'open', 0.35 * k); set(post, 'wide1', 0.7); }
    };
    return g;
  },
  // the place shut behind one, or opened before one (s.r, s.out)
  blink(v, s) {
    const g = new THREE.Group(), a = crease(v, s.ca, s.cb), b = crease(v, s.ca, s.cb), low = wave(v, s, 1), slit = door(v, s.ca, s.cb), bits = v.motes(s.out ? 'blast' : 'hole', { count: 60, size: 0.035, reach: s.r || 1.5, high: 1.6, rate: 1.5, stretch: 0.05, a: s.ca, b: s.cb });
    g.add(a, b, low, slit, bits); a.position.y = b.position.y = 1.1; slit.position.y = 1.15; bits.position.y = s.out ? 0.3 : 1.1;
    g.step = (dt, o) => {
      const e = clamp01(o.t / (o.life || 1)), r = o.r || 1.5, turn = Math.atan2(o.way?.x || 0, o.way?.z || 1); v.tick(g, o.t, 1); for (const m of [a, b]) { set(m, 'go', smooth(e)); set(m, 'out1', o.out ? 1 : 0); m.scale.setScalar(r); } a.rotation.y = turn; b.rotation.set(-Math.PI / 2, 0, 0);
      low.scale.setScalar(r * 1.8); set(low, 'go', o.out ? e : 1 - e); set(low, 'open', 1 - e); slit.rotation.y = turn; slit.scale.set(0.55 * (1 - smooth(e / 0.45)) + 0.01, 1.35, 1); slit.visible = e < 0.45; set(bits, 'open', (1 - e) * 0.9);
      // (one stands in it: nothing right before the eyes)
      if (o.out) { set(a, 'open', 0.35); slit.visible = false; }
    };
    return g;
  },
  // two doors (s.from, s.to; s.used: when one was last gone through)
  gate(v, s) {
    const g = new THREE.Group(), all = [0, 1].map(() => { const o = new THREE.Group(), d = door(v, s.ca, s.cb), ring = circle(v, s.ca, s.cb, { flat: true, arms: 4, seed: 8, runes: 20, spin: 0.35 }); d.position.y = 1.32; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; ring.scale.setScalar(1); o.add(d, ring); Object.assign(o, { d, ring }); g.add(o); return o; });
    g.step = (dt, o) => {
      const k = span(o, 0.45, 0.6), eye = G.three?.camera?.getWorldPosition(v2) || v2, lit = clamp01(1 - (o.t - (o.used ?? -9)) / 0.5); v.tick(g, o.t, k);
      all.forEach((m, i) => { const p = i ? o.to : o.from; m.position.set(p.x - g.position.x, p.y - g.position.y, p.z - g.position.z); m.d.rotation.y = Math.atan2(eye.x - p.x, eye.z - p.z); m.d.scale.set(0.82, 1.32, 1); set(m.d, 'wide1', smooth(k)); set(m.d, 'lit', lit * 0.8); set(m.ring, 'open', 0.7 * k); });
    };
    return g;
  },
  // the dial about one's feet, and those one was, each making its move (s.ghosts: { x, y, z, a, t, side, kind, plane, high }; s.beat)
  echo(v, s) {
    const g = new THREE.Group(), face = dial(v, s.ca, s.cb), all = Array.from({ length: ALL }, () => { const o = new THREE.Group(), body = shade(v, s.ca, s.cb), cut = arc(v, s.ca, s.cb); body.scale.setScalar(1.75); o.add(body, cut); Object.assign(o, { body, cut }); g.add(o); return o; });
    face.rotation.x = -Math.PI / 2; face.position.y = 0.06; face.scale.setScalar(1.25); g.add(face);
    g.step = (dt, o) => {
      const k = span(o, 0.4, 0.5), list = o.ghosts || []; v.tick(g, o.t, k); set(face, 'open', 0.8 * k); set(face, 'back', clamp01(1 - (o.t - (o.beat ?? -9)) / 0.45));
      all.forEach((m, i) => {
        const q = list[list.length - 1 - i], e = q ? (o.t - q.t) / 0.6 : 2; m.visible = !!q && e >= 0 && e < 1 || o.t <= 0.1; if (!q) return;
        const near = Math.min(1, Math.hypot(q.x - g.position.x, q.z - g.position.z) / 0.9);
        m.position.set(q.x - g.position.x, q.y - g.position.y, q.z - g.position.z); m.rotation.y = q.a + Math.PI; m.body.rotation.set(-0.16 * Math.sin(Math.min(1, e * 2) * Math.PI), q.side * 0.5 * (1 - e * 2), 0); m.body.position.z = -0.35 * smooth(e * 2.5); for (const q1 of [m.body.body, m.body.mask]) set(q1, 'swing', clamp01(e * 2.4)); set(m.body.body, 'open', k * near * Math.min(1, e * 8) * (1 - e) ** 1.1);
        m.cut.visible = q.kind === 'cut' || o.t <= 0.1; m.cut.position.set(0, 1.15, -0.35); m.cut.scale.setScalar(2); m.cut.rotation.set(0, 0, q.plane?.roll ?? q.side * 0.7); set(m.cut, 'go', clamp01(e * 2.2)); set(m.cut, 'open', k * near);
      });
    };
    return g;
  },
});

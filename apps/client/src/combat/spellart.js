// Every skill its own look (setting: spellArt). A skill's number picks a signature no other of the game's has: what its
// lights are shaped like, how they fly about it, how it breaks, how many arms it has, its turn, a second colour - and a
// circle of signs drawn from the number alone, opened where it is cast and laid on the floor where it lands. Its element
// still says what it is (shotlooks.js: the fireball, the shard of ice; the colours here follow that). Only seen: hits,
// reach, times and the original's own animations stay as they are.
// All the lights of one effect are one instanced draw moved by the graphics card.
import * as THREE from 'three';
import { G } from '../core/globals.js';

export const MOTIFS = ['orb', 'star', 'petal', 'shard', 'ring', 'crescent', 'rune', 'feather'];
export const FLIGHTS = ['helix', 'halo', 'comet', 'swarm', 'crown'];
export const BURSTS = ['nova', 'fountain', 'vortex', 'bloom', 'pillar', 'shatter'];
const ARMS = [3, 4, 5, 6, 8];
const KINDS = MOTIFS.length * FLIGHTS.length * BURSTS.length * ARMS.length;       // 1200: more than the game has skills

const COLOURS = {
  fire: [0xff6a20, 0xffd060], ice: [0x80d8ff, 0xf0fcff], thunder: [0xffee60, 0xa0c8ff], dark: [0x8a30e0, 0x3a1070], holy: [0xffe9a0, 0xffffff],
  soul: [0x60a8ff, 0xd8f0ff], poison: [0x70e040, 0xc8ff70], water: [0x3090ff, 0xa0f0ff], wind: [0xa0ffd0, 0xf0fff8], blood: [0xe01030, 0xff7080],
  earth: [0xd09850, 0xffe0a0], steel: [0xffd9a0, 0xc8d8ff], arcane: [0xc070ff, 0x80e0ff],
};
export const hash = n => { let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// what a skill (or a thrown item) looks like. style: shotlooks.js shotStyleOf
export function signature(obj, style = 'arcane') {
  const id = Math.max(1, obj?.id | 0);
  let n = (id * 577) % KINDS;                         // (577 and 1200 share no factor: no two under 1200 come out alike)
  const take = list => { const v = list[n % list.length]; n = Math.floor(n / list.length); return v; };
  const motif = take(MOTIFS), burst = take(BURSTS), flight = take(FLIGHTS), arms = take(ARMS);
  const [a, b] = (COLOURS[style] || COLOURS.arcane).map(c => new THREE.Color(c));
  // (nearby skills of one element: a shade apart, never another element's colour)
  a.offsetHSL((hash(id) - 0.5) * 0.07, 0, (hash(id + 5000) - 0.5) * 0.1); b.offsetHSL((hash(id + 9000) - 0.5) * 0.14, 0, 0);
  // (what costs more shows more)
  const weight = Math.min(1, Math.max(0, obj?.mp_cost | 0) / 60);
  return { id, motif, burst, flight, arms, turn: hash(id + 77) < 0.5 ? -1 : 1, speed: 0.8 + 0.6 * hash(id + 123), a, b, weight, seed: hash(id + 31) * 100 };
}
export const signatureKey = s => [s.motif, s.flight, s.burst, s.arms].join('-');

// ---- the circle of signs ---------------------------------------------------------------------------------
// its strokes, on a circle of radius 1: rings, a star or polygon, spokes, signs round the band
export function glyphPlan(id, arms = 5) {
  let k = 0;
  const r = () => hash(id * 131 + (++k) * 17), lines = [], rings = [[0.97, 0.022], [0.8, 0.012]];
  const round = (n, R, turn, skip) => { for (let i = 0; i < n; i++) { const p = turn + i * 2 * Math.PI / n, q = turn + (i + skip) * 2 * Math.PI / n; lines.push([Math.cos(p) * R, Math.sin(p) * R, Math.cos(q) * R, Math.sin(q) * R]); } };
  round(arms, 0.8, -Math.PI / 2, arms > 4 ? 2 : 1);
  if (r() < 0.6) round(arms, 0.8 * (0.45 + 0.25 * r()), Math.PI / arms - Math.PI / 2, 1);
  if (r() < 0.6) rings.push([0.3 + 0.2 * r(), 0.012]);
  if (r() < 0.5) for (let i = 0; i < arms; i++) { const a = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / arms; lines.push([Math.cos(a) * 0.55, Math.sin(a) * 0.55, Math.cos(a) * 0.8, Math.sin(a) * 0.8]); }
  // (signs: three to five strokes between the points of a little three by three grid)
  const signs = Array.from({ length: arms + Math.floor(r() * 6) + 3 }, () => Array.from({ length: 3 + Math.floor(r() * 3) }, () => [Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1]));
  return { rings, lines, signs };
}
const glyphs = new Map(), GLYPHS = 24;
function glyphTexture(id, arms) {
  let t = glyphs.get(id);
  if (t) { glyphs.delete(id); glyphs.set(id, t); return t; }
  const n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'), R = n / 2 - 6, plan = glyphPlan(id, arms);
  g.translate(n / 2, n / 2); g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 5; g.lineCap = 'round';
  for (const [r, w] of plan.rings) { g.lineWidth = w * R * 1.6; g.beginPath(); g.arc(0, 0, r * R, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = 2.2;
  for (const [x, y, x2, y2] of plan.lines) { g.beginPath(); g.moveTo(x * R, y * R); g.lineTo(x2 * R, y2 * R); g.stroke(); }
  plan.signs.forEach((s, i) => {
    g.save(); g.rotate(i * 2 * Math.PI / plan.signs.length); g.translate(0, -0.885 * R); g.lineWidth = 1.8; g.beginPath();
    s.forEach(([x, y], j) => (j ? g.lineTo(x * 4.5, y * 6) : g.moveTo(x * 4.5, y * 6))); g.stroke(); g.restore();
  });
  t = new THREE.CanvasTexture(c);
  glyphs.set(id, t);
  // (the oldest goes; one still on show is simply sent to the graphics card again)
  if (glyphs.size > GLYPHS) { const [k, old] = glyphs.entries().next().value; glyphs.delete(k); old.dispose(); }
  return t;
}

// ---- the lights ------------------------------------------------------------------------------------------
const COUNT = 72;
let geometry = null;
function lightsGeometry() {
  if (geometry) return geometry;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const seed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) { seed[i * 4] = i; for (let k = 1; k < 4; k++) seed[i * 4 + k] = hash(i * 7 + k * 1009); }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = COUNT;
  return (geometry = g);
}
const VERT = `
attribute vec4 seed;
uniform float t, age, size, reach, arms, turn, count, how, salt;
varying vec2 at; varying float glow, tone;
const float TAU = 6.2831853;
void main() {
  float i = seed.x, arm = mod(i, arms), f = floor(i / arms) / max(1.0, ceil(count / arms) - 1.0);
  float a0 = arm / arms * TAU, s1 = fract(seed.y + salt), s2 = fract(seed.z + salt * 1.7), s3 = fract(seed.w + salt * 2.3);
  vec3 p = vec3(0.0);
  float k = 1.0, big = 1.0;
  if (how < 0.5) {                         // helix: arms winding back along its way
    float a = a0 + turn * (age * 9.0 - f * 7.0); p = vec3(cos(a), sin(a), 0.0) * reach * (0.35 + 0.65 * sin(f * 2.6 + 0.3)); p.z = f * reach * 5.0; k = 1.0 - f; big = 1.0 - 0.6 * f;
  } else if (how < 1.5) {                  // halo: rings turning across each other
    float a = a0 + f * TAU / arms + turn * age * 6.0, w = mod(arm, 2.0) * 1.2 - 0.6; p = vec3(cos(a), sin(a) * cos(w), sin(a) * sin(w)) * reach * 1.15; k = 0.55 + 0.45 * sin(a * 2.0 + age * 5.0);
  } else if (how < 2.5) {                  // comet: a cone streaming off behind
    float b = fract(age * 1.6 + s1); float a = s2 * TAU + turn * b * 2.0; p = vec3(cos(a), sin(a), 0.0) * reach * (0.15 + b * 0.9); p.z = b * reach * 6.5; k = 1.0 - b; big = 1.2 - b;
  } else if (how < 3.5) {                  // swarm: each on a loop of its own
    float b = age * (2.0 + 3.0 * s1); p = vec3(sin(b * turn + s2 * TAU), sin(b * 1.3 + s3 * TAU), cos(b * 0.9 + s1 * TAU)) * reach * (0.7 + 0.7 * s2); p.z += s3 * reach * 1.5; k = 0.5 + 0.5 * sin(b * 3.0);
  } else if (how < 4.5) {                  // crown: a ring ahead of it, points streaming back
    float a = a0 + turn * age * 4.0; p = vec3(cos(a), sin(a), 0.0) * reach * (1.25 - 0.8 * f); p.z = -0.4 * reach + f * f * reach * 4.0; k = 1.0 - 0.8 * f; big = 1.3 - f;
  } else {
    float o = 1.0 - pow(1.0 - t, 2.6), fade = 1.0 - smoothstep(0.45, 1.0, t);
    if (how < 5.5) {                       // nova: spokes thrown out flat, a dome over them
      float a = a0 + turn * o * 0.5 + (s1 - 0.5) * 0.25; float up = step(0.6, s2) * s3 * 1.4; p = vec3(cos(a) * cos(up), sin(up), sin(a) * cos(up)) * reach * o * (0.45 + 0.6 * f);
    } else if (how < 6.5) {                // fountain: up and over
      float a = a0 + (s1 - 0.5) * 0.6; float v = 0.5 + 0.5 * s2; p = vec3(cos(a) * reach * t * v, reach * (3.4 * t - 3.6 * t * t) * (0.5 + 0.7 * s3), sin(a) * reach * t * v);
    } else if (how < 7.5) {                // vortex: drawn in and up, winding
      float a = a0 + turn * (t * 7.0 + f * 3.0); float w = reach * mix(1.05, 0.12, t) * (0.4 + 0.6 * (1.0 - f)); p = vec3(cos(a) * w, reach * (f * 0.6 + t * t * 1.3), sin(a) * w);
    } else if (how < 8.5) {                // bloom: petals opening
      float a = a0 + (s1 - 0.5) * 0.12, e = f * 1.5; p = vec3(cos(a) * sin(e * o + 0.15), cos(e * o * 1.25), sin(a) * sin(e * o + 0.15)) * reach * (0.3 + 0.75 * o) * (0.35 + 0.65 * f); big = 0.6 + f;
    } else if (how < 9.5) {                // pillar: columns rising round it
      float a = a0 + turn * t * 1.2; float b = fract(s2 + t * 1.4); p = vec3(cos(a) * reach * 0.62, b * reach * 1.7, sin(a) * reach * 0.62); p.xz *= 1.0 + 0.2 * sin(b * 9.0); k = 1.0 - b * 0.7;
    } else {                               // shatter: flung every way, falling
      float a = s1 * TAU, c = s2 * 1.6 - 0.5; p = vec3(cos(a) * cos(c), sin(c), sin(a) * cos(c)) * reach * o * (0.4 + 0.8 * s3); p.y -= t * t * reach * 0.5; big = 0.6 + s3;
    }
    k *= fade; big *= 1.0 - 0.5 * t;
  }
  if (i >= count) k = 0.0;
  at = position.xy; glow = k; tone = fract(s1 + f * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float spin = turn * age * (2.0 + 3.0 * s2) + s1 * TAU, cs = cos(spin), sn = sin(spin);
  float s = size * big * (0.7 + 0.6 * s3) * length(modelMatrix[0].xyz);
  mv.xy += mat2(cs, sn, -sn, cs) * position.xy * s;
  gl_Position = projectionMatrix * mv;
  if (k <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = `
uniform vec3 a, b; uniform float motif, bright;
varying vec2 at; varying float glow, tone;
float disc(float d, float w) { return smoothstep(w, 0.0, d); }
void main() {
  vec2 p = at; float r = length(p), v = 0.0;
  if (motif < 0.5) v = pow(max(0.0, 1.0 - r), 2.2);
  else if (motif < 1.5) v = max(disc(abs(p.x), 0.12) * disc(abs(p.y), 1.0), disc(abs(p.y), 0.12) * disc(abs(p.x), 1.0)) + 0.5 * pow(max(0.0, 1.0 - r * 1.6), 2.0);
  else if (motif < 2.5) { float w = 0.38 * (1.0 - p.y * p.y) * (1.0 + 0.5 * p.y); v = smoothstep(w, w * 0.35, abs(p.x)) * step(r, 1.0) * (0.55 + 0.45 * p.y); }
  else if (motif < 3.5) { float e = abs(p.x) * 2.6 + abs(p.y); v = smoothstep(1.0, 0.86, e) * (0.45 + 0.55 * step(p.x, 0.0)) + 0.35 * smoothstep(0.12, 0.0, abs(e - 0.9)); }
  else if (motif < 4.5) v = disc(abs(r - 0.68), 0.16) + 0.25 * disc(r, 0.35);
  else if (motif < 5.5) v = smoothstep(0.95, 0.75, r) * smoothstep(0.62, 0.8, length(p - vec2(0.38, 0.0)));
  else if (motif < 6.5) { vec2 q = abs(p); v = disc(abs(max(q.x, q.y) - 0.7), 0.1) + disc(abs(q.x + q.y - 0.55), 0.1) * step(max(q.x, q.y), 0.7); }
  else { float w = 0.3 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.75 + 0.25 * sin(p.y * 26.0 + abs(p.x) * 14.0)); v = smoothstep(w, w * 0.5, abs(p.x)) * 0.7 + disc(abs(p.x), 0.06) * step(abs(p.y), 0.95); }
  v = min(v, 1.3) * glow * bright;
  if (v < 0.004) discard;
  // (light laid over what is behind it, not only added: its colour holds against a bright sky or sand)
  gl_FragColor = vec4(mix(mix(a, b, tone), vec3(1.0), 0.4 * v * v * v), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * v, min(1.0, v * 0.75));
}`;
function lights(sig, how, { count, size, reach, bright, a = sig.a, b = sig.b }) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { t: { value: 0 }, age: { value: 0 }, size: { value: size }, reach: { value: reach }, arms: { value: sig.arms }, turn: { value: sig.turn }, count: { value: Math.min(COUNT, count) }, how: { value: how },
      salt: { value: sig.seed % 1 }, a: { value: a }, b: { value: b }, motif: { value: MOTIFS.indexOf(sig.motif) }, bright: { value: bright } } });
  const mesh = new THREE.Mesh(lightsGeometry(), m);
  mesh.frustumCulled = false; mesh.renderOrder = 1401;
  return mesh;
}

const FORWARD = new THREE.Vector3(0, 0, -1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const spellArtOn = () => G.settings.spellArt !== false;
const lightness = () => 0.6 + 0.9 * THREE.MathUtils.clamp(G.settings.fxBrightness ?? 0.5, 0.1, 1);
// guns' rounds and thrown blades keep their plain look
const plain = style => !style || style === 'bullet' || style === 'knife';

// its lights about a shot in flight (or held ready): put on the look shotlooks.js made. tint: a colour with a meaning, kept
export function adorn(look, obj, style, { scale = 1, tint = null, held = false } = {}) {
  if (!spellArtOn() || !obj?.id || plain(style) || !look?.userData) return look;
  const sig = signature(obj, style), k = scale * (1 + 0.45 * sig.weight), c = tint != null ? new THREE.Color(tint) : null;
  const m = lights(sig, FLIGHTS.indexOf(sig.flight), { count: Math.round((held ? 22 : 34) + 24 * sig.weight), size: (held ? 0.016 : 0.055) * k, reach: (held ? 0.085 : 0.24) * k, bright: lightness(), ...(c ? { a: c, b: c } : {}) });
  look.add(m);
  const { animate, dispose } = look.userData;
  look.userData.art = signatureKey(sig);
  look.userData.dispose = () => { m.material.dispose(); dispose?.(); };
  look.userData.animate = (dt, p) => {
    animate?.(dt, p);
    m.material.uniforms.age.value += dt * sig.speed;
    if (p?.vel?.lengthSq() > 1e-6) { q1.setFromUnitVectors(FORWARD, v1.copy(p.vel).normalize()); look.getWorldQuaternion(q2); m.quaternion.copy(q2.invert().multiply(q1)); }
  };
  return look;
}

// one that is never seen, for its shader (great-spells.js prepare)
export const artSample = () => lights({ a: new THREE.Color(1, 1, 1), b: new THREE.Color(1, 1, 1), arms: 5, turn: 1, seed: 1, motif: MOTIFS[0] }, 0, { count: 1, size: 0.1, reach: 1, bright: 1 });

export class SpellArt {
  constructor(root) { this.root = root; this.live = []; }
  add(obj, life, step) { if (this.live.length >= 20) this.end(this.live.shift()); this.root.add(obj); this.live.push({ obj, life, step, t: 0 }); step(0, 0); }
  end(e) { e.obj.removeFromParent(); e.obj.traverse(o => { if (o.isMesh) { if (o.geometry !== geometry) o.geometry.dispose(); o.material.dispose(); } }); }
  // (as bright as the effects are set to be: how much of it is seen)
  circle(sig, size) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glyphTexture(sig.id, sig.arms), color: sig.a.clone().lerp(sig.b, 0.25), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.renderOrder = 1399; m.scale.setScalar(size);
    return m;
  }
  // cast: the circle opens before the hand, facing the way it goes
  cast(obj, style, at, dir) {
    if (!spellArtOn() || !obj?.id || plain(style)) return;
    const sig = signature(obj, style), size = 0.3 + 0.18 * sig.weight, m = this.circle(sig, size);
    v1.copy(dir).normalize();
    m.position.copy(at).addScaledVector(v1, 0.35);
    m.quaternion.setFromUnitVectors(FORWARD, v1);
    const base = m.quaternion.clone();
    this.add(m, 0.55, (k, t) => { m.scale.setScalar(size * (0.35 + 0.65 * Math.min(1, k * 4)) * (1 + 0.25 * k)); m.material.opacity = Math.min(1, k * 8) * (1 - k * k) * Math.min(1, lightness()); m.quaternion.copy(base).multiply(q1.setFromAxisAngle(FORWARD, sig.turn * t * 3)); });
  }
  // it breaks: r metres wide. floor: its circle laid there as well (m), when it is an area's
  burst(obj, style, at, r, { floor = null } = {}) {
    if (!spellArtOn() || !obj?.id || plain(style)) return;
    const sig = signature(obj, style), reach = r * (1 + 0.25 * sig.weight), g = new THREE.Group();
    const m = lights(sig, 5 + BURSTS.indexOf(sig.burst), { count: Math.round(42 + 30 * Math.min(1, r / 3)), size: 0.1 + 0.06 * reach, reach, bright: lightness() });
    g.position.copy(at); g.add(m);
    let ring = null;
    if (floor !== null) { ring = this.circle(sig, reach); ring.rotation.x = -Math.PI / 2; ring.position.y = floor + 0.04 - at.y; g.add(ring); }
    this.add(g, floor !== null ? 1.15 : 0.8, (k, t) => {
      m.material.uniforms.t.value = k; m.material.uniforms.age.value = t * sig.speed;
      if (!ring) return;
      ring.material.opacity = Math.min(1, k * 7) * (1 - k) ** 0.8 * Math.min(1, lightness()); ring.scale.setScalar(reach * (0.5 + 0.5 * Math.min(1, k * 5)));
      ring.quaternion.setFromAxisAngle(UP, sig.turn * t * 0.9).multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -Math.PI / 2));
    });
    G.scenery?.gust(at, reach * 1.6);
  }
  update(dt) {
    if (!this.live.length || !(dt > 0)) return;
    this.live = this.live.filter(e => { e.t += dt; if (e.t >= e.life) { this.end(e); return false; } e.step(e.t / e.life, e.t); return true; });
  }
  clear() { for (const e of this.live) this.end(e); this.live = []; }
}

// What each kind of magic does to the ground it strikes (combat/breach.js): fire chars it and leaves the cracks glowing,
// frost freezes it and splits it into plates with ice standing round, lightning burns branching furrows, water leaves mud
// and a pool, wind carves a whirl, earth is thrown up in slabs, darkness tears it inward, light fuses it to glass, poison
// eats holes. A scar is one sheet draped over the ground and the bowl of the crater in it, and what stands up out of it.
// Looks only, all of it worked out here: no picture, and nothing of the game's passage.
import * as THREE from 'three';
import { smooth, smoothSteps } from './normals.js';
import { whole } from '../core/bit-by-bit.js';
import { worldFx } from './worldfx.js';
import { FINE, PIT, dip, landOf, relief, spanOf } from './craters.js';
import { boltOf } from './bolt-marks.js';
import { chunkMaterial } from './chunks.js';

const TAU = Math.PI * 2;
// wide: how far it reaches, of its crater's radius; dig, flat: how much wider and how much shallower that crater is than a
// plain one; lasts: s till what melts or dries is gone (0: it stays)
export const SCARS = {
  fire: { wide: 2, dig: 1.1, flat: 0.8, lasts: 0 },
  ice: { wide: 2.1, dig: 1, flat: 0.45, lasts: 48 },
  thunder: { wide: 3, dig: 0.75, flat: 1, lasts: 0 },
  water: { wide: 1.7, dig: 1.15, flat: 0.6, lasts: 80 },
  wind: { wide: 2, dig: 1.2, flat: 0.5, lasts: 0 },
  earth: { wide: 1.45, dig: 1, flat: 1, lasts: 0 },
  dark: { wide: 1.9, dig: 1.1, flat: 1.25, lasts: 0 },
  holy: { wide: 1.9, dig: 1.05, flat: 0.55, lasts: 0 },
  poison: { wide: 1.7, dig: 0.9, flat: 0.7, lasts: 0 },
  // (a blade's or claws', no magic: seed is its way in rad + 10 for each line of it)
  gash: { wide: 1.15, dig: 1, flat: 1, lasts: 0 },
};
export const MOST = 22, GASHES = 9;
// by what a shot of the skill looks like (skilljudge.js shotStyle): null - a plain blast
const BY_STYLE = { fire: 'fire', ice: 'ice', thunder: 'thunder', water: 'water', wind: 'wind', earth: 'earth', dark: 'dark', blood: 'dark', holy: 'holy', soul: 'holy', star: 'holy', poison: 'poison' };
export const scarOf = style => BY_STYLE[style] || null;

// where no grass stands because of them, for the meadow's shader: (x, floor, z, how far), a lightning's only at its heart
const BARE = { fire: 1.35, ice: 1.05, thunder: 0.45, water: 1.05, wind: 1, earth: 0.95, dark: 1.15, holy: 1, poison: 1.15, gash: 1 };
export const MARKS = { scarMark: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, scarLine: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, scarCount: { value: 0 } };
export function setMarks(list) {
  MARKS.scarCount.value = Math.min(MOST, list.length);
  list.slice(0, MOST).forEach((s, i) => {
    MARKS.scarMark.value[i].set(s.x, s.floor, s.z, s.r * BARE[s.kind]);
    const lines = s.kind === 'gash' ? Math.floor(s.seed / 10) : 0, way = s.seed - lines * 10;
    MARKS.scarLine.value[i].set(Math.cos(way), Math.sin(way), lines);
  });
}

// ---- which there are -------------------------------------------------------------------------------------
// a new one in the list: on one of its own kind it grows and is fresh again, another kind's under it is gone
export function scar(list, { x, z, floor, r, kind, born, seed = Math.random() * 50, blood = false, soil = null }) {
  // (cuts cross one another; the oldest close first, before any greater mark)
  if (kind === 'gash') {
    const cuts = list.filter(o => o.kind === 'gash'), kept = cuts.length >= GASHES ? list.filter(o => o !== cuts[0]) : list;
    return [...kept, { x, z, floor, r, kind, born, seed, blood, soil }].slice(-MOST);
  }
  const over = o => Math.abs(o.floor - floor) < 0.05 && Math.hypot(o.x - x, o.z - z) < Math.max(o.r, r) * 0.75;
  const same = list.find(o => o.kind === kind && over(o));
  const next = same ? { ...same, r: Math.max(r, same.r, Math.min(PIT.most * 1.05, same.r * 1.04)), born } : { x, z, floor, r, kind, born, seed, blood };
  return [...list.filter(o => o !== same && !(over(o) && o.r <= next.r * 1.2)), next].slice(-MOST);
}

// ---- the sheet -------------------------------------------------------------------------------------------
// draped as the crater's own bowl is (craters.js), a little over it. ok(x, z): it may lie there. In place, uv: metres from its middle.
// lay(x, z): the bank of a lake there (water.js lay), or null. ends(x, z): what stops it is no wall it runs up to - a stair, a drop -
// and it fades out before it (attribute soft: how much of it is left, less under water too)
// calm: whether nothing ends near a spot, so that its surroundings need not be felt for
export function scarGeometry(...of) { return whole(scarSheet(...of)); }
const directions = Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854), Math.sin(i * 0.7854)]);
// (a tile at a time: core/bit-by-bit.js)
export function* scarSheet(s, craters, ok, { lay = null, ends = null, calm = null, grid = null, cellPermissions = false, hasBank = lay } = {}) {
  const g = PIT.grid, tile = g * FINE, R = s.r * SCARS[s.kind].wide;
  // The two columns bordering a tile are shared with its neighbours.
  // Bound scratch for extreme radii and keep sparse sheets on the Map path.
  const x0 = Math.floor((s.x - R) / tile), z0 = Math.floor((s.z - R) / tile);
  const side = (Math.ceil(2 * R / tile) + 2) * FINE + 1;
  const dense = side <= 768 ? new Uint32Array(side * side) : null, known = dense ? null : new Map();
  // Keep each suspended generator independent. Size for coarse tiles
  // initially, then grow only the streams a detailed shoreline needs.
  const capacity = Math.min(8192, Math.ceil(side / 2) ** 2);
  let pos = new Float32Array(capacity * 3), at = new Float32Array(capacity * 2);
  let soft = new Float32Array(capacity), idx = new Uint32Array(capacity * 6);
  let vertices = 0, indices = 0;
  const grow = a => { const b = new a.constructor(a.length * 2); b.set(a); return b; };
  const edgeFree = new Map();
  const clear = (x, z) => {
    if (!cellPermissions) return calm?.(x, z);
    // The three fade rings extend less than a tile in every direction.
    const cx = Math.floor(x / tile), cy = Math.floor(z / tile), id = cx * 65536 + cy;
    if (edgeFree.has(id)) return edgeFree.get(id);
    let free = true;
    for (let i = -1; i <= 1 && free; i++) for (let j = -1; j <= 1 && free; j++) {
      free = !ends((cx + i + 0.5) * tile, (cy + j + 0.5) * tile);
    }
    edgeFree.set(id, free);
    return free;
  };
  const near = craters.filter(c => Math.hypot(c.x - s.x, c.z - s.z) < R + spanOf(c) * PIT.rim && Math.abs(c.floor - s.floor) < 0.05), land = relief(near.length ? landOf(craters) : landOf([]), lay, false);
  const corner = (i, j) => {
    const k = dense ? (i - x0 * FINE) * side + j - z0 * FINE : (i + 32768) * 65536 + j + 32768;
    const seen = dense ? dense[k] : known.get(k);
    if (seen) return seen - 1;
    const x = i * g, z = j * g, bank = lay?.(x, z);
    const y = (bank ? bank.y : s.floor) + (near.length ? land.at(i, j, bank) : 0) + 0.014, n = vertices++;
    let left = bank ? 1 - Math.min(1, Math.max(0, (bank.level - y) / 0.55)) : 1;
    if (ends && left && !clear(x, z)) {
      rings: for (let r = 1; r <= 3; r++) for (const [dx, dz] of directions) {
        if (ends(x + dx * g * r, z + dz * g * r)) {
          left = Math.min(left, (r - 1) / 3);
          break rings;
        }
      }
    }
    if (n === soft.length) { pos = grow(pos); at = grow(at); soft = grow(soft); }
    pos[3*n] = x; pos[3*n+1] = y; pos[3*n+2] = z;
    at[2*n] = x - s.x; at[2*n+1] = z - s.z; soft[n] = left;
    if (dense) dense[k] = n + 1; else known.set(k, n + 1);
    return n;
  };
  // (finely where the ground is broken, where a lake is or where it has to fade; a flat tile needs hardly any)
  for (let cx = Math.floor((s.x - R) / tile); cx * tile < s.x + R; cx++) for (let cy = Math.floor((s.z - R) / tile); cy * tile < s.z + R; cy++) {
    if (grid?.valid && !grid.valid(cx, cy)) continue;
    if (Math.hypot(Math.max(cx * tile - s.x, 0, s.x - (cx + 1) * tile), Math.max(cy * tile - s.z, 0, s.z - (cy + 1) * tile)) > R) continue;
    // Production bank membership is per tile. The right and bottom edges
    // belong to adjacent tiles. Custom probes retain all nine checks.
    let wet = false;
    if (lay) {
      const step = cellPermissions ? 1 : 0.5;
      for (let a = 0; a <= 1 && !wet; a += step) for (let b = 0; b <= 1; b += step) {
        if (hasBank((cx+a)*tile, (cy+b)*tile)) { wet = true; break; }
      }
    }
    // Dry terrain uses a single permission per map cell. Never tessellate a whole protected tile.
    if (grid && !wet && !ok((cx + 0.5) * tile, (cy + 0.5) * tile)) continue;
    const n = Math.max(wet || ends && !calm?.((cx + 0.5) * tile, (cy + 0.5) * tile) ? FINE : 2, near.length ? land.grid(cx, cy) : 0), step = FINE / n;
    const checked = cellPermissions && grid && !wet;
    const reach = R + (n < FINE ? step*g : 0);
    const dx = Math.abs((cx+0.5)*tile-s.x) + tile/2;
    const dz = Math.abs((cy+0.5)*tile-s.z) + tile/2;
    const inside = dx*dx + dz*dz < reach*reach;
    for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) {
      const i = cx * FINE + p * step, j = cy * FINE + q * step, x = (i + step / 2) * g, z = (j + step / 2) * g;
      if ((!inside && Math.hypot(x - s.x, z - s.z) > reach) || (!checked && !ok(x, z))) continue;
      const a = corner(i, j), b = corner(i + step, j), c = corner(i, j + step), d = corner(i + step, j + step);
      if (indices === idx.length) idx = grow(idx);
      idx[indices++] = a; idx[indices++] = c; idx[indices++] = b;
      idx[indices++] = b; idx[indices++] = c; idx[indices++] = d;
    }
    yield;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, vertices * 3), 3));
  out.setAttribute('uv', new THREE.BufferAttribute(at.slice(0, vertices * 2), 2));
  out.setAttribute('soft', new THREE.BufferAttribute(soft.slice(0, vertices), 1));
  const faces = vertices > 65535 ? idx.slice(0, indices) : new Uint16Array(idx.subarray(0, indices));
  out.setIndex(new THREE.BufferAttribute(faces, 1));
  if (indices > 24576) yield;
  yield* smoothSteps(out);
  out.computeBoundingSphere();
  return out;
}

// each kind's own: from p (its middle 0, the crater's rim 1), d, a (how far, which way), n (blotches 0-1), m (metres), it sets
// col, al (how much it covers), glow, wet (how it shines) and deep (its small relief)
const KIND = {
  fire: `
    // (a great one is burnt outward in streaks with bare earth between, and glows in patches, by wide seams that wander)
    float big = smoothstep(4.0, 9.0, size), ray = noise(vec2(a * 8.0 + seed, d * 1.1)) * 0.65 + noise(vec2(a * 23.0 - seed, d * 2.3)) * 0.35;
    float edge = d + (n - 0.5) * 1.1 + big * (ray - 0.42) * 1.9 * smoothstep(0.35, 1.0, d); vec2 bent = m + big * 1.7 * vec2(noise(m * 0.45 + seed) - 0.5, noise(m * 0.45 - seed) - 0.5);
    vec3 c = cracks(bent * mix(1.5, 0.62, big) + seed); float gap = 1.0 - smoothstep(0.015, mix(0.09 + 0.05 * n, 0.02 + 0.05 * n, big), c.x);
    al = (1.0 - smoothstep(0.95, 1.85, edge)) * 0.97;
    float ash = smoothstep(mix(0.5, 0.35, big), mix(0.75, 1.05, big), noise(m * 5.0 + seed) * (1.0 - 0.35 * big) + 0.35 * big * noise(m * 17.0 - seed)) * (0.35 + 0.65 * smoothstep(0.5, 1.4, d));
    col = mix(vec3(0.012, 0.010, 0.009), vec3(0.16, 0.145, 0.135), ash * 0.7) * (0.65 + 0.6 * c.y);
    float hot = 1.0 - smoothstep(0.15, 1.25, edge), live = 0.75 + 0.25 * sin(now * 2.3 + n * 14.0 + c.y * 6.0);
    hot *= mix(1.0, smoothstep(0.38, 0.68, noise(m * 0.24 + seed * 1.7)) * (0.55 + 0.75 * n), big);
    glow = vec3(1.0, 0.19, 0.018) * gap * hot * live * (4.6 * exp(-age / 14.0) + 0.5 * exp(-age / 90.0));
    glow += vec3(1.0, 0.30, 0.04) * pow(hot, 1.5) * (0.4 + n) * 2.6 * exp(-age / 1.6);
    deep = min(c.x * 4.0, 1.0) * 0.05;`,
  ice: `
    float gone = smoothstep(26.0, 48.0, age), fan = noise(vec2(a * 5.0 + seed, seed)) * 0.5 + noise(vec2(a * 17.0, seed + d)) * 0.3, edge = d - fan * 0.75;
    vec3 c = cracks(m * 1.05 + seed), f = cracks(m * 3.4 - seed); float split = 1.0 - smoothstep(0.012, 0.05, c.x), fine = (1.0 - smoothstep(0.0, 0.04, f.x)) * 0.45;
    float grown = smoothstep(0.0, 0.5, age * 2.4 - d * 0.7);
    al = (1.0 - smoothstep(0.9, 1.55, edge)) * grown * (1.0 - gone) * 0.9;
    float frost = clamp(n * 0.7 + smoothstep(0.7, 1.5, d) * 0.6, 0.0, 1.0);
    col = mix(vec3(0.10, 0.27, 0.40), vec3(0.62, 0.78, 0.88), frost) * (0.8 + 0.35 * c.y);
    col = mix(col, vec3(0.86, 0.94, 1.0), max(fine * (1.0 - split), 0.0)); col = mix(col, vec3(0.015, 0.05, 0.09), split);
    wet = (1.0 - frost * 0.7) * 1.4; deep = min(c.x * 5.0, 1.0) * 0.07;`,
  thunder: `
    // (its branches are a drawing: bolt-marks.js)
    vec4 b = texture2D(bolt, vec2(p.x * boltTurn.x - p.y * boltTurn.y, p.x * boltTurn.y + p.y * boltTurn.x) / 6.0 + 0.5);
    float core = smoothstep(0.38, 0.72, b.r), lip = smoothstep(0.08, 0.38, b.r) * (1.0 - core), middle = 1.0 - smoothstep(0.15, 0.85, d + (n - 0.5) * 0.9);
    float grit = noise(m * 21.0 + seed), scorch = smoothstep(0.12, 0.8, b.g * (0.62 + 0.75 * n) + (grit - 0.5) * 0.22);
    al = max(max(core * 0.96, lip * 0.7), max(middle * 0.88 * (0.7 + 0.3 * grit), scorch * 0.78));
    col = mix(vec3(0.055, 0.040, 0.029), vec3(0.014, 0.011, 0.010), max(core, middle * 0.8)) * (0.7 + 0.6 * grit);
    col = mix(col, vec3(0.13, 0.10, 0.072), lip * 0.45 * (1.0 - middle));
    // a flash along them, then embers that go out from the tips in
    float flick = 0.45 + 0.55 * step(0.35, fract(sin(floor(now * 28.0) * 12.99) * 43758.5)), big = smoothstep(3.0, 7.0, size), hot = smoothstep(mix(0.72, 0.94, big), 1.0, b.r) * smoothstep(0.3, 0.62, noise(m * mix(9.0, 1.6, big) - seed) + 0.12) * (1.0 - 0.45 * big) * (0.6 + 0.4 * sin(now * 5.0 + n * 20.0));
    glow = vec3(0.72, 0.86, 1.0) * (core * 6.0 + lip * 1.2 + middle * 0.5) * flick * exp(-age / 0.13) * (1.0 - smoothstep(0.35, 0.6, age));
    glow += vec3(1.0, 0.26, 0.035) * hot * (0.1 + b.b) * 2.4 * exp(-age / (0.3 + 1.5 * b.b));`,
  water: `
    float edge = d + (n - 0.5) * 0.7, dry = smoothstep(45.0, 80.0, age);
    al = (1.0 - smoothstep(0.85, 1.5, edge)) * mix(0.82, 0.4, dry);
    float ring = sin(d * 19.0 + n * 6.0) * 0.5 + 0.5;
    col = mix(vec3(0.045, 0.031, 0.020), vec3(0.105, 0.075, 0.048), n) * (0.8 + 0.35 * ring);
    wet = (1.0 - dry) * (0.7 + 1.1 * smoothstep(0.35, 0.65, noise(m * 2.2 + seed))); deep = ring * 0.025 + noise(m * 6.0) * 0.03;`,
  wind: `
    float whirl = a * 3.0 + log(max(d, 0.04)) * 5.5 + (n - 0.5) * 1.8, f = 0.5 + 0.5 * sin(whirl), fine = 0.5 + 0.5 * sin(whirl * 4.0 + noise(m * 3.0) * 3.0);
    al = (1.0 - smoothstep(0.9, 1.9, d + (n - 0.5) * 0.5)) * (0.25 + 0.65 * f);
    col = mix(vec3(0.085, 0.06, 0.038), vec3(0.32, 0.25, 0.17), f * 0.7 + fine * 0.25);
    deep = f * 0.11 + fine * 0.02;`,
  earth: `
    float wide_ = mix(1.0, 0.45, smoothstep(4.0, 9.0, size)); vec3 c = cracks(m * 0.75 * wide_ + seed), f = cracks(m * 2.1 * wide_ + seed); float w = 0.045 * (1.0 - smoothstep(0.7, 2.0, d)) + 0.012;
    float split = 1.0 - smoothstep(w * 0.5, w, c.x), fine = (1.0 - smoothstep(0.0, 0.035, f.x)) * (1.0 - smoothstep(0.8, 1.6, d));
    float dirt = 1.0 - smoothstep(0.75, 1.5, d + (n - 0.5) * 0.9);
    al = max(max(split, fine * 0.8) * (1.0 - smoothstep(1.5, 2.0, d)), dirt * 0.85);
    col = mix(mix(vec3(0.075, 0.048, 0.028), vec3(0.17, 0.115, 0.07), n), vec3(0.030, 0.020, 0.013), max(split, fine * 0.7));
    deep = -split * 0.16 - fine * 0.03;`,
  dark: `
    float torn = noise(vec2(a * 9.0 + seed, log(max(d, 0.05)) * 1.6)) * 0.65 + noise(vec2(a * 26.0, log(max(d, 0.05)) * 2.6 + seed)) * 0.35;
    float edge = d - (torn - 0.5) * 1.5, vein = 1.0 - smoothstep(0.0, 0.07, abs(torn - 0.5));
    al = (1.0 - smoothstep(0.95, 1.5, edge)) * 0.95;
    col = mix(vec3(0.010, 0.006, 0.016), vec3(0.085, 0.055, 0.075), torn * torn);
    float draw = 0.5 + 0.5 * sin(log(max(d, 0.05)) * 6.0 + now * 3.0);
    glow = tint * vein * (1.0 - smoothstep(0.3, 1.5, d)) * (0.35 + 0.65 * draw) * (2.4 * exp(-age / 9.0) + 0.22);
    deep = torn * 0.12;`,
  holy: `
    // melted by the light: glass run into the cracks at its heart, white and crazed, and bleached ground thinning out round it
    vec3 c = cracks(m * 2.2 + seed), f = cracks(m * 7.0 - seed); float streak = noise(vec2(a * 9.0 + seed, d * 1.3)) * 0.6 + noise(vec2(a * 23.0, d * 2.0 + seed)) * 0.4;
    float glass = 1.0 - smoothstep(0.55, 1.05, d + (n - 0.5) * 0.8), pale = 1.0 - smoothstep(0.7, 1.75, d + (streak - 0.5) * 1.5);
    float split = (1.0 - smoothstep(0.0, 0.035, c.x)) * glass, craze = (1.0 - smoothstep(0.0, 0.05, f.x)) * glass;
    al = max(glass * 0.94, pale * (0.35 + 0.4 * n));
    col = mix(vec3(0.60, 0.55, 0.45), mix(vec3(0.40, 0.43, 0.38), vec3(0.80, 0.79, 0.72), n * 0.6 + c.y * 0.4), glass) * (1.0 - 0.5 * split) * (1.0 - 0.18 * craze);
    glow = vec3(1.0, 0.74, 0.34) * (split * 1.6 + glass * 0.35 + pale * 0.12) * (2.4 * exp(-age / 4.0) + 0.06);
    wet = glass * 2.0; deep = min(c.x * 4.0, 1.0) * 0.02 * glass;`,
  poison: `
    vec3 c = cracks(m * 2.4 + seed), f = cracks(m * 6.0 - seed); float pit = 1.0 - smoothstep(0.12, 0.34, c.z), small = 1.0 - smoothstep(0.1, 0.3, f.z);
    float edge = d + (n - 0.5) * 0.9;
    al = (1.0 - smoothstep(0.9, 1.6, edge)) * 0.92;
    col = mix(vec3(0.035, 0.045, 0.014), vec3(0.16, 0.17, 0.05), n) * (1.0 - 0.6 * pit);
    float froth = pow(max(0.0, sin(now * 1.7 + c.y * 40.0)), 8.0);
    glow = vec3(0.24, 0.62, 0.05) * (pit * (0.35 + 0.9 * froth) + small * 0.12) * (1.0 - smoothstep(0.6, 1.4, d)) * (0.25 + exp(-age / 12.0));
    wet = (0.4 + pit) * (1.0 - smoothstep(1.0, 1.5, d)); deep = -pit * 0.10 - small * 0.03;`,
};
KIND.gash = `
    float lines = floor(seed / 10.0), way = seed - lines * 10.0; vec2 q = vec2(m.x * cos(way) + m.y * sin(way), -m.x * sin(way) + m.y * cos(way)); float half_ = size, cut = 0.0, lip = 0.0, crumb = noise(m * 19.0 + seed);
    for (int i = 0; i < 3; i++) {
      if (float(i) >= lines) break;
      float off = (float(i) - (lines - 1.0) * 0.5) * 0.24, l = q.x / (half_ * (1.0 - 0.16 * abs(float(i) - (lines - 1.0) * 0.5))), bow = 0.10 * half_ * l * l, side = abs(q.y - off - bow + (noise(vec2(q.x * 7.0, seed + float(i))) - 0.5) * 0.05 + (noise(m * 23.0) - 0.5) * 0.05);
      float open_ = (lines > 1.5 ? 0.05 : 0.105) * sqrt(max(0.0, 1.0 - l * l)) * (0.7 + 0.6 * noise(vec2(q.x * 5.0, 3.0)));
      cut = max(cut, (1.0 - smoothstep(open_ * 0.55, open_, side)) * step(abs(l), 1.0)); lip = max(lip, (1.0 - smoothstep(open_, open_ + 0.09, side + 0.03 * crumb)) * step(abs(l), 1.0) * step(0.001, open_));
    }
    al = max(cut * 0.96, lip * (0.35 + 0.5 * crumb));
    col = mix(tint * (0.75 + 0.6 * crumb), tint * 0.36 * (0.45 + 0.9 * crumb), cut); deep = lip * 0.03 - cut * 0.10 + crumb * 0.02;`;
const PARS = `
uniform float seed, age, now, size;
uniform vec3 tint;
uniform sampler2D bolt;
uniform vec2 boltTurn;
varying float vSoft;
varying vec2 vScar;
varying vec3 vScarAt;
varying float vScarLow;
float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
float jag(float x, float k) { float i = floor(x); return mix(h1(vec2(i, k)), h1(vec2(i + 1.0, k)), x - i) - 0.5; }
float turn(float a) { return abs(mod(a + 3.14159265, 6.2831853) - 3.14159265); }
// a floor of broken plates: x how far the next plate is, y which plate, z how far its own middle is
vec3 cracks(vec2 p) {
  p += (vec2(noise(p * 1.7), noise(p * 1.7 + 19.0)) - 0.5) * 0.5;
  vec2 i = floor(p), f = fract(p), to = vec2(0.0), at = vec2(0.0); float best = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(h1(i + g), h1(i + g + 47.0)), r = g + o - f; float d2 = dot(r, r); if (d2 < best) { best = d2; to = r; at = i + g; } }
  float side = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = at - i + vec2(float(x), float(y)), o = vec2(h1(i + g), h1(i + g + 47.0)), r = g + o - f; if (dot(r - to, r - to) > 1e-5) side = min(side, dot(0.5 * (to + r), normalize(r - to))); }
  return vec3(side, h1(at + 7.0), sqrt(best));
}
`;
// (down in a deep hole the broken earth itself is seen, burnt in streaks: how much of the mark is gone there at the least)
const LOW = { fire: 0.45, earth: 0.85, dark: 0.4, thunder: 0.4, wind: 0.6 };
const PAINT = kind => `
  vec2 m = vScar, p = m / size;
  float d = length(p), a = atan(p.y, p.x), n = noise(m * 1.3 + seed) * 0.6 + noise(m * 3.7 - seed) * 0.4, al = 0.0, wet = 0.0, deep = 0.0;
  vec3 col = vec3(0.0), glow = vec3(0.0);
  { ${KIND[kind]} }
  // (it ends unevenly where the ground does)
  { float left = smoothstep(0.0, 0.55, vSoft * 1.5 - 0.5 * noise(m * 6.0 + seed)); al *= left; glow *= left; }
  ${LOW[kind] ? `{ float low = smoothstep(0.35, 1.5, vScarLow), left = 1.0 - low * mix(${LOW[kind]}, 1.0, smoothstep(0.42, 0.62, noise(vec2(a * 7.0 + seed, d * 1.4)) * 0.6 + n * 0.4)); al *= left; glow *= left * (1.0 - 0.5 * low); }` : ''}
  if (al < 0.012) discard;
  diffuseColor = vec4(col, min(al, 1.0));
`;
// (the small relief turns the light: from how it changes across the screen)
const BUMP = `
  { vec3 dx = dFdx(vScarAt), dy = dFdy(vScarAt), up = normal, r1 = cross(dy, up), r2 = cross(up, dx); float det = dot(dx, r1), far = 1.0 - smoothstep(5.0, 16.0, length(vScarAt));
    vec3 grad = sign(det) * (dFdx(deep) * r1 + dFdy(deep) * r2);
    normal = normalize(abs(det) * up - grad * 0.8 * far); }
`;
export function scarMaterial(s) {
  const u = { seed: { value: s.seed }, age: { value: 0 }, now: { value: 0 }, size: { value: s.r }, ground: { value: s.floor || 0 }, tint: { value: s.soil ? new THREE.Color().setRGB(...s.soil.map(v => v / 255), THREE.SRGBColorSpace) : s.blood ? new THREE.Color(1, 0.03, 0.05) : new THREE.Color(0.45, 0.12, 1) } };
  if (s.kind === 'thunder') { const b = boltOf(s.seed); u.bolt = { value: b.map }; u.boltTurn = { value: new THREE.Vector2(b.cos, b.sin) }; }
  const mat = new THREE.MeshPhongMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, specular: 0xb8c4cc, shininess: 70 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float soft;\nvarying float vSoft;\nvarying vec2 vScar;\nvarying vec3 vScarAt;\nvarying float vScarLow;\nuniform float ground;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvScar = uv; vSoft = soft; vScarAt = mvPosition.xyz; vScarLow = ground - position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <map_fragment>', PAINT(s.kind))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = wet;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  mat.customProgramCacheKey = () => `scar-${s.kind}`;
  worldFx(mat, 'map');
  mat.userData.scar = u;
  return mat;
}

// ---- what stands up out of it ----------------------------------------------------------------------------
// ice, slabs of the ground, black clods: { geometry, parts: [{ x, z, y, r, from, to, rgb }] } or null. ok as above,
// height(x, z): the ground there now; tone(x, z): its colour, [r, g, b] 0-255
export function standing(s, ok, height, tone) {
  if (!['ice', 'earth', 'dark'].includes(s.kind)) return null;
  let q = Math.floor(s.seed * 7919) + 13;
  const rand = () => ((q = (q * 48271) % 2147483647) / 2147483647), pos = [], col = [], parts = [], c = new THREE.Color(), v = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler();
  const tri = (a, b, d, rgb, k) => { for (const p of [a, b, d]) pos.push(...p); c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); };
  const put = (x, z, r, rgb, make) => {
    if (!ok(x, z)) return;
    const from = pos.length / 3;
    make(height(x, z));
    parts.push({ x, z, y: height(x, z), r, from, to: pos.length / 3, rgb });
  };
  const place = (list, x, y, z, a, tilt, turn) => {
    // (stood up, turned about itself, then leant out from the middle)
    m.makeRotationFromEuler(e.set(0, -a, 0, 'YXZ')).multiply(new THREE.Matrix4().makeRotationZ(-tilt)).multiply(new THREE.Matrix4().makeRotationY(turn)).setPosition(x, y, z);
    return list.map(p => v.set(...p).applyMatrix4(m).toArray());
  };
  if (s.kind === 'ice') {
    const n = Math.round(9 + 9 * s.r);
    for (let i = 0; i < n; i++) {
      const a = (i + rand() * 0.8) / n * TAU, far = s.r * (0.72 + 0.55 * rand()), x = s.x + Math.cos(a) * far, z = s.z + Math.sin(a) * far;
      const high = (0.28 + 0.75 * rand() ** 1.6) * Math.min(1.7, 0.55 + 0.45 * s.r), w = high * (0.12 + 0.08 * rand());
      put(x, z, w + 0.12, [178, 214, 236], y => {
        const sides = 5, ring = k => Array.from({ length: sides }, (_, j) => { const t = j / sides * TAU; return [Math.cos(t) * w * k, 0, Math.sin(t) * w * k]; });
        const low = place(ring(1).map(p => [p[0], -0.12, p[2]]), x, y, z, a, 0.15 + 0.55 * rand(), rand() * TAU);
        const lean = [m.clone()][0], mid = ring(0.8).map(p => v.set(p[0], high * 0.62, p[2]).applyMatrix4(lean).toArray()), tip = v.set(w * 0.2, high, 0).applyMatrix4(lean).toArray();
        for (let j = 0; j < sides; j++) { const k = (j + 1) % sides, lit = 0.62 + 0.42 * rand(); tri(low[j], mid[j], low[k], [120, 170, 205], lit); tri(low[k], mid[j], mid[k], [150, 196, 224], lit); tri(mid[j], tip, mid[k], [226, 242, 250], lit + 0.1); }
      });
    }
  } else {
    const dark = s.kind === 'dark', n = Math.round((dark ? 9 : 7) + 4 * s.r);
    for (let i = 0; i < n; i++) {
      const a = (i + rand() * 0.7) / n * TAU, far = s.r * (dark ? 0.95 + 0.4 * rand() : 0.98 + 0.3 * rand()), x = s.x + Math.cos(a) * far, z = s.z + Math.sin(a) * far;
      const long = (dark ? 0.3 + 0.3 * rand() : 0.45 + 0.5 * rand()) * Math.min(1.6, 0.6 + 0.35 * s.r), wide = long * (0.7 + 0.7 * rand()), thick = dark ? 0.16 : 0.13 + 0.1 * rand();
      const rgb = dark ? [44, 34, 48] : tone(x, z), under = dark ? [26, 18, 28] : [86, 62, 42];
      put(x, z, long * 0.5, dark ? [44, 34, 48] : [92, 68, 46], y => {
        // (a plate of the ground with a broken outline: its outer end thrown up - or, torn inward, its inner one)
        const k = 6, out = Array.from({ length: k }, (_, j) => { const t = (j + 0.5 * rand()) / k * TAU, w = 0.72 + 0.4 * rand(); return [Math.cos(t) * long * 0.5 * w, Math.sin(t) * wide * 0.5 * w]; });
        const tilt = (dark ? -1 : 1) * -(0.35 + 0.5 * rand()), up = Math.abs(Math.sin(tilt)) * long * 0.38;
        const top = place(out.map(p => [p[0], thick * 0.5, p[1]]), x, y + up, z, a, tilt, 0), low = place(out.map(p => [p[0] * 0.8, -thick, p[1] * 0.8]), x, y + up, z, a, tilt, 0);
        for (let j = 1; j < k - 1; j++) { tri(top[0], top[j + 1], top[j], rgb, 0.92 + 0.1 * rand()); tri(low[0], low[j], low[j + 1], under, 0.5); }
        for (let j = 0; j < k; j++) { const o = (j + 1) % k, lit = 0.55 + 0.4 * rand(); tri(top[j], top[o], low[j], under, lit); tri(low[j], top[o], low[o], under, lit * 0.8); }
      });
    }
  }
  if (!parts.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  smooth(geometry); geometry.computeBoundingSphere();
  return { geometry, parts };
}
export function standingMaterial(kind) {
  if (kind !== 'ice') return chunkMaterial();
  return worldFx(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.86, specular: 0xe8f6ff, shininess: 90, emissive: 0x0c2230 }), 'map');
}
// the laying of marks gone through on a floor nobody sees, one a call; whether any is left (combat/great-spells.js, prepare)
export function rehearseScars() {
  const bowl = { x: 0, z: 0, r: 2, depth: 1, floor: 0, keep: [] }, kinds = Object.keys(SCARS);
  let n = 0;
  return () => {
    if (n >= 12) return false;
    const s = { x: 0, z: 0, floor: 0, r: 2, kind: kinds[n % kinds.length], born: 0, seed: 1 };
    scarGeometry(s, n % 2 ? [bowl] : [], (x, z) => x + z < 3, { ends: (x, z) => x + z >= 3 }).dispose();
    return ++n < 12;
  };
}
// one of every kind, never seen: made ready ahead (a first one would hold the game up while its shader is made)
export function samples() {
  const g = new THREE.Group(), flat = new THREE.PlaneGeometry(0.01, 0.01);
  flat.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
  flat.setAttribute('soft', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
  const add = m => { const mesh = new THREE.Mesh(flat, m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); };
  for (const kind of SCAR_KINDS) add(scarMaterial({ kind, seed: 1, r: 1 }));
  add(standingMaterial('ice')); add(standingMaterial('earth'));
  g.add(poolMesh({ y: 0, r: 0.01 }, 0, 0));
  return g;
}
// the pool in a bowl water dug: how high it stands over its floor, and how wide that is
export function pool(s, crater, all = [crater]) {
  const y = dip(all, crater.x, crater.z) * 0.42;
  for (let r = crater.r; r > 0.2; r -= 0.05) if (dip(all, crater.x + r, crater.z) < y) return { y: s.floor + y, r: r + 0.06 };
  return null;
}
export function poolMesh(p, x, z) {
  const u = { now: { value: 0 } }, mat = new THREE.MeshPhongMaterial({ color: 0x2c3a3c, transparent: true, opacity: 0.72, depthWrite: false, specular: 0xdfeaf0, shininess: 120 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.now = u.now;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;\nuniform float now;')
      .replace('#include <normal_fragment_maps>', `vec2 rip = vec2(cos(vPool.x * 7.0 + now * 1.6 + sin(vPool.y * 5.0)), cos(vPool.y * 8.0 - now * 1.3 + sin(vPool.x * 6.0))) * 0.07;
        normal = normalize(normal + (viewMatrix * vec4(rip.x, 0.0, rip.y, 0.0)).xyz);`);
  };
  mat.customProgramCacheKey = () => 'scar-pool';
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(p.r, 28).rotateX(-Math.PI / 2), worldFx(mat, 'map'));
  mesh.position.set(x, p.y, z); mesh.userData.now = u.now;
  return mesh;
}
// broken stone and earth in the colour a kind of magic leaves it: [r, g, b] 0-255
const STAIN = { fire: [[26, 20, 18], 0.78], ice: [[190, 218, 236], 0.6], thunder: [[34, 30, 38], 0.55], water: [[58, 46, 36], 0.4], dark: [[28, 18, 34], 0.7], holy: [[232, 220, 190], 0.5], poison: [[74, 84, 30], 0.55] };
export const stained = (rgb, kind) => (STAIN[kind] ? rgb.map((v, i) => v + (STAIN[kind][0][i] - v) * STAIN[kind][1]) : rgb);
export const SCAR_KINDS = Object.keys(SCARS);

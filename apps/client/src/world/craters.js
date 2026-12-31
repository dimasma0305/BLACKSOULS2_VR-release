// Craters blown in the ground (combat/breach.js): where one may be, how deep it is anywhere, and the bowl of broken earth
// that is seen. Each takes its share out of the ground as it is by then (world/land.js); the map's own floor leaves out what is
// gone. A crater is a dip one walks down into and up out of again: it opens nothing, shuts nothing and drops nobody out of the place.
import * as THREE from 'three';
import { whole } from '../core/bit-by-bit.js';
import { COARSE, DUG, DUG_PARS, FINE, STEP, follows, landOf, landing } from './land.js';
import { worldFx } from './worldfx.js';

const T = 1.5;                                        // metres a tile (mapmesh.js)
export const PIT = { max: 600, least: 0.55, most: 4.4, steep: 0.52, deepest: 2.1, rim: 1.3, lip: 0.09, grid: T / 8, slit: 0.27 };       // (max: those that are remembered, to be undone; slit: the narrowest a trench may be)

// the great ones, which only the cheat magic digs (cheat-magic.js): most, deepest: m; kept: how much of one may be what is not dug;
// slope: how far from what stands in it the ground is up again, at the most
export const GREAT = { most: 16, deepest: 6, steep: 0.39, kept: 0.35, slope: 2.2 };
export const isGreat = c => !c.half && c.r > PIT.most + 0.01;
const deepOf = r => (r > PIT.most + 0.01 ? Math.min(GREAT.deepest, r * GREAT.steep) : Math.min(PIT.deepest, r * PIT.steep));

// how far out of its middle a place is: 1 at its edge. A trench (half: m to each end, way: rad, bow: m its middle stands out to
// one side, lean: -1..1 how far to one side it is deepest, as a slanting blade goes) is widest in the middle and runs out to a point
export function edgeOf(c, x, z) {
  const dx = x - c.x, dz = z - c.z;
  if (c.points) return c.points.has(pointOf(Math.round(x / PIT.grid), Math.round(z / PIT.grid))) ? 0 : 9;
  if (!c.half) return Math.hypot(dx, dz) / c.r;
  const a = Math.cos(c.way), b = Math.sin(c.way), l = dx * a + dz * b, u = Math.max(-1, Math.min(1, l / c.half)), s = dz * a - dx * b - (c.bow || 0) * (1 - u * u);
  const torn = 1 + 0.16 * Math.sin(l * 5.3 + c.x * 3) + 0.1 * Math.sin(l * 12.7 + Math.sign(s) * 1.7), w = c.r * (1 - 0.72 * u * u) * torn, m = (c.lean || 0) * 0.7 * w;
  return Math.hypot(Math.max(0, Math.abs(l) - c.half) / w, s > m ? (s - m) / (w - m) : (m - s) / (w + m));
}
// how far from its middle it may reach, m
export const spanOf = c => (c.half ? c.half + Math.abs(c.bow || 0) + c.r * 1.3 : c.r);
export const reachOf = c => (c.points ? c.r : spanOf(c) * PIT.rim) + 0.05;
// a place along a trench, u -1..1
export const along = (c, u) => { const a = Math.cos(c.way), b = Math.sin(c.way), l = u * c.half, s = (c.bow || 0) * (1 - u * u); return [c.x + a * l - b * s, c.z + b * l + a * s]; };

// of many cells those near enough to a place to matter, found once for each tile
const NEAR = new WeakMap(), EMPTY = [];
function beside(keep, reach, x, z) {
  const cx = Math.floor(x / T), cy = Math.floor(z / T), k = cx * 4096 + cy, n = Math.ceil(reach / T);
  let m = NEAR.get(keep);
  if (!m || m.n !== n) {
    // A single shock can border thousands of protected tiles. Look up only the local square.
    m = { n, cells: new Map(), nearby: new Map() };
    // Sparse obstacles in a large blast leave most tiles clear. Index
    // only the neighbourhoods they affect instead of probing every tile.
    if (keep.length <= 96 && n <= 2) {
      m.sparse = true;
      for (const c of keep) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const id = (c[0] + i) * 4096 + c[1] + j;
        let list = m.nearby.get(id);
        if (!list) m.nearby.set(id, list = []);
        list.push(c);
      }
    } else for (const c of keep) m.cells.set(c[0] * 4096 + c[1], c);
    NEAR.set(keep, m);
  }
  let l = m.nearby.get(k);
  if (m.sparse) return l || EMPTY;
  if (!l) {
    l = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const c = m.cells.get(k + i * 4096 + j);
      if (c) l.push(c);
    }
    m.nearby.set(k, l);
  }
  return l;
}
const pointOf = (i, j) => (i + 32768) * 65536 + j + 32768;
// what stands in it (`keep`, cells) stays at the height it had, and the ground slopes up to it: 0 there, 1 clear of it
function clearOf(c, x, z) {
  if (!c.keep?.length) return 1;
  let near = Infinity;
  const reach = isGreat(c) ? Math.min(GREAT.slope, 0.5 + 0.9 * c.depth) : 0.5 + 0.9 * c.depth;
  for (const [kx, ky] of c.keep.length > 5 ? beside(c.keep, reach, x, z) : c.keep) {
    const dx = Math.max(kx * T - x, 0, x - (kx + 1) * T), dz = Math.max(ky * T - z, 0, z - (ky + 1) * T);
    near = Math.min(near, dx * dx + dz * dz);
    if (!near) return 0;
  }
  const k = Math.min(1, Math.sqrt(near) / reach);
  return k * k * (3 - 2 * k);
}
// Capture the material once so a mixed beach/grass impact replays the same
// way after the map changes. Blend between tile centres across the bank.
export function sandOf(c, sandy) {
  const r = reachOf(c), x0 = cellOf(c.x - r) - 1, y0 = cellOf(c.z - r) - 1;
  const w = cellOf(c.x + r) - x0 + 2, h = cellOf(c.z + r) - y0 + 2;
  let mask;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!sandy(x0 + i, y0 + j)) continue;
    mask ??= new Uint8Array(w * h);
    mask[i + j * w] = 1;
  }
  if (mask) c.sand = { x0, y0, w, mask };
  return c;
}

function sandWeight({ x0, y0, w, mask }, x, z) {
  const u = x / T - x0 - 0.5, v = z / T - y0 - 0.5;
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * w;
  return (mask[k] * (1 - a) + mask[k + 1] * a) * (1 - b) + (mask[k + w] * (1 - a) + mask[k + w + 1] * a) * b;
}

// how far below (or, on its rim, above) the floor a place is, for one crater
export function dipOf(c, x, z) {
  if (c.half && !c.points) {
    // Reject the empty corners of the square sampled for a thin trench.
    // Include maximum edge noise, lean, and the entire bow of the cut.
    const dx = x - c.x, dz = z - c.z;
    const transverse = dz * Math.cos(c.way) - dx * Math.sin(c.way);
    const width = c.r * 1.26 * (PIT.rim + (PIT.rim - 1) * 0.7 * Math.abs(c.lean || 0));
    if (Math.abs(transverse) > width + Math.abs(c.bow || 0) + 1e-6) return 0;
  }
  const d = edgeOf(c, x, z);
  if (d >= PIT.rim) return 0;
  let v = bowl(c, x, z, d);
  if (c.sand) {
    const k = sandWeight(c.sand, x, z);
    if (k) {
      // Loose banks slump inward instead of leaving rock shelves.
      // Stay inside the paid footprint and the existing depth caps.
      const depth = Math.min(isGreat(c) ? GREAT.deepest : PIT.deepest, c.depth * 1.4);
      const loose = c.half ? Math.max(-depth, v * 1.4) :
        d < 1 ? -depth * (1 - d ** 3) : Math.max(0, v) * 0.25;
      v += (Math.min(v, loose) - v) * k;
    }
  }
  return v && c.keep?.length ? v * clearOf(c, x, z) : v;
}
// a smooth hill and dale of chance, 0-1
// Adjacent samples and overlapping hits reuse the same noise vertices.
// Compare the actual input to sin, so collisions only cost a cache miss.
const angles = new Float64Array(8192).fill(NaN), noise = new Float64Array(8192);
function vertex(i, j, of) {
  const slot = (i + j * 97 + of * 2053) & 8191;
  const angle = i * 127.1 + j * 311.7 + of * 74.7;
  if (angles[slot] !== angle) {
    const n = Math.sin(angle) * 43758.5453;
    angles[slot] = angle;
    noise[slot] = n - Math.floor(n);
  }
  return noise[slot];
}
function waves(x, z, of) {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j;
  return (vertex(i, j, of) * (1 - a) + vertex(i + 1, j, of) * a) * (1 - b) +
    (vertex(i, j + 1, of) * (1 - a) + vertex(i + 1, j + 1, of) * a) * b;
}
// ground breaks off in lumps and is not scooped out: how far in its edge is, by the way it is looked at (0.8-1), in straight bits
let rimX, rimZ, rim = new Float64Array(0);
function broken(c, x, z) {
  const n = Math.max(7, Math.round(c.r * 2.6));
  if (rimX !== c.x || rimZ !== c.z || rim.length !== n) {
    rimX = c.x; rimZ = c.z;
    if (rim.length !== n) rim = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const v = Math.sin(k * 91.7 + c.x * 12.3 + c.z * 7.7) * 43758.5453;
      rim[k] = v - Math.floor(v);
    }
  }
  const a = (Math.atan2(z - c.z, x - c.x) / 6.283185 + 1) * n, i = Math.floor(a), f = a - i;
  return 0.8 + 0.2 * (rim[i % n] * (1 - f) + rim[(i + 1) % n] * f);
}
function bowl(c, x, z, d) {
  if (!c.points && !c.half) d /= 1 - (1 - broken(c, x, z)) * Math.min(1, d * d * 1.6);       // (not at its middle, or that is a star)
  if (d >= PIT.rim) return 0;
  // (a block cut free, that is gone)
  if (c.points) return -c.depth * (0.82 + 0.36 * waves(x * 1.7, z * 1.7, 5));
  const great = isGreat(c), lip = great ? Math.min(0.55, 0.1 + 0.035 * c.r) : PIT.lip * Math.min(1, c.r);
  if (d >= 1) return lip * (PIT.rim - d) / (PIT.rim - 1);
  // (a trench: two steep sides that meet, shallower to its ends)
  if (c.half) return -c.depth * (1 - d) ** 0.8 * (1 - 0.55 * Math.min(1, Math.hypot(x - c.x, z - c.z) / c.half) ** 2);
  // (steep at its edge and rough at the bottom)
  // (pressed level: a steep edge, and a floor as flat as what lay on it)
  if (c.level) { const u = Math.min(1, (1 - d) * c.r / Math.max(0.5, c.depth * 0.6)); return lip * d ** 12 - c.depth * u * u * (3 - 2 * u) * (0.97 + 0.05 * waves(x * 0.8, z * 0.8, 6)); }
  if (!great) return lip * d ** 4 - c.depth * (1 - d ** 3.4) * (0.86 + 0.24 * waves(x * 2.2, z * 2.2, 3));
  // (a great one goes down by ledges, none of them the same all round)
  const n = Math.max(2, Math.round(c.depth / 1.15)), q = 1 - d ** 1.9, f = Math.max(0, Math.min(n, q * n + (waves(x * 0.55, z * 0.55, 1) - 0.5) * 1.1 * Math.min(1, 5 * (1 - d)))), i = Math.floor(f), u = Math.max(0, (f - i - 0.62) / 0.38);
  return lip * d ** 4 - c.depth * Math.min(1, (i + 0.16 * (f - i) + 0.84 * u * u * (3 - 2 * u)) / n) * (0.95 + 0.1 * waves(x, z, 2));
}
// ... for all of them, one after the other
export const dip = (list, x, z) => landOf(list).at(x, z);
export { landOf };

// the biggest crater, up to r, that may be blown round a spot (m). env: floor(x, z) the height there (m) or null where
// nothing may be dug - a wall, water, a drop, stairs, a thing standing there, a place the story uses. null: none
// env.beside(cx, cy, floor): what a cell that is not dug is to one beside it - 'keep' (a thing on the same floor: left as it
// stands), 'shore' (a lake's bank, which goes down with it), 'none' (another height, a wall: no part of it) or null (deep water,
// stairs: no crater may reach it)
// env.great: it may be a great one
export function planCrater(x, z, r, env) {
  const floor = env.floor(x, z);
  if (floor === null) return null;
  if (r > PIT.most && env.great && env.beside) { const c = planGreat(x, z, Math.min(r, env.shock ? 28 : GREAT.most), floor, env); if (c) return c; }
  // the cells within R of it that are not dug, or null where one may not be reached
  const about = R => {
    const keep = []; let shore = false; const c0 = cellOf(x - R), c1 = cellOf(x + R), r0 = cellOf(z - R), r1 = cellOf(z + R);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (Math.hypot(Math.max(cx * T - x, 0, x - (cx + 1) * T), Math.max(cy * T - z, 0, z - (cy + 1) * T)) >= R) continue;
      const h = env.floor((cx + 0.5) * T, (cy + 0.5) * T);
      if (h !== null && Math.abs(h - floor) <= 0.02) continue;
      const as = env.beside(cx, cy, floor);
      if (!as) return null;
      if (as === 'shore') { shore = true; continue; }
      keep.push([cx, cy, as === 'none']);
    }
    keep.shore = shore;
    return keep;
  };
  const level = R => {
    for (let a = 0; a < 24; a++) for (const k of [0.4, 0.75, 1]) {
      const h = env.floor(x + Math.cos(a * Math.PI / 12) * R * k, z + Math.sin(a * Math.PI / 12) * R * k);
      if (h === null || Math.abs(h - floor) > 0.02) return false;
    }
    return true;
  };
  for (let R = Math.min(r, PIT.most); env.beside && R >= PIT.least; R -= 0.15) {
    const keep = about(R * PIT.rim + 0.1);
    if (!keep) continue;
    const c = { x, z, r: R, floor, depth: Math.min(PIT.deepest, R * PIT.steep), keep, shore: keep.shore };
    // (one that would hardly show for all that stands in it is no crater)
    return -dipOf(c, x, z) > 0.12 ? c : null;
  }
  if (env.beside) return null;
  for (let R = Math.min(r, PIT.most); R >= PIT.least; R -= 0.15) if (level(R * PIT.rim)) return { x, z, r: R, floor, depth: Math.min(PIT.deepest, R * PIT.steep) };
  return null;
}
// a great one: as wide as it may be without reaching what no crater may, and without too much standing in it. null: none
function planGreat(x, z, r, floor, env) {
  const far = r * PIT.rim + 0.1, cells = [], keep = [];
  let shore = false;
  let stop = Infinity;
  const endX = cellOf(x + far), endY = cellOf(z + far);
  for (let cy = cellOf(z - far); cy <= endY; cy++) for (let cx = cellOf(x - far); cx <= endX; cx++) {
    const dx = Math.max(cx*T-x, 0, x-(cx+1)*T), dz = Math.max(cy*T-z, 0, z-(cy+1)*T);
    if (dx*dx + dz*dz > far*far + 1e-8) continue;
    // Only graded craters need distances. Keep exact rim decisions.
    const d = env.shock && dx*dx + dz*dz < far*far - 1e-8 ? 0 : Math.hypot(dx,dz);
    if (d >= far) continue;
    const h = env.floor((cx + 0.5) * T, (cy + 0.5) * T), as = h !== null && Math.abs(h - floor) <= 0.02 ? 'dug' : env.beside(cx, cy, floor);
    // Mask out stairs, drops and protected ground locally. A single
    // protected tile shouldn't reduce the whole shock to a tiny pit.
    if (env.shock) {
      // Shockwaves keep the full radius. Only retain exceptions, in scan
      // order, without building and filtering a list of every open tile.
      // (pressed level: a lake keeps its bank, or it would run in over all of it)
      if (!as || as === 'none' || as === 'keep' || env.level && as === 'shore') keep.push([cx, cy, as !== 'keep']);
      else if (as === 'shore') shore = true;
    } else if (!as && env.lake?.(cx, cy, floor)) cells.push([d, cx, cy, 'lake']);
    else if (!as) stop = Math.min(stop, d);
    else cells.push([d, cx, cy, as]);
  }
  if (env.shock) {
    const c = { x, z, r, floor, depth: deepOf(r), keep, shore };
    return r > PIT.most + 0.02 && -dipOf(c, x, z) > 0.12 ? c : null;
  }
  for (let R = Math.min(r, (stop - 0.1) / PIT.rim); R > PIT.most + 0.02; R *= 0.92) {
    const inside = cells.filter(c => c[0] < R), kept = inside.filter(c => c[3] === 'keep' || c[3] === 'none').length;
    if (kept > inside.length * GREAT.kept) continue;
    const about = cells.filter(c => c[0] < R * PIT.rim + 0.1), c = { x, z, r: R, floor, depth: deepOf(R), keep: about.filter(o => o[3] === 'keep' || o[3] === 'none' || o[3] === 'lake').map(o => [o[1], o[2], o[3] !== 'keep']), shore: about.some(o => o[3] === 'shore') };
    if (-dipOf(c, x, z) > 0.12) return c;
  }
  return null;
}
// the longest trench, up to `half` m each way, that may be torn open there. null: none
export function planTrench(x, z, { way, half, r, bow = 0, lean = 0, depth = r * 1.15, whole = false }, env) {
  const floor = env.floor(x, z);
  if (floor === null) return null;
  for (let h = half; h > 0.45 && (h === half || !whole); h -= 0.35) {
    const k = h / half, c = { x, z, r: Math.max(PIT.slit, r * (0.6 + 0.4 * k)), floor, way, half: h, bow: bow * k * k, lean, depth: Math.min(PIT.deepest, depth * (0.6 + 0.4 * k)) }, keep = new Map();
    let shut = false;
    for (let u = -1; u <= 1 && !shut; u += 0.25 / h) {
      const [px, pz] = along(c, u), R = c.r * 1.3 + 0.1;
      for (let cy = cellOf(pz - R); cy <= cellOf(pz + R) && !shut; cy++) for (let cx = cellOf(px - R); cx <= cellOf(px + R); cx++) {
        if (keep.has(`${cx},${cy}`)) continue;
        const f = env.floor((cx + 0.5) * T, (cy + 0.5) * T);
        if (f !== null && Math.abs(f - floor) <= 0.02) { keep.set(`${cx},${cy}`, null); continue; }
        const as = env.beside ? env.beside(cx, cy, floor) : null;
        if (!as) { shut = true; break; }
        if (as === 'shore') c.shore = true;
        keep.set(`${cx},${cy}`, as === 'shore' ? null : [cx, cy, as === 'none']);
      }
    }
    if (shut) continue;
    c.keep = [...keep.values()].filter(Boolean);
    return c;
  }
  return null;
}
// one more in the list. Each takes its share out of what is there by then, wherever it is
// A slab of the ground as it comes away: a lump with straight sides, `r` m to its corners, and the hole it leaves. ok(x, z): it may
// be taken. null: too little of it may
export function planSlab(x, z, r, floor, ok, seed = Math.random() * 99) {
  const n = 6 + Math.floor(seed) % 4, out = k => { const v = Math.sin((k % n) * 57.3 + seed) * 43758.5453; return r * (0.68 + 0.32 * (v - Math.floor(v))); }, points = new Set(), g = PIT.grid;
  let all = 0;
  for (let j = Math.ceil((z - r) / g); j * g <= z + r; j++) for (let i = Math.ceil((x - r) / g); i * g <= x + r; i++) {
    const dx = i * g - x, dz = j * g - z, a = (Math.atan2(dz, dx) / 6.283185 + 1) * n + seed % 1, k = Math.floor(a), f = a - k, w = 6.283185 / n, p = out(k), q = out(k + 1);
    // (straight from one corner to the next)
    if (Math.hypot(dx, dz) > p * q * Math.sin(w) / (p * Math.sin(f * w) + q * Math.sin((1 - f) * w))) continue;
    all++;
    if (ok(i * g, j * g)) points.add(pointOf(i, j));
  }
  return points.size < all * 0.75 || points.size < 12 ? null : { points, x, z, r: r + g, depth: Math.min(1.7, 0.42 + 0.5 * r), floor, keep: [] };
}
export function dig(list, plan) { return follows([...list.slice(1 - PIT.max), plan], list, plan); }
// how much wider a blow opens ground that is `deep` m down already: what it goes on digging at has to give at the sides
export const widened = (r, deep) => Math.min(Math.max(r, PIT.most), r * (1 + 0.22 * Math.min(4, Math.max(0, deep))));

// what a place is made of, by its colour [r, g, b] 0-255: loose sand and snow fly and trickle, the rest breaks up in plates
export function stuffOf([r, g, b]) {
  const high = Math.max(r, g, b), low = Math.min(r, g, b);
  if (g > r * 1.04 && g > b * 1.1) return 'turf';
  if (low > 178) return 'snow';
  if (high - low < 26) return 'stone';
  return r > 150 && r > b * 1.35 && g > r * 0.68 ? 'sand' : 'earth';
}
// ... and what comes to light under it
export function underOf(rgb) {
  const s = stuffOf(rgb);
  return s === 'sand' ? rgb.map((v, i) => v * [0.66, 0.6, 0.54][i]) : s === 'snow' ? rgb.map((v, i) => v * [0.7, 0.77, 0.86][i]) : s === 'stone' ? rgb.map((v, i) => v * 0.45 + [44, 38, 32][i]) : [104, 75, 49];
}
export const isLoose = rgb => ['sand', 'snow'].includes(stuffOf(rgb));

// how far down (or up) the broken ground is at the points of its grid (i, j: FINE to a tile). Where a fine tile meets a coarse one
// its points lie on the coarse one's edge, or one could look through between them. bank(x, z, tile): the lake's bank there, or null
export { FINE };
export const rough = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
export function relief(land, bank = null, shared = true) {
  // A scar already interns every vertex by its grid coordinates. Only
  // retain a second map for terrain queries shared across separate tiles.
  const known = shared ? new Map() : null, s = PIT.grid, grid = (cx, cy) => land.grid(cx, cy), coarse = (cx, cy) => grid(cx, cy) === COARSE;
  const at = (i, j, sample = undefined) => {
    const id = known && pointOf(i, j), had = known?.get(id);
    if (had !== undefined) return had;
    let v;
    if (!(i & 7) && j & 1 && (coarse((i >> 3) - 1, j >> 3) || coarse(i >> 3, j >> 3))) v = (at(i, j - 1) + at(i, j + 1)) / 2;
    else if (!(j & 7) && i & 1 && (coarse(i >> 3, (j >> 3) - 1) || coarse(i >> 3, j >> 3))) v = (at(i - 1, j) + at(i + 1, j)) / 2;
    else {
      const h = land.h(i, j), b = h ? (sample === undefined ? bank?.(i * s, j * s) : sample) : null, k = h * (b ? b.k : 1);
      v = Math.abs(k) < 1e-4 ? 0 : k + (rough(i, j) - 0.5) * 0.07 * Math.min(1, Math.abs(k) * 6);
    }
    known?.set(id, v);
    return v;
  };
  return { at, grid };
}
// the broken earth itself, made a tile at a time (cache: those made before, by tile - only what changed is made anew).
// colours(x, z): the ground's own there, [r, g, b] 0-255; lay(x, z): the bank of a lake there (water.js lay), or null
export function craterGeometry(...of) { return whole(craterSheet(...of)); }
export function* craterSheet(list, colours, lay = null, cache = new Map()) {
  yield* earthTiles(yield* landing(list), colours, lay, cache);
  return earthGeometry([...cache.values()]);
}
// -> those made anew or gone: [[cx, cy]]
export function* earthTiles(land, colours, lay, cache, instanced = false, bankTile = null) {
  const s = PIT.grid, c = new THREE.Color(), nor = new THREE.Vector3();
  const banked = (x, z) => (lay && land.tile(Math.floor(x / T), Math.floor(z / T))?.shore ? lay(x, z) : null), rise = relief(land, banked);
  const known = new Map(), tones = new Map(), toneOf = rgb => {
    let t = tones.get(rgb);
    if (!t) { const low = underOf(rgb); tones.set(rgb, t = { top: new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace), low: new THREE.Color().setRGB(low[0] / 255, low[1] / 255, low[2] / 255, THREE.SRGBColorSpace) }); }
    return t;
  };
  // Tile-local vertex indices fit in a 9 by 9 grid. Reuse the scratch space for every tile.
  const stride = FINE + 1, put = new Int16Array(stride * stride);
  const make = t => {
    const n = t.n, step = FINE / n, pos = [], norm = [], col = [], down = [], idx = [];
    put.fill(-1);
    const at = (i, j) => {
      const id = pointOf(i, j), had = known.get(id);
      if (had && had.floor === t.floor) return had;
      // (where it ends it meets the map's own floor, or one could look through between them)
      const x = i * s, z = j * s, bank = banked(x, z), v = rise.at(i, j), p = { x, z, v, floor: t.floor, y: (bank ? bank.y : t.floor) + v };
      known.set(id, p);
      return p;
    };
    // (the ground's own colour at the rim, what lies under it further in; its layers: GRAIN)
    const point = (i, j, id) => {
      if (put[id] >= 0) return put[id];
      const p = at(i, j), t2 = toneOf(colours(p.x, p.z)), out = Math.min(1, Math.max(0, 1 + p.v / 0.32));
      c.copy(t2.top).lerp(t2.low, 0.97 - 0.72 * out ** 4);
      c.multiplyScalar(0.82 + 0.34 * out + 0.08 * rough(p.x * 7, p.z * 7));
      nor.set(at(i - step, j).y - at(i + step, j).y, 2 * step * s, at(i, j - step).y - at(i, j + step).y).normalize();
      pos.push(p.x, p.y, p.z); norm.push(nor.x, nor.y, nor.z); col.push(c.r, c.g, c.b); down.push(-p.v);
      put[id] = down.length - 1;
      return put[id];
    };
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const i = t.cx * FINE + a * step, j = t.cy * FINE + b * step;
      if (!t.h[(b * FINE + a) * step] && !land.h(i + step, j) && !land.h(i, j + step) && !land.h(i + step, j + step)) continue;
      const id = b * stride + a;
      const p = point(i, j, id), q = point(i + step, j, id + 1), u = point(i, j + step, id + stride), v = point(i + step, j + step, id + stride + 1);
      idx.push(p, u, q, q, u, v);
    }
    return { pos, norm, col, down, idx };
  };
  const changed = [];
  for (const [id, had] of cache) if (!land.tiles.has(id) || land.tiles.get(id).none) { cache.delete(id); changed.push([had.cx, had.cy]); }
  for (const [id, t] of land.tiles) {
    // (a wall, or ground at another height: no earth in the air there)
    if (t.none) continue;
    if (bankTile?.(t)) {
      if (cache.delete(id)) changed.push([t.cx, t.cy]);
      continue;
    }
    const had = cache.get(id);
    if (instanced) {
      // Elevation and normals come from the shared height texture. A second
      // blast on the same floor needs no geometry or colour buffer change.
      if (had?.patch && had.patch.floor === t.floor) continue;
      cache.set(id, { cx: t.cx, cy: t.cy, patch: { cx: t.cx, cy: t.cy, floor: t.floor } });
      changed.push([t.cx, t.cy]);
      if (changed.length % 128 === 0) yield;
      continue;
    }
    const by = [t];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) by.push(land.tile(t.cx + a, t.cy + b));
    if (had?.by && had.by.every((o, i) => o === by[i])) continue;
    cache.set(id, { cx: t.cx, cy: t.cy, by, ...make(t) }); changed.push([t.cx, t.cy]);
    yield;
  }
  return changed;
}
export function earthGeometry(parts) {
  const all = parts.reduce((n, p) => n + p.pos.length, 0), pos = new Float32Array(all), norm = new Float32Array(all), col = new Float32Array(all), down = new Float32Array(all / 3), idx = new Uint32Array(parts.reduce((n, p) => n + p.idx.length, 0));
  let v = 0, f = 0;
  for (const p of parts) {
    pos.set(p.pos, v); norm.set(p.norm, v); col.set(p.col, v); down.set(p.down, v / 3);
    for (let i = 0; i < p.idx.length; i++) idx[f + i] = p.idx[i] + v / 3;
    v += p.pos.length; f += p.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(norm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('down', new THREE.BufferAttribute(down, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return g;
}
// Broken earth, in the grain the map's own pixels have. How deep one looks into the ground is seen by its layers: dark soil under the
// turf, clay, and beds of stone; stones stick in its sides, and what lies at the foot of a wall is in its shade
const DIRT = `
float dirtHash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
float dirtNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dirtHash(i), dirtHash(i + vec2(1, 0)), f.x), mix(dirtHash(i + vec2(0, 1)), dirtHash(i + vec2(1, 1)), f.x), f.y); }
`;
const GRAIN = `
#ifdef BS_WORLD_FX
{
  vec3 dirtAt = cameraPosition + vBsView * mat3(viewMatrix);
  vec2 g1 = floor(dirtAt.xz * 21.3333), g2 = floor(dirtAt.xz * 21.3333 / 3.0 + 0.37);
  vec3 dirtUp = normalize(cross(dFdx(vBsView), dFdy(vBsView))) * mat3(viewMatrix); float wall = 1.0 - smoothstep(0.55, 0.9, abs(dirtUp.y));
  vec3 low = diffuseColor.rgb; float drift = dirtNoise(dirtAt.xz * 0.9) - 0.5, deep = vDown + drift * 0.45;
  float humus = smoothstep(0.1, 0.2, vDown) * (1.0 - smoothstep(0.42, 0.58, deep)), clay = smoothstep(0.42, 0.62, deep) * (1.0 - smoothstep(1.75, 2.1, deep)), stone = smoothstep(1.75, 2.1, deep);
  float bed = fract(sin(floor(deep * 2.7) * 78.233 + 1.7) * 43758.5453), seam = 1.0 - smoothstep(0.0, 0.09, abs(fract(deep * 2.7) - 0.5) * -1.0 + 0.5);
  vec3 grey = vec3(dot(low, vec3(0.4, 0.4, 0.2)));
  diffuseColor.rgb = low * (1.0 - 0.42 * humus) + clay * low * vec3(0.62, 0.34, 0.16);
  diffuseColor.rgb = mix(diffuseColor.rgb, grey * vec3(1.75, 1.62, 1.45) * (0.72 + 0.5 * bed) * (1.0 - 0.45 * seam * wall), stone * 0.88);
  // (what has crumbled lies on the ledges, paler)
  diffuseColor.rgb = mix(diffuseColor.rgb, low * vec3(1.32, 1.24, 1.12), (1.0 - wall) * smoothstep(0.3, 0.7, vDown) * 0.55);
  // (stones in it)
  vec3 rockAt = dirtAt * 1.7, rockIn = floor(rockAt), h3 = fract(sin(vec3(dot(rockIn, vec3(127.1, 311.7, 74.7)), dot(rockIn, vec3(269.5, 183.3, 246.1)), dot(rockIn, vec3(113.5, 271.9, 124.6)))) * 43758.5453), off = fract(rockAt) - 0.3 - 0.4 * h3;
  float rock = (1.0 - smoothstep(0.86, 1.0, length(off * vec3(1.0, 1.35, 1.0)) / (0.12 + 0.17 * h3.y))) * step(0.52, h3.x) * smoothstep(0.35, 0.6, vDown);
  diffuseColor.rgb = mix(diffuseColor.rgb, grey * vec3(1.9, 1.8, 1.66) * (0.8 + 1.5 * off.y + 0.3 * h3.z), rock);
  diffuseColor.rgb *= (1.0 - 0.3 * smoothstep(0.2, 4.5, vDown)) * (1.0 - 0.16 * wall);
  float near = 1.0 - smoothstep(9.0, 26.0, length(vBsView)), a = fract(sin(dot(g1, vec2(12.9898, 78.233))) * 43758.5453), b = fract(sin(dot(g2, vec2(39.346, 11.135))) * 43758.5453);
  diffuseColor.rgb *= 1.0 + ((a - 0.5) * 0.34 + (b - 0.5) * 0.24) * near;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 1.2, step(0.965, a) * 0.6 * near);
}
#endif
`;
// One grid per draw, instanced across all affected tiles. The same texture
// that cuts the map floor displaces this surface without any GPU readback.
export function impactGrid(tiles, colours) {
  const geometry = new THREE.InstancedBufferGeometry(), positions = [], indices = [], stride = FINE + 1;
  for (let j = 0; j <= FINE; j++) for (let i = 0; i <= FINE; i++) {
    positions.push(i * STEP, 0, j * STEP);
    const a = j * stride + i;
    if (i < FINE && j < FINE) indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const origins = new Float32Array(tiles.length * 3), top = new Float32Array(origins.length), low = new Float32Array(origins.length);
  const color = new THREE.Color(), rgb = ([r, g, b]) => color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  tiles.forEach(({ cx, cy, floor }, i) => {
    const tone = colours((cx + 0.5) * T, (cy + 0.5) * T);
    origins.set([cx * T, floor, cy * T], i * 3);
    rgb(tone).toArray(top, i * 3);
    rgb(underOf(tone)).toArray(low, i * 3);
  });
  geometry.instanceCount = tiles.length;
  geometry.setAttribute('patchTile', new THREE.InstancedBufferAttribute(origins, 3));
  geometry.setAttribute('color', new THREE.InstancedBufferAttribute(top, 3));
  geometry.setAttribute('soil', new THREE.InstancedBufferAttribute(low, 3));
  return geometry;
}

export function earthMaterial(impact = false) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    if (impact) {
      Object.assign(sh.uniforms, DUG);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${DUG_PARS}
attribute vec3 patchTile;
attribute vec3 soil;
varying float vDown;`).replace('#include <beginnormal_vertex>', `
vec3 pointOnMap = patchTile + position;
vec2 at = pointOnMap.xz, stepXZ = vec2(1.0 / dugGrid.z, 0.0);
vDown = -dugThere(at).r;
vec3 objectNormal = normalize(vec3(dugThere(at - stepXZ.xy).r - dugThere(at + stepXZ.xy).r,
  2.0 * stepXZ.x, dugThere(at - stepXZ.yx).r - dugThere(at + stepXZ.yx).r));
float rim = clamp(1.0 - vDown / 0.32, 0.0, 1.0);
vColor.rgb = mix(color.rgb, soil, 0.97 - 0.72 * pow(rim, 4.0)) * (0.86 + 0.34 * rim);
`).replace('#include <begin_vertex>', 'vec3 transformed = pointOnMap - vec3(0.0, vDown, 0.0);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'if (abs(vDown) < 0.0001) discard;\n#include <color_fragment>');
    } else {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float down;\nvarying float vDown;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDown = down;');
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vDown;\n${DIRT}`).replace('#include <color_fragment>', `#include <color_fragment>\n${GRAIN}`);
  };
  mat.customProgramCacheKey = () => impact ? 'gpu-impact-earth' : 'crater-earth';
  return worldFx(mat, 'map');
}
export const cellOf = v => Math.round(v / T - 0.5);

// The ground as it was dug (combat/breach.js): how far below or above the floor it is anywhere, kept as heights and not as a list
// of shapes, so that each blow takes away from what is there now and none is ever used up. Eight points to a tile, held by tiles;
// a tile that changed is a new one and all others are shared, so that the ground of a moment ago is still there to go back to.
import * as THREE from 'three';
import { impactGrid } from './surface-cpu.js';
import { whole } from '../core/bit-by-bit.js';
import { dipOf, isGreat, reachOf, sandOf } from './craters.js';

const T = 1.5;                                        // metres a tile (mapmesh.js)
export const FINE = 8, COARSE = 4, STEP = T / FINE;
// slope: no steeper than this, m a metre: one can always walk out; bed: m down it gets harder until nothing gives, for all blows
// and for the great ones
export const LAND = { slope: 2.4, bed: 3.4, great: 6.5, view: 1024 };
export const idOf = (cx, cy) => (cx + 4096) * 16384 + cy + 4096;

const dugHeight = (had, v, bed) => v < 0 ? had + v * Math.max(0, 1 + Math.min(0, had) / bed) : had >= 0 ? Math.max(had, v) : had + v * Math.max(0, 1 + had * 3);

function* limitSlope(h, w, d) {
  // (what would hang over slides down: there and back over it)
  const s = LAND.slope * STEP, q = s * 1.4142;
  for (let j = 1; j < d; j++) {
    if (j % 32 === 0) yield;
    for (let i = 1; i < w - 1; i++) { const o = j * w + i, m = Math.max(h[o - 1] - s, h[o - w] - s, h[o - w - 1] - q, h[o - w + 1] - q); if (h[o] < m) h[o] = m; }
  }
  for (let j = d - 2; j >= 0; j--) {
    if (j % 32 === 0) yield;
    for (let i = w - 2; i > 0; i--) { const o = j * w + i, m = Math.max(h[o + 1] - s, h[o + w] - s, h[o + w + 1] - q, h[o + w - 1] - q); if (h[o] < m) h[o] = m; }
  }
}

// Keep only the displacement samples for a pending blast. Rebase them on
// the new floor if an older queued edit commits before this one.
const IMPACTS = new WeakMap();
// Scratch is private to synchronous impact(). History owns its own samples.
let scratch = new Float32Array(0);
function impactSamples(c) {
  let samples = IMPACTS.get(c);
  if (samples) return samples;
  const r = reachOf(c), x0 = Math.floor((c.x - r) / T), y0 = Math.floor((c.z - r) / T);
  const cols = Math.ceil((c.x + r) / T) - x0, rows = Math.ceil((c.z + r) / T) - y0;
  const n = cols * 2 + 1, down = new Float32Array(n * (rows * 2 + 1));
  for (let j = 0; j <= rows * 2; j++) for (let i = 0; i < n; i++) {
    down[j * n + i] = dipOf(c, (x0 + i * 0.5) * T, (y0 + j * 0.5) * T);
  }
  samples = { down, n, x0, y0, cols, rows };
  IMPACTS.set(c, samples);
  return samples;
}

export class Land {
  constructor(tiles = new Map()) { this.tiles = tiles; }
  tile(cx, cy) { return this.tiles.get(idOf(cx, cy)); }
  // at a point of its grid
  h(i, j) { const t = this.tiles.get(idOf(i >> 3, j >> 3)); return t ? t.h[(j & 7) * 8 + (i & 7)] : 0; }
  // anywhere, m
  at(x, z) {
    if (!this.tiles.size) return 0;
    const u = x / STEP, v = z / STEP, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    // Most rubble probes lie within a single tile. Only look up neighbours
    // when the bilinear sample actually straddles a tile boundary.
    if ((i & 7) !== 7 && (j & 7) !== 7) {
      const t = this.tiles.get(idOf(i >> 3, j >> 3));
      if (!t) return 0;
      const k = (j & 7) * 8 + (i & 7), h = t.h;
      return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + 8] * (1 - a) + h[k + 9] * a) * b;
    }
    return (this.h(i, j) * (1 - a) + this.h(i + 1, j) * a) * (1 - b) + (this.h(i, j + 1) * (1 - a) + this.h(i + 1, j + 1) * a) * b;
  }
  // how finely it is laid there, steps to a tile. 0: nobody dug
  grid(cx, cy) { return this.tile(cx, cy)?.n || 0; }
  // Great blasts only. Interpolate the new hit, never the existing terrain.
  // Preserve the fine grid underfoot, including old cuts and protected cells.
  impact(c) {
    const { down, n, x0, y0, cols, rows } = impactSamples(c);
    const w = cols * FINE, d = rows * FINE;
    const accelerated = impactGrid(w*d);
    if (!accelerated && scratch.length < w*d) scratch = new Float32Array(w*d);
    const h = accelerated?.grid || scratch;
    const batch = accelerated?.preview && cols <= 52 && rows <= 52;
    if (batch) {
      accelerated.fields[11].set(down);
      accelerated.packed.fill(0, 0, w*d);
    } else h.fill(0, 0, w*d);
    const none = new Set(c.keep.filter(k => k[2]).map(k => idOf(k[0], k[1])));
    const opened = new Set((c.exposed || []).map(([x, y]) => idOf(x, y)));
    const tiles = new Map(this.tiles), changed = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const cx = x0 + x, cy = y0 + y, id = idOf(cx, cy), old = this.tiles.get(id), locked = none.has(id) || (old?.none && !opened.has(id));
      const k = (y * n + x) * 2, start = (y * w + x) * FINE;
      let hit = false;
      if (!locked) for (let j = 0; j < 3 && !hit; j++) {
        const a = k + j * n;
        hit = !!(down[a] || down[a + 1] || down[a + 2]);
      }
      if (batch) {
        const idInGrid = y * cols + x;
        accelerated.fields[12][idInGrid] = +hit;
        if (old) accelerated.packed.set(old.h, idInGrid * 64);
        if (hit) changed.push({id, cx, cy, old});
        continue;
      }
      if (!hit) {
        if (old) for (let j=0; j<FINE; j++) {
          for (let i=0; i<FINE; i++) h[start+j*w+i] = old.h[j*FINE+i];
        }
        continue;
      }
      for (let j = 0; j < FINE; j++) {
        const o = start + j * w, a = k + (j >> 2) * n, f = (j & 3) / 4;
        for (let i = 0; i < FINE; i += 4) {
          const l = a + (i >> 2), left = down[l] * (1 - f) + down[l + n] * f, right = down[l + 1] * (1 - f) + down[l + n + 1] * f;
          for (let p = 0; p < 4; p++) {
            const v = left + (right - left) * (p / 4), had = old ? old.h[j * FINE + i + p] : 0;
            h[o + i + p] = v ? dugHeight(had, v, LAND.great) : had;
          }
        }
      }
      changed.push({ id, start, cx, cy, old });
    }
    if (batch) accelerated.preview(cols, rows, LAND.great, LAND.slope*STEP);
    else if (accelerated) accelerated.limit(w,d,LAND.slope*STEP);
    else whole(limitSlope(h, w, d));
    // Share a single backing store for the changed tiles of this impact.
    const store = new Float32Array(changed.length * 64);
    if (batch) store.set(accelerated.packed.subarray(0, store.length));
    let offset = 0;
    for (const { id, start, cx, cy, old } of changed) {
      const values = store.subarray(offset, offset + 64);
      offset += 64;
      if (!batch) for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) values[j * FINE + i] = h[start + j * w + i];
      tiles.set(id, { cx, cy, h: values, floor: old && !old.none ? old.floor : c.floor, n: old?.n || COARSE, shore: old?.shore || !!c.shore, impact: true });
    }
    return new Land(tiles);
  }
  // one more thing dug out of it (craters.js planCrater, planTrench): the ground after it. A little at a time
  *with(c) {
    const tiles = new Map(this.tiles), great = isGreat(c), R = reachOf(c), bed = great || c.deepBed ? LAND.great : LAND.bed;
    const i0 = Math.floor((c.x - R) / STEP) - 1, i1 = Math.ceil((c.x + R) / STEP) + 1, j0 = Math.floor((c.z - R) / STEP) - 1, j1 = Math.ceil((c.z + R) / STEP) + 1, w = i1 - i0 + 1, d = j1 - j0 + 1;
    const h = new Float32Array(w * d), none = new Set((c.keep || []).filter(k => k[2]).map(k => idOf(k[0], k[1])));
    // A previous crater may have marked these foundations as solid.
    const exposed = new Set((c.exposed || []).map(([x, y]) => idOf(x, y)));
    let n = 0;
    for (let cy = j0 >> 3; cy <= j1 >> 3; cy++) for (let cx = i0 >> 3; cx <= i1 >> 3; cx++) {
      const id = idOf(cx, cy), locked = none.has(id), old = this.tiles.get(id);
      const coarse = great && old?.n !== FINE;
      if (locked && !this.tiles.size) continue;
      for (let j = Math.max(j0, cy * 8); j <= Math.min(j1, cy * 8 + 7); j++) for (let i = Math.max(i0, cx * 8); i <= Math.min(i1, cx * 8 + 7); i++) {
        const o = (j - j0) * w + i - i0, had = old ? old.h[(j & 7) * 8 + (i & 7)] : 0;
        if (coarse && (i & 1 || j & 1) && i > i0 && i < i1 && j > j0 && j < j1) { h[o] = NaN; continue; }
        const v = locked ? 0 : dipOf(c, i * STEP, j * STEP);
        h[o] = v ? dugHeight(had, v, bed) : had;
      }
      if (++n % 6 === 0) yield;
    }
    if (great) for (let j = 1; j < d - 1; j++) {
      if (j % 32 === 0) yield;
      for (let i = 1; i < w - 1; i++) {
        const o = j * w + i;
        if (h[o] === h[o]) continue;
        const a = i + i0 & 1 ? 1 : 0, b = j + j0 & 1 ? w : 0;
        h[o] = (h[o - a - b] + h[o + a + b]) / 2;
      }
    }
    // Borrow the shared water/impact workspace only between yields.
    const accelerated = impactGrid(h.length);
    if (accelerated) {
      accelerated.grid.set(h);
      accelerated.limit(w, d, LAND.slope * STEP);
      h.set(accelerated.grid.subarray(0, h.length));
    } else yield* limitSlope(h, w, d);
    yield;
    for (let cy = j0 >> 3; cy <= j1 >> 3; cy++) for (let cx = i0 >> 3; cx <= i1 >> 3; cx++) {
      if (++n % 64 === 0) yield;
      const id = idOf(cx, cy), had = tiles.get(id), opened = had?.none && exposed.has(id);
      // Copy on the first changed sample. Keep tile metadata and the
      // one-tile rim even when all of a new tile's own samples are zero.
      let values = had?.h;
      for (let j = Math.max(j0, cy * 8); j <= Math.min(j1, cy * 8 + 7); j++) {
        let o = (j - j0) * w + Math.max(i0, cx * 8) - i0;
        for (let i = Math.max(i0, cx * 8); i <= Math.min(i1, cx * 8 + 7); i++, o++) {
          const k = (j & 7) * 8 + (i & 7), v = h[o];
          if (values ? values[k] === v : !v) continue;
          if (!values) values = new Float32Array(64);
          else if (values === had?.h) values = values.slice();
          values[k] = v;
        }
      }
      if (!values && !none.has(id) && !this.edged(h, w, i0, j0, i1, j1, cx, cy)) continue;
      const floor = had && !opened ? had.floor : c.floor, resolution = Math.max(had?.n || 0, great ? COARSE : FINE);
      const protectedTile = (had?.none && !opened) || none.has(id), shore = had?.shore || !!c.shore;
      if (had && values === had.h && !had.impact && floor === had.floor && resolution === had.n && protectedTile === had.none && shore === had.shore) continue;
      tiles.set(id, { cx, cy, h: values || new Float32Array(64), floor, n: resolution, none: protectedTile, shore });
    }
    return new Land(tiles);
  }
  edged(h, w, i0, j0, i1, j1, cx, cy) {
    const x = cx * 8 + 8, y = cy * 8 + 8;
    if (x <= i1) for (let j = Math.max(j0, y - 8); j <= Math.min(j1, y); j++) if (h[(j - j0) * w + x - i0]) return true;
    if (y <= j1) for (let i = Math.max(i0, x - 8); i <= Math.min(i1, x); i++) if (h[(y - j0) * w + i - i0]) return true;
    return false;
  }
}
export const FLAT = new Land();

// Exercise the cold interpolation, protection and slope paths once during
// loading. No map, shared display texture, random rolls or history changes.
let prepared = false;
export function warmImpact() {
  if (prepared) return;
  prepared = true;
  const c = { x: 32, z: 32, r: 18, depth: 6, floor: 0, keep: Array.from({length: 12}, (_, i) => [17+i, 22, i < 3]) };
  sandOf(c, x => x < 20);
  const land = FLAT.impact(c).impact(c), pixels = new Uint16Array(8 * 8 * 4);
  for (const t of land.tiles.values()) writeHeights(pixels, 8, 8, t, 0, land);
}

// ---- a list of what was dug, and the ground it makes ------------------------------------------------------
const LANDS = new WeakMap(), FROM = new WeakMap();
// `list` is `prev` with one thing more
export function rememberLand(list, land) {
  LANDS.set(list, land);
  FROM.delete(list);
}
export function follows(list, prev, c) { FROM.set(list, { prev, c }); return list; }
export function landOf(list) { return !list?.length ? FLAT : LANDS.get(list) || whole(landing(list)); }
export function* landing(list) {
  if (!list.length) return FLAT;
  let land = LANDS.get(list);
  if (land) return land;
  const from = FROM.get(list);
  if (from) land = yield* (yield* landing(from.prev)).with(from.c);
  else { land = FLAT; for (const c of list) { land = yield* land.with(c); yield; } }
  LANDS.set(list, land); FROM.delete(list);
  return land;
}

// ---- what a blade cut free --------------------------------------------------------------------------------
// Ground that deep cuts have gone all the way round hangs by nothing any more, as a stone that is sawn off. Near a cut c:
// [{ points: Set of point ids, x, z (its middle), r, depth, floor }]. ok(x, z): it may be taken
export function patchAllowed(p, ok) {
  for (const id of p.points) if (!ok((Math.floor(id / 65536) - 32768) * STEP, (id % 65536 - 32768) * STEP)) return false;
  return true;
}
export const pointOf = (i, j) => (i + 32768) * 65536 + j + 32768;
export function freed(...args) { return whole(freeing(...args)); }
export function* freeing(land, c, ok, { least = 0.12, most = 7, deep = 0.17, before = null } = {}) {
  const R = reachOf(c) + 2.6, i0 = Math.floor((c.x - R) / STEP), j0 = Math.floor((c.z - R) / STEP), w = Math.ceil(2 * R / STEP) + 2, own = new Int32Array(w * w), out = [];
  // (once out of the map of tiles: it is asked for thousands of points. What is dug belongs to nobody from the start)
  for (let cy = j0 >> 3; cy <= j0 + w >> 3; cy++) for (let cx = i0 >> 3; cx <= i0 + w >> 3; cx++) {
    const t = land.tile(cx, cy);
    if (t) for (let j = Math.max(j0, cy * 8); j < Math.min(j0 + w, cy * 8 + 8); j++) for (let i = Math.max(i0, cx * 8); i < Math.min(i0 + w, cx * 8 + 8); i++) if (t.h[(j & 7) * 8 + (i & 7)] <= -deep) own[(j - j0) * w + i - i0] = 1;
  }
  const stack = new Int32Array(w * w);
  let visited = 0;
  for (let s = 0; s < w * w; s++) {
    if (own[s]) continue;
    const all = []; let loose = true, top = 0;
    own[s] = 1; stack[top++] = s;
    while (top) {
      const o = stack[--top], i = o % w;
      if (++visited % 8192 === 0) yield;
      if (loose && all.length * STEP * STEP > most) loose = false;
      if (loose) all.push(o);
      if (!i || i === w - 1 || o < w || o >= w * w - w) loose = false;
      if (i && !own[o - 1]) { own[o - 1] = 1; stack[top++] = o - 1; }
      if (i < w - 1 && !own[o + 1]) { own[o + 1] = 1; stack[top++] = o + 1; }
      if (o >= w && !own[o - w]) { own[o - w] = 1; stack[top++] = o - w; }
      if (o < w * w - w && !own[o + w]) { own[o + w] = 1; stack[top++] = o + w; }
    }
    const area = all.length * STEP * STEP;
    if (!loose || area < least || area > most) continue;
    const at = all.map(o => [o % w + i0, ((o / w) | 0) + j0]);
    if (!at.every(([i, j]) => ok(i * STEP, j * STEP))) continue;
    // (as thick as the cuts about it are deep)
    let sum = 0, many = 0, changed = !before;
    const points = new Set(at.map(([i, j]) => pointOf(i, j)));
    for (const [i, j] of at) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!points.has(pointOf(i + a, j + b))) {
      if (!changed && before.h(i + a, j + b) > -deep) changed = true;
      sum -= Math.min(land.h(i + a, j + b), land.h(i + 2 * a, j + 2 * b)); many++;
    }
    if (!changed) continue;
    const x = at.reduce((n, p) => n + p[0], 0) / at.length * STEP, z = at.reduce((n, p) => n + p[1], 0) / at.length * STEP;
    out.push({ points, x, z, r: Math.max(...at.map(([i, j]) => Math.hypot(i * STEP - x, j * STEP - z))) + STEP, depth: Math.min(1.1, Math.max(0.2, sum / many)), floor: c.floor, keep: [] });
  }
  return out;
}

// ---- for the shaders: where the map's own floor is gone ----------------------------------------------------
// r: how far down, g: the floor it was dug in, b: whether grass may stand there. `opening`: trenches a blade is still going
// along [{ c, was: the ground before it }], whose far part is still shut. (cx, cz): who looks, on maps larger than the drawing
const blank = () => { const t = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; };
export const DUG = { dugMap: { value: blank() }, dugOn: { value: 0 }, dugGrid: { value: new THREE.Vector4(1, 1, 1 / STEP, 0) }, dugView: { value: new THREE.Vector4(0, 0, 1e6, 1e6) } };
export const DUG_PARS = `
uniform sampler2D dugMap;
uniform int dugOn;
uniform vec4 dugGrid;
uniform vec4 dugView;
vec4 dugThere(vec2 at) {
  if (abs(at.x - dugView.x) > dugView.z || abs(at.y - dugView.y) > dugView.w) return vec4(0.0);
  return texture2D(dugMap, (at * dugGrid.z + 0.5) / dugGrid.xy);
}
`;
export const DUG_CUT = `
#ifdef BS_WORLD_FX
if (dugOn > 0) {
  vec3 dugAt = cameraPosition + vBsView * mat3(viewMatrix);
  // (the ground alone: a wall or a thing standing at its edge keeps its foot)
  vec3 dugUp = normalize(cross(dFdx(vBsView), dFdy(vBsView))) * mat3(viewMatrix);
  vec4 dug = dugThere(dugAt.xz);
  if (abs(dugUp.y) > 0.5 && dug.r < -0.012 && abs(dugAt.y - dug.g) < 0.14) discard;
}
#endif
`;
const half = THREE.DataUtils.toHalfFloat, ONE = half(1);

// Keep this tight loop separate from display setup so it can also be
// prepared on a scratch texture before the first actual impact.
function writeHeights(data, n, m, t, floor, land) {
  const x0 = (t.cx * 8 % n + n) % n;
  for (let q = 0; q < 8; q++) {
    let o = (((t.cy * 8 + q) % m + m) % m * n + x0) * 4;
    for (let p = 0; p < 8; p++, o += 4) {
      const v = t.h[q * 8 + p];
      let bare = Math.abs(v) > 0.025;
      if (!bare && !t.impact) {
        for (let a = -2; !bare && a <= 2; a += 2) for (let b = -2; !bare && b <= 2; b += 2) {
          const u = p + a, j = q + b;
          const height = u >= 0 && u < 8 && j >= 0 && j < 8 ? t.h[j * 8 + u] : land.h(t.cx * 8 + u, t.cy * 8 + j);
          bare = Math.abs(height) > 0.025;
        }
      }
      data[o] = half(Math.max(-20, v)); data[o + 1] = floor; data[o + 2] = bare ? ONE : 0; data[o + 3] = 0;
    }
  }
}
let shown = new Map(), size = [0, 0], middle = [0, 0], last = null;
// An unchanged tile can gain or lose a bare grass margin on rewind.
function sameBorder(land, id) {
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
    const k = id + x * 16384 + y;
    if (shown.get(k) !== land.tiles.get(k)) return false;
  }
  return true;
}
export function showLand(land, { w = 0, h = 0, x = 0, z = 0, opening = [] } = {}) {
  last = { w, h };
  DUG.dugOn.value = land.tiles.size || opening.length ? 1 : 0;
  if (!DUG.dugOn.value) { if (shown.size) { DUG.dugMap.value.dispose(); DUG.dugMap.value = blank(); size = [0, 0]; shown = new Map(); } return; }
  const n = Math.min(LAND.view, (w || LAND.view / 8 - 1) * 8 + 8), m = Math.min(LAND.view, (h || LAND.view / 8 - 1) * 8 + 8);
  if (n !== size[0] || m !== size[1]) {
    DUG.dugMap.value.dispose();
    const t = new THREE.DataTexture(new Uint16Array(n * m * 4), n, m, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    DUG.dugMap.value = t; DUG.dugGrid.value.set(n, m, 1 / STEP, 0); size = [n, m]; shown = new Map(); middle = [x, z];
  }
  // (one that wraps shows what is about the viewer alone)
  const wide = n < LAND.view ? 1e6 : (n / 2 - 16) * STEP, long = m < LAND.view ? 1e6 : (m / 2 - 16) * STEP;
  if (Math.abs(x - middle[0]) > 24 || Math.abs(z - middle[1]) > 24) middle = [x, z];
  // The height texture wraps. Clip the view to the actual map so that a
  // crater cannot punch a second hole in the scenery beyond its edge.
  const left = w ? Math.max(0, middle[0] - wide) : middle[0] - wide;
  const right = w ? Math.min(w * T, middle[0] + wide) : middle[0] + wide;
  const top = h ? Math.max(0, middle[1] - long) : middle[1] - long;
  const bottom = h ? Math.min(h * T, middle[1] + long) : middle[1] + long;
  DUG.dugView.value.set((left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2);
  const near = t => (!w || t.cx >= 0 && t.cx < w) && (!h || t.cy >= 0 && t.cy < h) &&
    Math.abs((t.cx + 0.5) * T - middle[0]) < wide + 2 * T && Math.abs((t.cy + 0.5) * T - middle[1]) < long + 2 * T;
  const data = DUG.dugMap.value.image.data, next = new Map(), stay = opening.map(o => ({ ...o, a: Math.cos(o.c.way), b: Math.sin(o.c.way), R: reachOf(o.c) }));
  let some = false;
  let leftPixel = n, rightPixel = 0, topPixel = m, bottomPixel = 0;
  const touch = t => {
    const u = (t.cx * 8 % n + n) % n, v = (t.cy * 8 % m + m) % m;
    leftPixel = Math.min(leftPixel, u); rightPixel = Math.max(rightPixel, u + 8);
    topPixel = Math.min(topPixel, v); bottomPixel = Math.max(bottomPixel, v + 8);
  };
  const row = (t, fill) => { touch(t); for (let q = 0; q < 8; q++) for (let p = 0; p < 8; p++) { const o = (((t.cy * 8 + q) % m + m) % m * n + ((t.cx * 8 + p) % n + n) % n) * 4; fill(o, p, q); } some = true; };
  for (const [id, t] of shown) if (t && land.tiles.get(id) !== t) { if (!land.tiles.has(id) || !near(t)) row(t, o => { data[o] = data[o + 1] = data[o + 2] = data[o + 3] = 0; }); }
  for (const [id, t] of land.tiles) {
    if (!near(t)) continue;
    let by = !stay.length ? stay : stay.filter(o => Math.abs((t.cx + 0.5) * T - o.c.x) < o.R + T && Math.abs((t.cy + 0.5) * T - o.c.z) < o.R + T);
    // A long cut sweeps a thin line through a large bounding square.
    // If every previous height is shared, the opening cannot affect it.
    if (!t.impact && by.length && by.every(o => o.was.tiles?.get(id)?.h === t.h)) by = [];
    // (the bare strip about it reaches over from the next tile)
    if (!by.length && shown.get(id) === t && (t.impact || sameBorder(land, id))) { next.set(id, t); continue; }
    const floor = half(t.floor);
    // No opening blades here. Upload the live surface row by row and let
    // the final pass expand the grass-free margin around the rim.
    if (!by.length) {
      touch(t);
      writeHeights(data, n, m, t, floor, land);
      some = true; next.set(id, t); continue;
    }
    row(t, (o, p, q) => {
      const i = t.cx * 8 + p, j = t.cy * 8 + q; let v = t.h[q * 8 + p], bare = Math.abs(v) > 0.025;
      for (const s of by) { const l = (i * STEP - s.c.x) * s.a + (j * STEP - s.c.z) * s.b; if (l > s.c.half * (2 * (s.c.open ?? 1) - 1)) { v = s.was.h(i, j); break; } }
      for (let a = -2; !bare && a <= 2; a += 2) for (let b = -2; !bare && b <= 2; b += 2) bare = Math.abs(land.h(i + a, j + b)) > 0.025;
      data[o] = half(Math.max(-20, v)); data[o + 1] = floor; data[o + 2] = bare ? ONE : 0; data[o + 3] = 0;
    });
    next.set(id, by.length ? null : t);
  }
  for (const [id] of shown) if (!shown.get(id) && !next.has(id)) { const cx = Math.floor(id / 16384) - 4096, cy = id % 16384 - 4096; row({ cx, cy }, o => { data[o] = data[o + 1] = data[o + 2] = 0; }); }
  shown = next;
  if (some) {
    const t = DUG.dugMap.value;
    t.needsUpdate = true;
    t.userData.dirtyRect = { version: t.version, x: leftPixel, y: topPixel,
      width: rightPixel - leftPixel, height: bottomPixel - topPixel };
  }
}
// on a map wider than the drawing: whether it has to be drawn anew for one who has gone on
export const astray = (x, z) => !!last && (size[0] === LAND.view || size[1] === LAND.view) && (Math.abs(x - middle[0]) > 24 || Math.abs(z - middle[1]) > 24);

import { clipFaces } from './destruction-cpu.js';
// Clean cuts through buildings of stones (world/stones.js): a blade parts the very stones it goes through along its own plane, so that
// what is above it can slide off what is under it. A stone that was cut has `parts`: each a list of planes [nx, ny, nz, d] it lies
// behind (n . p <= d, m, as it was built). No drawing here; world/masonry.js and world/slabs.js use the same planes.
export const STONE = 0.5;                              // m, a stone each way

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];       // (x, y up, z)
const SLIVER = 0.0012, TOUCH = 0.002, BULK = STONE ** 3;                 // m3 of a stone not worth keeping; m2 that hold two together
export const cornerOf = s => [s.i * STONE, s.floor + s.k * STONE, s.j * STONE];

// a flat outline cut off along a plane: what is behind it. seam: gets the two points where it was cut
// No vertex or face retains these distances after clipping.
const distances = new Float64Array(32);
export function clip(line, [nx, ny, nz, d], seam = null) {
  const far = line.length <= distances.length ? distances : new Float64Array(line.length);
  let inside = 0;
  for (let i=0; i<line.length; i++) {
    const p = line[i];
    far[i] = p[0]*nx + p[1]*ny + p[2]*nz - d;
    if (far[i] <= 0) inside++;
  }
  if (inside === line.length && inside >= 3) return line;
  if (!inside) return [];
  const out = [];
  for (let i = 0; i < line.length; i++) {
    const j = (i + 1) % line.length, a = far[i], b = far[j];
    if (a <= 0) out.push(line[i]);
    if (a <= 0 !== b <= 0) { const k = a / (a - b), v = line[i], w = line[j], p = [v[0]+(w[0]-v[0])*k, v[1]+(w[1]-v[1])*k, v[2]+(w[2]-v[2])*k]; out.push(p); seam?.push(p); }
  }
  return out.length > 2 ? out : [];
}
// the lid over a cut, from the points along its edge, facing n
export function lid(seam, [nx, ny, nz]) {
  if (seam.length < 3) return [];
  const c = [0, 1, 2].map(a => seam.reduce((n, p) => n + p[a], 0) / seam.length), u = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny], l = Math.hypot(...u);
  for (let a = 0; a < 3; a++) u[a] /= l;
  const v = [ny * u[2] - nz * u[1], nz * u[0] - nx * u[2], nx * u[1] - ny * u[0]], turn = p => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2]; return Math.atan2(x * v[0] + y * v[1] + z * v[2], x * u[0] + y * u[1] + z * u[2]); };
  // A stone normally contributes 6–12 intersections. Keep the same
  // stable angular order without allocating a pair for every endpoint.
  // Other callers can pass the rim of an entire mesh.
  const all = seam.length > 32
    ? seam.map(p => [turn(p), p]).sort((a,b) => a[0] - b[0]).map(o => o[1]) : [];
  const angles = [], out = [];
  if (seam.length <= 32) for (const p of seam) {
    const angle = turn(p);
    let i = all.length;
    while (i && angles[i - 1] > angle) {
      angles[i] = angles[i - 1]; all[i] = all[i - 1]; i--;
    }
    angles[i] = angle; all[i] = p;
  }
  for (let i = 0; i < all.length; i++) {
    const p = all[i], q = all[(i + 1) % all.length];
    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 1e-5) out.push(p);
  }
  return out;
}
// faces: [{ line, .. }]. What is left of them behind all the planes, with lids (made by lidOf(line, plane))
export function carve(faces, planes, lidOf = line => ({ line })) {
  for (const plane of planes) {
    const seam = [], packed = clipFaces(faces,plane,seam), left = packed || [];
    if (!packed) for (const f of faces) { const line = clip(f.line, plane, seam); if (line.length) left.push(line === f.line ? f : { ...f, line }); }
    const top = lid(seam, plane);
    if (top.length > 2 && left.length) left.push(lidOf(top, plane));
    faces = left;
  }
  return faces;
}
const CUBE = [[[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]];
// { points: [[x, y, z]..], bulk (m3), mid } of a part of a stone
// (a part is asked for many times over and never changes: a new one is made instead)
const known = new WeakMap();
export function shapeOf(s, planes) {
  let had = known.get(planes);
  if (!had) {
    const c = cornerOf(s), size = [STONE, STONE, STONE];
    // A level or upright slice leaves an exact cuboid. Mesh clipping
    // still uses the original plane, including for subsequent cuts.
    if (planes.length === 1) {
      const p = planes[0];
      for (let a=0; a<3; a++) {
        if (!p[a] || p[(a+1)%3] || p[(a+2)%3]) continue;
        const depth = p[3]/p[a] - c[a];
        if (depth > 0 && depth < STONE) {
          if (p[a] > 0) size[a] = depth;
          else { c[a] += depth; size[a] -= depth; }
          had = { bulk:size[a]*STONE*STONE, mid:c.map((v,i)=>v+size[i]/2),
            points:CUBE.flatMap(face => face.map(pt => pt.map((v,i)=>c[i]+v*size[i]))) };
        }
      }
    }
    known.set(planes, had ||= boxCut(c, size, planes));
  }
  return had;
}
const corners = CUBE.map(face => face.map(([x,y,z]) => x + 2*y + 4*z));
function boxCut(c, size, planes) {
  const v = [];
  for (let i = 0; i < 8; i++) v.push([c[0] + (i & 1 ? size[0] : 0),
    c[1] + (i & 2 ? size[1] : 0), c[2] + (i & 4 ? size[2] : 0)]);
  const faces = carve(corners.map(f => ({line: [v[f[0]], v[f[1]], v[f[2]], v[f[3]]]})), planes);
  let bulk = 0; const mid = [0, 0, 0], points = [];
  if (!faces.length) return { points, bulk, mid };
  const [ox, oy, oz] = faces[0].line[0];
  for (const { line } of faces) {
    points.push(...line);
    const ax = line[0][0] - ox, ay = line[0][1] - oy, az = line[0][2] - oz;
    for (let i = 1; i + 1 < line.length; i++) {
      const b = line[i], c = line[i+1];
      const bx = b[0] - ox, by = b[1] - oy, bz = b[2] - oz;
      const cx = c[0] - ox, cy = c[1] - oy, cz = c[2] - oz;
      const v = Math.abs(ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
      bulk += v; mid[0] += v * (ax + bx + cx) / 4; mid[1] += v * (ay + by + cy) / 4; mid[2] += v * (az + bz + cz) / 4;
    }
  }
  return { points, bulk, mid: bulk > 1e-9 ? [ox + mid[0] / bulk, oy + mid[1] / bulk, oz + mid[2] / bulk] : [...points[0]] };
}
export const bulkOf = s => (s.parts ? s.parts.reduce((n, p) => n + shapeOf(s, p).bulk, 0) : BULK);
// the middle of what there is of it
export function midOf(s) {
  if (!s.parts) return [(s.i+.5)*STONE, s.floor+(s.k+.5)*STONE, (s.j+.5)*STONE, BULK];
  const out = [0, 0, 0, 0];
  for (const p of s.parts) { const { bulk, mid } = shapeOf(s, p); out[3] += bulk; for (let a = 0; a < 3; a++) out[a] += mid[a] * bulk; }
  return out[3] > 1e-9 ? [out[0] / out[3], out[1] / out[3], out[2] / out[3], out[3]] : [...cornerOf(s).map(v => v + STONE / 2), 0];
}

// a plane that does not run just between two courses, where it would cut nothing: { n, d } moved by a hair if it must be
export function settled([nx, ny, nz, d], floor = 0) {
  const n = [nx, ny, nz], a = n.findIndex(v => Math.abs(v) > 0.9995);
  if (a < 0) return [nx, ny, nz, d];
  const at = ((d / n[a] - (a === 1 ? floor : 0)) / STONE % 1 + 1) % 1;
  return at < 0.05 || at > 0.95 ? [nx, ny, nz, d + 0.03 * n[a] * (at > 0.95 ? -1 : 1)] : [nx, ny, nz, d];
}
// it in two along a plane: the parts it is in from then on, each with `new: 1 | -1` for its side, or null where nothing of it is cut
export function halved(s, plane) {
  const c = cornerOf(s), h = STONE / 2, far = (c[0] + h) * plane[0] + (c[1] + h) * plane[1] + (c[2] + h) * plane[2] - plane[3];
  if (Math.abs(far) >= h * (Math.abs(plane[0]) + Math.abs(plane[1]) + Math.abs(plane[2]))) return null;
  const back = plane.map(v => -v), out = [];
  let cut = false;
  for (const part of s.parts || [[]]) {
    const a = [...part, plane], b = [...part, back], va = shapeOf(s, a).bulk, vb = part.length ? shapeOf(s, b).bulk : BULK - va;
    if (va < SLIVER && vb < SLIVER) continue;
    // (a hair of it on one side is lost; the rest is as flat there as its neighbours)
    if (vb > 1e-7 && va > 1e-7) cut = true; else { out.push(part); continue; }
    if (va >= SLIVER) out.push(a);
    if (vb >= SLIVER) out.push(b);
  }
  return cut ? out : null;
}
// whether two parts of stones side by side hold together: a = 0..5, the side of s that o is on
function hold(s, sp, op, a) {
  const [dx, dy, dz] = SIDES[a], c = cornerOf(s), u = [c[0] + (dx > 0 ? STONE : 0), c[1] + (dy > 0 ? STONE : 0), c[2] + (dz > 0 ? STONE : 0)], e = STONE;
  // Horizontal cuts only shorten the common vertical edge. Avoid clipping
  // a polygon for every neighbour on the same course.
  if (sp.length <= 1 && op.length <= 1 && (!sp.length || (sp[0][1] && !sp[0][0] && !sp[0][2])) &&
      (!op.length || (op[0][1] && !op[0][0] && !op[0][2]))) {
    let low=u[1], high=low+e;
    for (const plane of [sp[0],op[0]]) if (plane) {
      if (dy && u[1]*plane[1] > plane[3]) return false;
      if (plane[1]>0) high=Math.min(high,plane[3]/plane[1]);
      else low=Math.max(low,plane[3]/plane[1]);
    }
    return !!dy || (high-low)*e > TOUCH;
  }
  let line = dx ? [[u[0], u[1], u[2]], [u[0], u[1] + e, u[2]], [u[0], u[1] + e, u[2] + e], [u[0], u[1], u[2] + e]] : dy ? [[u[0], u[1], u[2]], [u[0] + e, u[1], u[2]], [u[0] + e, u[1], u[2] + e], [u[0], u[1], u[2] + e]]
    : [[u[0], u[1], u[2]], [u[0] + e, u[1], u[2]], [u[0] + e, u[1] + e, u[2]], [u[0], u[1] + e, u[2]]];
  for (const p of sp) { line = clip(line, p); if (!line.length) return false; }
  for (const p of op) { line = clip(line, p); if (!line.length) return false; }
  let x = 0, y = 0, z = 0;
  for (let i = 1; i + 1 < line.length; i++) {
    const p = line[0], q = line[i], r = line[i + 1], ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2];
    x += ay * bz - az * by; y += az * bx - ax * bz; z += ax * by - ay * bx;
  }
  return Math.hypot(x, y, z) / 2 > TOUCH;
}
// what hangs together of these stones, largest first: [{ stones, bulk, foot }] - foot: some of it stands on the ground. A stone cut in
// two that belongs to two of them is in each with its own parts (a copy)
export function pieces(stones) {
  if (!stones.length) return [];
  const g = grid(stones), { at, next, many } = g, seen = new Int32Array(many), left = new Int32Array(many), step = [g.a, -g.a, g.b, -g.b, 1, -1], out = [];
  stones.forEach((s, n) => { left[n] = s.parts ? (1 << s.parts.length) - 1 : 1; });
  const row = [];
  for (let f = 0; f < many; f++) for (let bit0 = 1; bit0 <= left[f]; bit0 <<= 1) {
    if (seen[f] & bit0) continue;
    row.length = 0; row.push(f, bit0); seen[f] |= bit0;
    for (let i = 0; i < row.length; i += 2) {
      const n = row[i], s = stones[n], here = g.where[n];
      for (let a = 0; a < 6; a++) for (let m = at[here + step[a]]; m >= 0; m = next[m]) {
        if (seen[m] === left[m]) continue;
        const o = stones[m];
        if (o.b !== s.b) continue;
        if (!s.parts && !o.parts) { seen[m] = 1; row.push(m, 1); continue; }
        for (let bit = 1, p = 0; bit <= left[m]; bit <<= 1, p++) if (!(seen[m] & bit) && hold(s, s.parts?.[31 - Math.clz32(row[i + 1])] || [], o.parts?.[p] || [], a)) { seen[m] |= bit; row.push(m, bit); }
      }
    }
    const set = { stones: [], bulk: 0, foot: false }, cut = new Map();
    for (let i = 0; i < row.length; i += 2) {
      const s = stones[row[i]];
      if (s.k === 0) set.foot = true;
      if (s.parts) cut.set(s, (cut.get(s) || 0) | row[i + 1]); else { set.stones.push(s); set.bulk += BULK; }
    }
    for (const [s, bits] of cut) {
      const o = bits !== (1 << s.parts.length) - 1 ? { ...s, of: s.of || s, parts: s.parts.filter((_, n) => bits & (1 << n)) } : s;
      set.stones.push(o); set.bulk += bulkOf(o);
    }
    out.push(set);
  }
  return out.sort((a, b) => b.bulk - a.bulk);
}
// stones by where they are, in rows of numbers: at[place] the first of those there, next[n] another there; a, b: a step in x, z (y: 1)
function grid(stones) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const s of stones) { lo[0] = Math.min(lo[0], s.i); lo[1] = Math.min(lo[1], s.k); lo[2] = Math.min(lo[2], s.j); hi[0] = Math.max(hi[0], s.i); hi[1] = Math.max(hi[1], s.k); hi[2] = Math.max(hi[2], s.j); }
  const high = hi[1] - lo[1] + 3, deep = hi[2] - lo[2] + 3, a = high * deep, b = high, at = new Int32Array((hi[0] - lo[0] + 3) * a).fill(-1), next = new Int32Array(stones.length).fill(-1), where = new Int32Array(stones.length);
  for (let n = 0; n < stones.length; n++) { const s = stones[n], k = where[n] = (s.i - lo[0] + 1) * a + (s.j - lo[2] + 1) * b + s.k - lo[1] + 1; next[n] = at[k]; at[k] = n; }
  return { at, next, where, a, b, many: stones.length };
}

// stones as few boxes: [{ box: half sizes, at } | { hull }], measured from `home`. Along a blade's plane that all of them lie behind, a box
// may reach past it and is cut as one there: many small ones side by side would catch on each other's edges, and take long to feel for
export function shapes(stones, home = { x: 0, y: 0, z: 0 }) {
  const out = [], ends = new Map(), names = new Map(), rest = new Map(), plain = [];
  const name = q => {
    let key = names.get(q);
    if (!key) { key = q.map(v => Math.round(v * 1e3)).join(); names.set(q, key); }
    return key;
  };
  const put = (c, size, planes) => {
    if (!planes.length) { out.push({ box: size.map(v => v / 2), at: [c[0] + size[0] / 2 - home.x, c[1] + size[1] / 2 - home.y, c[2] + size[2] / 2 - home.z] }); return; }
    // (a hair within: two that touch all along a cut would seem to be in one another)
    const { points, bulk } = boxCut(c, size, planes.map(q => [q[0], q[1], q[2], q[3] - 0.01]));
    if (bulk < 0.004) return;
    const hull = new Float32Array(points.length * 3);
    points.forEach((q, n) => { hull[n * 3] = q[0] - home.x; hull[n * 3 + 1] = q[1] - home.y; hull[n * 3 + 2] = q[2] - home.z; });
    out.push({ hull });
  };
  for (const s of stones) for (const p of s.parts || []) for (const q of p) if (!ends.has(name(q))) ends.set(name(q), q);
  // (which planes have all of it behind them)
  for (const [k, q] of ends) for (const s of stones) {
    if (s.parts ? s.parts.some(p => shapeOf(s, p).points.some(o => o[0] * q[0] + o[1] * q[1] + o[2] * q[2] - q[3] > 2e-3)) : reachOf(s, q, 1) > 2e-3) { ends.delete(k); break; }
  }
  const bounds = [...ends.values()];
  for (const s of stones) {
    if (!s.parts || s.parts.length === 1 && s.parts[0].every(q => ends.has(name(q)))) { plain.push(s); continue; }
    for (const p of s.parts) { const k = p.map(name).sort().join(';'), had = rest.get(k); if (had) had.list.push(s); else rest.set(k, { planes: p, list: [s] }); }
  }
  for (const { c, size } of blocks(plain, bounds)) put(c, size, bounds.filter(q => far(c, size, q, 1) > 1e-6));
  for (const { planes, list } of rest.values()) for (const { c, size } of blocks(list)) put(c, size, planes);
  return out;
}
// how far a box reaches beyond a plane (side 1), or where it begins (-1)
const far = (c, size, q, side) => { let d = -q[3]; for (let a = 0; a < 3; a++) d += c[a] * q[a] + (q[a] * side > 0 ? q[a] * size[a] : 0); return d; };
const reachOf = (s, q, side) => far(cornerOf(s), [STONE, STONE, STONE], q, side);
// ... which boxes: [{ c: corner, size }] (m). What lies beyond one of `bounds` may be in them too
function blocks(list, bounds = []) {
  if (!list.length) return [];
  const { at, a: X, b: Z } = grid(list), out = [], many = [at.length / X, X / Z, Z], floor = list[0].floor, one = list[0];
  // 0: nothing there, 1: a stone, 2: one that is in a box already, 3: beyond a cut (looked at when it is asked for)
  const is = new Uint8Array(at.length), lo = [0, 0, 0], first = at.indexOf(0);
  lo[0] = one.i - Math.floor(first / X); lo[1] = one.j - Math.floor(first % X / Z); lo[2] = one.k - first % Z;
  for (let q = 0; q < at.length; q++) if (at[q] >= 0) is[q] = 1;
  const step = [X, Z, 1], cell = [STONE, STONE, STONE];
  const free = q => {
    if (is[q]) return is[q] !== 4;
    if (!bounds.length) return false;
    const c = [(lo[0] + Math.floor(q / X)) * STONE, floor + (lo[2] + q % Z) * STONE, (lo[1] + Math.floor(q % X / Z)) * STONE], off = bounds.some(b => far(c, cell, b, -1) > -1e-4);
    is[q] = off ? 3 : 4; return off;
  };
  for (let q = 0; q < at.length; q++) {
    if (is[q] !== 1) continue;
    const from = [Math.floor(q / X), Math.floor(q % X / Z), q % Z], to = from.map(v => v + 1);
    // (a layer more on one side, if all of it may be and some of it must)
    const grow = (a, up) => {
      const n = up ? to[a] : from[a] - 1;
      if (n < 0 || n >= many[a]) return false;
      const b = (a + 1) % 3, c = (a + 2) % 3; let some = false;
      for (let i = from[b]; i < to[b]; i++) for (let j = from[c]; j < to[c]; j++) { const m = n * step[a] + i * step[b] + j * step[c]; if (!free(m)) return false; if (is[m] === 1) some = true; }
      if (!some) return false;
      if (up) to[a]++; else from[a]--;
      return true;
    };
    for (const a of [2, 1, 0]) { while (grow(a, true)); while (grow(a, false)); }
    // (what a cut kept from growing the first time)
    if (bounds.length) for (let more = true; more;) { more = false; for (const a of [2, 1, 0]) for (const up of [true, false]) while (grow(a, up)) more = true; }
    for (let i = from[0]; i < to[0]; i++) for (let j = from[1]; j < to[1]; j++) for (let k = from[2]; k < to[2]; k++) { const m = i * X + j * Z + k; if (is[m] === 1) is[m] = 2; }
    out.push({ c: [(lo[0] + from[0]) * STONE, floor + (lo[2] + from[2]) * STONE, (lo[1] + from[1]) * STONE], size: [(to[0] - from[0]) * STONE, (to[2] - from[2]) * STONE, (to[1] - from[1]) * STONE] });
  }
  return out;
}

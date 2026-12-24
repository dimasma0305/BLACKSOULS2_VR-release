// Craters blown in the ground (combat/breach.js): where one may be, how deep it is anywhere, and the bowl of broken earth
// that is seen. The map's own floor leaves out what lies inside (surface.js reads CRATERS). A crater is a dip one walks
// down into and up out of again: it opens nothing, shuts nothing and drops nobody out of the place.
import * as THREE from 'three';

const T = 1.5;                                        // metres a tile (mapmesh.js)
export const PIT = { max: 20, least: 0.55, most: 4.4, steep: 0.42, deepest: 1.7, rim: 1.3, lip: 0.09, grid: T / 8 };

export const CRATERS = {
  craterCount: { value: 0 },
  crater: { value: Array.from({ length: PIT.max }, () => new THREE.Vector4(0, -1e4, 0, 0)) },      // x, floor, z, r
};
export const CRATER_PARS = `
uniform int craterCount;
uniform vec4 crater[${PIT.max}];
float craterEdge(vec3 at, int i) {
  vec2 way = at.xz - crater[i].xz;
  float a = atan(way.y, way.x);
  return length(way) / (crater[i].w * (1.0 + 0.05 * sin(a * 5.0 + crater[i].x) + 0.035 * sin(a * 11.0 + crater[i].z)));
}
`;
export const CRATER_CUT = `
#ifdef BS_WORLD_FX
if (craterCount > 0) {
  vec3 dugAt = cameraPosition + vBsView * mat3(viewMatrix);
  // (the ground alone: a wall or a thing standing at its edge keeps its foot)
  vec3 dugUp = normalize(cross(dFdx(vBsView), dFdy(vBsView))) * mat3(viewMatrix);
  for (int i = 0; i < ${PIT.max}; i++) {
    if (i >= craterCount) break;
    if (abs(dugUp.y) > 0.5 && abs(dugAt.y - crater[i].y) < 0.14 && craterEdge(dugAt, i) < 1.0) discard;
  }
}
#endif
`;
export function setCraters(list) {
  CRATERS.craterCount.value = Math.min(list.length, PIT.max);
  list.slice(0, PIT.max).forEach((c, i) => CRATERS.crater.value[i].set(c.x, c.floor, c.z, c.r));
}

// what stands in it (`keep`, cells) stays at the height it had, and the ground slopes up to it: 0 there, 1 clear of it
function clearOf(c, x, z) {
  if (!c.keep?.length) return 1;
  let near = Infinity;
  for (const [kx, ky] of c.keep) near = Math.min(near, Math.hypot(Math.max(kx * T - x, 0, x - (kx + 1) * T), Math.max(ky * T - z, 0, z - (ky + 1) * T)));
  const k = Math.min(1, near / (0.5 + 0.9 * c.depth));
  return k * k * (3 - 2 * k);
}
// how far below (or, on its rim, above) the floor a place is, for one crater
export const dipOf = (c, x, z) => { const v = bowl(c, x, z); return v && c.keep?.length ? v * clearOf(c, x, z) : v; };
function bowl(c, x, z) {
  const d = Math.hypot(x - c.x, z - c.z) / c.r;
  if (d >= PIT.rim) return 0;
  const lip = PIT.lip * Math.min(1, c.r);
  if (d >= 1) return lip * (PIT.rim - d) / (PIT.rim - 1);
  const s = 1 - d * d;
  return lip * (1 - s) - c.depth * s * s * (3 - 2 * s);
}
// ... for all of them: the deepest there, else the highest rim
export function dip(list, x, z) {
  let low = 0, high = 0;
  for (const c of list) { const v = dipOf(c, x, z); low = Math.min(low, v); high = Math.max(high, v); }
  return low < 0 ? low : high;
}

// the biggest crater, up to r, that may be blown round a spot (m). env: floor(x, z) the height there (m) or null where
// nothing may be dug - a wall, water, a drop, stairs, a thing standing there, a place the story uses. null: none
// env.beside(cx, cy, floor): what a cell that is not dug is to one beside it - 'keep' (a thing on the same floor: left as it
// stands), 'none' (another height, a wall: no part of it) or null (water, stairs: no crater may reach it)
export function planCrater(x, z, r, env) {
  const floor = env.floor(x, z);
  if (floor === null) return null;
  // the cells within R of it that are not dug, or null where one may not be reached
  const about = R => {
    const keep = [], c0 = cellOf(x - R), c1 = cellOf(x + R), r0 = cellOf(z - R), r1 = cellOf(z + R);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (Math.hypot(Math.max(cx * T - x, 0, x - (cx + 1) * T), Math.max(cy * T - z, 0, z - (cy + 1) * T)) >= R) continue;
      const h = env.floor((cx + 0.5) * T, (cy + 0.5) * T);
      if (h !== null && Math.abs(h - floor) <= 0.02) continue;
      const as = env.beside(cx, cy, floor);
      if (!as) return null;
      keep.push([cx, cy, as === 'none']);
    }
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
    const c = { x, z, r: R, floor, depth: Math.min(PIT.deepest, R * PIT.steep), keep };
    // (one that would hardly show for all that stands in it is no crater)
    return -dipOf(c, x, z) > 0.12 ? c : null;
  }
  if (env.beside) return null;
  for (let R = Math.min(r, PIT.most); R >= PIT.least; R -= 0.15) if (level(R * PIT.rim)) return { x, z, r: R, floor, depth: Math.min(PIT.deepest, R * PIT.steep) };
  return null;
}
// a blast on a place already dug: that crater grows; elsewhere a new one, the oldest filled in over the most there can be
export function dig(list, plan, env) {
  const old = list.find(c => Math.hypot(c.x - plan.x, c.z - plan.z) < c.r * 0.8 && Math.abs(c.floor - plan.floor) < 0.02);
  if (!old) {
    const next = [...list, plan];
    return next.slice(-PIT.max);
  }
  const wide = planCrater(old.x, old.z, Math.max(plan.r, old.r) * 1.12 + 0.05, env);
  const r = Math.max(old.r, wide?.r || 0);
  return list.map(c => (c === old ? { ...c, r, keep: wide && wide.r >= old.r ? wide.keep : c.keep, depth: Math.max(c.depth, Math.min(PIT.deepest, c.depth + plan.depth * 0.4, r * 0.62)) } : c));
}

// one sheet of broken earth under them all. colours(x, z): the ground's own there, [r, g, b] 0-255
export function craterGeometry(list, colours) {
  const s = PIT.grid, none = new Set(list.flatMap(k => (k.keep || []).filter(c => c[2]).map(c => `${c[0]},${c[1]}`))), seen = new Set(), pos = [], col = [], c = new THREE.Color();
  const rough = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  // (at the foot of a wall: no gap to look through)
  const foot = (x, z) => none.size > 0 && [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => none.has(`${Math.floor((x + a * 0.01) / T)},${Math.floor((z + b * 0.01) / T)}`));
  const at = (i, j) => {
    const x = i * s, z = j * s;
    let near = null, best = Infinity;
    for (const k of list) { const d = Math.hypot(x - k.x, z - k.z) / k.r; if (d < best) { best = d; near = k; } }
    const v = dip(list, x, z);
    return { x, z, d: best, v, y: near.floor + (best >= PIT.rim ? -0.05 : Math.abs(v) < 1e-4 ? (foot(x, z) ? 0 : -0.02) : v + (rough(i, j) - 0.5) * 0.07 * Math.min(1, Math.abs(v) * 6)) };
  };
  for (const k of list) {
    const R = k.r * PIT.rim + s;
    for (let i = Math.floor((k.x - R) / s); i * s < k.x + R; i++) for (let j = Math.floor((k.z - R) / s); j * s < k.z + R; j++) {
      const key = `${i},${j}`;
      if (seen.has(key) || Math.hypot((i + 0.5) * s - k.x, (j + 0.5) * s - k.z) > R) continue;
      seen.add(key);
      // (a wall, or ground at another height: no earth in the air there)
      if (none.size && none.has(`${Math.floor((i + 0.5) * s / T)},${Math.floor((j + 0.5) * s / T)}`)) continue;
      const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      for (const [t, tri] of [[0, [a, d, b]], [1, [b, d, e]]]) {
        const rgb = colours(a.x, a.z), out = Math.min(1, Math.max(0, tri.reduce((n, p) => n + p.d, 0) / 3));
        // (the ground's own colour at the rim, dark earth further in)
        c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace).lerp(EARTH, 0.72 - 0.35 * out ** 3).multiplyScalar(0.6 + 0.35 * out + 0.22 * rough(i * 2 + t, j));
        for (const p of tri) { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
const EARTH = new THREE.Color(0x4a3524);
export const cellOf = v => Math.round(v / T - 0.5);

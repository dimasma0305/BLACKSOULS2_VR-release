// A hole broken through a wall (combat/breach.js): which walls may give, and how the hole looks. The map's own mesh is not
// built again - its surfaces leave out what lies inside the hole (surface.js reads BREACH), and a lining of broken stone is
// set in its place.
//
// The rule that keeps the story whole: a wall opens only onto a place one could walk to anyway, this moment, without it -
// a shortcut, never a way past a gate, a guard or a scene.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const T = 1.5;                                       // metres a tile (mapmesh.js)
export const HOLE = { max: 12, half: 0.68, high: 2.3, lip: 0.12, thickNS: 6, thickEW: 3, step: 0.5 };
export const DIRS = { 2: [0, 1], 4: [-1, 0], 6: [1, 0], 8: [0, -1] };

// every hole there is, for the shader: a = its line along the floor (x0, z0, x1, z1), b = floor height, how high it goes,
// half its width, a number of its own for the ragged edge
export const BREACH = {
  breachCount: { value: 0 },
  breachA: { value: Array.from({ length: HOLE.max }, () => new THREE.Vector4()) },
  breachB: { value: Array.from({ length: HOLE.max }, () => new THREE.Vector4()) },
};
export const BREACH_PARS = `
uniform int breachCount;
uniform vec4 breachA[${HOLE.max}], breachB[${HOLE.max}];
`;
export const BREACH_CUT = `
#ifdef BS_WORLD_FX
if (breachCount > 0) {
  vec3 cutAt = cameraPosition + vBsView * mat3(viewMatrix);
  for (int i = 0; i < ${HOLE.max}; i++) {
    if (i >= breachCount) break;
    vec2 way = breachA[i].zw - breachA[i].xy, off = cutAt.xz - breachA[i].xy;
    float len = length(way), along = dot(off, way) / len, side = (off.x * way.y - off.y * way.x) / len, up = cutAt.y - breachB[i].x;
    if (along < -${HOLE.lip} || along > len + ${HOLE.lip} || up < -0.02) continue;
    // (broken along lumps of stone, not cut)
    vec2 lump = floor(vec2(side * 6.0 + along * 2.0, up * 6.0)) + breachB[i].w;
    float rough = (fract(sin(dot(lump, vec2(12.99, 78.23))) * 43758.5) - 0.5) * 0.16;
    float u = abs(side) / (breachB[i].z + rough), v = up / (breachB[i].y + rough);
    if (u * u * u * u + (breachB[i].y > 50.0 ? 0.0 : v * v * v * v) < 1.0) discard;
  }
}
#endif
`;
export function setHoles(holes) {
  BREACH.breachCount.value = Math.min(holes.length, HOLE.max);
  holes.slice(0, HOLE.max).forEach((h, i) => { BREACH.breachA.value[i].set(...h.line); BREACH.breachB.value[i].set(h.floor, h.open ? 99 : h.high, HOLE.half, h.seed); });
}

// Can the wall one stands before be broken through? near: the cell this side; d: which way (2 4 6 8). env:
//   open(x, y)    a cell of floor one can stand on      wall(x, y)   a full wall there (not a thing, water or a drop)
//   busy(x, y)    something of the story's stands there  level(x, y)  the floor's height (tiles)
//   joined(a, b)  one can walk from a to b as things are now
// -> { cells: [[x, y]...], far: [x, y] } or { why }
export function planBreach([x, y], d, env) {
  const [dx, dy] = DIRS[d], most = dx ? HOLE.thickEW : HOLE.thickNS, cells = [];
  if (!env.open(x, y)) return { why: 'near' };
  let cx = x + dx, cy = y + dy;
  while (env.wall(cx, cy)) {
    if (env.busy(cx, cy)) return { why: 'busy' };
    cells.push([cx, cy]);
    if (cells.length > most) return { why: 'thick' };
    cx += dx; cy += dy;
  }
  if (!cells.length) return { why: 'none' };
  if (!env.open(cx, cy)) return { why: 'nowhere' };
  if (env.busy(cx, cy) || env.busy(x, y)) return { why: 'busy' };
  if (Math.abs(env.level(cx, cy) - env.level(x, y)) > HOLE.step) return { why: 'level' };
  if (!env.joined([x, y], [cx, cy])) return { why: 'beyond' };
  return { cells, far: [cx, cy] };
}
// how much it takes: a blow, a spell or an explosion each wears it by its power (2 - 4)
export const wallToughness = n => 4 + 1.5 * (n - 1);

// a walk over the cells one can go between: from a, can b be come to
export function canWalk(a, b, step, limit = 40000) {
  const key = (x, y) => `${x},${y}`, seen = new Set([key(...a)]), queue = [a], to = key(...b);
  for (let i = 0; i < queue.length && i < limit; i++) {
    const [x, y] = queue[i];
    for (const d of [2, 4, 6, 8]) {
      const next = step(x, y, +d);
      if (!next) continue;
      const k = key(...next);
      if (seen.has(k)) continue;
      if (k === to) return true;
      seen.add(k); queue.push(next);
    }
  }
  return false;
}

// the inside of the hole: broken stone up its sides and over it, rubble along the floor. palette: [r, g, b] 0-255 out of
// the wall's own drawing; line as in BREACH (world metres), rising from floor to end
export function tunnelGeometry({ line: [x0, z0, x1, z1], floor, end = floor, high, open = false, seed = 1 }, palette) {
  let n = Math.floor(seed * 7919) || 1;
  const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const len = Math.hypot(x1 - x0, z1 - z0), fx = (x1 - x0) / len, fz = (z1 - z0) / len;
  const pos = [], col = [], c = new THREE.Color();
  const shade = k => { const p = palette[Math.floor(rand() * palette.length)] || [110, 100, 92]; c.setRGB(p[0] / 255, p[1] / 255, p[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k); return [c.r, c.g, c.b]; };
  // (u: to the side, v: up, a: along)
  const at = (u, v, a) => [x0 + fx * a + fz * u, floor + (end - floor) * Math.min(1, Math.max(0, a / len)) + v, z0 + fz * a - fx * u];
  const rings = Math.max(2, Math.round(len / 0.4)), R = HOLE.half + 0.1, H = high + 0.1, arch = 14, ring = [];
  for (let i = 0; i <= rings; i++) {
    const row = [];
    for (let j = 0; j <= arch; j++) {
      const t = Math.PI * j / arch, cs = Math.cos(t), sn = Math.sin(t), grow = 1 + 0.09 * rand();
      const u = Math.sign(cs) * Math.sqrt(Math.abs(cs)) * R * grow, v = open ? H * Math.min(1, 1.6 * sn) : Math.sqrt(sn) * H * grow;
      row.push(at(u, v, len * i / rings));
    }
    ring.push(row);
  }
  const face = (a, b, d, e, k) => { for (const p of [a, b, d, b, e, d]) pos.push(...p); const s = shade(k), s2 = shade(k); for (let i = 0; i < 3; i++) col.push(...s); for (let i = 0; i < 3; i++) col.push(...s2); };
  for (let i = 0; i < rings; i++) {
    const deep = 1 - 0.45 * Math.sin(Math.PI * (i + 0.5) / rings);        // (darker toward its middle)
    for (let j = 0; j < arch; j++) if (!open || j < 4 || j >= arch - 4) face(ring[i][j], ring[i][j + 1], ring[i + 1][j], ring[i + 1][j + 1], (0.5 + 0.25 * rand()) * deep);
    const a0 = len * i / rings, a1 = len * (i + 1) / rings;
    face(at(-T / 2, 0.015, a0), at(T / 2, 0.015, a0), at(-T / 2, 0.015, a1), at(T / 2, 0.015, a1), 0.62 * deep);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const parts = [g], q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (let i = 0; i < 26; i++) {                                           // rubble: thick at either mouth, none in the middle of the way
    const s = 0.06 + 0.16 * rand() ** 2, side = (rand() < 0.5 ? -1 : 1) * (0.42 + 0.3 * rand()), a = rand() < 0.5 ? -0.35 + 0.8 * rand() : len + 0.35 - 0.8 * rand();
    const box = new THREE.BoxGeometry(s, s * 0.8, s * 1.1).toNonIndexed();
    box.deleteAttribute('uv');
    q.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3));
    box.applyMatrix4(m.compose(new THREE.Vector3(...at(side, s * 0.35, a)), q, new THREE.Vector3(1, 1, 1)));
    const k = shade(0.8), cols = [];
    for (let v = 0; v < box.attributes.position.count; v++) cols.push(...k);
    box.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    parts.push(box);
  }
  const all = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  all.computeBoundingSphere();
  return all;
}

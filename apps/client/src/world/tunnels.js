// A hole broken through a wall (combat/breach.js): which walls may give, and how the hole looks. The map's own mesh is not
// built again - its surfaces leave out what lies inside the hole (surface.js reads BREACH), and a lining of broken stone is
// set in its place.
//
// The rule that keeps the story whole: a wall opens only onto a place one could walk to anyway, this moment, without it -
// a shortcut, never a way past a gate, a guard or a scene.
import * as THREE from 'three';
import { smooth } from './normals.js';

const T = 1.5;                                       // metres a tile (mapmesh.js)
export const HOLE = { max: 20, half: 0.68, high: 2.3, lip: 0.12, open: 4.9, flare: 0.5, course: 0.3, thickNS: 6, thickEW: 3, step: 0.5 };
export const DIRS = { 2: [0, 1], 4: [-1, 0], 6: [1, 0], 8: [0, -1] };

// every hole there is, for the shader: a = its line along the floor (x0, z0, x1, z1), b = floor height, how high it goes,
// half its width, a number of its own for the ragged edge; c = what is to either side (+: the way (z, -x) of its line) and how
// much wider it is at the top
export const BREACH = {
  breachCount: { value: 0 },
  breachA: { value: Array.from({ length: HOLE.max }, () => new THREE.Vector4()) },
  breachB: { value: Array.from({ length: HOLE.max }, () => new THREE.Vector4()) },
  breachC: { value: Array.from({ length: HOLE.max }, () => new THREE.Vector4()) },
};
export const BREACH_PARS = `
uniform int breachCount;
uniform vec4 breachA[${HOLE.max}], breachB[${HOLE.max}], breachC[${HOLE.max}];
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
    float s = side < 0.0 ? -1.0 : 1.0, kind = side < 0.0 ? breachC[i].x : breachC[i].y, seed = breachB[i].w, high = breachB[i].y;
    if (breachC[i].z < 0.5 && up > high) continue;
    // (broken stone by stone, not cut: always within wideAt, where the lining begins)
    vec2 lump = floor(vec2(along * 2.4 + floor(up / 0.3) * 0.5, up / 0.3)) + seed;
    float rough = fract(sin(dot(lump, vec2(12.99, 78.23))) * 43758.5) * 0.14, wide = 0.8;
    if (kind > -0.5) {
      float k = clamp(up / high, 0.0, 1.0);
      wide = breachB[i].z;
      if (kind > 0.5) wide += breachC[i].w * k * k + 0.10 * sin(up * 2.7 + seed + s * 1.9) + 0.06 * sin(up * 6.3 + along * 2.1 + seed * 2.1) + 0.05 * sin(along * 4.7 + seed * 3.3 + s);
      wide -= rough;
    }
    if (breachC[i].z < 0.5) { float c = clamp((up - high + 0.9) / 0.9, 0.0, 1.0); wide *= 1.0 - 0.8 * c * sqrt(c); }
    if (abs(side) < wide) discard;
  }
}
#endif
`;
export function setHoles(holes) {
  BREACH.breachCount.value = Math.min(holes.length, HOLE.max);
  holes.slice(0, HOLE.max).forEach((h, i) => {
    BREACH.breachA.value[i].set(...h.line); BREACH.breachB.value[i].set(h.floor, h.high, HOLE.half, h.seed);
    BREACH.breachC.value[i].set(KINDS[h.sides?.[0]] ?? 1, KINDS[h.sides?.[1]] ?? 1, h.open ? 1 : 0, h.open ? HOLE.flare : 0.12);
  });
}
// what is beside a hole: 'rock' - more of the wall, torn; 'thin' - some of it only; 'air' - none, or another hole
const KINDS = { rock: 1, thin: 0, air: -1 };
// how far a hole goes to one side (s: -1, 1) at a height and a way along it. BREACH_CUT has the same, but for its lumps
export function wideAt({ high, open = false, seed = 1, sides = ['rock', 'rock'] }, s, up, along) {
  const kind = KINDS[sides[s < 0 ? 0 : 1]], k = Math.min(1, Math.max(0, up / high));
  let w = kind < 0 ? 0.8 : HOLE.half;
  if (kind > 0) w += (open ? HOLE.flare : 0.12) * k * k + 0.10 * Math.sin(up * 2.7 + seed + s * 1.9) + 0.06 * Math.sin(up * 6.3 + along * 2.1 + seed * 2.1) + 0.05 * Math.sin(along * 4.7 + seed * 3.3 + s);
  if (!open) { const c = Math.min(1, Math.max(0, (up - high + 0.9) / 0.9)); w *= 1 - 0.8 * c * Math.sqrt(c); }
  return w;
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
    if (cells.length > most) return { why: 'thick', shut: blind(cells) };
    cx += dx; cy += dy;
  }
  if (!cells.length) return { why: 'none' };
  if (!env.open(cx, cy)) return { why: 'nowhere', shut: blind(cells) };
  if (env.busy(cx, cy) || env.busy(x, y)) return { why: 'busy' };
  if (Math.abs(env.level(cx, cy) - env.level(x, y)) > HOLE.step) return { why: 'level', shut: caved(cells, [cx, cy]) };
  // (nobody may go there yet: it can be broken, but what falls chokes it - seen through, never walked through)
  if (!env.joined([x, y], [cx, cy])) return { why: 'beyond', shut: caved(cells, [cx, cy]) };
  return { cells, far: [cx, cy] };
}
// (too thick, or nothing behind it: a piece the depth of a tile falls out of its front, and there is wall behind)
const blind = cells => ({ cells: cells.slice(0, 1), far: cells[0], blind: true });
// (a long one would be a tunnel, and not a wall that fell)
const caved = (cells, far) => (cells.length > 2 ? blind(cells) : { cells, far });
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

// the inside of the hole: the stones of the wall where it broke, some sticking out and some torn deep, and rubble along the foot
// of both sides. palette: [r, g, b] 0-255 out of the wall's own drawing; line as in BREACH (world metres), rising from floor to
// end; tops: how high the wall is over the floor at each tile along it
export function tunnelGeometry(hole, palette) {
  const { line: [x0, z0, x1, z1], floor, end = floor, high, open = false, seed = 1, sides = ['rock', 'rock'], tops = null } = hole;
  let n = Math.floor(seed * 7919) || 1;
  const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const len = Math.hypot(x1 - x0, z1 - z0), fx = (x1 - x0) / len, fz = (z1 - z0) / len;
  const pos = [], col = [], uv = [], c = new THREE.Color(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
  const shade = k => { const p = palette[Math.floor(rand() * palette.length)] || [110, 100, 92]; c.setRGB(p[0] / 255, p[1] / 255, p[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k); return [c.r, c.g, c.b]; };
  // (u: to the side, v: up, a: along)
  const at = (u, v, a) => [x0 + fx * a + fz * u, floor + (end - floor) * Math.min(1, Math.max(0, a / len)) + v, z0 + fz * a - fx * u];
  // a face of four corners, seen from the side it turns to (out: a point the other side of it)
  const face = (q, tone, out) => {
    a3.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); b3.set(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]); a3.cross(b3);
    const turned = a3.x * (q[0][0] - out[0]) + a3.y * (q[0][1] - out[1]) + a3.z * (q[0][2] - out[2]) < 0, flat = Math.abs(a3.y) > Math.max(Math.abs(a3.x), Math.abs(a3.z));
    for (const i of turned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const p = q[i];
      pos.push(...p); col.push(...tone); uv.push((flat ? p[0] : p[0] * 0.8 + p[2] * 0.8) / 1.6, (flat ? p[2] : p[1]) / 1.6);
    }
  };
  // a rough stone between two corners (u, v, a); its faces each a little lighter or darker
  const stone = ([u0, v0, a0], [u1, v1, a1], k, off = 0.035) => {
    const w = [], tone = shade(k), mid = at((u0 + u1) / 2, (v0 + v1) / 2, (a0 + a1) / 2);
    for (const a of [a0, a1]) for (const v of [v0, v1]) for (const u of [u0, u1]) {
      const inner = Math.abs(u) === Math.min(Math.abs(u0), Math.abs(u1));
      w.push(at(u + (inner ? (rand() - 0.5) * 3 * off : 0), v + (rand() - 0.5) * off, Math.min(len - 0.01, Math.max(0.01, a + (a > 0.02 && a < len - 0.02 ? (rand() - 0.5) * off : 0)))));
    }
    for (const q of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { const l = 0.86 + 0.26 * rand(); face(q.map(i => w[i]), tone.map(t => t * l), mid); }
  };
  const topAt = a => (open && tops ? tops[Math.min(tops.length - 1, Math.max(0, Math.floor(a / T)))] : open ? high : high + 0.3);
  const deep = a => 1 - (open ? 0.12 : 0.35) * Math.sin(Math.PI * a / len);
  for (const s of [-1, 1]) {
    if (sides[s < 0 ? 0 : 1] === 'air') continue;
    const back = sides[s < 0 ? 0 : 1] === 'thin' ? 0.05 : 0.55;
    let row = 0;
    for (let v = 0; v < Math.max(...(tops || [high])) + 0.3; v += HOLE.course, row++) {
      let a = 0, long = (row & 1 ? 0.28 : 0.5) * (0.8 + 0.4 * rand());
      while (a < len - 0.01) {
        const to = len - a - long < 0.16 ? len : a + long, mid = (a + to) / 2, top = topAt(mid) - 0.015;
        if (v < top - 0.02) {
          const w = wideAt(hole, s, v + HOLE.course / 2, mid), jut = back > 0.1 ? (rand() < 0.3 ? 0.08 + 0.16 * rand() : 0.05 * rand()) : 0;
          // (over the way through, out of anyone's face)
          stone([s * Math.max(v < 2 ? 0.52 : 0.1, w - jut), v, a], [s * (w + back), Math.min(top, v + HOLE.course), to], (0.72 + 0.4 * rand()) * deep(mid));
        }
        a = to; long = 0.34 + 0.3 * rand();
      }
    }
  }
  // the wall going on behind, torn, where it does not go through
  if (hole.blind) face([at(-1.3, 0, len - 0.004), at(1.3, 0, len - 0.004), at(1.3, topAt(len) - 0.03, len - 0.004), at(-1.3, topAt(len) - 0.03, len - 0.004)], shade(0.3), at(0, 1, len + 1));
  if (hole.blind) for (let v = 0, row = 0; v < topAt(len) - 0.02; v += HOLE.course, row++) {
    for (let u = -1.25, long = row & 1 ? 0.25 : 0.48; u < 1.25; long = 0.32 + 0.3 * rand()) {
      const to = Math.min(1.25, u + long), jut = rand() < 0.35 ? 0.14 + 0.3 * rand() : 0.1 * rand();
      stone([u, v, len - 0.04 - jut], [to, Math.min(topAt(len) - 0.015, v + HOLE.course), len - 0.005], (0.5 + 0.32 * rand()), 0.05);
      u = to;
    }
  }
  // what still hangs over it, where the wall goes on
  if (!open) for (let a = 0; a < len - 0.01;) {
    const to = len - a < 0.7 ? len : a + 0.35 + 0.25 * rand(), low = high - 0.12 - 0.16 * rand();
    for (const [u, v] of [[-0.45, 0], [0, 0.03]]) stone([u, low + v + 0.05 * rand(), a], [u + 0.45, high + 0.3, to], (0.55 + 0.25 * rand()) * deep((a + to) / 2));
    a = to;
  }
  // trodden dust, and rubble heaped against the sides
  const steps = Math.max(2, Math.round(len / 0.5)), under = at(0, -1, len / 2);
  for (let i = 0; i < steps; i++) {
    const a = len * i / steps, b = len * (i + 1) / steps, l = sides[0] === 'air' ? T / 2 : 1, r = sides[1] === 'air' ? T / 2 : 1;
    face([at(-l, 0.015, a), at(r, 0.015, a), at(r, 0.015, b), at(-l, 0.015, b)], shade(0.62), under);
  }
  // (one that stays shut: blocks heaped right across it)
  if (hole.choked) for (let i = 0; i < (hole.blind ? 22 : 46) * len; i++) {
    const a = len * rand(), size = 0.2 + 0.34 * rand(), u = (rand() - 0.5) * 1.7, heap = hole.blind ? 0.25 + 0.75 * a / len : 1.35 * (1 - 0.55 * Math.abs(a / len - 0.5) * 2) * (0.75 + 0.25 * Math.abs(u)), v = heap * rand() ** 0.7;
    stone([u - size / 2, v - size * 0.4, Math.max(0, a - size / 2)], [u + size / 2, v + size * 0.4, Math.min(len, a + size / 2)], 0.7 + 0.4 * rand(), size * 0.35);
  }
  for (let i = 0; i < 26 + 14 * len; i++) {
    const s = rand() < 0.5 ? -1 : 1, near = rand() ** 1.6, size = 0.07 + 0.2 * rand() ** 2, a = 0.05 + (len - 0.1 - size) * rand();
    if (sides[s < 0 ? 0 : 1] === 'air') continue;
    const u = s * (0.7 - 0.36 * near), v = 0.24 * (1 - near) * rand();
    stone([u - s * size / 2, v - 0.05, a], [u + s * size / 2, v + size * 0.8, a + size], 0.75 + 0.35 * rand(), size * 0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  smooth(g); g.computeBoundingSphere();
  return g;
}

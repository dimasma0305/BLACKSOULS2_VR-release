// Pieces blown out of a wall (combat/breach.js): a ragged hollow in the face of any wall a strong blow or spell meets,
// deeper with every one that follows. It is only seen: the wall stands as before, nobody walks or looks through it. (A
// wall that may open is opened by tunnels.js.) As with the holes, the map's own mesh stays as built - its faces leave out
// what lies inside a hollow (surface.js reads BITES) and a bowl of broken stone is set behind.
import * as THREE from 'three';
import { smooth } from './normals.js';

// (a gash of a blade is one too: thin across, turned the way of the stroke)
export const BITE = { max: 24, least: 0.3, most: 1.3, long: 2.2, deep: 0.7, floor: 0.04 };

// for the shader: A = its middle on the face (x, y, z) and how wide (r); B = which way the face looks (x, z), the floor
// before it, a number of its own for the ragged edge
export const BITES = {
  biteCount: { value: 0 },
  biteA: { value: Array.from({ length: BITE.max }, () => new THREE.Vector4()) },
  biteB: { value: Array.from({ length: BITE.max }, () => new THREE.Vector4()) },
  // the way it is turned (cos, sin) and how wide it is across, of its r
  biteC: { value: Array.from({ length: BITE.max }, () => new THREE.Vector3(1, 0, 1)) },
};
export const BITE_PARS = `
uniform int biteCount;
uniform vec4 biteA[${BITE.max}], biteB[${BITE.max}];
uniform vec3 biteC[${BITE.max}];
`;
export const BITE_CUT = `
#ifdef BS_WORLD_FX
if (biteCount > 0) {
  vec3 bitAt = cameraPosition + vBsView * mat3(viewMatrix);
  for (int i = 0; i < ${BITE.max}; i++) {
    if (i >= biteCount) break;
    vec3 off = bitAt - biteA[i].xyz;
    if (abs(dot(off.xz, biteB[i].xy)) > 0.07 || bitAt.y < biteB[i].z + ${BITE.floor.toFixed(2)}) continue;
    float side = off.x * biteB[i].y - off.z * biteB[i].x;
    vec2 lump = floor(vec2(side, off.y) * 7.0) + biteB[i].w;
    float rough = (fract(sin(dot(lump, vec2(12.99, 78.23))) * 43758.5) - 0.5) * 0.24;
    vec3 lie = biteC[i];
    vec2 to = vec2(side * lie.x + off.y * lie.y, (off.y * lie.x - side * lie.y) / lie.z);
    float turn = atan(to.y, to.x), own = biteB[i].w;
    float lobe = 0.86 + 0.09 * sin(turn * 2.0 + own) + 0.07 * sin(turn * 3.0 + own * 2.3) + 0.05 * sin(turn * 7.0 + own * 4.1);
    if (length(to) < biteA[i].w * (0.94 + rough) * lobe) discard;
  }
}
#endif
`;
export function setBites(list) {
  BITES.biteCount.value = Math.min(list.length, BITE.max);
  list.slice(0, BITE.max).forEach((b, i) => { BITES.biteA.value[i].set(b.x, b.y, b.z, b.r); BITES.biteB.value[i].set(b.nx, b.nz, b.floor, b.seed); BITES.biteC.value[i].set(Math.cos(b.turn || 0), Math.sin(b.turn || 0), b.thin || 1); });
}

// where a hollow of about r may be on a face: it keeps to the stretch of even wall it is in, so its bowl never shows round
// a corner. at: the point struck; face: { nx, nz (the way it looks), lo, hi (the stretch along it, from its own middle
// line), floor, top }. null: no room
// (line: { turn, thin } of a gash)
export function planBite(at, r, { x, z, nx, nz, lo, hi, floor, top }, line = null) {
  if (line) {
    const c = Math.abs(Math.cos(line.turn)), s = Math.abs(Math.sin(line.turn)), across = c + line.thin * s, high = s + line.thin * c, long = Math.min(r, BITE.long, ((hi - lo) / 2 - 0.05) / across, (top - floor) * 0.5 / high);
    if (!(long >= BITE.least * 1.5)) return null;
    const side = Math.min(hi - long * across, Math.max(lo + long * across, (at.x - x) * nz - (at.z - z) * nx)), y = Math.min(top - long * high, Math.max(floor + long * high, at.y));
    return { x: x + side * nz, y, z: z - side * nx, r: long, nx, nz, floor, top, turn: line.turn, thin: line.thin };
  }
  const most = Math.min(r, BITE.most, (hi - lo) / 2 - 0.05, (top - floor) * 0.6);
  if (!(most >= BITE.least)) return null;
  const side = Math.min(hi - most, Math.max(lo + most, (at.x - x) * nz - (at.z - z) * nx));
  const y = Math.min(top - most * 0.5, Math.max(floor + most * 0.6, at.y));
  return { x: x + side * nz, y, z: z - side * nx, r: most, nx, nz, floor, top };
}
// a blow on a hollow there already widens it; elsewhere a new one, the oldest whole again over the most there can be
export function bite(list, plan, face) {
  // (two gashes that cross stay two)
  const like = b => (b.thin || 1) === (plan.thin || 1) && Math.abs(Math.sin((b.turn || 0) - (plan.turn || 0))) < 0.3;
  const old = list.find(b => b.nx === plan.nx && b.nz === plan.nz && like(b) && Math.hypot(b.x - plan.x, b.y - plan.y, b.z - plan.z) < (plan.thin ? 0.3 : b.r * 0.9 + 0.1));
  if (!old) return [...list, { ...plan, seed: 1 + Math.floor(Math.abs(plan.x * 13.7 + plan.y * 5.3 + plan.z * 29.1)) % 89 }].slice(-BITE.max);
  const wide = planBite(old, Math.max(plan.r, old.r) * 1.22, face, plan.thin ? plan : null);
  return list.map(b => (b === old ? { ...b, ...(wide && wide.r > b.r ? wide : {}) } : b));
}
// how far out it goes each way, of its r (BITE_CUT has the same): no two the same shape, and none round
export const lobe = (turn, seed) => 0.86 + 0.09 * Math.sin(turn * 2 + seed) + 0.07 * Math.sin(turn * 3 + seed * 2.3) + 0.05 * Math.sin(turn * 7 + seed * 4.1);
export const depthOf = b => Math.min(BITE.deep * 1.1, b.r * BITE.deep) * (b.thin ? 0.55 : 1);

// the bowl of broken stone behind the face. palette: [r, g, b] 0-255 out of the wall's own drawing
export function biteGeometry(b, palette) {
  let n = Math.floor(b.seed * 7919) || 1;
  const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const cells = 10, deep = depthOf(b), thin = b.thin || 1, ca = Math.cos(b.turn || 0), sa = Math.sin(b.turn || 0), pos = [], col = [], uv = [], c = new THREE.Color(), rows = [];
  // a square net drawn out to the shape of the hole, its knots pushed about: broken faces of every size, none round a middle
  for (let i = 0; i <= cells; i++) {
    const row = [];
    for (let j = 0; j <= cells; j++) {
      const rim = !i || !j || i === cells || j === cells, p = i / cells * 2 - 1 + (rim ? 0 : (rand() - 0.5) * 0.15), q = j / cells * 2 - 1 + (rim ? 0 : (rand() - 0.5) * 0.15);
      const u = p * Math.sqrt(1 - q * q / 2), v = q * Math.sqrt(1 - p * p / 2), k = Math.hypot(u, v) * 1.16, R = b.r * lobe(Math.atan2(v, u), b.seed) * 1.16;
      const into = rim ? 0.03 : 0.03 + deep * Math.min(1, 1.25 * Math.max(0, 1 - k * k) ** 0.6) * (0.55 + 0.6 * rand());
      const a = (u * ca - v * thin * sa) * R, y = Math.min(b.top - 0.01, Math.max(b.floor + 0.01, b.y + (u * sa + v * thin * ca) * R));
      row.push([b.x + a * b.nz - b.nx * into, y, b.z - a * b.nx - b.nz * into, into / deep]);
    }
    rows.push(row);
  }
  const tri = (p, q, s, shade) => {
    const t = palette[Math.floor(rand() * palette.length)] || [110, 100, 92];
    c.setRGB(t[0] / 255, t[1] / 255, t[2] / 255, THREE.SRGBColorSpace).multiplyScalar(shade * (0.86 + 0.28 * rand()));
    for (const v of [p, q, s]) { pos.push(v[0], v[1], v[2]); col.push(c.r, c.g, c.b); uv.push((v[0] * b.nz - v[2] * b.nx) / 1.6, v[1] / 1.6); }
  };
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    const [p, q, s, t] = [rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]], shade = 1.05 - 0.7 * Math.min(1, (p[3] + q[3] + s[3] + t[3]) / 4);
    if (rand() < 0.5) { tri(p, s, t, shade); tri(p, t, q, shade); } else { tri(p, s, q, shade); tri(q, s, t, shade); }
  }
  // (stones that still hang in it)
  for (let i = 0; i < (b.thin ? 0 : 9); i++) {
    const a = rand() * 6.2832, k = 0.35 + 0.6 * rand(), into = 0.02 + deep * (1 - k * k) * 0.7, s = b.r * (0.1 + 0.13 * rand());
    const R = b.r * k * lobe(a, b.seed) * 0.9, y = b.y + Math.sin(a) * R, u = Math.cos(a) * R;
    if (y - s < b.floor || y + s > b.top) continue;
    const o = [b.x + u * b.nz - b.nx * into, y, b.z - u * b.nx - b.nz * into], e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [p * s * (0.7 + 0.5 * rand()), q * s * (0.6 + 0.4 * rand())]);
    const front = e.map(([p, q]) => [o[0] + p * b.nz, o[1] + q, o[2] - p * b.nx]), back = front.map(v => [v[0] - b.nx * s * 1.6, v[1], v[2] - b.nz * s * 1.6]), lit = 0.35 + 0.6 * k;
    tri(front[0], front[1], front[2], lit); tri(front[0], front[2], front[3], lit);
    for (let j = 0; j < 4; j++) { const m = (j + 1) % 4, l = lit * [0.5, 0.75, 1.15, 0.75][j]; tri(front[j], back[j], back[m], l); tri(front[j], back[m], front[m], l); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  smooth(g); g.computeBoundingSphere();
  return g;
}

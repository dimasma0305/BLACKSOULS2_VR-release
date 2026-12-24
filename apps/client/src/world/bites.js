// Pieces blown out of a wall (combat/breach.js): a ragged hollow in the face of any wall a strong blow or spell meets,
// deeper with every one that follows. It is only seen: the wall stands as before, nobody walks or looks through it. (A
// wall that may open is opened by tunnels.js.) As with the holes, the map's own mesh stays as built - its faces leave out
// what lies inside a hollow (surface.js reads BITES) and a bowl of broken stone is set behind.
import * as THREE from 'three';

export const BITE = { max: 24, least: 0.3, most: 1.3, deep: 0.7, floor: 0.04 };

// for the shader: A = its middle on the face (x, y, z) and how wide (r); B = which way the face looks (x, z), the floor
// before it, a number of its own for the ragged edge
export const BITES = {
  biteCount: { value: 0 },
  biteA: { value: Array.from({ length: BITE.max }, () => new THREE.Vector4()) },
  biteB: { value: Array.from({ length: BITE.max }, () => new THREE.Vector4()) },
};
export const BITE_PARS = `
uniform int biteCount;
uniform vec4 biteA[${BITE.max}], biteB[${BITE.max}];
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
    if (length(vec2(side, off.y)) < biteA[i].w * (0.92 + rough)) discard;
  }
}
#endif
`;
export function setBites(list) {
  BITES.biteCount.value = Math.min(list.length, BITE.max);
  list.slice(0, BITE.max).forEach((b, i) => { BITES.biteA.value[i].set(b.x, b.y, b.z, b.r); BITES.biteB.value[i].set(b.nx, b.nz, b.floor, b.seed); });
}

// where a hollow of about r may be on a face: it keeps to the stretch of even wall it is in, so its bowl never shows round
// a corner. at: the point struck; face: { nx, nz (the way it looks), lo, hi (the stretch along it, from its own middle
// line), floor, top }. null: no room
export function planBite(at, r, { x, z, nx, nz, lo, hi, floor, top }) {
  const most = Math.min(r, BITE.most, (hi - lo) / 2 - 0.05, (top - floor) * 0.6);
  if (!(most >= BITE.least)) return null;
  const side = Math.min(hi - most, Math.max(lo + most, (at.x - x) * nz - (at.z - z) * nx));
  const y = Math.min(top - most * 0.5, Math.max(floor + most * 0.6, at.y));
  return { x: x + side * nz, y, z: z - side * nx, r: most, nx, nz, floor, top };
}
// a blow on a hollow there already widens it; elsewhere a new one, the oldest whole again over the most there can be
export function bite(list, plan, face) {
  const old = list.find(b => b.nx === plan.nx && b.nz === plan.nz && Math.hypot(b.x - plan.x, b.y - plan.y, b.z - plan.z) < b.r * 0.9 + 0.1);
  if (!old) return [...list, { ...plan, seed: 1 + Math.floor(Math.abs(plan.x * 13.7 + plan.y * 5.3 + plan.z * 29.1)) % 89 }].slice(-BITE.max);
  const wide = planBite(old, Math.max(plan.r, old.r) * 1.22, face);
  return list.map(b => (b === old ? { ...b, ...(wide && wide.r > b.r ? wide : {}) } : b));
}
export const depthOf = b => Math.min(BITE.deep * 1.1, b.r * BITE.deep);

// the bowl of broken stone behind the face. palette: [r, g, b] 0-255 out of the wall's own drawing
export function biteGeometry(b, palette) {
  let n = Math.floor(b.seed * 7919) || 1;
  const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const rings = 5, sides = 16, deep = depthOf(b), pos = [], col = [], c = new THREE.Color(), rows = [];
  for (let i = 0; i <= rings; i++) {
    const row = [], k = i / rings * 1.16;
    for (let j = 0; j < sides; j++) {
      const a = (j + (i % 2) * 0.5) / sides * 6.2832, R = b.r * k * (i && i < rings ? 0.9 + 0.2 * rand() : 1);
      const into = i === rings ? 0.03 : 0.03 + deep * Math.max(0, 1 - k * k) ** 0.75 * (0.75 + 0.5 * rand());
      const u = Math.cos(a) * R, y = Math.min(b.top - 0.01, Math.max(b.floor + 0.01, b.y + Math.sin(a) * R));
      row.push([b.x + u * b.nz - b.nx * into, y, b.z - u * b.nx - b.nz * into]);
    }
    rows.push(row);
  }
  const tri = (p, q, s, shade) => {
    const t = palette[Math.floor(rand() * palette.length)] || [110, 100, 92];
    c.setRGB(t[0] / 255, t[1] / 255, t[2] / 255, THREE.SRGBColorSpace).multiplyScalar(shade * (0.8 + 0.4 * rand()));
    for (const v of [p, q, s]) { pos.push(...v); col.push(c.r, c.g, c.b); }
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides, shade = 0.2 + 0.85 * ((i + 0.5) / rings) ** 1.4, off = i % 2;
    const [p, q, s, t] = [rows[i][j], rows[i][k], rows[i + 1][j], rows[i + 1][k]];
    if (off) { tri(p, s, t, shade); tri(p, t, q, shade); } else { tri(p, s, q, shade); tri(q, s, t, shade); }
  }
  // (stones that still hang in it)
  for (let i = 0; i < 9; i++) {
    const a = rand() * 6.2832, k = 0.35 + 0.6 * rand(), into = 0.02 + deep * (1 - k * k) * 0.7, s = b.r * (0.1 + 0.13 * rand());
    const y = b.y + Math.sin(a) * b.r * k, u = Math.cos(a) * b.r * k;
    if (y - s < b.floor || y + s > b.top) continue;
    const o = [b.x + u * b.nz - b.nx * into, y, b.z - u * b.nx - b.nz * into], e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [p * s * (0.7 + 0.5 * rand()), q * s * (0.6 + 0.4 * rand())]);
    const front = e.map(([p, q]) => [o[0] + p * b.nz, o[1] + q, o[2] - p * b.nx]), back = front.map(v => [v[0] - b.nx * s * 1.6, v[1], v[2] - b.nz * s * 1.6]), lit = 0.35 + 0.6 * k;
    tri(front[0], front[1], front[2], lit); tri(front[0], front[2], front[3], lit);
    for (let j = 0; j < 4; j++) { const m = (j + 1) % 4, l = lit * [0.5, 0.75, 1.15, 0.75][j]; tri(front[j], back[j], back[m], l); tri(front[j], back[m], front[m], l); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

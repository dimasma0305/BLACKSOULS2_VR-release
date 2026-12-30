// Trees that are trees: a trunk with bark and roots, boughs that part, and leaves by the hundred that move in the wind, grown
// here from what the original's drawing says of each - how high and wide it is, how it narrows, whether it is bare, a fir or
// a broad crown, and the colours of its leaves (snow and blossom with them) and of its wood. Nothing of the drawing itself is
// shown up close. The distant grove reuses its silhouette in one patch draw.
// Looks only: a tree stands on the cells it was drawn for, and combat/breakables.js fells it as it does any tall thing.
import * as THREE from 'three';
import { propModel, propMaterials, turnOf, footDark } from './props.js';
import { worldFx } from './worldfx.js';
import { groveAtlas, distantGrove } from './grove-atlas.js';
import { RICH } from './surface.js';
import { STAIN_LEAF_PARS, wears } from './stains.js';

const SEEN = 127, TAU = Math.PI * 2, GOLD = 2.39996;
export const GROVE = { kinds: 3, patch: 14, near: 24, leaves: 420, all: 70000, least: 110 };   // kinds grown of a drawing; tiles a patch; m to the coarser ones; leaf cards a tree has, a map at the most, a tree at the least

const dice = seed => { let s = (seed * 7919 + 17) % 2147483647 || 1; return () => ((s = (s * 48271) % 2147483647) / 2147483647); };
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

// ---- what a drawing tells -------------------------------------------------------------------------
// p: { px, w, h }, mid: where its trunk is in each row, leafy; unit: metres a pixel
// -> { high, foot (half as wide as the trunk), out(k): how far out it goes at k (0 the ground, 1 its top), low: where its crown
//      begins (0-1), kind: 'broad' | 'fir' | 'bare' | 'bush', leaf(k, u): a colour at a height, wood }
export function readTree(p, mid, leafy, unit, told = null) {
  const on = (x, y) => p.px[(y * p.w + x) * 4 + 3] > SEEN, rows = [];
  let top = p.h, end = 0;
  for (let y = 0; y < p.h; y++) {
    let l = 0, r = 0;
    for (let x = 0; x < p.w; x++) if (on(x, y)) { l = Math.max(l, mid[y] - x); r = Math.max(r, x + 1 - mid[y]); top = Math.min(top, y); end = y + 1; }
    rows.push((l + r) / 2);
  }
  const tall = Math.max(1, end - top), wide = Math.max(...rows), at = k => rows[Math.max(top, Math.min(end - 1, Math.round(end - 1 - k * (tall - 1))))];
  // (a drawing is squat: seen from above, two tiles high for an oak. The small ones are given the height of a tree)
  const drawn = tall * unit, grown = drawn < 1.8 ? 1 : 1 + 0.85 * Math.max(0, Math.min(1, (7 - drawn) / 4));
  let low = 0;
  while (low < 0.6 && at(low) < wide * 0.55) low += 0.02;
  let sum = 0, mass = 0;
  for (let k = low; k <= 1; k += 0.02) { sum += k * at(k); mass += at(k); }
  const heart = mass ? (sum / mass - low) / Math.max(0.05, 1 - low) : 0.5;
  const kind = told ? (told === 'leaf' ? 'broad' : told) : !leafy ? 'bare' : drawn < 1.8 ? 'bush' : heart < 0.43 && at(0.9) < wide * 0.55 && tall > wide * 1.6 ? 'fir' : 'broad';
  // its colours: of each height the lighter half of what is drawn there (its outlines and folds are black)
  const bands = Array.from({ length: 8 }, () => []), wood = [], every = [];
  for (let y = top; y < end; y++) for (let x = 0; x < p.w; x++) if (on(x, y)) {
    const i = (y * p.w + x) * 4, c = [p.px[i], p.px[i + 1], p.px[i + 2]], k = (end - 1 - y) / tall;
    every.push(c);
    if (k < Math.max(0.08, low * 0.9) && Math.abs(x - mid[y]) < p.w * 0.14 && !(c[1] > c[0] * 1.04)) wood.push(c);
    if (k >= low * 0.8) bands[Math.min(7, Math.floor(k * 8))].push(c);
  }
  const light = (list, from) => { const s = [...list].sort((a, b) => lum(...a) - lum(...b)); return s.slice(Math.floor(s.length * from)); };
  const mean = list => (list.length ? [0, 1, 2].map(i => list.reduce((n, c) => n + c[i], 0) / list.length) : null);
  const all = mean(light(every, 0.4)) || [90, 90, 80], good = bands.map(b => light(b, 0.45));
  const leaf = (k, u) => {
    let b = Math.max(0, Math.min(7, Math.floor(k * 8)));
    while (b < 7 && !good[b].length) b++;
    while (b > 0 && !good[b].length) b--;
    const c = good[b][Math.floor(u * good[b].length)] || all;
    // (one pixel in four as it is, the rest near the middle: a crown is of one mind with a few leaves of its own)
    const m = mean(good[b]) || all, own = u * 97 % 1 < 0.25 ? 0.8 : 0.3;
    return c.map((v, i) => m[i] * (1 - own) + v * own);
  };
  const bark = mean(light(wood, 0.35)), brown = [104, 82, 62];
  const high = drawn * grown, out = wide * unit * (kind === 'bush' ? 1.1 : 1 + (grown - 1) * 0.75);
  const foot = mid[end - 1] ?? p.w / 2;
  const card = wide > 0 ? { px: p.px, w: p.w, top, end, foot, span: wide } : null;
  return { kind, card, high, wide: kind === 'fir' ? Math.max(wide * unit * (1 + (grown - 1) * 0.3), high * 0.25) : out, low: kind === 'broad' ? Math.max(low, 0.36) : kind === 'fir' ? Math.max(low * 0.6, 0.1) : low,
    out: k => at(k) / Math.max(1, wide), leaf, wood: kind === 'bare' ? weathered(mean(light(every, 0.35)) || brown) : bark && lum(...bark) > 30 ? bark.map((v, i) => v * 0.6 + brown[i] * 0.4) : brown, scale: grown };
}

// dead wood is greyer than it is drawn
function weathered(c) { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return c.map((v, i) => v * 0.35 + l * [1.12, 0.98, 0.82][i] * 0.65); }

// ---- growing it -----------------------------------------------------------------------------------
class Shape {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.sway = []; this.idx = []; this.n = 0; }
  vertex(p, n, u, v, c, s) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); this.sway.push(s); return this.n++; }
  build() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    for (const [name, list, k] of [['position', this.pos, 3], ['normal', this.nrm, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['sway', this.sway, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
    g.setIndex(this.idx);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unitOf = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const between = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k);
const paint = c => new THREE.Color().setRGB(Math.min(1, c[0] / 255), Math.min(1, c[1] / 255), Math.min(1, c[2] / 255), THREE.SRGBColorSpace);

// a round limb along points, each [x, y, z, how thick]; flare: ridges at its foot that run out as roots
function limb(shape, points, sides, color, { sway = () => 0, flare = 0, turn = 0 } = {}) {
  const first = shape.n;
  let long = 0, side = [1, 0, 0];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], way = unitOf([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (i) long += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    side = unitOf(add(side, way, -(side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
    const up = cross(way, side);
    for (let k = 0; k <= sides; k++) {
      const t = k / sides * TAU, lobe = i === 0 ? 1 + flare * (0.45 + 0.55 * Math.cos(t * 5 + turn)) : i === 1 ? 1 + flare * 0.22 * (0.5 + 0.5 * Math.cos(t * 5 + turn)) : 1;
      const n = [0, 1, 2].map(j => side[j] * Math.cos(t) + up[j] * Math.sin(t));
      shape.vertex(add(p, n, p[3] * lobe), n, k / sides * 2, long * 0.8, color, sway(p));
    }
  });
  for (let i = 0; i + 1 < points.length; i++) for (let k = 0; k < sides; k++) {
    const a = first + i * (sides + 1) + k, b = a + sides + 1;
    shape.idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
}
// a sprig on a card: at p, looking n, its stalk's end toward `from`
function sprig(shape, p, n, along, size, wide, color, dark, shade, sway) {
  const side = unitOf(cross(along, n)), base = shape.n, half = size / 2;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
    const at = add(add(p, side, a * half * wide), along, b * half);
    shape.vertex(at, shade, a * 0.5 + 0.5, b * 0.5 + 0.5, b < 0 ? dark : color, sway * (b < 0 ? 0.7 : 1));
  });
  shape.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// look: readTree's; -> { wood, leaves (geometries, or null), high, thick (half the trunk), wide }. fine: 0-1, how much of it is worked out
export function growTree(look, seed, { cards = GROVE.leaves, fine = 1 } = {}) {
  const rand = dice(seed + 3), wood = new Shape(), leaves = new Shape(), { high: H, wide: R, kind } = look;
  const bark = paint(look.wood), thick = kind === 'bush' ? 0.03 : kind === 'fir' ? Math.min(0.3, H * 0.022) : kind === 'palm' ? Math.max(0.1, H * 0.032) : Math.max(0.09, Math.min(H > 9 ? 0.95 : 0.42, H * 0.03 + R * 0.026)), turn = rand() * TAU;
  const bend = [(rand() - 0.5) * 0.12 * H, (rand() - 0.5) * 0.12 * H], lift = p => Math.max(0, p[1] / H) ** 1.6;
  const stem = k => [bend[0] * Math.sin(k * 2.6) * k, H * k, bend[1] * Math.sin(k * 2.2 + 1) * k];
  const slim = k => thick * (1 - 0.86 * k ** 0.9);
  // (snow is brighter than it is painted)
  const mix = (k, dark) => { const c = look.leaf(k, rand()), pale = Math.min(...c) > 105 && Math.max(...c) - Math.min(...c) < 60 ? 1.3 : 1; return paint(c.map(v => v * dark * pale)); };
  const sides = fine > 0.6 ? 9 : 5;

  if (kind !== 'bush') {
    const last = kind === 'broad' ? 0.82 : 0.97, steps = fine > 0.6 ? 9 : 4, line = [];
    for (let i = 0; i <= steps; i++) { const k = last * (i / steps) ** 1.25; line.push([...stem(k), slim(k) * (i === 0 ? 1.45 : 1)]); }
    line[0][1] = -0.08;
    limb(wood, line, sides, bark, { sway: lift, flare: 0.55, turn });
    // Keep the roots in the trunk mesh so they disappear with its support.
    if (fine > 0.6 && H > 2.5 && kind !== 'palm') {
      const root = bark.clone().multiplyScalar(0.74), r = Math.min(0.31, thick);
      for (let i = 0; i < 5; i++) {
        const a = turn + i * TAU / 5, dx = Math.cos(a), dz = Math.sin(a);
        const reach = r * (2.7 + 0.65 * Math.sin(3 * a));
        limb(wood, [[dx * r * 0.5, r * 2, dz * r * 0.5, r * 0.34],
          [dx * r * 1.42, r * 0.46, dz * r * 1.42, r * 0.56],
          [dx * reach - dz * r * 0.38, -0.09, dz * reach + dx * r * 0.38, r * 0.22]], 4, root);
      }
    }
  }

  if (kind === 'fir') {
    // tier over tier of drooping boughs, each two sprays of needles that meet over it like a roof, so that it is full from
    // the side as from above; one under snow is white above and green below
    const tiers = Math.round((fine > 0.6 ? 17 : 10) * Math.min(1.4, 0.7 + H / 12)), per = Math.max(4, Math.round(cards / tiers / 2.4)), tone = look.leaf(0.6, 0.5);
    const snowy = Math.min(...tone) > 105 && Math.max(...tone) - Math.min(...tone) < 60;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), k = look.low + (0.97 - look.low) * t ** 0.92, reach = Math.max(0.42, R * 1.05 * (1 - t) ** 0.78);
      const n = Math.max(4, Math.round(per * (1.3 - 0.8 * t)));
      for (let j = 0; j < n; j++) {
        const a = i * 1.1 + j / n * TAU + rand() * 0.35, r = reach * (0.78 + 0.34 * rand()), droop = -0.4 + 1.1 * t * t + (rand() - 0.5) * 0.2;
        const way = unitOf([Math.cos(a), droop, Math.sin(a)]), root = stem(k), over = unitOf([-way[0] * way[1], 1 - way[1] * way[1], -way[2] * way[1]]), sd = cross(way, over);
        if (fine > 0.6 && t < 0.8) limb(wood, [[...root, slim(k) * 0.3], [...add(root, way, r * 0.7), 0.008]], 3, bark, { sway: lift });
        for (const s of [-1, 1]) {
          const under = snowy && (s < 0 || rand() < 0.15), roll = s * (0.55 + 0.5 * rand());
          const c = under ? paint([74 + 20 * rand(), 98 + 20 * rand(), 84 + 16 * rand()]) : mix(k, snowy ? 1.1 : 1.3), d = snowy && !under ? c.clone().multiplyScalar(0.72) : c.clone().multiplyScalar(0.36 + 0.2 * t);
          const at = add(add(root, way, r * 0.5), over, under ? -0.05 : 0.02);
          sprig(leaves, at, unitOf(add(over, sd, roll)), way, r * 1.08, 0.72 + 0.3 * t, c, d, unitOf([way[0] * 0.8 + sd[0] * s * 0.4, 0.7, way[2] * 0.8 + sd[2] * s * 0.4]), 0.25 + 0.75 * t);
        }
      }
    }
    // (its leader, with a few needles straight up)
    for (let j = 0; j < 3; j++) { const a = turn + j * 1.05, f = [Math.cos(a), 0, Math.sin(a)], c = mix(1, 1.3); sprig(leaves, add(stem(0.97), [0, 1, 0], 0.18), f, [0, 1, 0], 0.7, 0.5, c, c.clone().multiplyScalar(0.6), unitOf([f[0], 1, f[2]]), 1); }
    return { wood: wood.build(), leaves: leaves.build(), high: H, thick, wide: R, kind, bark };
  }

  if (kind === 'bare') {
    // boughs that part and part again, out to where the drawing has its last twigs
    const boughs = Math.round((fine > 0.6 ? 9 : 6) + R), grow = (from, way, long, r, depth, k0) => {
      const line = [[...from, r]], segs = fine > 0.6 ? 4 : 2;
      let p = from, w = way;
      for (let s = 1; s <= segs; s++) {
        w = unitOf([w[0] + (rand() - 0.5) * 0.55, w[1] + (rand() - 0.35) * 0.4, w[2] + (rand() - 0.5) * 0.55]);
        p = add(p, w, long / segs);
        line.push([...p, Math.max(0.006, r * (1 - 0.8 * s / segs))]);
      }
      limb(wood, line, depth ? (depth > 1 ? 3 : 4) : 6, bark, { sway: q => lift(q) * (0.5 + 0.3 * depth) });
      if (depth >= (fine > 0.6 ? 2 : 1)) return;
      const n = 3 + (rand() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const f = 0.35 + 0.62 * i / (n - 1), s = Math.min(segs - 1, Math.floor(f * segs)), at = between(line[s], line[s + 1], f * segs - s);
        const out = unitOf([w[0] + (rand() - 0.5) * 1.9, w[1] + (rand() - 0.2) * 1.1, w[2] + (rand() - 0.5) * 1.9]);
        grow(at, out, long * (0.42 + 0.22 * rand()), line[s][3] * 0.6, depth + 1, k0);
      }
    };
    for (let i = 0; i < boughs; i++) {
      const k = 0.3 + 0.62 * (i + rand() * 0.6) / boughs, a = turn + i * GOLD, up = 0.35 + 0.75 * k, reach = Math.max(0.35 * R, look.out(Math.min(1, k + 0.12)) * R);
      grow(stem(k), unitOf([Math.cos(a), up, Math.sin(a)]), reach * (0.85 + 0.3 * rand()), slim(k) * 0.62, 0, k);
    }
    return { wood: wood.build(), leaves: null, high: H, thick, wide: R, kind, bark };
  }

  // a palm: great feathers from the top of a bare stem, up and over and down, the old ones lowest
  if (kind === 'palm') {
    const top = stem(0.985), n = fine > 0.6 ? 17 : 11, steps = fine > 0.6 ? 6 : 4, reach = Math.max(R * 1.12, H * 0.3);
    for (let j = 0; j < n; j++) {
      const a = turn + j * GOLD, age = j / (n - 1), rise = 0.95 - 1.15 * age, long = reach * (0.85 + 0.3 * rand()), out = [Math.cos(a), 0, Math.sin(a)], sd = [-out[2], 0, out[0]];
      const c = mix(0.85, 1.35 - 0.45 * age), dark = c.clone().multiplyScalar(0.6), base = leaves.n;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, y = long * (rise * t - (0.75 + 0.35 * age) * t * t), p = add(add(top, out, long * t * (1 - 0.18 * t)), [0, 1, 0], y), half = long * 0.24 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7;
        const up = unitOf([out[0] * 0.4 * t, 1, out[2] * 0.4 * t]);
        for (const s of [-1, 0, 1]) leaves.vertex(add(add(p, sd, s * half), [0, 1, 0], s ? -half * 0.55 : 0), unitOf(add(up, sd, s * 0.5)), 0.5 + 0.5 * s, t, i === 0 ? dark : c, 0.4 + 0.6 * t);
        if (i) for (const s of [0, 1]) { const b = base + i * 3 + s, q = b - 3; leaves.idx.push(q, q + 1, b + 1, q, b + 1, b); }
      }
    }
    return { wood: wood.build(), leaves: leaves.build(), high: H, thick, wide: R, kind, bark };
  }

  // a broad crown (or a bush): heads of leaves out along the boughs, sprigs all round each
  const bush = kind === 'bush', low = bush ? 0.02 : Math.min(0.52, Math.max(look.low, (1.75 + R * 0.22) / H)), much = Math.max(1, Math.min(3.6, (R / 3.2) ** 1.6)), heads = Math.round((bush ? 12 : 26) * (fine > 0.6 ? 1 : 0.6) * Math.sqrt(much)), each = Math.max(4, Math.round(cards * much * (bush ? 0.45 : 1) / heads));   // (a giant has more of all of it)
  const heart = [stem(0.7)[0], H * (low + (1 - low) * 0.42), stem(0.7)[2]], tufts = [];
  for (let i = 0; i < heads; i++) {
    // (evenly about: a spiral from the crown's top down to its skirt)
    const f = (i + 0.5) / heads, k = low + (1 - low) * (0.98 - 0.94 * f), a = turn + i * GOLD;
    const round = Math.sqrt(Math.max(0.05, 1 - ((k - low) / (1 - low) * 2 - 0.82) ** 2 / 1.45)), full = R * Math.min(1.1, round * (0.45 + 0.6 * look.out(k)));
    const r = full * (0.52 + 0.3 * rand()) * (1 + 0.23 * Math.cos(3 * a - turn)), size = R * (bush ? 0.42 : 0.36) * (0.8 + 0.4 * rand());
    tufts.push({ at: [heart[0] + Math.cos(a) * r, Math.max(size * 0.5, H * k - size * 0.55), heart[2] + Math.sin(a) * r], size, k });
  }
  if (!bush) {
    // a bough to each of the lower and outer ones, off the trunk below it
    const used = tufts.filter((_, i) => fine > 0.6 ? i % 2 === 0 : i % 4 === 0);
    for (const t of used) {
      const flat = Math.hypot(t.at[0], t.at[2]), k = Math.max(low * 0.72, Math.min(0.76, (t.at[1] - flat * 0.75) / H)), from = stem(k), mid = between(from, t.at, 0.5);
      mid[1] += flat * 0.1; mid[0] += (rand() - 0.5) * 0.2 * flat; mid[2] += (rand() - 0.5) * 0.2 * flat;
      const r = slim(k) * 0.55;
      limb(wood, [[...from, r], [...between(from, mid, 0.55), r * 0.8], [...mid, r * 0.58], [...t.at, r * 0.2]], fine > 0.6 ? 5 : 3, bark, { sway: lift });
    }
  }
  for (const t of tufts) for (let j = 0; j < each; j++) {
    const y = 1 - 2 * (j + 0.5) / each, a = j * GOLD + t.k * 40, q = Math.sqrt(Math.max(0, 1 - y * y)), dir = [Math.cos(a) * q, y, Math.sin(a) * q], far = 0.34 + 0.56 * rand();
    const p = add(t.at, [dir[0], dir[1] * 0.78, dir[2]], t.size * far);
    if (p[1] < 0.03) p[1] = 0.03 + rand() * 0.1;
    // (lit as the round crown is, deep between the heads and under it dark)
    const out = unitOf([p[0] - heart[0], (p[1] - heart[1]) * 1.1, p[2] - heart[2]]), n = unitOf(add([dir[0] * 0.75, dir[1] * 0.75, dir[2] * 0.75], out, 0.8));
    const depth = Math.min(1, Math.hypot(p[0] - heart[0], (p[1] - heart[1]) * 0.8, p[2] - heart[2]) / (R * 0.95)), lit = 0.42 + 0.44 * depth + 0.2 * Math.max(0, dir[1]) - 0.12 * Math.max(0, -dir[1]);
    const c = mix(p[1] / H, lit * 1.5), d = c.clone().multiplyScalar(0.62);
    const face = unitOf([n[0] + (rand() - 0.5) * 1.1, n[1] + (rand() - 0.3) * 1.1, n[2] + (rand() - 0.5) * 1.1]), some = unitOf([rand() - 0.5 + dir[0] * 0.8, 0.3 + rand() * 0.5 + dir[1] * 0.3, rand() - 0.5 + dir[2] * 0.8]);   // (a twig grows outward from its bough)
    const along = unitOf(add(some, face, -(some[0] * face[0] + some[1] * face[1] + some[2] * face[2])));
    sprig(leaves, p, face, along, (bush ? 0.34 + 0.2 * R : 0.42 + 0.17 * R) * (fine > 0.6 ? 1 : 1.55) * (0.8 + 0.45 * rand()), 1, c, d, n, 0.35 + 0.65 * lift(p));
  }
  return { wood: wood.build(), leaves: leaves.build(), high: H, thick, wide: R, kind, bark };
}

// what is left standing of a felled one: its foot, roots and all, splintered across; burnt: charred
export function stumpOf(model, { seed = 1, burnt = false, high = 0.34 } = {}) {
  const rand = dice(seed + 11), s = new Shape(), r = model.thick, sides = 14, bark = model.bark.clone().multiplyScalar(burnt ? 0.16 : 1);
  const heart = burnt ? new THREE.Color(0.03, 0.025, 0.02) : bark.clone().lerp(new THREE.Color(0.62, 0.42, 0.22), 0.75), turn = rand() * TAU, tops = [];
  const lobe = (t, k) => 1 + k * (0.45 + 0.55 * Math.cos(t * 5 + turn));
  for (let k = 0; k <= sides; k++) tops.push(high * (0.7 + 0.75 * rand() ** 2));
  tops[sides] = tops[0];
  const ring = (y, k, w) => { const from = s.n; for (let i = 0; i <= sides; i++) { const t = i / sides * TAU, d = r * w * lobe(t, k); s.vertex([Math.cos(t) * d, y ?? tops[i], Math.sin(t) * d], [Math.cos(t), 0.15, Math.sin(t)], i / sides * 2, (y ?? tops[i]) * 0.8, bark, 0); } return from; };
  const rings = [ring(-0.06, 0.6, 1.75), ring(0.1, 0.3, 1.2), ring(null, 0.08, 1)];
  for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const a = rings[j] + i, b = rings[j + 1] + i; s.idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // (the break: splinters standing up out of pale wood)
  const from = s.n;
  for (let j = 0; j < 3; j++) for (let i = 0; i <= sides; i++) {
    const t = i / sides * TAU, w = [1, 0.62, 0.2][j], y = j ? high * (0.55 + (j === 1 ? 0.75 * ((i * 7) % 5) / 5 : 0.2)) : tops[i];
    s.vertex([Math.cos(t) * r * w * lobe(t, 0.08), y, Math.sin(t) * r * w * lobe(t, 0.08)], [0, 1, 0], w * 3, i * 0.3, heart.clone().multiplyScalar(j === 1 ? 0.72 : 1), 0);
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const a = from + j * (sides + 1) + i, b = a + sides + 1; s.idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const mid = s.vertex([0, high * 0.7, 0], [0, 1, 0], 0, 0, heart, 0);
  for (let i = 0; i < sides; i++) { const a = from + 2 * (sides + 1) + i; s.idx.push(a, mid, a + 1); }
  return s.build();
}

// ---- how it is drawn ------------------------------------------------------------------------------
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let art = null;
// a sprig of leaves, a bough of needles, bark: drawn here in greys, coloured by the tree
export function treeArt() {
  if (art || typeof document === 'undefined') return art;
  const tex = (c, repeat) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const N = 512;
  const twig = canvas(N, N), g = twig.getContext('2d'), rand = dice(5);
  const leaf = (x, y, a, long, wide, v) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const f = g.createLinearGradient(0, -wide, 0, wide), s = n => `rgb(${n},${n},${Math.round(n * 0.96)})`;
    f.addColorStop(0, s(v)); f.addColorStop(0.48, s(v * 0.9)); f.addColorStop(0.52, s(v * 0.72)); f.addColorStop(1, s(v * 0.8));
    g.fillStyle = f;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(long * 0.3, -wide * 1.25, long * 0.72, -wide, long, 0); g.bezierCurveTo(long * 0.72, wide, long * 0.3, wide * 1.25, 0, 0); g.fill();
    g.strokeStyle = s(v * 0.62); g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(long * 0.92, 0); g.stroke();
    g.restore();
  };
  g.lineCap = 'round';
  // (leaves of one twig as they come: outward and up from its stalk, over one another, those behind darker)
  const root = [N / 2, N * 0.94], tips = [];
  for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * 0.27 + (rand() - 0.5) * 0.2, l = N * (0.86 - 0.05 * Math.abs(i - 5)) * (0.72 + 0.28 * rand()); tips.push([root[0] + Math.cos(a) * l * 0.62, root[1] + Math.sin(a) * l, a]); }
  g.strokeStyle = 'rgb(84,74,62)';
  for (const [x, y] of tips) { g.lineWidth = 3; g.beginPath(); g.moveTo(...root); g.quadraticCurveTo(N / 2 + (x - N / 2) * 0.25, (root[1] + y) / 2, x, y); g.stroke(); }
  for (let pass = 0; pass < 3; pass++) for (const [x, y, a] of tips) for (let i = 0; i < 8; i++) {
    const k = 0.24 + 0.78 * (i + rand()) / 8, px = (1 - k) ** 2 * root[0] + 2 * k * (1 - k) * (N / 2 + (x - N / 2) * 0.25) + k * k * x, py = (1 - k) ** 2 * root[1] + k * (1 - k) * (root[1] + y) + k * k * y;
    const spread = 1.5 - 0.7 * k, turn = a + (rand() - 0.5) * 2 * spread;
    leaf(px + (rand() - 0.5) * 16, py + (rand() - 0.5) * 16, turn, 34 + 16 * rand(), 10 + 5 * rand(), [128, 178, 222][pass] + 32 * rand());
  }
  const needles = canvas(N, N), n = needles.getContext('2d');
  n.lineCap = 'round';
  const spray = (x, y, a, l, w, v) => {
    n.strokeStyle = 'rgb(88,74,60)'; n.lineWidth = w; n.beginPath(); n.moveTo(x, y); n.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); n.stroke();
    for (let d = l * 0.06; d < l; d += 4.6) for (const s of [-1, 1]) {
      const c = Math.round(v * (0.72 + 0.36 * rand())), long = (21 - 9 * d / l) * (0.8 + 0.4 * rand()), b = a + s * (0.62 + 0.25 * rand());
      n.strokeStyle = `rgb(${c},${c},${c})`; n.lineWidth = 1.7; n.beginPath(); n.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); n.lineTo(x + Math.cos(a) * d + Math.cos(b) * long, y + Math.sin(a) * d + Math.sin(b) * long); n.stroke();
    }
  };
  for (let i = 1; i < 14; i++) for (const s of [-1, 1]) { const y = N - 10 - i * 33, l = 235 * (1 - i / 16) * (0.85 + 0.3 * rand()); spray(N / 2, y, -Math.PI / 2 + s * (0.98 - i * 0.03), l, 2.4, 150 + 60 * rand()); }
  spray(N / 2, N - 2, -Math.PI / 2, N - 20, 4, 235);
  const W = 128, H = 256, skin = canvas(W, H), b = skin.getContext('2d'), px = b.createImageData(W, H), hash = (x, y) => { const v = Math.sin(((x % W) + W) % W * 12.9898 + ((y % H) + H) % H * 78.233) * 43758.5453; return v - Math.floor(v); };
  const soft = (x, y, sx, sy) => { const nx = W / sx, ny = H / sy, gx = x / sx, gy = y / sy, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, at = (u, v) => hash((u + nx) % nx, (v + ny) % ny + sx * 31); const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // (long plates parted by dark furrows)
    const warp = soft(x, y, 16, 32) * 9, ridge = Math.abs(Math.sin((x + warp) / W * Math.PI * 8)), crack = soft(x, y, 16, 8), grain = soft(x, y, 4, 32);
    const v = 255 * Math.max(0.16, Math.min(1, 0.3 + 0.52 * ridge ** 0.6 + 0.22 * (grain - 0.4) - 0.3 * Math.max(0, crack - 0.62) + (hash(x, y) - 0.5) * 0.16)), i = (y * W + x) * 4;
    px.data[i] = px.data[i + 1] = v; px.data[i + 2] = v * 0.97; px.data[i + 3] = 255;
  }
  b.putImageData(px, 0, 0);
  return art = { twig: tex(twig), needles: tex(needles), bark: tex(skin, true) };
}

// moved by the wind: slowly as a whole, and each leaf by itself; the sun through the leaves
function windy(mat, leaves) {
  mat.onBeforeCompile = shader => {
    wears(shader);
    shader.uniforms.richTime = RICH.richTime; shader.uniforms.richSun = RICH.richSun; shader.uniforms.richSunAt = RICH.richSunAt; shader.uniforms.richOpen = RICH.richOpen;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float sway;\nuniform float richTime;\n${STAIN_LEAF_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 stands = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 stands = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #endif
      float blows = 0.55 + 0.45 * sin(richTime * 0.4 + stands.x * 0.06 + stands.z * 0.04);
      transformed.xz += vec2(sin(richTime * 1.1 + stands.x * 0.4 + stands.z * 0.2), cos(richTime * 0.8 + stands.z * 0.5)) * vec2(0.075, 0.05) * sway * blows;
      ${leaves ? 'transformed += vec3(sin(richTime * 2.9 + position.x * 5.1 + position.y * 3.0), 0.6 * sin(richTime * 3.7 + position.z * 4.3 + stands.x), cos(richTime * 3.3 + position.y * 4.7 + position.z * 2.0)) * 0.02 * sway * blows;' : ''}
      #ifdef USE_INSTANCING
        vStain = stainCount > 0 ? stainLeaf((modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz) : vec4(0.0);
      #else
        // (one that falls keeps what it had as it stood)
        vStain = stainCount > 0 ? stainLeaf(stands + position * length(modelMatrix[1].xyz)) : vec4(0.0);
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vStain;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vStain.rgb * (0.45 + 2.6 * min(0.4, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)))), vStain.a);');
    if (!leaves) return;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 richSun, richSunAt;\nuniform float richOpen;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= smoothstep(0.35, 0.95, length(vViewPosition));\n#include <alphatest_fragment>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 toEye = normalize(vViewPosition) * mat3(viewMatrix);
        totalEmissiveRadiance += diffuseColor.rgb * richSun * richOpen * vec3(0.75, 0.85, 0.4) * 0.5 * pow(max(dot(-toEye, richSunAt), 0.0), 3.0); }`);
  };
  mat.customProgramCacheKey = () => `tree-${leaves ? 'leaves' : 'wood'}`;
  return worldFx(mat, 'map');
}
export function treeMaterials() {
  const a = treeArt() || {}, leaf = map => windy(new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide }), true);
  return { wood: windy(new THREE.MeshLambertMaterial({ map: a.bark, vertexColors: true, side: THREE.DoubleSide }), false), leaves: leaf(a.twig), needles: leaf(a.needles),
    char: windy(new THREE.MeshLambertMaterial({ map: a.bark, vertexColors: true, color: 0x2b2421, side: THREE.DoubleSide }), false) };
}

// A multi-page prop can stand in front of a different prop at the same
// position. Its meshes and shadow must all use the same independent key.
const standKey = t => t.standKey ?? `${t.x},${t.z}`;
let darkPlane = null;
export function plant(list, { cards = Math.max(GROVE.least, Math.min(GROVE.leaves, GROVE.all / Math.max(1, list.length))), P = 1.5, pictures = new Map() } = {}) {
  const group = new THREE.Group(), mats = { ...treeMaterials(), ...Object.fromEntries(Object.entries(propMaterials()).map(([k, m]) => [`p-${k}`, m])), dark: footDark() }, models = new Map(), patches = new Map(), at = new Map();
  group.name = 'trees';
  for (const [name, map] of pictures) mats[`p-${name}`] = worldFx(new THREE.MeshLambertMaterial({
    map, vertexColors: true, side: THREE.DoubleSide,
  }), 'map');
  const atlas = groveAtlas(list);
  if (atlas) mats.distant = atlas.material;
  const spot = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
  list.forEach(t => {
    const kind = t.look.fixed ? 0 : Math.floor(spot(t.x, t.z, 1) * GROVE.kinds), key = `${t.id}#${kind}`;
    if (!models.has(key)) {
      const seed = models.size * 13 + kind + 1;
      const thing = t.look.kind === 'prop' ? propModel(t.look, seed) : null;
      models.set(key, thing ? { near: thing, far: thing, look: t.look } : { near: growTree(t.look, seed, { cards }), far: growTree(t.look, seed, { cards: cards * 0.3, fine: 0.3 }), look: t.look });
    }
    const S = GROVE.patch * P, pk = `${Math.floor(t.x / S)},${Math.floor(t.z / S)},${!!t.look.card}`;
    if (!patches.has(pk)) patches.set(pk, new Map());
    const p = patches.get(pk);
    if (!p.has(key)) p.set(key, []);
    p.get(key).push(t);
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
  let seat = 0;
  for (const kinds of patches.values()) {
    const box = new THREE.Box3();
    for (const l of kinds.values()) for (const t of l) box.expandByPoint(pos.set(t.x, t.y, t.z));
    const mid = box.getCenter(new THREE.Vector3()), lod = new THREE.LOD(), levels = [new THREE.Group(), new THREE.Group()];
    lod.position.copy(mid);
    for (const [key, trees] of kinds) {
      const model = models.get(key);
      trees.forEach(t => {
        const prop = t.look.kind === 'prop', angle = spot(t.x, t.z, 2), age = spot(t.x, t.z, 3);
        const size = t.look.fixed ? 1 : prop ? 0.95 + 0.1 * age : t.look.high > 2.5 && t.look.high < 8 ? 0.81 + 0.47 * age : 0.88 + 0.26 * age;
        const turn = t.look.fixed ? 0 : prop ? turnOf(t.look.model, angle) : angle * TAU;
        at.set(standKey(t), { look: t.look, foot: t.y, model: model.near, turn, size, parts: [], mats });
      });
      [model.near, model.far].forEach((g, level) => {
        for (const [geometry, mat, leaves] of [[g.wood, g.skin ? mats[`p-${g.skin}`] : mats.wood, false], [g.leaves, ['fir', 'palm'].includes(g.kind) ? mats.needles : mats.leaves, true]]) {
          if (!geometry) continue;
          // Only intact planks/fruit are closed solids. A broken prop still
          // uses the original two-sided skin for open ends and slice faces.
          let skin = mat;
          if (model.look.style === 'mistBank') {
            skin = mats.mist ||= worldFx(new THREE.MeshBasicMaterial({
              vertexColors: true, transparent: true, opacity: 0.49, depthWrite: false,
            }), 'map');
          }
          if (['crate', 'darkcrate', 'bin', 'emptybin'].includes(model.look.model)) {
            skin = mats.planks ||= worldFx(new THREE.MeshLambertMaterial({
              map: mat.map, vertexColors: true, side: THREE.FrontSide,
            }), 'map');
          }
          const mesh = new THREE.InstancedMesh(geometry, skin, trees.length);
          if (model.look.style === 'mistBank') mesh.userData.noShadow = true;
          mesh.name = 'tree'; mesh.userData.seats = `tree${seat++}`;
          trees.forEach((t, i) => {
            const one = at.get(standKey(t)), v = spot(t.x, t.z, 4);
            m.compose(pos.set(t.x, t.y, t.z).sub(mid), q.setFromAxisAngle(up, one.turn), scale.setScalar(one.size));
            mesh.setMatrixAt(i, m);
            if (leaves) mesh.setColorAt(i, tint.setRGB(0.86 + 0.26 * v, 0.88 + 0.2 * spot(t.x, t.z, 5), 0.84 + 0.2 * v));
            one.parts.push({ seat: mesh, i });
          });
          mesh.computeBoundingBox(); mesh.computeBoundingSphere();
          levels[level].add(mesh);
        }
      });
    }
    // (and the dark under the things among them)
    const things = [...kinds.values()].flat().filter(t => t.look.kind === 'prop' && t.look.style !== 'mistBank');
    if (things.length) {
      const mesh = new THREE.InstancedMesh(darkPlane ||= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mats.dark, things.length);
      mesh.name = 'tree'; mesh.userData.seats = `tree${seat++}`; mesh.userData.noShadow = true;
      things.forEach((t, i) => { mesh.setMatrixAt(i, m.compose(pos.set(t.x, t.y + 0.012, t.z).sub(mid), q.identity(), scale.setScalar(t.look.wide * 1.3))); at.get(standKey(t)).parts.push({ seat: mesh, i }); });
      mesh.computeBoundingSphere();
      levels[0].add(mesh);
    }
    lod.addLevel(levels[0], 0); lod.addLevel(levels[1], GROVE.near + box.getSize(pos).length() / 2, 0.08);
    const patch = [...kinds.values()].flat();
    if (atlas && patch[0].look.card) {
      const distance = Math.max(58, ...patch.map(t => t.look.high * 8)) + box.getSize(pos).length() / 2;
      lod.addLevel(distantGrove(patch, mid, at, atlas), distance, 0.1);
    }
    group.add(lod);
  }
  // (they stand where they stand)
  group.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  return { group, at, models, mats, dispose() {
    atlas?.material.map.dispose();
    for (const map of pictures.values()) map.dispose();
    for (const x of Object.values(mats)) x.dispose();
  } };
}

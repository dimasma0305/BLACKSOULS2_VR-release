// Small things as real ones: a barrel of staves and hoops, a crate of boards, a jar, a stump, a rock. Which drawing is which of
// them is told by hand (shape-list.js, 'model:...'); its size and its colours are read off the installed game's own drawing, the
// rest is made here. Looks only.
import * as THREE from 'three';
import { smooth } from './normals.js';
import { worldFx } from './worldfx.js';
import { buildCargo, buildStall } from './market.js';
import { buildScenery } from './scenery-models.js';

const TAU = Math.PI * 2;
const dice = seed => { let n = Math.floor(Math.abs(seed) * 7919) % 2147483646 + 1; return () => ((n = (n * 48271) % 2147483647) / 2147483647); };
const paint = c => new THREE.Color().setRGB(Math.min(1, c[0] / 255), Math.min(1, c[1] / 255), Math.min(1, c[2] / 255), THREE.SRGBColorSpace);
const IRON = [92, 90, 92];

// what a drawing says: how large (m) and its colours, darkest, middling, lightest, and those of its upper half
export function readProp({ px, w, h }, model, unit) {
  const seen = [], upper = [];
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    if (px[k + 3] < 200) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    const c = [px[k], px[k + 1], px[k + 2]];
    seen.push(c);
    if (y > h * 0.12 && y < h * 0.42 && x > w * 0.2 && x < w * 0.8) upper.push(c);
  }
  if (seen.length < 40) return null;
  const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, by = seen.sort((a, b) => lum(a) - lum(b));
  const mean = (a, b) => { const l = by.slice(Math.floor(by.length * a), Math.max(Math.floor(by.length * a) + 1, Math.floor(by.length * b))); return [0, 1, 2].map(i => l.reduce((n, c) => n + c[i], 0) / l.length); };
  if (model === 'armchair') {
    // Read the rail, upholstery and brass separately. The two-tile picture
    // includes a view down onto the seat, so it overstates the chair's height.
    const sample = (x, y, fallback) => {
      const i = (Math.floor(y * h / 64) * w + Math.floor(x * w / 32)) * 4;
      return px[i + 3] >= 200 ? [px[i], px[i + 1], px[i + 2]] : fallback;
    };
    return { kind: 'prop', model, wide: 11.6 * unit, high: 35 * unit, foot: 0,
      dark: sample(15, 23, mean(0.05, 0.2)), mid: sample(1, 30, mean(0.25, 0.45)),
      light: sample(16, 30, mean(0.8, 0.95)), brass: sample(15, 20, mean(0.65, 0.85)) };
  }
  return { kind: 'prop', model, wide: (x1 - x0 + 1) * unit / 2, high: (y1 - y0 + 1) * unit, foot: (h - 1 - y1) * unit, dark: mean(0.12, 0.35), mid: mean(0.4, 0.65), light: mean(0.75, 0.95), upper: upper.filter((_, i) => i % 7 === 0) };
}

class Solid {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  v(p, n, uv, c) { this.pos.push(...p); this.nor.push(...n); this.uv.push(...uv); this.col.push(c.r, c.g, c.b); return this.pos.length / 3 - 1; }
  tri(a, b, c, color, k = 1.2) {
    [a, b, c] = [a, b, c].map(p => p.slice(0, 3));
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, m = n.map(v => v / l);
    this.idx.push(...[a, b, c].map(p => this.v(p, m, Math.abs(m[1]) > 0.7 ? [p[0] * k, p[2] * k] : [(p[0] + p[2]) * k, p[1] * k], color)));
  }
  // a beam: middle, half its size each way, turned by a matrix; its grain runs along the longest
  beam(at, half, color, turn = null) {
    const long = half.indexOf(Math.max(...half)), p = new THREE.Vector3(), q = new THREE.Vector3(), off = (at[0] * 3.1 + at[1] * 7.7 + at[2] * 5.3) % 1;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b = (a + 1) % 3, c = (a + 2) % 3, ids = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.setComponent(a, s * half[a]); p.setComponent(b, i * half[b]); p.setComponent(c, j * half[c]);
        q.set(0, 0, 0).setComponent(a, s);
        const u = [b, c].includes(long) ? [p.getComponent(b === long ? c : b), p.getComponent(long)] : [p.getComponent(b), p.getComponent(c)];
        if (turn) { p.applyMatrix4(turn); q.applyMatrix4(turn); }
        ids.push(this.v([p.x + at[0], p.y + at[1], p.z + at[2]], q.toArray(), [u[0] * 1.6 + off, u[1] * 0.8 + off], color));
      }
      this.idx.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => ids[i]));
    }
  }
  // turned on a lathe: rows of [radius, height, colour, how far it is let in between staves]; staves: how many, 0 none
  lathe(rows, { staves = 0, sides = 28, inward = false, lobes = null } = {}) {
    const n = staves ? staves * 4 : sides, first = this.pos.length / 3;
    rows.forEach(([r, y, color, groove = 0], j) => {
      const a = rows[Math.max(0, j - 1)], b = rows[Math.min(rows.length - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      for (let i = 0; i <= n; i++) {
        const t = i / n * TAU, seam = staves && i % 4 === 0, w = (lobes ? lobes(t, y) : 1) * (r - (seam ? groove : 0)), s = inward ? -1 : 1, c = color.clone();
        if (seam && groove) c.multiplyScalar(0.45);
        else if (staves && groove) c.multiplyScalar(0.86 + 0.28 * ((Math.floor(i / 4) * 0.618) % 1));
        this.v([Math.cos(t) * w, y, Math.sin(t) * w], [Math.cos(t) * dy / l * s, -dr / l * s, Math.sin(t) * dy / l * s], [t * Math.max(0.2, rows[0][0]) * 1.4, y * 0.8], c);
      }
    });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) {
      const a = first + j * (n + 1) + i, b = a + n + 1;
      this.idx.push(...(inward ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
    }
  }
  // a round lid or floor; boards: strips across it, rings: those of a tree
  disc(r, y, color, { boards = 0, rings = null, lobes = null } = {}) {
    const n = 32, R = boards ? 1 : 9;
    if (boards) {
      for (let k = 0; k < boards; k++) {
        const a = -r + 2 * r * k / boards, b = a + 2 * r / boards - 0.008, c = color.clone().multiplyScalar(0.8 + 0.35 * ((k * 0.618) % 1)), at = x => Math.sqrt(Math.max(0, r * r - x * x));
        for (let j = 0; j < 4; j++) { const p = a + (b - a) * j / 4, q = a + (b - a) * (j + 1) / 4; this.tri([p, y, at(p)], [q, y, at(q)], [q, y, -at(q)], c); this.tri([p, y, at(p)], [q, y, -at(q)], [p, y, -at(p)], c); }
      }
      return;
    }
    const base = this.pos.length / 3;
    for (let j = 0; j <= R; j++) for (let i = 0; i <= n; i++) { const t = i / n * TAU, d = r * j / R * (lobes ? 1 + (lobes(t, 9) - 1) * j / R : 1); this.v([Math.cos(t) * d, y, Math.sin(t) * d], [0, 1, 0], [Math.cos(t) * d, Math.sin(t) * d], rings ? rings(j) : color); }
    for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; this.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  // the underside, seen when it lies on its side or in two
  under(r, y, color) {
    for (let i = 0, n = 20; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; this.tri([0, y, 0], [Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], color); }
  }
  // a rock: cut flat by planes all round a middle, and rough
  rock(at, size, rand, tones, cuts = 15, detail = 7) {
    const planes = Array.from({ length: cuts }, (_, i) => { const y = 1 - 2 * (i + 0.5) / cuts, a = i * 2.39996 + rand(), q = Math.sqrt(1 - y * y); return { n: new THREE.Vector3(Math.cos(a) * q + (rand() - 0.5) * 0.4, y + (rand() - 0.5) * 0.4, Math.sin(a) * q + (rand() - 0.5) * 0.4).normalize(), d: 0.62 + 0.36 * rand() }; });
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), n = new THREE.Vector3();
    const out = i => {
      n.fromBufferAttribute(p, i).normalize();
      let r = 1.15, near = 1.15;
      for (const l of planes) { const k = n.dot(l.n); if (k > 0.05) { const d = l.d / k; if (d < r) { near = r; r = d; } else near = Math.min(near, d); } }
      // (worn where two faces meet)
      const edge = Math.max(0, 1 - (near - r) * 26);
      r *= 1 - 0.035 * edge + 0.012 * Math.sin(n.x * 17 + at[0] * 9) * Math.sin(n.y * 15) * Math.sin(n.z * 19 + at[2] * 7);
      return [at[0] + n.x * r * size[0], Math.max(-0.05, at[1] + n.y * r * size[1]), at[2] + n.z * r * size[2], edge];
    };
    for (let i = 0; i < p.count; i += 3) {
      const a = out(i), b = out(i + 1), c = out(i + 2);
      if (a[1] <= -0.05 && b[1] <= -0.05 && c[1] <= -0.05) continue;
      // (dark at its foot, light where it is worn on top)
      const k = Math.min(1, Math.max(0, (a[1] - at[1]) / size[1] * 0.5 + 0.5)), tone = tones[0].clone().lerp(tones[1], Math.min(1, k * 1.6)).lerp(tones[2], Math.max(0, k - 0.62) * 1.1);
      // (paler along the worn edges, each face a shade of its own)
      const f = [b[1] - a[1], c[1] - a[1], b[0] - a[0]].reduce((n, v) => n + v * 40, 0);
      tone.multiplyScalar(0.84 + 0.1 * Math.sin(f) + 0.3 * Math.min(1, (a[3] + b[3] + c[3]) / 2));
      this.tri(a, b, c, tone, 0.9);
    }
    g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
    g.setIndex(this.idx); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

const hoop = (s, r, y, c) => s.lathe([[r, y - 0.032, c], [r + 0.014, y - 0.026, c], [r + 0.014, y + 0.026, c], [r, y + 0.032, c]], { sides: 36 });
// Both pads share a rounded rectangular outline with raised piping.
function cushion(s, y, z, width, height, cloth, upright) {
  const count = 24, first = s.pos.length / 3;
  const edge = v => Math.sign(v) * Math.pow(Math.abs(v), 0.32);
  const rings = [[0.91, 0, 0.56], [1, 0.05, 0.84], [1.01, 0.064, 1.1], [0.99, 0.073, 0.7],
    [0.95, 0.108, 0.94], [0.81, 0.138, 1.08], [0.55, 0.15, 1.12]];
  rings.forEach(([radius, depth, shade], row) => {
    const color = cloth.clone().multiplyScalar(shade);
    for (let i = 0; i < count; i++) {
      const a = TAU * i / count, u = edge(Math.cos(a)) * width * radius, v = edge(Math.sin(a)) * height * radius;
      const n = new THREE.Vector3(Math.cos(a) ** 3, Math.sin(a) ** 3, row < 3 ? 0.1 : row - 2).normalize();
      s.v(upright ? [u, y + v, z + depth] : [u, y + depth, z - v],
        upright ? n.toArray() : [n.x, n.z, -n.y], [0.5 + u * 0.035, 0.5 + v * 0.035], color);
      if (row) {
        const b = first + (row - 1) * count, j = b + i, k = b + (i + 1) % count;
        s.idx.push(j, k, j + count, k, k + count, j + count);
      }
    }
  });
  const last = first + (rings.length - 1) * count;
  for (let i = 1; i < count - 1; i++) s.idx.push(first, first + i + 1, first + i, last, last + i, last + i + 1);
}

const MAKE = {
  armchair(s, l, rand, [dark, wood, cloth]) {
    const brass = paint(l.brass), trim = wood.clone().lerp(brass, 0.35);
    s.beam([0, 0.425, 0], [0.49, 0.065, 0.425], dark);
    s.beam([0, 0.43, 0.424], [0.45, 0.042, 0.018], wood);
    s.beam([0, 0.448, 0.444], [0.425, 0.009, 0.005], brass);
    s.beam([0, 1, -0.393], [0.45, 0.52, 0.05], dark);
    s.beam([0, 1.504, -0.387], [0.48, 0.065, 0.078], wood);
    s.beam([0, 1.519, -0.307], [0.43, 0.02, 0.007], brass);
    for (const x of [-0.464, 0.464]) {
      for (const z of [-0.39, 0.375]) {
        const top = z < 0 ? 1.57 : 0.82;
        s.beam([x, top / 2, z], [0.053, top / 2, 0.055], wood);
        s.beam([x, 0.05, z], [0.065, 0.05, 0.067], dark);
        for (const h of [0.11, 0.37, top - 0.06]) s.beam([x, h, z], [0.06, 0.013, 0.063], trim);
      }
      s.beam([x, 1.575, -0.39], [0.069, 0.038, 0.07], trim);
      s.beam([x, 1.627, -0.39], [0.045, 0.015, 0.046], brass);
      s.beam([x, 0.821, 0.04], [0.072, 0.045, 0.435], wood);
      s.beam([x, 0.87, 0.04], [0.057, 0.009, 0.42], trim);
      s.beam([x, 0.82, 0.478], [0.028, 0.025, 0.007], brass);
    }
    cushion(s, 0.48, 0.068, 0.405, 0.38, cloth, false);
    cushion(s, 1.015, -0.36, 0.408, 0.438, cloth, true);
    return 'wood';
  },
  barrel(s, l, rand, [dark, mid, light]) {
    const R = l.wide * 0.86, H = l.high * 0.88, at = y => R * (0.8 + 0.2 * Math.sin(Math.PI * (0.08 + 0.84 * y / H))), rows = [];
    for (let i = 0; i <= 10; i++) { const y = H * i / 10; rows.push([at(y), y, mid, 0.014]); }
    s.lathe(rows, { staves: 16 });
    s.lathe([[at(H), H, light], [at(H) - 0.045, H, light], [at(H) - 0.05, H - 0.07, dark]], { sides: 32 });
    s.under(at(0) - 0.005, 0.012, dark);
    s.disc(at(H) - 0.048, H - 0.06, mid.clone().lerp(light, 0.35), { boards: 6 });
    for (const k of [0.06, 0.27, 0.73, 0.94]) hoop(s, at(H * k) + 0.002, H * k, paint(IRON));
    return 'wood';
  },
  tub(s, l, rand, [dark, mid, light]) {
    const R = l.wide * 0.9, H = l.high * 0.74, at = y => R * (0.76 + 0.24 * y / H);
    s.lathe([0, 0.25, 0.5, 0.75, 1].map(k => [at(H * k), H * k, mid, 0.013]), { staves: 14 });
    s.lathe([[at(H), H, light], [at(H) - 0.05, H, light]], { sides: 32 });
    s.lathe([[at(H) - 0.05, H, mid], [at(H * 0.12) - 0.05, H * 0.12, dark]], { inward: true, sides: 32 });
    s.under(at(0) - 0.005, 0.012, dark);
    if (l.model === 'tubful') s.disc(at(H * 0.8) - 0.045, H * 0.8, paint([44, 62, 72])); else s.disc(at(H * 0.12) - 0.04, H * 0.12, dark.clone().multiplyScalar(0.7), { boards: 5 });
    for (const k of [0.2, 0.72]) hoop(s, at(H * k) + 0.002, H * k, paint(IRON));
    return 'wood';
  },
  pot(s, l, rand, [dark, mid, light]) {
    const R = l.wide * 0.88, H = l.high * 0.88, body = [[0.42, 0], [0.5, 0.03], [0.68, 0.18], [0.88, 0.36], [0.99, 0.55], [0.97, 0.68], [0.82, 0.8], [0.66, 0.87], [0.6, 0.91], [0.64, 0.95], [0.72, 0.985], [0.7, 1], [0.6, 1], [0.54, 0.94]];
    s.lathe(body.map(([r, y]) => [R * r, H * y, y > 0.6 && y < 0.82 ? light.clone().lerp(mid, 0.5) : mid.clone().lerp(dark, y < 0.3 ? 0.4 : 0)]), { sides: 40 });
    s.lathe([[R * 0.54, H * 0.94, dark], [R * 0.75, H * 0.7, dark.clone().multiplyScalar(0.3)]], { inward: true, sides: 32 });
    s.under(R * 0.42, 0.008, dark);
    s.disc(R * 0.76, H * 0.7, new THREE.Color(0.012, 0.01, 0.008));
    return 'clay';
  },
  stump(s, l, rand, [dark, mid, light]) {
    const R = l.wide * 0.66, H = l.high * 0.68, turn = rand() * 6, lobes = (t, y) => 1 + (y > 5 ? 0.05 : 0.05 + 0.85 * Math.max(0, 1 - y / H * 1.5) ** 2 * (0.35 + 0.65 * Math.max(0, Math.cos(t * 5 + turn)))) * Math.cos(t * 3 + turn * 2 + (y > 5 ? 0 : 0)) ** 2;
    s.lathe([-0.05, 0.04, 0.12, 0.25, 0.5, 0.8, 1].map(k => [R * (1 + 0.18 * (1 - Math.max(0, k))), H * k, dark.clone().lerp(mid, 0.4 + 0.4 * Math.max(0, k)), 0.018]), { staves: 18, lobes });
    s.disc(R, H, light, { lobes, rings: j => (j >= 9 ? dark : light.clone().lerp(mid, j % 2 ? 0.55 : 0)) });
    return 'wood';
  },
  rock(s, l, rand, tones) {
    const R = l.wide, H = l.high * 0.8;
    s.rock([-R * 0.12, H * 0.38, -R * 0.1], [R * 0.72, H * 0.62, R * 0.66], rand, tones);
    s.rock([R * 0.48, H * 0.2, R * 0.3], [R * 0.46, H * 0.36, R * 0.44], rand, tones, 13);
    s.rock([-R * 0.5, H * 0.14, R * 0.38], [R * 0.4, H * 0.28, R * 0.36], rand, tones, 12);
    return 'stone';
  },
  boulder(s, l, rand, tones) {
    const R = l.wide, H = l.high * 0.86;
    s.rock([0, H * 0.4, 0], [R * 0.78, H * 0.62, R * 0.74], rand, tones, 18);
    s.rock([R * 0.5, H * 0.12, R * 0.34], [R * 0.42, H * 0.28, R * 0.38], rand, tones, 12);
    s.rock([-R * 0.52, H * 0.16, -R * 0.2], [R * 0.4, H * 0.32, R * 0.42], rand, tones, 12);
    return 'stone';
  },
  crate(s, l, rand, [dark, mid, light]) {
    const R = Math.min(l.wide, 0.75) * 0.88, F = R * 0.17, D = R * 0.07, tone = c => c.clone().multiplyScalar(0.85 + 0.3 * rand());
    const m = new THREE.Matrix4();
    for (let f = 0; f < 5; f++) {
      const turn = f < 4 ? new THREE.Matrix4().makeRotationY(f * Math.PI / 2) : new THREE.Matrix4().makeRotationX(-Math.PI / 2), put = (x, y, z, half, c, tilt = 0) => {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(turn);
        s.beam([p.x, p.y + R, p.z], half, c, m.copy(turn).multiply(new THREE.Matrix4().makeRotationZ(tilt)).clone());
      };
      // (boards behind, a frame round them and one or two across)
      const n = 5, w = (R - F * 0.5) * 2 / n;
      for (let i = 0; i < n; i++) put(-R + F * 0.5 + w * (i + 0.5), 0, R - D * 1.8, [w / 2 - 0.006, R - F * 0.5, D * 0.5], tone(mid.clone().lerp(dark, 0.45)));
      for (const k of [-1, 1]) { put(k * (R - F / 2), 0, R - D / 2, [F / 2, R, D / 2 + (f === 4 ? 0.003 : 0)], tone(light)); put(0, k * (R - F / 2), R - D / 2 + 0.002, [R - F, F / 2, D / 2], tone(light)); }
      if (f < 4) for (const k of l.model === 'crate' ? [-1, 1] : [1]) put(0, 0, R - D * 0.9 + k * 0.004, [F * 0.42, (R - F) * 1.36, D * 0.4], tone(light), k * Math.PI / 4);
    }
    return 'wood';
  },
  bin(s, l, rand, [dark, mid, light]) {
    const R = Math.min(l.wide, 0.75) * 0.9, H = l.high * 0.56, F = 0.045, tone = c => c.clone().multiplyScalar(0.82 + 0.34 * rand());
    for (let f = 0; f < 4; f++) {
      const turn = new THREE.Matrix4().makeRotationY(f * Math.PI / 2), put = (x, y, z, half, c) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(turn); s.beam([p.x, p.y, p.z], half, c, turn); };
      for (let i = 0; i < 6; i++) put(-R + F + (R - F) * (i + 0.5) / 3, H / 2, R - F * 1.2, [(R - F) / 6 - 0.006, H / 2 - 0.02, F * 0.4], tone(dark.clone().lerp(mid, 0.5)));
      put(0, H - 0.05, R - F * 0.4, [R, 0.055, F * 0.5], tone(light)); put(0, 0.07, R - F * 0.4, [R, 0.055, F * 0.5], tone(mid)); put(R - 0.05, H / 2, R - F * 0.4 + 0.003, [0.05, H / 2, F * 0.5], tone(light));
    }
    const full = l.model === 'bin' && l.upper.length > 4;
    s.beam([0, full ? H * 0.72 : 0.04, 0], [R - F * 1.5, 0.02, R - F * 1.5], dark.clone().multiplyScalar(0.4));
    if (full) for (let i = 0; i < 70; i++) {
      const c = l.upper[Math.floor(rand() * l.upper.length)], r = 0.062 + 0.025 * rand(), x = (rand() * 2 - 1) * (R - 0.14), z = (rand() * 2 - 1) * (R - 0.14), y = H * 0.74 + r * 0.6 + 0.13 * rand() * (1 - Math.max(Math.abs(x), Math.abs(z)) / R);
      const g = new THREE.IcosahedronGeometry(r, 1), p = g.getAttribute('position'), n = new THREE.Vector3(), base = s.pos.length / 3, tint = paint(c.map(v => Math.max(v, 38)));
      for (let k = 0; k < p.count; k++) { n.fromBufferAttribute(p, k); s.v([x + n.x, y + n.y * 0.92, z + n.z], n.clone().normalize().toArray(), [0, 0], tint); s.idx.push(base + k); }
      g.dispose();
    }
    return 'wood';
  },
  well(s, l, rand, [dark, mid, light]) {
    const R = l.wide * 0.96, H = l.high * 0.62, n = 12;
    for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) {
      const t = (i + (c & 1) * 0.5) / n * TAU, r = R - 0.13 - (rand() * 0.02), turn = new THREE.Matrix4().makeRotationY(-t), last = c === 2;
      s.beam([Math.cos(t) * r, H * (c + 0.5) / 3, Math.sin(t) * r], [last ? 0.15 : 0.13, H / 6 - 0.006, r * Math.PI / n - 0.008], (last ? light : mid).clone().multiplyScalar(0.78 + 0.36 * rand()), turn);
    }
    s.lathe([[R - 0.27, H * 0.98, dark], [R - 0.27, 0.05, dark.clone().multiplyScalar(0.12)]], { inward: true });
    s.lathe([[R - 0.03, 0, dark], [R - 0.03, H * 0.97, dark]]);
    s.disc(R - 0.26, H * 0.3, new THREE.Color(0.008, 0.014, 0.02));
    return 'stone';
  },
  grave(s, l, rand, [dark, mid, light]) {
    const W = l.wide * 0.72, H = l.high * 0.86, D = 0.13, n = 14, c = mid;
    s.beam([0, 0.06, 0], [W * 1.24, 0.08, D * 2.1], light); s.beam([0, 0.18, 0], [W * 1.1, 0.06, D * 1.6], mid);
    const top = H - W * 0.8, edge = [[-W, 0.2], [-W, top], ...Array.from({ length: n - 1 }, (_, i) => { const t = Math.PI * (1 - (i + 1) / n); return [Math.cos(t) * W, top + Math.sin(t) * W * 0.8]; }), [W, top], [W, 0.2]];
    for (let i = 0; i < edge.length - 1; i++) { const [a, b] = edge[i], [e, f] = edge[i + 1]; s.tri([a, b, -D], [a, b, D], [e, f, D], light); s.tri([a, b, -D], [e, f, D], [e, f, -D], light); }
    for (const z of [-1, 1]) for (let i = 0; i < edge.length - 1; i++) { const [a, b] = edge[i], [e, f] = edge[i + 1], m = [0, top * 0.7, z * D]; if (z > 0) s.tri(m, [e, f, D], [a, b, D], c); else s.tri(m, [a, b, -D], [e, f, -D], c); }
    // (lines cut in it)
    for (let i = 0; i < 4; i++) s.beam([0, H * (0.66 - i * 0.1), D], [W * (0.62 - 0.12 * (i % 2)), 0.012, 0.006], dark.clone().multiplyScalar(0.5));
    return 'stone';
  },
  cross(s, l, rand, [dark, mid, light]) {
    const H = l.high * 0.94, W = l.wide * 0.9, tone = c => c.clone().multiplyScalar(0.85 + 0.3 * rand());
    s.beam([0, H / 2, 0], [0.065, H / 2, 0.055], tone(dark.clone().lerp(mid, 0.3))); s.beam([0, H * 0.7, 0.03], [W, 0.06, 0.05], tone(dark.clone().lerp(mid, 0.3)), new THREE.Matrix4().makeRotationZ(0.04));
    for (const k of [-1, 1]) s.beam([0, H * 0.7, 0.035], [0.022, 0.12, 0.065], light, new THREE.Matrix4().makeRotationZ(k * 0.78));
    s.rock([0, 0, 0], [W * 0.95, 0.24, W * 0.8], rand, [mid, light, light], 26);
    return 'wood';
  },
};
MAKE.tubful = MAKE.tub; MAKE.darkcrate = MAKE.crate; MAKE.emptybin = MAKE.bin;
export const MODELS = Object.keys(MAKE);
// Multi-tile models need a verified footprint. A single sprite passed to
// readProp does not supply a depth, style or layout.
const fixedModels = { stall: buildStall, cargo: buildCargo, scenery: buildScenery };
// look: readProp's -> { wood (its geometry), leaves: null, skin (which material), high, thick, wide, kind }
export function propModel(look, seed = 1) {
  const s = new Solid(), tones = [paint(look.dark), paint(look.mid), paint(look.light)];
  const build = fixedModels[look.model];
  const skin = build ? build(s, look, tones) : MAKE[look.model](s, look, dice(seed + 5), tones);
  const g = s.build();
  return { wood: g, leaves: null, skin, high: g.boundingBox.max.y, thick: look.wide, wide: look.wide, kind: 'prop', bark: tones[1] };
}
// what stays standing of one that is broken: its own lower part, torn along the top; hollow ones are open
const SOLID = ['rock', 'boulder', 'stump', 'grave', 'cross', 'well'];
export function wreckOf(model, look, { seed = 1, burnt = false } = {}) {
  const g = model.wood.toNonIndexed(), p = g.getAttribute('position'), c = g.getAttribute('color'), H = model.high, solid = SOLID.includes(look.model), keep = [];
  // (torn board by board, so that what is one board breaks at one height)
  const tear = (x, z) => { const t = Math.floor((Math.atan2(z, x) / TAU + 0.5) * 16), v = Math.sin(t * 12.9 + seed * 4.7) * 43758.5; return H * (0.1 + 0.3 * (v - Math.floor(v)) ** 1.5); };
  for (let i = 0; i < p.count; i += 3) {
    const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, top = tear(mx, mz);
    if (!solid && Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) >= top) continue;
    for (let k = i; k < i + 3; k++) { p.setY(k, Math.min(p.getY(k), solid ? tear(p.getX(k), p.getZ(k)) : top)); keep.push(k); if (burnt) c.setXYZ(k, c.getX(k) * 0.16, c.getY(k) * 0.15, c.getZ(k) * 0.15); }
  }
  g.setIndex(keep);
  const out = g.toNonIndexed();
  g.dispose();
  smooth(out); out.computeBoundingSphere();
  return out;
}
// (a crate stands square to the ways of the map, or nearly; a grave looks the way it was drawn)
export const turnOf = (model, k) => (['grave', 'cross', 'armchair'].includes(model) ? 0 : ['crate', 'darkcrate', 'bin', 'emptybin'].includes(model) ? (k - 0.5) * 0.22 : k * TAU);

let art = null;
function propArt() {
  if (art || typeof document === 'undefined') return art;
  const N = 128, make = draw => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d'), rand = dice(7), d = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = Math.max(0, Math.min(255, draw(x / N * TAU, y / N * TAU, rand))); d.data.set([v, v, v, 255], (y * N + x) * 4); }
    g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  };
  // (grain along v; blotches and pits; the turning of the wheel)
  return art = {
    wood: make((u, v, r) => 214 + 26 * Math.sin(u * 9 + 1.6 * Math.sin(v + 2 * Math.sin(u))) + 16 * Math.sin(u * 23 + Math.sin(v * 2)) + 22 * (r() - 0.5)),
    stone: make((u, v, r) => 212 + 16 * Math.sin(u * 2 + 2 * Math.sin(v * 3)) + 14 * Math.sin(v * 5 + 2 * Math.sin(u * 4)) + 52 * (r() - 0.5) - (r() < 0.03 ? 50 : 0)),
    clay: make((u, v, r) => 226 + 9 * Math.sin(v * 11) + 8 * Math.sin(u * 3 + 2 * Math.sin(v * 2)) + 16 * (r() - 0.5)),
  };
}
// Character sprites dispose their own maps on page changes. Share the
// generated grain image without giving a sprite the grove's texture handle.
export const propGrain = skin => propArt()?.[skin]?.clone() || null;

// the dark there is under a thing, whatever the light
let dim = null;
export function footDark() {
  if (!dim && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 10, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,0.62)'); r.addColorStop(0.55, 'rgba(0,0,0,0.42)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    dim = new THREE.CanvasTexture(c);
  }
  return worldFx(new THREE.MeshBasicMaterial({ map: dim, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'map');
}
export function propMaterials() {
  const a = propArt() || {};
  return Object.fromEntries(['wood', 'stone', 'clay'].map(k => [k, worldFx(new THREE.MeshLambertMaterial({ map: a[k] || null, vertexColors: true, side: THREE.DoubleSide }), 'map')]));
}

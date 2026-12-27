import { kernel, emitMasonry } from './destruction-cpu.js';
// How a building of loose stones (world/stones.js) looks: one even wall of masonry, planks or tiles while it is whole, and
// torn stone where it is not. The stones share their corners, and inside a wall those are pushed about, so what is left of
// one after a blow has no two pieces alike and no straight edge - and what came off fits it exactly. On the outside the
// corners only slide within the face: a whole wall is flat, and no joint shows where it may one day break.
import * as THREE from 'three';
import { whole } from '../core/bit-by-bit.js';
import { STONE, carve } from './severing.js';
import { STAIN_PARS, STAIN_GLOW, wears } from './stains.js';

const tones = [[0x9a958b, 0xa39d92, 0x918c83], [0x94683f, 0x8a5f38, 0x9c7046], [0x9a4a38, 0xa35240, 0x8f4232], [0xe6e0d2, 0xddd6c7, 0xeee8dc], [0x3c3842, 0x37333d, 0x443f4b]];
const inside = [0xa29d95, 0xc79a62, 0xb0644c, 0xf0ebe0, 0x575060];                    // (freshly broken: paler than the face)
const shades = tones.map(set => set.map(c => new THREE.Color(c))), raw = inside.map(c => new THREE.Color(c));
export const LOOKS = tones.length;
export const WHOLE = 0, TORN = LOOKS, CRACKED = LOOKS * 2;                             // where each set of materials starts

// (which of the pictures each of those is drawn with: five faces, broken stone, splinters, the five faces cracked)
const SHEETS = [0, 1, 2, 3, 4, 5, 6, 5, 5, 5, 7, 8, 9, 10, 11];

const TILE = [2, 2, 1.5, 3, 3], ROUGH = 1.25;                                         // m one picture covers: faces, torn stone
const SHIFT = 0.17, CHIP = 0.1;                                                       // m a corner moves; the middle of a torn edge

const hash = (x, y, z, n) => { let h = Math.imul(x + 911, 73856093) ^ Math.imul(y + 577, 19349663) ^ Math.imul(z + 331, 83492791) ^ Math.imul(n + 7, 2654435761); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// the colour of a loose piece of a stone
const tone = new THREE.Color();
export function pieceTone(s, n = 0) {
  return tone.copy(raw[s.mat]).lerp(shades[s.mat][0], hash(s.i, s.k, s.j, n) * 0.8).multiplyScalar(0.72 + 0.34 * hash(s.i, s.k, s.j, n + 1));
}

const RIM = [0, 0, 1, 0, 2, 0, 2, 1, 2, 2, 1, 2, 0, 2, 0, 1];
// stones: those to draw. now(i, j, k, s): a stone is there with them (s: the one built there); was(i, j, k): the stone that was built there, if any.
// at: what the drawing is measured from (m). The faces are sorted into groups, one a material (WHOLE / TORN / CRACKED + mat)
export const stoneGeometry = (...args) => whole(stoneSheet(...args));
// ... a few stones at a time (core/bit-by-bit.js)
export function* stoneSheet(stones, now, was, at = { x: 0, y: 0, z: 0 }) {
  // (thousands of faces in a frame when a house falls: a point is a number, and what is known of it lies in these lists)
  const known = new Map(), sets = new Map(), P = [], GONE = [], DARK = [];
  // a point of the lattice, in half stones: a corner, the middle of an edge or of a face
  const point = (x, y, z, floor) => {
    const key = x + 1 + (y + 1) * 1100 + (z + 1) * 1100 * 400, had = known.get(key);
    if (had !== undefined) return had;
    // (the up to eight stones about it: `there`, bits a b d for x, y, z)
    const ox = x & 1, oy = y & 1, oz = z & 1, odd = ox + oy + oz;
    let gone = false, roof = false, there = 0;
    for (let a = 0; a <= 1 - ox; a++) for (let b = 0; b <= 1 - oy; b++) for (let d = 0; d <= 1 - oz; d++) {
      const i = ox ? (x - 1) / 2 : x / 2 - 1 + a, k = oy ? (y - 1) / 2 : y / 2 - 1 + b, j = oz ? (z - 1) / 2 : z / 2 - 1 + d, s = was(i, j, k);
      if (!s) continue;
      there |= 1 << (a * 4 + b * 2 + d);
      if (s.mat === 2) roof = true;
      if (!gone && !now(i, j, k, s)) gone = true;
    }
    // (it moves only along what it does not bound)
    const fx = ox || (there & 15) === there >> 4, fy = oy || (there & 51) === (there >> 2 & 51), fz = oz || (there & 85) === (there >> 1 & 85);
    let qx, qy, qz;
    if (!odd) {
      qx = x / 2 * STONE; qy = floor + y / 2 * STONE; qz = z / 2 * STONE;
      // (a roof's courses are laid like steps: their outer edges come down to make one slope)
      if (roof && !(there & 204) && !(there & 17) !== !(there & 34)) qy -= STONE;
      const k = SHIFT * (roof ? 0.4 : 1);
      if (fx) qx += (hash(x, y, z, 0) * 2 - 1) * k;
      if (fy) qy += (hash(x, y, z, 1) * 2 - 1) * k;
      if (fz) qz += (hash(x, y, z, 2) * 2 - 1) * k;
    } else {
      const n = 1 << odd;
      qx = qy = qz = 0;
      for (let a = -ox; a <= ox; a += 2) for (let b = -oy; b <= oy; b += 2) for (let d = -oz; d <= oz; d += 2) { const o = point(x + a, y + b, z + d, floor) * 3; qx += P[o] / n; qy += P[o + 1] / n; qz += P[o + 2] / n; }
      if (gone) {
        if (fx) qx += (hash(x, y, z, 0) * 2 - 1) * CHIP;
        if (fy) qy += (hash(x, y, z, 1) * 2 - 1) * CHIP;
        if (fz) qz += (hash(x, y, z, 2) * 2 - 1) * CHIP;
      }
    }
    const id = GONE.length;
    P.push(qx, qy, qz); GONE.push(gone); DARK.push(hash(x, y, z, 5)); known.set(key, id);
    return id;
  };
  const colour = new THREE.Color(), rim = [0, 0, 0, 0, 0, 0, 0, 0];
  // A stone contributes at most 26 lattice points including shared
  // corners. Keep a bounded command list. Cut faces retain their cap UVs.
  const batch = kernel && stones.length>=48 && stones.length<=3072 && !stones.some(s=>s.parts);
  const shade = (v,torn) => torn ? 0.6 + 0.42*DARK[v] : GONE[v] ? 0.74 : 1;
  const tri = (set, a, b, c, ax, size, torn) => {
    if (batch) {
      (set.jobs ||= []).push(a*3,b*3,c*3,ax,size,colour.r,colour.g,colour.b,
        shade(a,torn),shade(b,torn),shade(c,torn));
      return;
    }
    const A = a * 3, B = b * 3, C = c * 3, x1 = P[B] - P[A], y1 = P[B + 1] - P[A + 1], z1 = P[B + 2] - P[A + 2], x2 = P[C] - P[A], y2 = P[C + 1] - P[A + 1], z2 = P[C + 2] - P[A + 2];
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, l = Math.hypot(nx, ny, nz);
    if (l < 1e-5) return;
    for (let n = 0; n < 3; n++) {
      const v = n === 0 ? a : n === 1 ? b : c, V = v * 3, k = torn ? 0.6 + 0.42 * DARK[v] : GONE[v] ? 0.74 : 1;
      set.pos.push(P[V] - at.x, P[V + 1] - at.y, P[V + 2] - at.z); set.nor.push(nx / l, ny / l, nz / l);
      set.uv.push(P[ax === 0 ? V + 2 : V] / size, P[ax === 1 ? V + 2 : V + 1] / size);
      set.col.push(colour.r * k, colour.g * k, colour.b * k);
    }
  };
  // one a blade went through: its own faces cut off along its planes, and the smooth wound
  const severed = s => {
    const X = s.i * 2, Y = s.k * 2, Z = s.j * 2, faces = [], at3 = n => [P[n * 3], P[n * 3 + 1], P[n * 3 + 2]];
    for (let a = 0; a < 3; a++) for (let sign = 1; sign >= -1; sign -= 2) {
      const ni = a === 0 ? s.i + sign : s.i, nk = a === 1 ? s.k + sign : s.k, nj = a === 2 ? s.j + sign : s.j, by = nk < 0 ? undefined : was(ni, nj, nk), out = sign > 0 ? 2 : 0;
      const place = (u, v) => at3(a === 0 ? point(X + out, Y + u, Z + v, s.floor) : a === 1 ? point(X + v, Y + out, Z + u, s.floor) : point(X + u, Y + v, Z + out, s.floor));
      const line = [], mid = place(1, 1);
      for (let i = 0; i < 8; i++) line.push(place(RIM[(sign < 0 ? 7 - i : i) * 2], RIM[(sign < 0 ? 7 - i : i) * 2 + 1]));
      const hid = nk < 0 || !!by && now(ni, nj, nk, by), look = hid ? -1 : (by ? TORN : s.hurt ? CRACKED : WHOLE) + s.mat;
      for (let i = 0; i < 8; i++) faces.push({ line: [mid, line[i], line[(i + 1) & 7]], look, a, torn: !!by });
    }
    for (const part of s.parts) for (const f of carve(faces, part, (line, q) => ({ line, look: TORN + s.mat, a: Math.abs(q[1]) > 0.6 ? 1 : Math.abs(q[0]) > Math.abs(q[2]) ? 0 : 2, torn: true, n: q }))) {
      if (f.look < 0) continue;
      let set = sets.get(f.look);
      if (!set) sets.set(f.look, set = { pos: [], nor: [], uv: [], col: [] });
      const size = f.torn ? ROUGH : TILE[s.mat], [A] = f.line;
      if (f.torn) { colour.copy(raw[s.mat]); if (f.n) colour.lerp(shades[s.mat][0], 0.25 + 0.2 * hash(s.i, s.k, s.j, 3)); } else { const set3 = shades[s.mat]; colour.copy(set3[Math.floor(hash(s.i >> 1, s.k >> 1, s.j >> 1, 9) * 3)]).lerp(set3[0], 0.5); }
      for (let i = 1; i + 1 < f.line.length; i++) {
        const B = f.line[i], C = f.line[i + 1];
        let nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-6) continue;
        const turn = f.n && nx * f.n[0] + ny * f.n[1] + nz * f.n[2] < 0;
        nx /= l; ny /= l; nz /= l; if (f.n) [nx, ny, nz] = f.n;
        for (const V of turn ? [A, C, B] : [A, B, C]) {
          set.pos.push(V[0] - at.x, V[1] - at.y, V[2] - at.z); set.nor.push(nx, ny, nz);
          set.uv.push(V[f.a === 0 ? 2 : 0] / size, V[f.a === 1 ? 2 : 1] / size); set.col.push(colour.r, colour.g, colour.b);
        }
      }
    }
  };
  let done = 0;
  for (const s of stones) {
    if (!(++done % 16)) yield;
    if (s.parts) { severed(s); continue; }
    for (let a = 0; a < 3; a++) for (let sign = 1; sign >= -1; sign -= 2) {
      const ni = a === 0 ? s.i + sign : s.i, nk = a === 1 ? s.k + sign : s.k, nj = a === 2 ? s.j + sign : s.j;
      if (nk < 0) continue;
      const by = was(ni, nj, nk), torn = !!by;
      if (torn && now(ni, nj, nk, by)) continue;
      const look = (torn ? TORN : s.hurt ? CRACKED : WHOLE) + s.mat;
      let set = sets.get(look);
      if (!set) sets.set(look, set = { pos: [], nor: [], uv: [], col: [] });
      // (its corners and the middles of its edges, going round; the way they go is the other side's turned round)
      const X = s.i * 2, Y = s.k * 2, Z = s.j * 2, out = sign > 0 ? 2 : 0;
      const place = (u, v) => (a === 0 ? point(X + out, Y + u, Z + v, s.floor) : a === 1 ? point(X + v, Y + out, Z + u, s.floor) : point(X + u, Y + v, Z + out, s.floor));
      for (let i = 0; i < 8; i++) rim[sign < 0 ? 7 - i : i] = place(RIM[i * 2], RIM[i * 2 + 1]);
      if (torn) colour.copy(raw[s.mat]);
      else { const set3 = shades[s.mat]; colour.copy(set3[Math.floor(hash(s.i >> 1, s.k >> 1, s.j >> 1, 9) * 3)]).lerp(set3[0], 0.5); if (s.mat !== 2 && s.k < 2) colour.multiplyScalar(0.86 + 0.07 * s.k); }
      const size = torn ? ROUGH : TILE[s.mat], odd = sign < 0 ? 0 : 1, c = 1 - odd;
      if (torn || GONE[rim[odd]] || GONE[rim[odd + 2]] || GONE[rim[odd + 4]] || GONE[rim[odd + 6]]) {
        const mid = place(1, 1);
        for (let i = 0; i < 8; i++) tri(set, mid, rim[i], rim[(i + 1) & 7], a, size, torn);
      } else { tri(set, rim[c], rim[c + 2], rim[c + 4], a, size, false); tri(set, rim[c], rim[c + 4], rim[c + 6], a, size, false); }
    }
  }
  if (done >= 48) yield;
  if (batch) emitMasonry(sets,P,at);
  const g = new THREE.BufferGeometry(), lists = [...sets], total = lists.reduce((n, [, l]) => n + l.pos.length, 0);
  const pos = new Float32Array(total), nor = new Float32Array(total), col = new Float32Array(total), uv = new Float32Array(total / 3 * 2), looks = new Uint8Array(total / 3);
  let n = 0;
  for (const [look, l] of lists) {
    pos.set(l.pos, n * 3); nor.set(l.nor, n * 3); col.set(l.col, n * 3); uv.set(l.uv, n * 2);
    g.addGroup(n, l.pos.length / 3, look); looks.fill(SHEETS[look], n, n + l.pos.length / 3); n += l.pos.length / 3;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('look', new THREE.BufferAttribute(looks, 1));
  g.computeBoundingSphere();
  return g;
}

// ---- the pictures: grey, coloured by each stone. All go on without a seam ----------------------------------
const N = 128;
function grey(paint, seed) {
  const v = new Float32Array(N * N).fill(214);
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), wrap = n => ((n % N) + N) % N;
  const px = { rand, get: (x, y) => v[wrap(y) * N + wrap(x)], set: (x, y, n) => { v[wrap(y) * N + wrap(x)] = n; }, add: (x, y, n) => { v[wrap(y) * N + wrap(x)] += n; } };
  paint(px);
  return v;
}
function picture(paint, seed) {
  const cv = document.createElement('canvas'), v = grey(paint, seed);
  cv.width = cv.height = N;
  const g = cv.getContext('2d'), img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const n = Math.max(0, Math.min(255, v[i])); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = n; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 4;
  return t;
}
const grain = (p, much) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) p.add(x, y, (p.rand() - 0.5) * much); };
const stains = (p, count, r, much) => { for (let i = 0; i < count; i++) { const cx = p.rand() * N, cy = p.rand() * N, R = r * (0.4 + p.rand()), k = (p.rand() - 0.5) * much; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y) / R; if (d < 1) p.add(Math.round(cx + x), Math.round(cy + y), k * (1 - d)); } } };
// blocks in courses, each with its own shade, a light upper edge and a dark lower one
const courses = (rows, long, joint) => p => {
  grain(p, 26); stains(p, 40, 12, 40);
  let y = 0;
  for (const h of rows) {
    const cuts = []; let x = p.rand() * long;
    const start = x;
    while (x < start + N - long * 0.6) { cuts.push(Math.round(x)); x += long * (0.7 + 0.7 * p.rand()); }
    cuts.forEach((from, n) => {
      const to = n + 1 < cuts.length ? cuts[n + 1] : cuts[0] + N, k = (p.rand() - 0.5) * 38;
      for (let b = y; b < y + h; b++) for (let a = from; a < to; a++) {
        const edge = Math.min(a - from, to - 1 - a, b - y, y + h - 1 - b), corner = Math.min(a - from, to - 1 - a) + Math.min(b - y, y + h - 1 - b) < 2;
        p.add(a, b, k + (edge < 1 || corner ? -joint : b - y === 1 ? 20 : y + h - 2 === b ? -22 : 0));
      }
    });
    y += h;
  }
};
const planks = p => {
  for (let row = 0; row < 8; row++) {
    const k = (p.rand() - 0.5) * 44, end = Math.floor(p.rand() * N), waves = [p.rand() * 6, p.rand() * 6];
    for (let b = 0; b < 16; b++) for (let a = 0; a < N; a++) {
      const line = Math.sin(b * 1.7 + waves[0] + Math.sin(a / N * 6.283 + waves[1]) * 1.6);
      p.add(a, row * 16 + b, k + line * 13 + (b === 0 || a === end ? -95 : b === 15 ? -34 : b === 1 ? 16 : 0));
    }
    for (const o of [3, 13]) { p.add(end + 4, row * 16 + o, -70); p.add(end - 4, row * 16 + o, -70); }
  }
  grain(p, 22);
};
const tiles = p => {
  for (let row = 0; row < 8; row++) for (let n = 0; n < 8; n++) {
    const k = (p.rand() - 0.5) * 54, x0 = n * 16 + (row & 1) * 8;
    for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
      const side = Math.abs(a - 7.5), low = side > 5 && b < (side - 5) * 1.6;       // (rounded at the lower end)
      p.add(x0 + a, row * 16 + b, k + (low ? -92 : side > 7 ? -48 : b < 2 ? 12 : b > 12 ? -40 : 0) - side * 2);
    }
  }
  grain(p, 24);
};
const broken = p => {
  stains(p, 90, 16, 70); stains(p, 260, 4, 80); grain(p, 34);
};
const splinters = p => {
  for (let x = 0; x < N; x++) { const k = (p.rand() - 0.5) * 80, from = p.rand() * N, n = 20 + p.rand() * 80; for (let y = 0; y < n; y++) p.add(x, Math.floor(from + y), k); }
  grain(p, 40);
};
// lines that wander and fork, dark with a pale lower lip
const cracks = count => p => {
  const walk = (x, y, a, n, w) => {
    for (let i = 0; i < n; i++) {
      if (p.rand() < 0.22) a += (p.rand() - 0.5) * 2; x += Math.cos(a); y += Math.sin(a);
      for (let b = 0; b < w; b++) p.set(Math.round(x) + b, Math.round(y), 62);
      p.add(Math.round(x), Math.round(y) - 1, 24);
      if (n > 14 && p.rand() < 0.045) walk(x, y, a + (p.rand() < 0.5 ? -1 : 1) * (0.6 + p.rand()), n * 0.45, 1);
    }
  };
  for (let i = 0; i < count; i++) walk(p.rand() * N, p.rand() * N, p.rand() * 6.28, 34 + p.rand() * 40, 1 + (i & 1));
};
// broken stone by itself, for what lies in a hole in a wall (combat/breach.js)
let torn = null;
export const tornPicture = () => torn ||= picture(broken, 77);
// all of them in one stack, so that a building is drawn at once and not once for each of its looks
function stack(paints) {
  const px = new Uint8Array(N * N * 4 * paints.length).fill(255);
  // (the lowest row first, as a canvas is laid on)
  paints.forEach(([paint, seed], n) => { const v = grey(paint, seed); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.fill(Math.max(0, Math.min(255, v[(N - 1 - y) * N + x])), ((n * N + y) * N + x) * 4, ((n * N + y) * N + x) * 4 + 3); });
  const t = new THREE.DataArrayTexture(px, N, N, paints.length);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
let made = null, atlas = null;
// Reuse the same generated pixels for WebGL and the native WebGPU pass.
export function masonryAtlas() {
  if (atlas) return atlas;
  const marble = courses([42, 44, 42], 62, 40), faces = [courses([24, 28, 22, 30, 24], 38, 92), planks, tiles, marble, marble];
  return atlas = stack([...faces.map((f, i) => [f, 11 + i]), [broken, 77], [splinters, 33], ...faces.map((f, i) => [p => { f(p); cracks(i === 1 ? 3 : 4)(p); }, 11 + i])]);
}
// the material of every stone; shared, made once
export function masonry() {
  if (made) return made;
  const sheets = { value: masonryAtlas() };
  const m = made = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.userData.solidMasonry = true;
  m.defines = { USE_UV: '' };
  // (stained by where a stone was built, so that a mark goes with a piece that falls)
  m.onBeforeCompile = shader => {
    wears(shader); shader.uniforms.pictures = sheets;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float look;\nvarying float vLook;\nvarying vec3 vBuilt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBuilt = position; vLook = look;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2DArray pictures;\nvarying float vLook;\nvarying vec3 vBuilt;\n${STAIN_PARS}`)
      .replace('#include <map_fragment>', 'diffuseColor *= texture(pictures, vec3(vUv, floor(vLook + 0.5)));')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 stainGlow = vec3(0.0);\nif (stainCount > 0) stained(vBuilt, diffuseColor.rgb, stainGlow);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${STAIN_GLOW}`);
  };
  m.customProgramCacheKey = () => 'masonry';
  return m;
}

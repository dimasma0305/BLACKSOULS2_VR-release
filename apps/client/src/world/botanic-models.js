import * as THREE from 'three';

const [pine, green, lime, olive, mint, earth, coal, clay, lilac, stone, bark, straw, cream, honey, red,
  saffron, rose, pink, blue, mauve] = [
  0x143b20, 0x398034, 0x91be4d, 0x758536, 0x52956e, 0x332419, 0x3b372e, 0x9a482d, 0x824569,
  0x92877c, 0x634131, 0xd3af79, 0xfceac5, 0xfbbb3c, 0xbf1d37, 0xec6318, 0xcd246c, 0xff9aab,
  0x437bd5, 0xbc39c4,
].map(n => new THREE.Color(n));
const tau = Math.PI * 2;
const origin = [0, 0, 0];

function offset([x, y, z], a, reach, rise, side = 0) {
  return [x + reach * Math.cos(a) - side * Math.sin(a), y + rise, z + reach * Math.sin(a) + side * Math.cos(a)];
}

function stem(s, a, b, radius, color) {
  const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), half = dir.length() / 2;
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const start = s.pos.length;
  s.beam(a.map((v, i) => (v + b[i]) / 2), [radius, half, radius], color,
    new THREE.Matrix4().makeRotationFromQuaternion(turn));
  // Seat a tilted stalk flush against the planting surface.
  if (!a[1]) for (let i = start + 1; i < s.pos.length; i += 3) s.pos[i] = Math.max(0, s.pos[i]);
}

// Close the underside of each folded leaf or petal. Looking up from
// under a branch or splitting it exposes the darker reverse of its rib.
function leaf(s, base, a, reach, width, rise, arch, color, rib) {
  const at = (u, v, h) => offset(base, a, reach * u, h, width * v);
  const edge = [base, at(0.5, 1, arch), at(1, 0, rise), at(0.5, -1, arch)];
  const top = at(0.5, 0, arch + width * 0.48), under = at(0.5, 0, arch - width * 0.13);
  for (let j = 0; j < 4; j++) {
    const v = edge[j], w = edge[(j + 1) % 4];
    s.tri(v, w, top, j === 1 || j === 2 ? rib : color);
    s.tri(w, v, under, color);
  }
}

function rosette(s, base, k, scale) {
  const pair = [157, 165, 192, 223].includes(k), dense = k === 70 || k === 71;
  const count = pair ? 2 : dense ? 15 : k === 193 || k === 214 ? 9 : 6;
  const thin = k === 214 || k === 223, light = k === 199 || k === 192 ? mint : lime;
  for (let i = 0; i < count; i++) {
    const tier = i % 3;
    leaf(s, base, k + i * (pair ? Math.PI : 2.4), scale * (0.46 - tier * 0.084),
      scale * (thin ? 0.048 : 0.128), scale * (0.088 + tier * (k === 70 ? 0.19 : 0.139)), scale * (0.102 + tier * 0.054),
      i % 2 ? green : pine, tier ? light : green);
  }
}

function gardenFern(s) {
  // Two rooted fans share the drawing's footprint. Lobes grow smaller
  // towards the tip and the upper fronds stand more upright.
  for (const x of [-0.59, 0.59]) for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + x, base = [x, 0, 0], level = i % 3;
    const reach = 0.61 - level * 0.16, rise = 0.54 + level * 0.395;
    const at = f => offset(base, a, reach * f, rise * f);
    stem(s, base, at(1), 0.017, olive);
    for (const side of [-1, 1]) for (let n = 0; n < 4; n++) {
      const r = 0.34 - n * 0.061;
      leaf(s, at(0.29 + n * 0.19), a + side * 1.01, r, r * 0.35, 0.15, 0.12,
        pine, i % 3 ? green : mint);
    }
    leaf(s, at(0.91), a, 0.14, 0.06, 0.22, 0.17, green, lime);
  }
}

function gardenShrub(s, round, k, wide, deep) {
  const rows = Math.round(deep / 0.75), short = rows === 1;
  for (let row = 0; row < rows; row++) for (const side of [-1, 1]) {
    const base = [side * wide * 0.46, 0, (2 * row + 1 - rows) * deep / rows];
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4 + row + side, h = (0.88 + j * 0.26) * (short ? 0.48 : 1);
      const p = offset(base, a, 0.19, h);
      stem(s, base, p, 0.042, olive);
      leaf(s, p, a, 0.59, 0.28, -0.53 * (short ? 0.53 : 1), short ? 0.04 : 0.22, olive, j % 2 ? lime : green);
    }
    rosette(s, base, 70, 1.57);
  }
}

const cap = { 119: pink, 126: saffron, 127: clay, 220: straw, 242: honey, 243: bark, 251: straw };
function gardenMushroom(s, round, k) {
  const small = k === 126 || k === 242 || k === 243;
  const count = k === 127 || k === 119 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const h = (small ? 0.32 : 0.46) * (1 - i * 0.218);
    const [x, , z] = offset(origin, k + i * tau / count, (small ? 0.17 : 0.235) * (i ? 1 : 0.74), 0);
    // Continuous stalk, recessed gills and a rolled lip on the cap.
    round(s, x, 0, z, [[0, 0, bark], [0.174, 0, straw], [0.108, 0.56, cream], [0.42, 0.487, straw],
      [0.5, 0.55, cap[k]], [0.39, 0.84, cap[k]], [0.21, 0.971, cap[k]], [0, 1, cream]]
      .map(([r, y, color]) => [r * h, y * h, color]), 8);
  }
}

const petal = { 164: saffron, 194: mauve, 197: red, 203: pink, 204: saffron, 205: pink,
  206: rose, 207: cream, 211: blue, 212: blue, 215: cream, 231: cream, 233: red, 234: blue, 235: mauve, 238: pink };
function bouquet(s, round, k, base) {
  const bell = k === 215 || k === 231, star = k === 205 || k === 238;
  const tone = petal[k], count = star ? 1 : k === 207 || k === 204 ? 5 : 3;
  rosette(s, base, k, 0.98);
  for (let i = 0; i < count; i++) {
    const a = k + i * tau / count, h = 0.415 - (i % 3) * 0.06;
    const p = offset(base, a, star ? 0 : 0.241, h);
    stem(s, base, p, 0.018, green);
    for (let j = 0; j < 5; j++) {
      const angle = a + j * tau / 5;
      leaf(s, p, angle, star ? 0.335 : 0.168, star ? 0.118 : 0.079, bell ? -0.197 : 0.087,
        bell ? -0.02 : 0.076, tone, j % 2 && tone === pink ? rose : tone);
    }
    round(s, ...p, [[0, -0.02, olive], [0.068, 0.04, honey], [0, 0.116, cream]], 6);
  }
}

function vase(s, round, k) {
  const empty = k === 102, tiny = k === 188;
  const glaze = empty || k === 226 ? lilac : tiny || k === 227 ? clay : coal;
  const w = empty ? 0.492 : tiny ? 0.263 : 0.4, h = tiny ? 0.394 : 0.608;
  round(s, 0, 0, 0, [[0, 0, coal], [0.56, 0, coal], [0.64, 0.12, glaze], [0.89, 0.78, glaze],
    [1, 0.82, stone], [1, 0.95, glaze], [0.94, 1, stone], [0.83, 1, stone], [0.8, 0.87, coal],
    [empty ? 0.5 : 0.79, empty ? 0.16 : 0.837, earth], [0, empty ? 0.16 : 0.837, earth]]
    .map(([r, y, color]) => [w * r, h * y, color]));
  return [0, h * 0.832, 0];
}

function gardenPot(s, round, k) {
  const base = vase(s, round, k);
  if (k === 102) return;
  if (k === 188) {
    const bud = [0, 0.68, 0];
    stem(s, base, bud, 0.018, green);
    for (let i = 0; i < 4; i++) leaf(s, bud, 2.4 * i, 0.263, 0.093, -0.127, 0.059, green, lime);
    return;
  }
  if (k === 237) return rosette(s, base, 199, 1.21);
  if (petal[k]) return bouquet(s, round, k, base);
  const color = k === 226 ? lilac : k === 224 ? olive : green;
  const p = offset(base, k, 0.082, 1.19);
  stem(s, base, p, 0.032, green);
  for (let i = 0; i < 9; i++) {
    const a = k + i * 2.4, h = 0.34 + i * 0.104;
    const node = offset(base, k, 0.082 * h / 1.19, h);
    leaf(s, node, a, 0.41, k === 224 ? 0.066 : 0.138, i === 8 ? 0.13 : -0.204,
      0.104, color, i % 3 ? green : lime);
  }
}

function gardenPalm(s, round, k) {
  const base = vase(s, round, k), wide = k === 189;
  const elbow = wide ? [-0.21, 1.62, 0] : [0.029, 1.11, 0];
  const head = wide ? [-0.84, 2.68, 0] : [-0.04, 1.74, 0];
  stem(s, base, elbow, 0.073, bark);
  stem(s, elbow, head, 0.053, olive);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, t = i / 12;
    const p = elbow.map((v, j) => v + t * (head[j] - v));
    const r = wide ? 0.91 : 0.56, rise = wide ? 0.32 : 0.168;
    leaf(s, p, a, r, 0.216, i % 3 ? -0.53 : 0.16, rise, olive, i % 2 ? lime : green);
  }
}

export const botanicModels = {
  gardenPalm, gardenPot, gardenMushroom, gardenFern, gardenShrub,
  gardenRosette: (s, round, k) => rosette(s, origin, k, k === 70 ? 1.54 : k === 71 ? 1.33 : 0.98),
  gardenBlossom: (s, round, k) => bouquet(s, round, k, origin),
};

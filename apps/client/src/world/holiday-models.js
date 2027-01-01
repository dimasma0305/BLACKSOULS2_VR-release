import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [iron, steel, ebony, bark, twig, moss, ivy, pine, shadow, emerald, frost, snow, white, brass,
  gold, citron, ruby, wine, glass, sapphire] = [
  0x292933, 0x525468, 0x211d21, 0x4c423c, 0x73604b, 0x889447, 0x5c6a33, 0x195036, 0x0b3026,
  0x287546, 0x98aabc, 0xcbd9df, 0xf3f6f4, 0x956230, 0xf3bd37, 0xffec81, 0xcd202d, 0x781525,
  0xffefad, 0x2f78b0,
].map(n => new THREE.Color(n));
const tau = Math.PI * 2;
const around = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

// Raised leaves wrap the outside of the frozen bed, with snow resting
// along their midribs. Keep the low planting round when viewed from above.
function snowBed(s) {
  s.lathe([[0, 0, shadow], [1.194, 0, ivy], [1.291, 0.122, pine], [1.303, 0.234, ivy],
    [1.097, 0.419, moss], [0.722, 0.433, frost], [0.638, 0.474, white], [0, 0.54, snow]], { sides: 20 });
  for (let i = 0; i < 28; i++) {
    const a = tau * i / 28, y = i % 3 * 0.039;
    const base = around(a, 1.194, 0.126), tip = around(a, 1.399 - y, 0.409 + y);
    const spine = around(a, 1.381, 0.275 + y);
    const left = around(a - 0.111, 1.327, 0.244), right = around(a + 0.111, 1.327, 0.244);
    s.tri(base, left, spine, ivy);
    s.tri(base, spine, right, moss);
    s.tri(left, tip, spine, i % 3 ? frost : moss);
    s.tri(spine, tip, right, i % 3 ? white : ivy);
    const centre = around(a, 0.925, 0.381);
    s.tri(left, centre, tip, snow);
    s.tri(centre, right, tip, frost);
  }
}

function frostOrchard(s, round, pose) {
  snowBed(s);
  const { limb, oval } = sculpt(s, round);
  const bare = pose === 132, wood = bare ? ebony : bark, tone = bare ? bark : twig;
  const trunk = [[0, 0.356, 0], [-0.156, 1.11, 0.029], [0.061, 1.657, -0.11],
    [0.083, 2.368, 0.113], [-0.115, 2.845, 0.06], [0.146, 3.215, -0.069]];
  for (let i = 1; i < trunk.length; i++)
    limb(trunk[i - 1], trunk[i], 0.244 - i * 0.038, 0.207 - i * 0.034, wood, tone);
  const crown = [0.084, bare ? 3.665 : 3.558, -0.047];
  limb(trunk[5], crown, 0.045, 0.012, tone, wood, 5);
  if (!bare) oval(...crown, 0.203, 0.112, 0.157, white, frost);

  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.367, tier = Math.floor(i / 3), r = 1.123 - tier * 0.171;
    const high = 2.24 + tier * 0.501 + i % 3 * 0.082;
    const elbow = around(a, r * 0.633, high - 0.685);
    const fork = around(a - 0.147, r * 0.891, high - 0.388);
    const tip = around(a, r, high);
    limb(trunk[tier + 1], elbow, 0.108, 0.085, wood, tone, 6);
    limb(elbow, fork, 0.091, 0.059, tone, wood, 6);
    limb(fork, tip, 0.063, 0.025, tone, wood, 5);
    const side = around(a + 0.433, r * 0.873, high - 0.067);
    limb(elbow, side, 0.059, 0.021, tone, wood, 5);
    limb(fork, around(a - 0.315, r * 1.157, high - 0.14), 0.043, 0.012, tone, wood, 5);
    limb(side, around(a + 0.547, r * 0.702, high + 0.113), 0.03, 0.009, tone, wood, 5);
    if (!bare) {
      oval(...tip, 0.236, 0.13, 0.186, white, frost);
      oval(...side, 0.193, 0.107, 0.212, snow, frost);
      const top = [fork[0], fork[1] + 0.05, fork[2]];
      limb([elbow[0], elbow[1] + 0.059, elbow[2]], top, 0.085, 0.083, white, snow, 6);
      oval(top[0], top[1] - 0.087, top[2], 0.104, 0.1, 0.111, moss, twig);
    }
  }
}

// A double-sided faceted star with a visible edge from both approaches.
function star(s, x, y, z, r) {
  const tip = (i, d) => {
    const a = i * Math.PI / 5, n = i % 2 ? r * 0.446 : r;
    return [x + Math.sin(a) * n, y + Math.cos(a) * n, z + d * r * 0.087];
  };
  for (let i = 0; i < 10; i++) {
    const a = tip(i, 1), b = tip(i + 1, 1), c = tip(i + 1, -1), d = tip(i, -1);
    const shade = i % 2 ? gold : citron;
    s.tri(b, a, [x, y, z + r * 0.382], shade);
    s.tri(d, c, [x, y, z - r * 0.382], shade);
    s.tri(a, b, c, brass);
    s.tri(a, c, d, brass);
  }
}

function bead(s, round, x, y, z, r, color) {
  round(s, x, y, z, [[0, -r, color], [0.874 * r, -0.43 * r, color], [r, 0.234 * r, color],
    [0.642 * r, 0.745 * r, color], [0, r, white]], 6);
}

// Each ribbon follows the slope of the boughs and droops between knots.
function garland(s, r, y, turn, color, width) {
  const edge = (i, t) => {
    const a = tau * i / 32;
    const v = 0.159 + 0.078 * Math.cos(a * 4) + width * t;
    return around(a + turn, r * (1 - v * 0.861) + 0.058, y + v);
  };
  for (let i = 0; i < 32; i++) {
    const a = edge(i, 0), b = edge(i, 1), c = edge(i + 1, 1), d = edge(i + 1, 0);
    s.tri(a, b, d, color);
    s.tri(b, c, d, color);
  }
}

function giftFir(s, round, pose) {
  const plain = pose === 156, icy = plain || pose === 158;
  const baubles = pose === 152 ? [sapphire, white] : [sapphire, ruby, gold, white];
  snowBed(s);
  round(s, 0, 0, 0, [[0.235, 0.33, bark], [0.168, 0.906, twig], [0.05, 3.41, pine]], 8);
  for (let i = 0; i < 5; i++) {
    const y = 0.681 + i * 0.544, r = 1.327 - i * 0.214, a = i * 0.833;
    const end = i === 4 ? (plain ? 3.87 : 3.57) - y : 0.958;
    const dark = icy ? frost : shadow, light = icy ? white : emerald;
    const shape = [[0, 0.094, dark], [r, 0, pine], [0.973 * r, 0.05, dark],
      [0.916 * r, 0.107, icy ? snow : pine], [0.762 * r, 0.274, light],
      [0.525 * r, 0.501, icy ? snow : pine], [0, end, light]];
    s.lathe(shape.map(([radius, h, c]) => [radius, y + h, c]),
      { sides: 24, lobes: t => 1 + 0.038 * Math.cos(t * 12 + a) });
    // Folded tips give the snow and needles a scalloped silhouette.
    for (let j = 0; j < 12; j++) {
      const b = a + j * tau / 12;
      const l = around(b - 0.231, r * 0.93, y + 0.059), p = around(b, r * 1.05, y - 0.085);
      const m = around(b, r * 0.838, y + 0.214), q = around(b + 0.231, r * 0.93, y + 0.059);
      s.tri(l, m, p, light);
      s.tri(p, m, q, icy ? snow : pine);
      s.tri(p, q, l, dark);
    }
    if (plain) continue;
    if (pose === 158) garland(s, r, y - 0.044, a, gold, 0.065);
    garland(s, r, y, a, pose === 154 ? gold : ruby, pose === 152 ? 0.103 : 0.069);
    const count = i < 3 ? 8 : 4;
    for (let j = 0; j < count; j++) {
      const t = a + j * tau / count;
      const spot = around(t, r * 0.998, y + 0.01);
      bead(s, round, ...spot, pose === 158 ? 0.058 : 0.085, baubles[(i + j) % baubles.length]);
    }
  }
  if (!plain) star(s, 0, 3.601, 0, 0.269);
}

function hollyLamp(s, round, pose) {
  const curved = pose === 176 || pose === 178;
  const post = curved ? 2.459 : pose === 180 ? 2.217 : 1.875;
  round(s, 0, 0, 0, [[0, 0, iron], [0.286, 0, iron], [0.282, 0.119, steel], [0.214, 0.149, brass],
    [0.212, 0.203, brass], [0.122, 0.325, steel], [0.099, 0.538, iron], [0.078, 0.576, brass],
    [0.057, post - 0.086, iron], [0.097, post - 0.059, brass], [0.094, post, steel], [0, post, iron]], 10);
  if (pose === 180) {
    star(s, 0, 2.359, 0, 0.391);
    return;
  }
  if (pose === 181) {
    const centre = 2.271;
    round(s, 0, centre, 0, [[0.303, -0.095, pine], [0.429, -0.076, ivy], [0.478, 0, pine],
      [0.426, 0.091, emerald], [0.31, 0.086, pine], [0.293, 0, shadow], [0.303, -0.095, pine]],
    18, new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10;
      for (const z of [-0.088, 0.088])
        bead(s, round, 0.393 * Math.sin(a), centre + 0.393 * Math.cos(a), z, 0.053, i % 2 ? ruby : gold);
    }
    for (const side of [-1, 1])
      s.beam([side * 0.092, 1.914, 0], [0.117, 0.084, 0.123], ruby, new THREE.Matrix4().makeRotationZ(side * 0.379));
    s.beam([0, 1.903, 0], [0.062, 0.064, 0.144], wine);
    round(s, 0, centre, 0, [[0, -0.218, brass], [0.11, -0.17, gold], [0.144, 0.083, glass],
      [0.198, 0.117, gold], [0.027, 0.214, brass], [0.024, 0.331, brass]], 8);
    return;
  }

  const sign = pose === 176 ? -1 : 1, x = sign * 1.23;
  const { limb } = sculpt(s, round);
  const arm = [[0, post], [0.055, 2.699], [0.227, 2.885], [0.523, 2.982],
    [0.838, 2.982], [1.091, 2.895], [1.23, 2.728]].map(([u, y]) => [u * sign, y, 0]);
  for (let i = 1; i < arm.length; i++) limb(arm[i - 1], arm[i], 0.055, 0.055, iron, steel);
  round(s, x, 0, 0, [[0, 2.563, brass], [0.065, 2.58, brass], [0.138, 2.617, gold],
    [0.157, 2.749, glass], [0.219, 2.743, brass], [0.211, 2.782, steel], [0.062, 2.838, iron],
    [0, 2.841, iron]], 10);
  round(s, x, 0, 0, [[0.017, 2.499, gold], [0.017, 2.59, brass]], 6);
  star(s, x, 2.404, 0, 0.129);
}

export const holidayModels = { frostOrchard, giftFir, snowBed, hollyLamp };

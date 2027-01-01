import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const color = n => new THREE.Color(n);
const wood = color(0x785332), bark = color(0x412c1d), oak = color(0xae814d);
const snow = color(0xe9f2ff), ice = color(0xa9c6e3), shadow = color(0x6e8aae);
const stone = color(0x736e6e), slate = color(0x4c4849), blue = color(0x39679a);
const iron = color(0x2c3034), steel = color(0x686e74), brass = color(0xc09a55);
const turn = a => new THREE.Matrix4().makeRotationZ(a);
const lean = a => new THREE.Matrix4().makeRotationX(a);
const tau = 2 * Math.PI;

function bellTurret(s, round, pose, w, d) {
  const start = s.pos.length;
  const rings = [[0, 0, slate], [0.94, 0, slate], [0.94, 0.215, stone], [0.87, 0.287, stone],
    [0.87, 1.176, stone], [0.964, 1.263, slate], [0.964, 1.411, stone], [1, 1.445, ice]];
  if (pose === 210) {
    // The stepped courses taper upwards with a small overhang at every eave.
    for (let j = 0; j < 7; j++) {
      const r = 1 - j * 0.13, y = 1.447 + j * 0.369;
      rings.push([r, y, blue], [r, y + 0.05, ice], [r - 0.145, y + 0.368, shadow]);
    }
    rings.push([0, 4.18, snow]);
  } else rings.push([1, 1.577, snow], [0.756, 1.596, ice], [0.756, 1.389, slate], [0, 1.389, stone]);
  round(s, 0, 0, 0, rings, 12);
  const n = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] *= w;
    s.pos[i + 2] *= d;
    n.set(s.nor[i] / w, s.nor[i + 1], s.nor[i + 2] / d).normalize().toArray(s.nor, i);
  }
  for (const side of [-1, 1]) {
    s.beam([0, 0.777, side * d * 0.862], [0.074, 0.28, 0.027], iron);
    s.beam([0, 0.513, side * d * 0.901], [0.105, 0.043, 0.052], ice);
  }
  if (pose !== 210) for (let j = 0; j < 8; j++) {
    const a = j * tau / 8, x = Math.sin(a) * w * 0.828, z = Math.cos(a) * d * 0.828;
    const rotation = new THREE.Matrix4().makeRotationY(Math.atan2(d * Math.sin(a), w * Math.cos(a)));
    const width = 0.196 * Math.hypot(w * Math.cos(a), d * Math.sin(a));
    s.beam([x, 1.808, z], [width, 0.308, 0.115], stone, rotation);
    s.beam([x, 2.137, z], [width + 0.019, 0.071, 0.137], snow, rotation);
  }
}

function bellDrift(s, round, pose, w) {
  const { oval } = sculpt(s, round);
  const sign = pose === 243 ? -1 : 1;
  // Return the snow lip along both sides of the corner. The middle
  // remains recessed instead of a square extruded from the plan view.
  for (let i = 0; i < 7; i++) {
    const x = sign * (0.8 * w - 1.6 * w * i / 6), z = 0.79 + 0.157 * (i - 3);
    const r = 0.417 + 0.041 * Math.cos(i * 8);
    oval(x, r, z, w * 0.275, r, 0.287, ice, shadow);
    oval(x, r * 1.743, z + 0.015, w * 0.284, 0.182, 0.304, snow, ice);
  }
  for (let i = 0; i < 4; i++) {
    const x = sign * (w - 0.296), z = 0.017 - i * 0.402;
    oval(x, 0.368, z, 0.265, 0.368, 0.354, ice, shadow);
    oval(x, 0.716, z, 0.286, 0.193, 0.326, snow, ice);
  }
}

function bellPorch(s, round) {
  s.beam([0, 0.127, -0.084], [0.75, 0.127, 0.729], bark);
  for (const z of [-0.598, -0.27, 0.058, 0.386]) s.beam([0, 0.273, z], [0.748, 0.07, 0.16], wood);
  s.beam([0, 0.397, -0.052], [0.75, 0.091, 0.744], snow);
  for (let j = 0; j < 6; j++) {
    const length = 0.277 + 0.349 * Math.abs(Math.sin(j * 6.719));
    round(s, 0.621 - j * 0.241, 0.386, 0.626, [[0, -length, shadow], [0.056, -0.161, ice],
      [0.097, 0.062, snow], [0, 0.067, snow]], 6);
  }
}

function bellBraces(s, round, pose, w, d) {
  const sign = pose % 2 ? 1 : -1;
  const h = pose === 65 ? 1.35 : 3.11;
  const z = 0.75 - d;
  for (const row of d > 1 ? [z, -z] : [0]) {
    s.beam([0, h / 2 - 0.033, row], [0.146, h / 2 - 0.033, 0.146], wood);
    s.beam([0, 0.163, row], [0.203, 0.163, 0.206], stone);
    for (const y of [0.337, h - 0.187]) s.beam([0, y, row], [0.169, 0.058, 0.168], steel);
    if (h > 2) s.beam([-sign * 0.316, h - 0.513, row], [0.081, 0.467, 0.089], oak, turn(sign * 0.731));
  }
  s.beam([0, h - 0.145, 0], [0.681, 0.107, d - 0.377], bark);
  s.beam([0, h - 0.042, 0], [0.713, 0.042, d - 0.349], snow);
}

function bellLaundry(s) {
  for (const sign of [-1, 1]) {
    const x = sign * 1.29;
    s.beam([x, 1.27, 0], [0.081, 1.27, 0.081], wood);
    s.beam([x, 0.152, 0], [0.162, 0.152, 0.161], stone);
    s.beam([x, 2.551, 0], [0.103, 0.103, 0.102], snow);
    for (const h of [0.346, 2.334]) s.beam([x, h, 0], [0.092, 0.058, 0.094], iron);
    s.beam([x / 2, 2.36, 0], [0.667, 0.023, 0.021], oak, turn(0.106 * sign));
    const paint = sign > 0 ? [0x394423, 0x4c5437] : [0xcbc0aa, 0xe2d6be];
    for (let i = 0; i < 7; i++) {
      const a = 0.199 + i * 0.127, h = 0.55 + 0.03 * Math.cos(i * 0.916);
      s.beam([a * sign, 2.314 + a * 0.106 - h, 0], [0.067, h, 0.044 + (i % 2) * 0.034], color(paint[i % 2]));
    }
    for (const a of [0.24, 0.957])
      s.beam([a * sign, 2.315 + a * 0.106, 0], [0.024, 0.099, 0.069], oak, turn(sign * 0.13));
  }
}

function bellFence(s, round, k, w, d) {
  const side = k === 114 || k === 115, spikes = k === 120;
  const h = spikes ? 1.34 : side ? 0.63 : k < 20 ? 1.09 : 0.98;
  const z = spikes ? 0 : k < 16 ? -0.585 : 0.585;
  const beam = (u, y, length, tall, width, paint) => side ?
    s.beam([k === 114 ? 0.585 : -0.585, y, u], [width, tall, length], paint) :
    s.beam([u, y, z], [length, tall, width], paint);
  const span = side ? d : w;
  for (const i of [-1, 1]) {
    const u = i * (span - 0.125);
    beam(u, h * 0.449, 0.087, h * 0.449, 0.084, bark);
    beam(u, h * 0.902, 0.107, 0.049, 0.105, iron);
    beam(u, h - 0.054, 0.119, 0.054, 0.118, snow);
  }
  for (const y of [0.29, 0.71]) beam(0, y * h, span, 0.074, 0.061, wood);
  beam(0, h * 0.712 + 0.099, span, 0.043, 0.081, ice);
  if (spikes) for (let j = 0; j < 9; j++) {
    const top = 1.18 + 0.105 * Math.sin(j * 7.4);
    round(s, 0.304 * (j - 4), 0, 0, [[0, 0, bark], [0.117, 0, bark], [0.102, top - 0.175, wood],
      [0.104, top - 0.146, ice], [0, top, snow]], 6);
  }
}

function bellStores(s, round, k, w) {
  for (const x of k === 98 ? [0] : [-0.665, 0.665]) {
    s.beam([x, 0.474, 0], [0.633, 0.474, 0.496], wood);
    for (const h of [0.107, 0.827]) s.beam([x, h, 0], [0.659, 0.059, 0.524], bark);
    for (const dx of [-0.492, 0.492]) s.beam([x + dx, 0.474, 0], [0.042, 0.474, 0.538], iron);
    s.beam([x, 0.961, 0], [Math.min(w, 0.654), 0.088, 0.56], snow);
  }
}

function bellHook(s, round) {
  const { limb } = sculpt(s, round);
  for (const i of [-1, 0, 1]) {
    const x = i * 0.347, h = 2.59 - Math.abs(i) * 0.394;
    s.beam([x, h / 2, 0], [0.037, h / 2, 0.037], wood);
    round(s, x, h, 0, [[0, -0.212, iron], [0.055, -0.194, iron], [0.094, 0, steel], [0, 0.25, steel]], 5);
    for (const d of [-1, 1])
      limb([x, h - 0.216, 0], [x + d * 0.156, h - 0.077, 0], 0.053, 0.009, steel, iron);
  }
  for (const h of [0.073, 1.016]) s.beam([0, h, 0.071], [0.529, 0.073, 0.148], bark);
}

function bellArbor(s, round) {
  const { limb, oval } = sculpt(s, round);
  round(s, 0, 0, 0, [[0, 0, bark], [0.232, 0, bark], [0.09, 0.304, wood], [0.032, 1.643, shadow], [0, 1.647, ice]], 7);
  for (let i = 0; i < 8; i++) {
    const a = 2.39 * i, r = 0.525 - 0.033 * i, y = 0.749 + i * 0.118;
    const tip = [r * Math.cos(a), y, r * Math.sin(a)];
    limb([0, y - 0.401, 0], tip, 0.047, 0.016, bark, shadow);
    oval(tip[0], y, tip[2], 0.119, 0.077, 0.126, snow, ice);
  }
}

function bellWheel(s, round) {
  const z = 0.835;
  for (const sign of [-1, 1]) s.beam([sign * 0.366, 0.816, z - 0.115], [0.054, 0.816, 0.102], wood);
  for (let i = 0; i < 5; i++) s.beam([0, 1.441, z], [0.626, 0.035, 0.052], oak, turn(Math.PI * i / 5));
  round(s, 0, 1.441, z, [[0.587, -0.086, wood], [0.673, -0.086, iron], [0.673, 0.086, iron],
    [0.587, 0.086, oak], [0.587, -0.086, wood]], 16, lean(Math.PI / 2));
  s.beam([0, 1.441, z], [0.103, 0.103, 0.121], brass);
}

function bellChain(s, round) {
  for (const x of [-1.29, 1.29]) {
    s.beam([x, 0.968, 0.811], [0.082, 0.968, 0.088], iron);
    s.beam([x, 1.972, 0.811], [0.114, 0.077, 0.114], snow);
  }
  for (let i = -7; i <= 7; i++) {
    const x = 0.175 * i, y = 1.207 + x * x * 0.385;
    const tilt = turn(Math.atan(0.77 * x)).multiply(lean(i % 2 ? 1.16 : 0.22));
    round(s, x, y, 0.879, [[0.066, -0.023, iron], [0.121, -0.023, iron],
      [0.121, 0.023, steel], [0.066, 0.023, steel], [0.066, -0.023, iron]], 8, tilt);
  }
}

function bellGrate(s, round, k, w, d) {
  if (k === 229) {
    for (const side of [-1, 1]) s.beam([side * 0.501, 1.112, 2.25], [0.065, 1.112, 0.173], stone);
    s.beam([0, 1.495, 2.274], [0.451, 0.67, 0.023], iron);
    for (const x of [-0.238, 0, 0.238]) s.beam([x, 1.495, 2.312], [0.037, 0.67, 0.033], steel);
    for (const y of [0.81, 2.206]) s.beam([0, y, 2.295], [0.599, 0.074, 0.198], stone);
    s.beam([0, 2.289, 2.295], [0.618, 0.034, 0.214], snow);
    return;
  }
  s.beam([0, 0.012, 0], [w - 0.016, 0.012, d - 0.016], iron);
  for (const side of [-1, 1]) {
    s.beam([side * (w - 0.069), 0.041, 0], [0.064, 0.041, d], stone);
    s.beam([0, 0.041, side * (d - 0.069)], [w - 0.134, 0.041, 0.064], stone);
  }
  for (let i = -5; i <= 5; i++) s.beam([i * 0.244, 0.046, 0], [0.047, 0.026, d - 0.091], steel);
  for (const i of [-1, 0, 1]) s.beam([0, 0.057, i * 0.824], [w - 0.091, 0.024, 0.047], shadow);
}

export const streetModels = {
  bellTurret, bellDrift, bellPorch, bellBraces, bellLaundry, bellFence,
  bellStores, bellHook, bellArbor, bellWheel, bellChain, bellGrate,
};

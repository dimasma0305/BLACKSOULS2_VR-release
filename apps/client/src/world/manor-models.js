import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [night, base, slate, rim, iron, silver, gold, umber, oak, red, violet, wax, flame] =
  [0x211c2e, 0x302c44, 0x565576, 0x8c8da1, 0x3d3a46, 0xaaa5a2, 0xcd9c54,
    0x42271e, 0x84553a, 0xbf1b26, 0xb54bd9, 0xead4ba, 0xffb442].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const yaw = a => new THREE.Matrix4().makeRotationY(a);

function shaft(s, round, k) {
  const fallen = k === 128, h = fallen ? 4.65 : k === 2 ? 1.93 : 4.42;
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, night], [0.71, 0, base], [0.71, 0.18, slate], [0.604, 0.25, rim],
    [0.61, 0.38, slate], [0.526, 0.47, night], [0.498, h - 0.21, slate],
    [0.59, h - 0.18, rim], [0.586, h, slate], [0, h, k === 2 ? base : rim]], 14);
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6;
    round(s, 0.497 * Math.cos(a), 0, 0.497 * Math.sin(a),
      [[0, 0.394, night], [0.078, 0.48, slate], [0.069, h - 0.238, base], [0, h - 0.166, rim]], 6);
  }
  if (k === 2) {
    for (let j = -1; j < 2; j++)
      s.beam([j * 0.24, h, 0], [0.129, 0.139, 0.278], slate, tilt(0.213 - j * 0.32));
  }
  if (!fallen) return;
  // Rotate the drum and flutes together. The broken end comes to rest
  // against the heap under the shaft rather than projecting into the aisle.
  const turn = yaw(-0.27).multiply(tilt(-1.689)), v = new THREE.Vector3();
  const origin = new THREE.Vector3(-2.16, 1.142, -0.64);
  for (let i = start; i < s.pos.length; i += 3) {
    v.fromArray(s.nor, i).applyMatrix4(turn).toArray(s.nor, i);
    v.fromArray(s.pos, i).applyMatrix4(turn).add(origin).toArray(s.pos, i);
  }
  for (let i = 0; i < 5; i++) round(s, -1.71 + 0.64 * i, 0, (i % 2 - 0.5) * 0.72,
    [[0, 0, base], [0.569, 0, base], [0.62, 0.3, slate], [0.31, 0.98 - i * 0.118, rim], [0, 1.1 - i * 0.118, slate]], 6);
}

function shards(s, round, k) {
  const small = k < 24 || k === 32 || k === 170;
  const h = small ? k === 170 ? 0.59 : 0.32 : k === 186 ? 1.27 : k === 184 ? 1.13 : 0.81;
  const r = k === 5 ? 0.32 : small ? 0.24 : 0.62;
  for (let i = 0; i < 6; i++) {
    const a = i * 2.48 + k, rise = h * (1 - i * 0.124);
    const x = i ? r * Math.cos(a) : 0, z = i ? r * Math.sin(a) : 0;
    round(s, x, 0, z, [[0, 0, night], [r * 0.71, 0, night], [r, rise * 0.35, base],
      [r * 0.818, rise * 0.73, slate], [r * 0.47, rise, rim], [0, rise, slate]], 5 + i % 3, yaw(a));
  }
  if (k === 8 || k === 24) for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 0.18, y = 0.147 + 0.57 * Math.sin(j * Math.PI / 12), z = j % 2 * 0.063;
    for (const d of [-1, 1]) {
      s.beam([x, y + d * z, 0.49 + d * (0.063 - z)], [0.123, 0.022, 0.022], iron);
      s.beam([x + d * 0.106, y, 0.49], [0.022, 0.022 + z, 0.085 - z], rim);
    }
  }
}

function wreck(s, round, k) {
  for (let i = 0; i < 5; i++) {
    const a = 0.237 * Math.sin(k + i * 2.17);
    const rot = yaw(a).multiply(tilt(a * 0.66));
    s.beam([(i - 2) * 0.318, 0.238 + 0.146 * (i % 3), 0], [0.611, 0.181, 0.476], base, rot);
    s.beam([(i - 2) * 0.318, 0.273 + 0.146 * (i % 3), 0], [0.622, 0.047, 0.491], slate, rot);
  }
}

function bench(s, round, k) {
  const slab = k === 114, chest = k === 90;
  const width = slab ? 2.816 : 1.341, frame = slab ? slate : umber;
  for (const d of [-1, 1]) {
    s.beam([d * width * 0.776, 0.47, 0], [0.176, 0.47, 0.48], frame);
    s.beam([d * width * 0.776, 0.082, 0], [0.23, 0.082, 0.538], slab ? base : iron);
  }
  s.beam([0, 0.766, 0], [width, 0.176, 0.64], frame);
  s.beam([0, 0.961, 0], [width + 0.06, 0.051, 0.667], slab ? rim : oak);
  if (chest) {
    s.beam([0, 0.543, 0], [1.286, 0.395, 0.571], oak);
    for (const x of [-0.91, 0.91]) s.beam([x, 0.568, 0], [0.082, 0.499, 0.674], iron);
    s.beam([0, 0.78, 0.669], [0.132, 0.142, 0.054], gold);
  } else if (!slab) {
    s.beam([0, 1.021, 0], [0.46, 0.011, 0.289], red, yaw(0.2));
    for (const x of [-0.94, 0.94]) round(s, x, 1, 0,
      [[0, 0, gold], [0.128, 0.02, gold], [0.073, 0.211, red], [0, 0.219, red]], 8);
  } else for (let i = 0; i < 4; i++)
    s.beam([(i - 1.5) * 1.41, 1.057, 0], [0.696, 0.068, 0.625], slate);
}

function candles(s, round, k) {
  const light = k === 213 ? violet : k === 149 ? silver : flame;
  round(s, 0, 0, 0, [[0, 0, night], [0.479, 0, iron], [0.461, 0.122, rim], [0.138, 0.259, iron],
    [0.091, 0.969, slate], [0.52, 1.14, iron], [0.53, 1.211, rim], [0, 1.216, night]], 10);
  for (let j = 0; j < 7; j++) {
    const x = j ? 0.362 * Math.cos(j * 1.047) : 0, z = j ? 0.362 * Math.sin(j * 1.047) : 0;
    const h = j ? 0.245 + j % 3 * 0.081 : 0.508;
    round(s, x, 1.2, z, [[0, 0, iron], [0.081, 0, iron], [0.081, h, wax],
      [0, h, wax], [0.057, h + 0.073, light], [0, h + 0.199, light]], 7);
  }
}

function seal(s, round, k) {
  const coffin = k === 236;
  const { oval } = sculpt(s, round);
  if (coffin) {
    round(s, 0, 0, 0, [[0, 0, night], [0.59, 0, base], [0.962, 2.548, iron],
      [0.813, 3.168, slate], [0.523, 3.469, rim], [0, 3.624, iron]], 10);
  } else {
    s.beam([0, 1.692, 0], [1.28, 1.692, 0.527], base);
    for (const y of [0.151, 3.389]) s.beam([0, y, 0], [1.405, 0.151, 0.681], slate);
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++)
      s.beam([d * 0.986, 0.594 + i * 0.681, 0.558], [0.139, 0.139, 0.084], iron, tilt(0.785));
  }
  const z = coffin ? 0.853 : 0.547;
  oval(0, 2.365, z, 0.635, 0.637, 0.249, slate, night);
  for (const d of [-1, 1]) {
    oval(d * 0.247, 2.392, z + 0.214, 0.124, 0.09, 0.052, red, night);
    s.beam([d * 0.28, 2.525, z + 0.223], [0.243, 0.052, 0.055], iron, tilt(d * 0.353));
  }
  s.beam([0, 1.068, z], [0.049, 0.712, 0.048], rim);
}

function knight(s, round) {
  const { limb, oval } = sculpt(s, round);
  round(s, 0, 0, 0, [[0, 0, night], [1, 0, base], [0.953, 0.278, slate], [0.833, 0.333, rim], [0, 0.334, slate]], 9);
  for (const d of [-1, 1]) {
    limb([0.307 * d, 0.38, 0], [0.231 * d, 1.226, 0], 0.179, 0.203, slate, iron);
    oval(0.501 * d, 1.837, 0, 0.273, 0.216, 0.356, rim, slate);
    limb([0.518 * d, 1.772, 0.025], [0.176 * d, 1.339, 0.462], 0.152, 0.118, slate, iron);
  }
  oval(0, 1.588, 0, 0.505, 0.592, 0.412, iron, base);
  oval(0, 2.283, 0, 0.336, 0.39, 0.36, rim, slate);
  s.beam([0, 2.265, 0.333], [0.25, 0.061, 0.026], night);
  s.beam([0, 0.907, 0.51], [0.057, 0.574, 0.052], silver);
  s.beam([0, 1.261, 0.51], [0.385, 0.045, 0.058], gold);
}

function flail(s, round) {
  const { limb, oval } = sculpt(s, round);
  for (let j = 0; j < 8; j++) {
    const x = -0.88 + (j - 3.5) * 0.387;
    oval(x, 0.253, 0.09 * Math.cos(j), 0.538, 0.338, 0.539, slate, base);
  }
  oval(-1.117, 1.277, 0, 0.936, 0.889, 0.667, iron, night);
  for (let j = 0; j < 7; j++) {
    const x = Math.cos(j * 0.898), y = Math.sin(j * 0.898);
    limb([-1.117 + 0.7 * x, 1.277 + 0.69 * y, 0], [-1.117 + 1.281 * x, 1.277 + 1.231 * y, 0],
      0.179, 0.017, rim, iron);
  }
  for (let i = 0; i < 8; i++) {
    const x = -0.497 + Math.sin(i * 0.335) * 0.895, y = 1.865 + i * 0.247;
    for (const d of [-1, 1]) {
      s.beam([x + d * 0.128, y, 0], [0.038, 0.161, 0.06], iron);
      s.beam([x, y + d * 0.155, 0], [0.155, 0.041, 0.06], rim);
    }
  }
}

function silverCasket(s) {
  const outline = [[-0.74, -1.34], [-1.039, -0.81], [-0.531, 1.34],
    [0.531, 1.34], [1.039, -0.81], [0.74, -1.34]];
  const ring = (y, r) => outline.map(([x, z]) => [x * r, y, z * r]);
  let prev = ring(0, 0.96);
  for (let i = 0; i < 6; i++) s.tri([0, 0, 0], prev[(i + 1) % 6], prev[i], night);
  for (const [h, radius, color] of [[0.124, 1, slate], [0.582, 0.988, iron], [0.61, 1.031, night],
    [0.703, 1.03, silver], [0.789, 0.883, rim], [0.785, 0.856, night]]) {
    const next = ring(h, radius);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      s.tri(prev[i], prev[j], next[j], color);
      s.tri(prev[i], next[j], next[i], color);
    }
    prev = next;
  }
  for (let i = 0; i < 6; i++) s.tri([0, 0.785, 0], prev[i], prev[(i + 1) % 6], slate);
  s.beam([0, 0.808, -0.221], [0.084, 0.036, 0.697], silver);
  s.beam([0, 0.811, -0.537], [0.411, 0.043, 0.086], silver);
}

function floorLinks(s) {
  for (let j = 0; j < 8; j++) {
    const z = (j - 3.5) * 0.1875, x = j % 2 ? 0.052 : 0;
    for (const d of [-1, 1]) {
      s.beam([d * x, 0.078 + d * (0.052 - x), z], [0.02, 0.02, 0.11], iron);
      s.beam([0, 0.078, z + d * 0.098], [0.02 + x, 0.072 - x, 0.02], rim);
    }
  }
}

function dropChain(s) {
  s.beam([0, 3.191, -0.424], [0.065, 0.065, 0.45], iron);
  for (let i = 0; i < 16; i++) {
    const y = 3.105 - i * 0.19, u = i % 2 ? 0.072 : 0;
    for (const d of [-1, 1]) {
      s.beam([d * u, y, d * (0.072 - u)], [0.019, 0.111, 0.019], iron);
      s.beam([0, y + d * 0.106, 0], [0.019 + u, 0.021, 0.091 - u], rim);
    }
  }
}

export const manorModels = {
  floorLinks, dropChain, silverCasket,
  flutedShaft: shaft, snappedShaft: shaft, fallenShaft: shaft, manorChips: shards,
  basaltPile: shards, shackleHeap: shards, slateWreck: wreck, manorCandles: candles,
  slabBench: bench, chainedTrunk: bench, ritualBench: bench, blackKnight: knight,
  ironMaiden: seal, vaultSeal: seal, manorFlail: flail,
};

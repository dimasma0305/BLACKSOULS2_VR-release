import * as THREE from 'three';
import { sculpt } from './winter-models.js';
import { torHeight } from './snowfield.js';

const [granite, slate, shale, glacier, ice, frost, snow, pine, needle, bark, wood, heart, coal, carrot] =
  [0x273353, 0x3b5275, 0x5d78a6, 0x638dc2, 0x91b6e1, 0xc7def3, 0xecf5ff, 0x1c4446, 0x46716a,
    0x46332c, 0x795845, 0x987660, 0x231f22, 0xc77539].map(c => new THREE.Color(c));

function icicles(s, round, x, y, z, width, count) {
  for (let j = 0; j < count; j++) {
    const u = (j + 0.5) / count;
    const length = 0.15 + 0.28 * Math.sin(1.2 + j * 3.8) ** 2;
    round(s, x + width * (u - 0.5), y, z,
      [[0, -length, glacier], [0.048, -length * 0.41, ice], [0.073, 0.041, frost], [0, 0.114, snow]], 6);
  }
}

// A weathered colonnade of rock under one continuous snow cap. The two
// sides are clear of the three walkable cells and their transfer triggers.
function glacierArch(s, round) {
  const { oval } = sculpt(s, round);
  for (const d of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const x = (3.024 + 0.08 * Math.cos(i * 3)) * d, z = i * 1.096;
      round(s, x, 0, z, [[0, 0, granite], [0.64, 0, granite], [0.71, 0.62, slate], [0.606, 2.43, granite],
        [0.691, 3.38, slate], [0.639, 4.37, shale], [0, 4.65, ice]], 8);
    }
    for (const z of [-2.35, 2.35]) {
      oval(2.846 * d, 3.86, z, 0.836, 1.03, 0.51, shale, slate);
      oval(2.677 * d, 4.499, z, 0.961, 0.536, 0.532, snow, frost);
    }
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.016, lower = 4.18 - 0.087 * i * i;
    s.beam([x, (lower + 4.93) / 2, 0], [0.51, (4.93 - lower) / 2, 2.52], slate);
    for (const d of [-1, 1]) {
      oval(x, lower + 0.504, 2.44 * d, 0.68, 0.574, 0.442, shale, granite);
      oval(x, 4.79 - 0.041 * i * i, 2.434 * d, 0.695, 0.539, 0.513, frost, ice);
      icicles(s, round, x, 4.451 - 0.041 * i * i, 2.748 * d, 0.845, 4);
    }
  }
  oval(0, 5.038, 0, 3.72, 0.822, 3.02, snow, ice);
  for (const d of [-1, 1]) oval(2.45 * d, 4.913, 0, 1.241, 0.651, 2.943, snow, frost);
}

function iceCave(s, round) {
  const { oval } = sculpt(s, round);
  for (const d of [-1, 1]) {
    for (const z of [-1.37, -0.42, 0.12]) {
      round(s, d * 1.49, 0, z, [[0, 0, granite], [0.705, 0, granite], [0.74, 0.44, slate],
        [0.651, 1.62, granite], [0.743, 2.33, slate], [0.7, 3.19, shale], [0, 3.6, ice]], 9);
    }
    oval(1.45 * d, 0.29, 0.47, 0.679, 0.32, 0.523, slate, granite);
    oval(1.32 * d, 2.88, 0.12, 0.774, 0.736, 0.722, shale, slate);
    oval(1.42 * d, 3.276, -0.616, 0.865, 0.58, 1.49, snow, frost);
    icicles(s, round, 1.4 * d, 3.144, 0.774, 0.92, 5);
  }
  oval(0, 3.33, -0.62, 1.81, 0.691, 1.46, shale, granite);
  oval(0, 3.868, -0.62, 1.84, 0.552, 1.55, snow, frost);
  icicles(s, round, 0, 3.669, 0.738, 1.94, 9);
}

function rimeStump(s, round, k) {
  const tall = k === 98, h = tall ? 3.37 : 1.81;
  const { limb, oval } = sculpt(s, round);
  round(s, 0, 0, 0, [[0, 0, bark], [0.547, 0, bark], [0.417, 0.317, wood],
    [0.32, h * 0.691, bark], [0.338, h, wood], [0.237, h, heart], [0.179, h - 0.217, bark], [0, h - 0.227, coal]], 11);
  for (let j = 0; j < 7; j++) {
    const x = Math.cos(j * 0.898), z = Math.sin(j * 0.898);
    limb([0.287 * x, 0.531, 0.287 * z], [0.61 * x, 0.039, 0.61 * z], 0.11, 0.038, wood, bark, 6);
    oval(x * 0.297, h - 0.014, z * 0.297, 0.212, 0.145, 0.178, snow, frost);
    if (j % 2) round(s, 0.362 * x, h, 0.362 * z, [[0, -0.639 + j * 0.048, ice], [0.054, -0.09, frost], [0, 0, snow]], 5);
  }
  if (tall) for (const d of [-1, 1]) {
    const y = d > 0 ? 1.73 : 2.423;
    limb([d * 0.235, y, 0], [d * 0.657, y + 0.47, 0], 0.101, 0.063, wood, bark, 7);
    oval(d * 0.626, y + 0.504, 0, 0.148, 0.103, 0.117, snow, frost);
  }
}

function serac(s, round, k) {
  const tall = k === 216, h = tall ? 3.8 : k === 217 ? 1.6 : 2.49;
  const first = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, granite], [1.13, 0, granite], [1.22, 0.2 * h, slate],
    [0.96, h * 0.65, shale], [1.01, h * 0.781, slate], [1.062, h * 0.827, glacier],
    [1.05, h * 0.899, frost], [0.782, h * 0.961, snow], [0, h, snow]], 9);
  // Shear the whole rock, including its cap, and transform its normals
  // with the inverse transpose. Narrow water pieces fit just one row.
  const dx = (tall ? -0.26 : 0.68) / h, dz = tall ? 1.37 : 0.579;
  const n = new THREE.Vector3();
  for (let j = first; j < s.pos.length; j += 3) {
    s.pos[j] += (s.pos[j + 1] - h / 2) * dx;
    s.pos[j + 2] *= dz;
    n.fromArray(s.nor, j);
    n.set(n.x, n.y - dx * n.x, n.z / dz).normalize().toArray(s.nor, j);
  }
  for (const d of [-1, 1]) icicles(s, round, dx * h * 0.32, h * 0.851, d * dz * 0.942, 0.79, 4);
}

function rockWindow(s, round) {
  const { limb, oval } = sculpt(s, round);
  const path = [[-1.69, 0.262, 0], [-1.469, 1.63, 0.079], [-0.505, 3.13, 0],
    [0.636, 4.01, -0.024], [1.526, 2.98, -0.07], [1.59, 1.37, 0], [1.219, 0.275, 0]];
  for (let j = 1; j < path.length; j++) limb(path[j - 1], path[j], 0.579, 0.54, slate, granite, 8);
  for (const [x, y, z] of path.slice(1, 6)) {
    oval(x, y, z, 0.611, 0.54, 0.64, shale, slate);
    oval(x, y + 0.356, z, 0.631, 0.222, 0.653, snow, frost);
    icicles(s, round, x, y + 0.34, z + 0.579, 0.524, 3);
  }
  for (let j = -2; j <= 2; j++) {
    oval(j * 0.737, 0.34, 0, 0.658, 0.34, 0.641, slate, granite);
    oval(j * 0.737, 0.605, 0, 0.568, 0.137, 0.55, frost, ice);
  }
}

function frostTor(s, round, k) {
  const high = torHeight(k);
  const cluster = k === 242 || k === 166;
  const { oval } = sculpt(s, round);
  for (let j = 0; j < (cluster ? 2 : 1); j++) {
    const x = cluster ? (j - 0.5) * (k === 166 ? 1.2 : 0.56) : 0;
    const radius = k === 166 ? 0.65 : cluster ? 0.41 : k === 240 ? 0.383 : 0.597;
    const h = high * (1 - j * 0.24);
    round(s, x, 0, 0, [[0, 0, granite], [radius * 0.81, 0, granite], [radius, h * 0.34, slate],
      [radius * 0.886, h * 0.71, shale], [0, h * 0.87, glacier]], 7);
    oval(x, h * 0.786, 0, radius * 1.033, h * 0.214, radius * 1.033, snow, ice);
    if (h > 1) icicles(s, round, x, h * 0.76, radius * 0.932, radius * 0.76, 3);
  }
}

function winterShrub(s, round, k) {
  const { oval } = sculpt(s, round);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = Math.cos(a) * 0.331, z = Math.sin(a) * 0.338;
    oval(x, 0.247, z, 0.283, 0.247, 0.305, needle, pine);
  }
  oval(0, 0.39, 0, 0.541, 0.39, 0.538, k === 44 ? needle : snow, pine);
}

function iceGrass(s, round, k) {
  const { limb } = sculpt(s, round);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = (i + 2) * 0.047;
    limb([0, 0.031, 0], [r * Math.cos(a), (k === 126 ? 0.361 : 0.241) - 0.016 * i, r * Math.sin(a)],
      0.058, 0.011, frost, i % 2 ? ice : pine, 4);
  }
}

function snowCub(s, round) {
  const { oval } = sculpt(s, round);
  oval(0, 0.39, 0, 0.444, 0.39, 0.382, snow, frost);
  oval(0, 0.851, 0, 0.347, 0.295, 0.321, snow, frost);
  for (const d of [-1, 1]) {
    oval(0.11 * d, 0.887, 0.294, 0.026, 0.036, 0.023, coal, coal);
    oval(0.255 * d, 1.052, 0, 0.119, 0.122, 0.088, snow, ice);
  }
  oval(0, 0.811, 0.331, 0.049, 0.042, 0.089, carrot, carrot);
}

export const snowfieldModels = { glacierArch, iceCave, rockWindow, rimeStump, frostTor, serac, winterShrub, iceGrass, snowCub };

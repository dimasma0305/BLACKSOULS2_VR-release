import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [dark, bark, wood, canvas, hem, snow, ice, stone, ochre, moss, leaf, stem, pink, red, metal, iron] =
  [0x30211b, 0x54331e, 0xba854f, 0xddbc87, 0xac7842, 0xe4edf6, 0x92a8bc, 0x73746c,
    0xb0773d, 0x315133, 0x67943e, 0x99ac45, 0xed76aa, 0xb13418, 0x646064, 0x2a2c34].map(c => new THREE.Color(c));
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const signs = [-1, 1];

function campTent(s, round, k) {
  const cold = k === 232, cloth = cold ? snow : canvas, trim = cold ? ice : hem;
  const rake = Math.atan2(2.045, 3.12), length = Math.hypot(2.045, 3.12) / 2;
  const { limb } = sculpt(s, round);
  for (const sign of signs) {
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.54;
      s.beam([sign * 1.0225, 1.57, z], [0.037, length, 0.271], cloth, tilt(sign * rake));
      if (i % 2 === 0) {
        limb([sign * 2.16, 0.05, z], [0, 3.21, z], 0.024, 0.024, trim, trim, 5);
        s.beam([sign * 2.16, 0.12, z], [0.036, 0.12, 0.038], bark);
      }
    }
    for (const z of [-1.36, 1.36])
      s.beam([sign * 1.0225, 1.57, z], [0.053, length, 0.05], wood, tilt(sign * rake));
    s.beam([sign * 2.02, 0.09, 0], [0.074, 0.09, 1.382], trim);
    // The front flap stops at the two jambs. Nothing spans the entry below the lintel.
    s.beam([sign * 0.734, 0.973, 1.323], [0.052, 0.973, 0.057], bark);
    const tri = [[sign * 1.99, 0, 1.31], [sign * 0.734, 0, 1.31], [sign * 0.734, 1.963, 1.31]];
    s.tri(...tri, cloth);
    s.tri(...tri.reverse(), trim);
    limb([sign * 0.796, 0.032, 1.36], [sign * 0.796, 1.91, 1.36], 0.074, 0.092, trim, cloth);
  }
  for (const [z, y, w] of [[-1.31, 0, 2.018], [1.31, 1.91, 0.79]]) {
    const tri = [[-w, y, z], [w, y, z], [0, 3.12, z]];
    s.tri(...tri, cloth);
    s.tri(...tri.reverse(), trim);
  }
  s.beam([0, 1.926, 1.339], [0.81, 0.067, 0.055], wood);
  s.beam([0, 3.147, 0], [0.083, 0.074, 1.462], cold ? snow : bark);
  s.beam([0, 0.023, 0], [1.972, 0.021, 1.26], dark);
}

function boulders(s, round, k) {
  const cold = k === 159, gravel = k === 148;
  for (let j = 0; j < (gravel ? 4 : 3); j++) {
    const x = gravel ? [-0.188, 0.336, -0.466, 0.225][j] : [0.07, -0.393, 0.41][j];
    const z = gravel ? [-0.189, -0.267, 0.291, 0.243][j] : [-0.115, 0.165, 0.337][j];
    const h = gravel ? 0.086 - 0.01 * j : [1.14, 0.654, 0.492][j];
    const r = gravel ? [0.344, 0.171, 0.124, 0.248][j] : [0.545, 0.341, 0.315][j];
    const c = cold || gravel ? stone : ochre;
    round(s, x, 0, z, [[r * 0.895, -0.046, c], [r, h * 0.41, c], [r * 0.794, h * 0.71, c],
      [r * 0.42, h * 0.922, c], [0, h, c]], 7, turn(j));
    if (cold || gravel) round(s, x, 0, z, [[r * 0.9, h * 0.65, ice], [r * 0.83, h * 0.761, snow],
      [r * 0.5, h * 0.956, snow], [0, h * 1.042, snow]], 7, turn(j));
  }
}

function beanVine(s, round, n) {
  const { limb } = sculpt(s, round), h = n === 2 ? 2.19 : 1.18;
  for (let j = 0; j < n; j++) {
    const z = n === 2 ? (j ? 0.65 : -0.65) : 0, x = j ? 0.198 : -0.15;
    limb([x, 0.025, z], [x, h, z], 0.051, 0.03, wood, bark, 6);
    const at = i => [x + Math.cos(i * 1.1) * 0.125, i * h / 9, z + Math.sin(i * 1.1) * 0.125];
    for (let i = 1; i <= 9; i++) {
      const p = at(i);
      limb(at(i - 1), p, 0.038, 0.031, moss, leaf, 5);
      const a = i * 2.4;
      round(s, ...p, [[0.02, 0, moss], [0.124, 0.213, leaf], [0, 0.391, stem]], 4,
        turn(a).multiply(tilt(1.32)));
    }
  }
  if (n === 2) limb([-0.15, 2.08, -0.714], [0.198, 2.08, 0.714], 0.036, 0.036, bark, wood);
}

function rosette(s, round, k) {
  const palm = k === 173, h = palm ? 1.069 : 0.033;
  if (palm) round(s, 0, 0, 0, [[0.165, 0, bark], [0.084, 0.73, wood], [0.177, h, bark]], 8);
  for (let i = 0; i < 11; i++) {
    const t = turn(i * 2.4 + k);
    round(s, 0, h, 0, [[0.031, 0, moss], [palm ? 0.159 : 0.182, palm ? 0.339 : 0.199, leaf],
      [0, palm ? 0.713 : 0.436, stem]], 5, t.multiply(tilt((palm ? 0.569 : 0.884) + i * 0.067)));
  }
}

export const campModels = {
  campTent, beanVine, dwarfPalm: rosette, fieldGreens: rosette,
  winterRock: boulders, ochreRock: boulders, snowStones: boulders,
  bankRoots(s, round, k) {
    const { limb } = sculpt(s, round), tall = k >= 208, h = tall ? 2.05 : 1.045;
    for (const side of signs) {
      const point = i => [side * 0.316 * Math.cos(i * 1.035), h * i / 6, side * (tall ? 0.544 : 0.227) + 0.183 * Math.sin(i)];
      for (let i = 1; i <= 6; i++) {
        const tip = point(i);
        limb(point(i - 1), tip, 0.164 - i * 0.018, 0.148 - i * 0.018, bark, wood, 6);
        const twig = [tip[0] + 0.312 * side, tip[1] + 0.17, tip[2]];
        limb(tip, twig, 0.044, 0.019, bark, bark, 5);
        if (k % 8 !== 1) round(s, ...twig, [[0, 0, moss],
          [0.14, -0.108, leaf], [0, -0.361, moss]], 5, tilt(0.243 * side));
      }
    }
  },
  frostBush(s, round, k) {
    const { limb } = sculpt(s, round);
    for (let j = 0; j < 7; j++) {
      const a = k + j * 2.399, r = j ? 0.373 : 0, h = j ? 0.29 + Math.sin(a) * 0.059 : 0.487;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      limb([0, 0.012, 0], [x, h, z], 0.084, 0.039, bark, wood, 5);
      round(s, x, h, z, [[0.128, -0.138, moss], [0.332, 0.047, moss], [0.292, 0.208, leaf],
        [0.323, 0.185, ice], [0.276, 0.269, snow], [0, 0.36, snow]], 8, turn(a));
    }
  },
  frostGrass(s, round) {
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      round(s, 0.26 * Math.cos(a), 0, 0.25 * Math.sin(a), [[0.04, 0, moss], [0.071, 0.122, ice],
        [0, 0.352, snow]], 4, turn(a).multiply(tilt(-i * 0.064)));
    }
  },
  snowFir(s, round) {
    round(s, 0, -0.04, 0, [[0.195, 0, dark], [0.126, 0.56, bark], [0.065, 3.37, bark], [0, 4, wood]], 8);
    // Stagger the boughs around the trunk. Only their upper ridges carry snow.
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), h = 1.21 + i * 0.051;
      const r = (0.96 - i * 0.012) * (0.94 + 0.11 * Math.sin(i * 1.73));
      const at = (d, side, drop) => [r * (x * d - z * side), h - r * drop, r * (z * d + x * side)];
      const root = [0, h, 0], tip = at(1, 0, 0.77 + 0.1 * Math.cos(i));
      const rim = [at(0.54, 0.36, 0.53), at(0.51, 0, 0.19), at(0.54, -0.36, 0.53), at(0.51, 0, 0.69)];
      for (let j = 0; j < 4; j++) {
        const p = rim[j], q = rim[(j + 1) % 4];
        s.tri(root, p, q, j < 2 ? ice : moss);
        s.tri(tip, q, p, j < 2 && i % 5 ? snow : moss);
      }
    }
    round(s, 0, 3.71, 0, [[0, 0.08, moss], [0.154, 0, moss], [0.135, 0.146, snow], [0, 0.54, snow]], 7);
  },
  snowBundle(s, round) {
    round(s, 0, 0, 0, [[0.627, 0, wood], [0.666, 0.184, hem], [0.52, 0.524, canvas],
      [0.547, 0.531, ice], [0.42, 0.69, snow], [0, 0.899, snow]], 11);
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571;
      s.beam([0.616 * Math.cos(a), 0.263, -0.616 * Math.sin(a)], [0.031, 0.237, 0.034], wood,
        turn(a).multiply(tilt(0.217)));
    }
  },
  hollowStump(s, round) {
    round(s, 0, 0, 0, [[0.65, 0, bark], [0.55, 0.36, wood], [0.424, 0.386, hem],
      [0.393, 0.345, bark], [0.329, 0.092, dark], [0, 0.091, dark]], 10);
  },
  fallenPine(s, round) {
    round(s, 0.654, 0.268, 0, [[0, 0, wood], [0.252, 0, hem], [0.274, 0.056, bark],
      [0.238, 1.23, bark], [0.211, 1.28, wood], [0, 1.28, hem]], 9, tilt(Math.PI / 2));
    sculpt(s, round).oval(0.012, 0.519, 0, 0.58, 0.13, 0.223, snow, ice);
  },
  fieldLily(s, round, k) {
    const { oval } = sculpt(s, round);
    oval(0, 0.044, 0, 0.57, 0.057, 0.509, leaf, moss);
    if (k === 190) for (let i = 0; i < 7; i++) {
      round(s, 0, 0.093, 0, [[0.045, 0, red], [0.088, 0.184, pink], [0, 0.284, snow]], 6,
        turn(i * Math.PI * 2 / 7).multiply(tilt(0.89)));
    }
  },
  toadstools(s, round, k) {
    for (let j = 0; j < 3; j++) {
      const x = [0, -0.252, 0.264][j], z = [-0.143, 0.086, 0.128][j], h = j ? 0.166 : 0.229;
      const c = k === 170 ? ochre : red;
      round(s, x, 0, z, [[0.064, 0, canvas], [0.047, h * 0.68, canvas], [h * 0.85, h * 0.7, hem],
        [h * 0.763, h * 1.037, c], [h * 0.49, h * 1.264, c], [0, h * 1.363, c]], 8);
    }
  },
  roofFlue(s, round, k) {
    const pair = k === 64;
    for (const x of pair ? [-0.301, 0.301] : [0]) {
      const r = pair ? 0.247 : 0.401;
      round(s, x, 0, 0, [[r * 1.17, 0, iron], [r, 0.233, metal], [r, 0.98, metal],
        [r * 1.128, 1.008, iron], [r * 1.128, 1.139, k === 144 ? snow : metal],
        [r * 0.759, 1.151, k === 144 ? ice : metal], [r * 0.734, 0.782, iron], [0, 0.782, iron]], 10);
    }
  },
};

import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const timber = rgb(0x694126), dark = rgb(0x35231c), oak = rgb(0x99663b), cut = rgb(0xbb8956);
const pewter = rgb(0x767187), iron = rgb(0x383542), silver = rgb(0xb3adbf), soot = rgb(0x252029);
const rock = rgb(0x655f61), stone = rgb(0x89827e), marble = rgb(0xb4aba0), earth = rgb(0x45372c);
const ivory = rgb(0xe4d9b9), canvas = rgb(0xb89f70), rope = rgb(0x88633e), bronze = rgb(0xb18541);
const red = rgb(0x882437), amber = rgb(0xdb8539), leaf = rgb(0x507043), vine = rgb(0x304836);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const roll = a => new THREE.Matrix4().makeRotationZ(a);
const front = tilt(Math.PI / 2);
const box = (s, x, y, z, w, h, d, color, rot) => s.beam([x, y, z], [w, h, d], color, rot);

function ladder(s, round, pose) {
  const end = pose === 22, span = end ? 0.337 : 0.68;
  for (const sign of [-1, 1]) {
    box(s, sign * 0.574, 0.048, 0, 0.038, 0.048, span, rope);
    for (const z of [-span + 0.073, span - 0.073])
      box(s, sign * 0.574, 0.069, z, 0.081, 0.06, 0.062, canvas);
  }
  for (const z of [-span + 0.073, span - 0.073, ...(end ? [] : [0])])
    box(s, 0, 0.063, z, 0.543, 0.032, 0.042, cut);
}

function grille(s, round, pose) {
  const boxed = pose === 252;
  if (boxed) {
    box(s, 0, 0.39, 0, 0.668, 0.39, 0.517, dark);
    for (let j = -2; j <= 2; j++) box(s, j * 0.252, 0.401, 0.519, 0.122, 0.359, 0.035, timber);
    for (const y of [0.096, 0.704]) box(s, 0, y, 0.528, 0.671, 0.087, 0.074, oak);
    box(s, 0, 0.4, 0.584, 0.079, 0.064, 0.022, bronze, roll(Math.PI / 4));
  }
  for (const y of [0.079, 0.583, 1.993, 2.401]) {
    box(s, 0, y, 0, 0.75, 0.079, 0.083, iron);
    box(s, 0, y + 0.044, 0, 0.75, 0.016, 0.095, pewter);
  }
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.3, end = i === 0 && pose === 245 || i === 4 && pose === 247;
    box(s, x, 1.243, 0, end ? 0.074 : 0.042, 1.217, 0.056, pewter);
    box(s, x - 0.019, 1.233, 0.055, 0.009, 1.144, 0.006, silver);
    for (const y of [0.583, 1.993])
      box(s, x, y, 0.096, 0.046, 0.046, 0.022, silver, roll(Math.PI / 4));
  }
}

function cabinet(s, round, pose) {
  const wine = pose === 53 || pose === 61, height = wine ? (pose === 53 ? 1.28 : 1.64) : 2.14;
  const rows = wine ? (pose === 53 ? 1 : 2) : 4, deep = pose === 63 ? 1.072 : 0.43;
  box(s, 0, height / 2, -deep + 0.042, 0.616, height / 2, 0.042, dark);
  for (const sign of [-1, 1]) box(s, sign * 0.606, height / 2, 0, 0.066, height / 2, deep, timber);
  box(s, 0, height - 0.062, 0, 0.702, 0.062, deep + 0.043, oak);
  const step = wine ? 0.511 : 0.453;
  const base = height - 0.12 - rows * step;
  box(s, 0, base / 2, 0, 0.619, base / 2, deep, timber);
  box(s, 0, base / 2, deep + 0.011, 0.497, base * 0.351, 0.031, oak);
  box(s, 0, base / 2, deep + 0.055, 0.085, 0.029, 0.036, bronze);
  for (let j = 0; j < rows; j++) {
    const y = base + j * step;
    box(s, 0, y + 0.039, 0, 0.612, 0.039, deep + 0.012, oak);
    if (wine) for (const x of [-0.388, -0.129, 0.129, 0.388]) {
      round(s, x, y + 0.078, deep - 0.147, [[0.088, 0, soot], [0.088, 0.074, red], [0.088, 0.181, ivory],
        [0.088, 0.236, red], [0.04, 0.308, red], [0.04, 0.374, soot], [0.049, 0.383, bronze], [0, 0.383, bronze]], 8);
    }
    else for (let i = -3; i <= 3; i++) {
      const color = [vine, red, timber, canvas, dark, pewter, oak][(i + j + 3) % 7];
      const h = 0.137 + ((i + 3 + j) % 4) * 0.012, x = 0.147 * i;
      box(s, x, y + 0.078 + h, deep - 0.221, 0.067, h, 0.188, color);
      box(s, x, y + 0.042 + h * 2, deep - 0.031, 0.055, 0.011, 0.008, bronze);
    }
  }
  if (pose === 63) for (const sign of [-1, 1]) {
    for (let i = -2; i <= 2; i++) box(s, sign * 0.675, 1.062, i * 0.392, 0.022, 0.881, 0.177, oak);
  }
}

function curtain(s) {
  for (const z of [-1.27, 1.27]) {
    box(s, 0, 1.222, z, 0.068, 1.222, 0.068, dark);
    box(s, 0, 0.083, z, 0.347, 0.083, 0.123, timber);
    box(s, 0, 2.414, z, 0.097, 0.096, 0.099, bronze);
  }
  box(s, 0, 2.352, 0, 0.066, 0.069, 1.418, bronze);
  const fold = rgb(0x4b4752);
  for (let i = 0; i < 12; i++) {
    const sign = i % 2 ? 1 : -1, z = (i - 5.5) * 0.2;
    box(s, 0, 1.242, z, 0.046, 1.076, 0.125, i % 2 ? fold : iron, turn(sign * 0.614));
    box(s, 0, 0.173, z, 0.05, 0.044, 0.125, pewter, turn(sign * 0.614));
    box(s, 0, 2.31, z, 0.096, 0.093, 0.043, dark);
  }
}

function easel(s, round) {
  box(s, 0, 0.057, 0, 0.533, 0.057, 0.424, dark);
  for (const sign of [-1, 1]) {
    box(s, sign * 0.282, 0.883, 0.217, 0.046, 0.852, 0.051, oak, roll(sign * 0.19));
    box(s, sign * 0.27, 0.533, -0.082, 0.042, 0.524, 0.045, timber, tilt(0.53));
  }
  box(s, 0, 0.673, 0.292, 0.613, 0.053, 0.112, cut);
  box(s, 0, 1.271, 0.284, 0.483, 0.537, 0.051, ivory);
  for (const sign of [-1, 1]) {
    box(s, sign * 0.481, 1.275, 0.302, 0.054, 0.555, 0.071, bronze);
    box(s, 0, 1.275 + sign * 0.504, 0.305, 0.497, 0.051, 0.076, timber);
  }
  box(s, 0, 1.115, 0.346, 0.018, 0.283, 0.019, vine, roll(-0.201));
  for (const sign of [-1, 1])
    box(s, sign * 0.109, 1.097 + sign * 0.078, 0.352, 0.124, 0.047, 0.02, leaf, roll(sign * 0.526));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    round(s, 0.044 + 0.128 * Math.cos(a), 1.424 + 0.128 * Math.sin(a), 0.362,
      [[0.123, -0.031, red], [0.112, 0.017, red], [0, 0.027, rgb(0xcf5962)]], 8, front);
  }
  round(s, 0.044, 1.424, 0.387, [[0.104, -0.019, red], [0.068, 0.013, red], [0, 0.029, amber]], 9, front);
}

function flowers(s, round, pose) {
  const table = pose === 116, base = table ? 0.81 : 0;
  if (table) {
    for (const x of [-0.367, 0.367]) for (const z of [-0.321, 0.321])
      box(s, x, 0.379, z, 0.078, 0.379, 0.078, timber);
    box(s, 0, 0.723, 0, 0.534, 0.087, 0.477, oak);
    round(s, 0.147, base, 0.044, [[0.179, 0, timber], [0.228, 0.264, amber], [0.234, 0.312, red],
      [0, 0.312, earth]], 10);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      box(s, 0.147 + 0.107 * Math.sin(a), 1.295, 0.044 + 0.107 * Math.cos(a), 0.057, 0.228, 0.072,
        i % 2 ? vine : leaf, turn(a).multiply(tilt(0.58)));
    }
    round(s, 0.147, base + 0.306, 0.044, [[0.037, 0, vine], [0.014, 0.391, vine],
      [0.092, 0.39, red], [0, 0.454, amber]], 7);
    round(s, -0.251, base, -0.073, [[0.115, 0, pewter], [0.144, 0.149, ivory], [0.069, 0.312, silver],
      [0.087, 0.392, ivory], [0, 0.393, pewter]], 9);
  } else round(s, 0, 0, 0, [[0, 0, dark], [0.29, 0, bronze], [0.29, 0.108, bronze], [0.213, 0.131, timber],
    [0.336, 0.418, oak], [0.343, 0.533, amber], [0.231, 0.77, oak], [0.217, 0.89, timber],
    [0.281, 0.919, bronze], [0.281, 0.97, bronze], [0.2, 0.97, oak], [0.181, 0.752, dark], [0, 0.752, soot]], 12);
}

function barrel(s, round, pose) {
  if (pose === 203) {
    const coals = rgb(0xc83d20), flame = rgb(0xffbf49);
    round(s, 0, 0, 0, [[0, 0, soot], [0.49, 0, iron], [0.49, 0.109, pewter], [0.442, 0.128, iron],
      [0.521, 0.836, soot], [0.557, 0.853, iron], [0.557, 0.977, pewter], [0.481, 0.977, iron],
      [0.448, 0.89, soot], [0, 0.89, coals]], 12);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      round(s, 0.27 * Math.sin(a), 0.897, 0.27 * Math.cos(a), [[0.125, 0, coals],
        [0.136, 0.116, amber], [0, 0.289 + i % 3 * 0.059, flame]], 5);
    }
    round(s, 0, 0.91, 0, [[0.204, 0, red], [0.167, 0.225, flame], [0, 0.55, amber]], 7);
    return;
  }
  round(s, 0, 0, 0, [[0, 0, dark], [0.494, 0, dark], [0.528, 0.046, pewter], [0.528, 0.134, iron],
    [0.507, 0.146, timber], [0.573, 0.589, oak], [0.59, 0.611, iron], [0.59, 0.709, pewter],
    [0.573, 0.73, timber], [0.504, 1.166, oak], [0.529, 1.178, iron], [0.529, 1.289, pewter],
    [0.514, 1.32, iron], [0.456, 1.32, oak], [0.456, 1.269, dark], [0, 1.269, timber]], 14);
  for (let i = -2; i <= 2; i++) box(s, i * 0.167, 1.276, 0, 0.077, 0.014, 0.431 - i * i * 0.056, oak);
}

function bucket(s, round) {
  round(s, 0, 0, 0, [[0, 0, dark], [0.282, 0, timber], [0.304, 0.043, iron], [0.304, 0.094, pewter],
    [0.312, 0.105, oak], [0.354, 0.453, timber], [0.373, 0.465, iron], [0.373, 0.538, pewter],
    [0.328, 0.538, cut], [0.276, 0.089, timber], [0, 0.089, dark]], 10);
  for (const x of [-0.35, 0.35]) box(s, x, 0.626, 0, 0.021, 0.221, 0.021, iron);
  box(s, 0, 0.837, 0, 0.372, 0.029, 0.033, iron);
  box(s, 0, 0.837, 0, 0.193, 0.043, 0.052, oak);
}

function sack(s, round, pose) {
  if (pose === 211) {
    round(s, 0, 0, 0, [[0, 0, dark], [0.364, 0, rope], [0.48, 0.31, cut], [0.511, 0.333, rope],
      [0.511, 0.428, oak], [0, 0.428, dark]], 10);
    for (const sign of [-1, 1])
      box(s, sign * 0.19, 0.482, 0, 0.227, 0.108, 0.329, canvas, roll(sign * 0.214));
    for (let i = -1; i <= 1; i++) round(s, i * 0.201, 0.606, 0,
      [[0, -0.321, canvas], [0.127, -0.32, ivory], [0.127, 0.306, canvas], [0, 0.314, rope]], 8, front);
    box(s, 0, 0.741, 0, 0.264, 0.049, 0.22, ivory);
    return;
  }
  for (const x of (pose === 242 ? [-0.286, 0.286] : [0])) {
    const r = x ? 0.321 : 0.448, h = x < 0 ? 0.892 : x ? 1.03 : 1.18;
    round(s, x, 0, x * 0.395, [[0, 0, rope], [r * 0.802, 0, rope], [r, 0.238, canvas], [r * 0.91, h * 0.651, ivory],
      [0.119, h - 0.229, canvas], [0.119, h - 0.163, rope], [0.201, h - 0.049, ivory],
      [0.184, h, canvas], [0, h - 0.029, rope]], 9);
  }
}

function crate(s, round, pose) {
  const fruit = pose === 234, w = fruit ? 1.392 : 0.603, h = fruit ? 0.836 : 1.16;
  box(s, 0, h / 2, 0, w - 0.056, h / 2 - 0.046, 0.507, dark);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) box(s, 0, (j + 0.5) * h / 4, side * 0.51, w, h * 0.115, 0.061, oak);
    box(s, side * (w - 0.081), h / 2, 0, 0.081, h / 2, 0.607, timber);
    for (const x of [w - 0.087, -w + 0.087]) for (const y of [0.089, h - 0.089])
      box(s, x, y, side * 0.608, 0.034, 0.034, 0.013, pewter);
    if (!fruit) box(s, 0, h / 2, side * 0.576, 0.679, 0.071, 0.041, cut, roll(side * 0.723));
  }
  if (!fruit) {
    for (let i = -2; i <= 2; i++) box(s, 0, 1.103, i * 0.195, 0.497, 0.054, 0.091, oak);
    return;
  }
  box(s, 0, 0.605, 0, 0.046, 0.311, 0.57, cut);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const x = (i - 3.5) * 0.303, z = (j - 1) * 0.24;
    const skin = i < 4 ? (j % 2 ? amber : red) : (j % 2 ? leaf : bronze);
    round(s, x, j === 1 ? 1.102 : 0.94, z, [[0, -0.179, earth], [0.152, -0.059, skin],
      [0.162, 0.04, skin], [0.112, 0.14, skin], [0, 0.148, skin]], 7);
  }
}

function pillar(s, round, pose) {
  box(s, 0, 0.103, 0, 0.531, 0.103, 0.531, rock);
  box(s, 0, 0.226, 0, 0.468, 0.074, 0.468, marble);
  if (pose === 221) {
    round(s, 0, 0, 0, [[0.438, 0.286, stone], [0.393, 0.443, marble], [0.349, 0.479, stone],
      [0.345, 1.109, rock], [0, 1.109, rock]], 10);
    for (const sign of [-1, 1])
      box(s, sign * 0.155, 1.13, 0, 0.142, sign > 0 ? 0.191 : 0.252, 0.199, stone, roll(0.317));
    box(s, -0.154, 1.32, -0.077, 0.066, 0.15, 0.098, marble);
  } else {
    round(s, 0, 0, 0, [[0.423, 0.286, stone], [0.423, 0.391, rock], [0.354, 0.465, marble],
      [0.332, 2.259, stone], [0.438, 2.393, marble], [0.438, 2.487, rock]], 12);
    box(s, 0, 2.567, 0, 0.528, 0.113, 0.528, marble);
  }
}

function boulder(s, round, pose) {
  const big = pose === 207, r = big ? 0.549 : 0.407, h = big ? 0.94 : 0.61;
  round(s, -0.113, 0, -0.043, [[0, 0, earth], [r * 0.93, 0, rock], [r, h * 0.44, stone], [r * 0.628, h * 0.872, stone],
    [r * 0.313, h, marble], [0, h, marble]], 7);
  round(s, r * 0.663, 0, r * 0.41, [[0, 0, earth], [r * 0.517, 0, rock], [r * 0.458, h * 0.44, stone],
    [0, h * 0.565, marble]], 6);
}

function lion(s, round) {
  box(s, 0, 0.099, 0, 0.462, 0.099, 0.537, soot);
  box(s, 0, 0.219, 0, 0.412, 0.052, 0.477, iron);
  round(s, 0, 0, -0.131, [[0.313, 0.271, soot], [0.346, 0.473, iron], [0.183, 0.817, soot],
    [0, 0.919, iron]], 9);
  round(s, 0, 0.929, 0.047, [[0, -0.317, soot], [0.361, -0.17, iron], [0.402, 0.016, soot],
    [0.224, 0.312, iron], [0, 0.389, pewter]], 11);
  round(s, 0, 0.995, 0.292, [[0.243, -0.074, iron], [0.226, 0.103, pewter], [0.117, 0.214, iron],
    [0, 0.229, soot]], 8, front);
  for (const sign of [-1, 1]) {
    box(s, sign * 0.204, 0.508, 0.209, 0.083, 0.242, 0.112, iron);
    box(s, sign * 0.204, 0.351, 0.319, 0.102, 0.081, 0.124, pewter);
    box(s, sign * 0.189, 1.204, 0.174, 0.074, 0.09, 0.049, iron, roll(-sign * 0.418));
    box(s, sign * 0.103, 1.067, 0.422, 0.043, 0.022, 0.016, soot, roll(sign * 0.217));
  }
}

export const hearthModels = {
  hearthLadder: ladder, hearthRope: ladder, hearthGrille: grille, hearthBottles: cabinet, hearthShelf: cabinet,
  hearthCurtain: curtain, hearthEasel: easel, hearthVessel: flowers, hearthFlowers: flowers, hearthBarrel: barrel,
  hearthBrazier: barrel, hearthBasket: sack, hearthSack: sack, hearthBucket: bucket, hearthFruit: crate,
  hearthCrate: crate, hearthPillar: pillar, hearthRuin: pillar, hearthLion: lion, hearthStone: boulder, hearthRock: boulder,
};

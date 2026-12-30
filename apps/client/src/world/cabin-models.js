import * as THREE from 'three';

const [oak, dark, trim, iron, steel, gold, paper, red, glass, flame] =
  [0x89502a, 0x432316, 0xc78b45, 0x292533, 0x696771, 0xe6ac47, 0xffefd2,
    0x8c2530, 0x1c5448, 0xffcf61].map(c => new THREE.Color(c));

function trestle(s, w, d, y = 1) {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) s.beam([side * (w - 0.18), y / 2, end * (d - 0.15)], [0.082, y / 2, 0.082], dark);
    s.beam([0, y - 0.16, side * (d - 0.15)], [w - 0.09, 0.095, 0.065], oak);
    s.beam([side * (w - 0.18), 0.25, 0], [0.05, 0.054, d - 0.06], trim);
  }
  for (let j = -2; j <= 2; j++) s.beam([0, y - 0.052, j * d * 0.4], [w, 0.052, d / 5 - 0.005], j === 0 ? trim : oak);
}

function candle(s, round, x, z, y = 1) {
  round(s, x, y, z, [[0, 0, gold], [0.145, 0, gold], [0.15, 0.05, gold], [0.058, 0.064, paper],
    [0.058, 0.372, paper], [0.024, 0.39, red], [0.061, 0.465, flame], [0, 0.61, flame]], 8);
}
function bottle(s, round, x, y, z, c) {
  round(s, x, y, z, [[0, 0, c], [0.089, 0, c], [0.087, 0.28, c], [0.04, 0.33, c],
    [0.04, 0.42, gold], [0, 0.42, gold]], 7);
}
function cask(s, round, x, z, lying) {
  const tilt = lying ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : undefined;
  const rows = [[0, -0.62, oak], [0.51, -0.62, dark], [0.52, -0.55, steel], [0.55, -0.44, oak],
    [0.59, 0, oak], [0.55, 0.44, steel], [0.52, 0.55, dark], [0.51, 0.62, trim], [0.45, 0.62, oak], [0, 0.62, oak]];
  round(s, x, lying ? 0.68 : 0.62, z, rows, 12, tilt);
  if (lying) {
    s.beam([x, 0.077, z], [0.56, 0.077, 0.5], dark);
    s.beam([x, 0.48, z + 0.69], [0.064, 0.065, 0.12], gold);
  }
}

export const cabinModels = {
  deckCoil(s, round) {
    for (const r of [0.18, 0.324, 0.468]) round(s, 0, 0.081, 0, [
      [r, -0.073, oak], [r + 0.075, 0, trim], [r, 0.077, trim], [r - 0.07, 0, dark], [r, -0.073, oak],
    ], 14);
    s.beam([0.44, 0.078, 0.35], [0.235, 0.066, 0.071], trim, new THREE.Matrix4().makeRotationY(0.73));
  },
  holdLadder(s) {
    for (const x of [-0.456, 0.456]) {
      s.beam([x, 1.61, 0.08], [0.071, 1.634, 0.073], oak, new THREE.Matrix4().makeRotationX(-0.16));
      for (const y of [0.176, 3.08]) s.beam([x, y, 0.34 - 0.16 * y], [0.08, 0.064, 0.084], steel);
    }
    for (let j = 0; j < 9; j++) {
      const y = 0.241 + 0.349 * j;
      s.beam([0, y, 0.34 - 0.16 * y], [0.461, 0.044, 0.062], trim);
    }
  },
  galleyRail(s) {
    for (const x of [-1.32, 0, 1.32]) s.beam([x, 0.66, 0], [0.097, 0.66, 0.101], dark);
    for (let j = 0; j < 5; j++) s.beam([0, 0.17 + j * 0.235, 0], [1.431, 0.111, 0.072], oak);
    s.beam([0, 1.296, 0], [1.466, 0.069, 0.154], trim);
  },
  roundShot(s, round, w) {
    s.beam([0, 0.05, 0], [w - 0.11, 0.05, 0.49], dark);
    for (const sign of [-1, 1]) s.beam([0, 0.129, 0.48 * sign], [w - 0.11, 0.086, 0.044], trim);
    const n = w > 1 ? 6 : 3;
    for (let i = 0; i < n; i++) for (const z of [-0.211, 0.211]) {
      round(s, (i - (n - 1) / 2) * 0.42, 0.309, z,
        [[0, -0.21, iron], [0.177, -0.12, iron], [0.21, 0, iron], [0.177, 0.12, steel], [0, 0.21, iron]], 8);
    }
  },
  cabinLight(s, round) {
    trestle(s, 0.49, 0.5, 0.89);
    candle(s, round, 0, 0, 0.89);
  },
  roundStool(s, round) {
    for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22])
      s.beam([x, 0.31, z], [0.055, 0.31, 0.055], dark);
    round(s, 0, 0, 0, [[0, 0.57, dark], [0.41, 0.57, oak], [0.42, 0.68, trim], [0.37, 0.71, oak], [0, 0.71, oak]]);
  },
  chartDesk(s) {
    trestle(s, 1.91, 0.69);
    s.beam([0, 1.012, 0], [1.42, 0.012, 0.52], paper);
    for (const sign of [-1, 1]) s.beam([sign * 1.39, 1.07, 0], [0.076, 0.074, 0.55], trim);
    for (let i = -6; i <= 6; i++)
      s.beam([i * 0.176, 1.03, 0.22 * Math.sin(i)], [0.09, 0.006, i % 3 ? 0.087 : 0.17], oak);
    s.beam([0.82, 1.069, -0.24], [0.27, 0.044, 0.19], red);
    s.beam([0.76, 1.15, -0.22], [0.055, 0.039, 0.2], gold);
  },
  logbookDesk(s, round, w, d) {
    trestle(s, w - 0.11, d - 0.11);
    s.beam([-w * 0.32, 1.014, 0], [w * 0.36, 0.014, 0.37], paper);
    s.beam([w * 0.41, 1.066, 0.19], [0.25, 0.066, 0.33], red);
    bottle(s, round, w * 0.68, 1, -0.31, glass);
  },
  lineLocker(s, round, w) {
    if (w > 1) cask(s, round, 0.66, 0, false);
    const x = w > 1 ? -0.66 : 0;
    s.beam([x, 0.498, 0], [0.541, 0.498, 0.51], oak);
    for (const y of [0.08, 0.917]) s.beam([x, y, 0], [0.563, 0.076, 0.53], dark);
    for (let j = 0; j < 4; j++) round(s, x, 0.995 + j * 0.111, 0, [
      [0.34, 0, dark], [0.489, 0.05, trim], [0.401, 0.113, trim], [0.31, 0.054, oak], [0.34, 0, dark],
    ]);
  },
  wineHutch(s, round) {
    s.beam([0, 1.15, -0.45], [1.34, 1.15, 0.067], dark);
    s.beam([0, 0.45, 0], [1.29, 0.45, 0.48], oak);
    for (const sign of [-1, 1]) {
      s.beam([sign * 1.29, 1.17, 0], [0.07, 1.17, 0.49], oak);
      s.beam([sign * 0.619, 0.445, 0.51], [0.58, 0.37, 0.049], trim);
      s.beam([sign * 0.207, 0.473, 0.596], [0.045, 0.045, 0.05], gold);
    }
    for (const y of [0.9, 1.59, 2.28]) {
      s.beam([0, y, 0], [1.39, 0.065, 0.529], oak);
      if (y < 2) for (let i = -4; i <= 4; i++) bottle(s, round, i * 0.26, y + 0.065, 0.216, i % 3 ? glass : red);
    }
  },
  messTable(s, round, w, d) {
    trestle(s, w - 0.1, d - 0.12);
    s.beam([0, 1.007, 0], [0.25, 0.007, d - 0.122], red);
    candle(s, round, 0, -0.18);
    for (const sign of [-1, 1]) {
      const x = sign * (w > 1 ? 0.82 : 0.32);
      round(s, x, 1.016, d > 1 ? 0.76 : 0.14, [[0, 0, paper], [0.27, 0, paper], [0.29, 0.05, gold],
        [0.255, 0.052, paper], [0.22, 0.026, paper], [0, 0.026, paper]], 10);
      if (d > 1) bottle(s, round, x, 1, -0.78, glass);
    }
  },
  galleyPot(s, round) {
    for (const x of [-0.67, 0.67]) for (const z of [-0.41, 0.41])
      s.beam([x, 0.76, z], [0.056, 0.795, 0.066], oak, new THREE.Matrix4().makeRotationZ(x * 0.43));
    s.beam([0, 1.54, 0], [1.34, 0.059, 0.52], dark);
    s.beam([0, 1.31, 0], [0.04, 0.19, 0.04], steel);
    round(s, 0, 0, 0, [[0, 0.21, iron], [0.45, 0.3, iron], [0.6, 0.75, iron],
      [0.49, 1, steel], [0.55, 1.08, iron], [0, 1.14, iron]]);
  },
  supplyCasks(s, round, w, d) {
    cask(s, round, -0.58, 0, false);
    cask(s, round, 0.57, d > 1 ? 0.49 : 0, true);
  },
  twinKegs(s, round) {
    for (const x of [-0.66, 0.66]) cask(s, round, x, 0, true);
  },
  captainChest(s, round, w, d, pose) {
    const tint = pose === 53 ? iron : pose === 67 ? red : glass;
    s.beam([0, 0.41, 0], [1.08, 0.41, 0.52], tint);
    for (let i = 0; i < 4; i++) s.beam([0, 0.84 + i * 0.085, 0], [1.085, 0.046, 0.53 - i * i * 0.029], tint);
    for (const side of [-1, 1]) {
      s.beam([side * 0.81, 0.566, 0], [0.059, 0.566, 0.541], gold);
      s.beam([0, 0.732, side * 0.54], [1.089, 0.045, 0.027], dark);
    }
    s.beam([0, 0.701, 0.591], [0.131, 0.152, 0.043], gold);
    s.beam([0, 0.69, 0.64], [0.025, 0.056, 0.01], iron);
  },
};

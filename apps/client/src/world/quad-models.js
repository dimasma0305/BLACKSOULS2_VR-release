import * as THREE from 'three';

const [slate, stone, chalk, mortar, ash, iron, brass, oak, walnut, hemp, crimson, blue, leaf] =
  [0x544b41, 0x958977, 0xcfbe9c, 0x392f29, 0x756959, 0x282123, 0xc49447, 0x936338,
    0x50321d, 0xc3a06b, 0x862313, 0x4fceef, 0x587936].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const sides = [-1, 1];

function course(s, x, h, half, depth) {
  const n = Math.ceil(h / 0.42), step = h / n;
  for (let j = 0; j < n; j++) {
    const pieces = j % 2 ? 2 : 3;
    const w = half / pieces;
    for (let i = 0; i < pieces; i++)
      s.beam([x + w * (2 * i + 1) - half, step * (j + 0.5), 0],
        [w - 0.004, step / 2 - 0.005, depth], (j + i) % 3 ? ash : slate);
  }
  for (const y of [0.12, h - 0.12]) s.beam([x, y, 0], [half + 0.058, 0.12, depth + 0.018], stone);
}

// Fill between the arched soffit and the straight parapet, leaving
// the opening hollow all the way through both faces.
function arch(s, x, y, radius, depth, top, detail) {
  for (let j = -7; j <= 7; j++) {
    const angle = j * Math.PI / 15, r = radius + 0.18;
    s.beam([x + Math.sin(angle) * r, y + Math.cos(angle) * r, 0],
      [r * 0.118, j ? 0.224 : 0.314, depth + (detail ? 0.071 : 0)], j ? j % 2 ? stone : ash : chalk, tilt(-angle));
  }
  const dx = (radius + 0.38) / 9;
  for (let i = -4; i <= 4; i++) {
    const left = Math.max(0, Math.abs(i * 2) - 1) * dx;
    const bottom = y + Math.sqrt(Math.max(0, (radius + 0.22) ** 2 - left * left));
    s.beam([x + 2 * i * dx, (bottom + top) / 2, 0], [dx, (top - bottom) / 2, depth], i % 2 ? ash : slate);
  }
}

function quadGrille(s, round) {
  for (const d of sides) {
    course(s, 2.25 * d, 3.19, 0.733, 0.68);
    s.beam([2.643 * d, 4.315, 0], [0.35, 1.13, 0.675], ash);
  }
  arch(s, 0, 3.18, 1.93, 0.676, 5.45, true);
  s.beam([0, 5.53, 0], [3.027, 0.14, 0.773], stone);
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.386;
    s.beam([x, 4.35, 0], [0.061, 0.91, 0.073], walnut);
    round(s, x, 3.11, 0, [[0, 0, iron], [0.144, 0.33, iron], [0.139, 0.41, brass]], 4);
    for (const z of sides) s.beam([x, 3.68, z * 0.157], [0.046, 0.046, 0.022], brass, tilt(0.78));
  }
  for (const y of [3.68, 4.21, 4.63]) s.beam([0, y, 0], [2, 0.087, 0.144], oak);
}

function quadVault(s, round, end) {
  course(s, 0, 2.47, 0.676, 0.745);
  s.beam([0, 3.381, 0], [0.631, 0.936, 0.747], ash);
  for (const d of sides) {
    arch(s, d * 2.18, 2.45, 1.22, 0.75, 4.31, end);
    s.beam([d * 3.636, 1.23, 0], [0.106, 1.23, 0.75], slate);
  }
  s.beam([0, 4.4, 0], [3.75, 0.111, 0.751], stone);
}

function quadSpire(s, round) {
  for (const d of sides) {
    const x = d * 1.52;
    round(s, x, 0, 0, [[0.54, 0, slate], [0.54, 0.29, ash], [0.47, 0.34, chalk], [0.38, 0.53, stone],
      [0.285, 3.29, ash], [0.42, 3.42, chalk], [0.42, 3.6, stone], [0.32, 3.73, slate]], 8);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      round(s, x + 0.305 * Math.cos(a), 0, 0.305 * Math.sin(a),
        [[0.106, 0.34, slate], [0.094, 0.55, stone], [0.046, 3.37, chalk]], 6);
    }
    for (let i = 0; i < 10; i++) {
      const point = t => [x * (1 - t * t), 3.64 + 3.05 * t - 0.34 * t * t];
      const [a, b] = point(i / 10), [c, e] = point((i + 1) / 10);
      const turn = tilt(Math.atan2(a - c, e - b)), half = Math.hypot(c - a, e - b) / 2;
      s.beam([(a + c) / 2, (b + e) / 2, 0], [0.206, half + 0.025, 0.247], i % 2 ? stone : ash, turn);
      for (const z of sides)
        s.beam([(a + c) / 2, (b + e) / 2, z * 0.249], [0.066, half + 0.013, 0.043], chalk, turn);
    }
  }
  for (const z of sides) {
    s.beam([0, 5.62, 0], [0.47, 0.47, 0.16], stone, tilt(0.785));
    s.beam([0, 5.62, z * 0.174], [0.252, 0.252, 0.066], brass, tilt(0.785));
    s.beam([0, 5.62, z * 0.261], [0.157, 0.157, 0.049], blue, tilt(0.785));
  }
}

function quadGallows(s, round, single) {
  if (single) {
    s.beam([0, 1.31, 0], [0.11, 1.31, 0.11], walnut);
    s.beam([0, 2.68, 0.41], [0.12, 0.13, 0.57], oak);
    s.beam([0, 2.29, 0.316], [0.081, 0.443, 0.084], walnut, new THREE.Matrix4().makeRotationX(0.78));
    rope(s, round, 0, 0.77, 2.59, 1.35);
    return;
  }
  for (const d of sides) {
    s.beam([d * 3, 2.06, 0], [0.134, 2.06, 0.16], walnut);
    for (const y of [0.12, 3.11, 3.8]) s.beam([3 * d, y, 0], [0.152, 0.092, 0.181], iron);
    s.beam([d * 2.59, 3.61, 0], [0.106, 0.568, 0.144], oak, tilt(d * 0.785));
  }
  s.beam([0, 4.17, 0], [3.24, 0.19, 0.18], oak);
  for (let i = 0; i < 10; i++) s.beam([0, 0.14, 0.3 * i - 0.599], [2.28, 0.14, 0.145], i % 2 ? oak : walnut);
  for (const x of [-1.5, 0, 1.5]) rope(s, round, x, 0, 4.12, 2.185);
}

function rope(s, round, x, z, top, y) {
  s.beam([x, (top + y + 0.27) / 2, z], [0.031, (top - y - 0.27) / 2, 0.032], hemp);
  for (let i = 0; i < 4; i++)
    round(s, x, y + 0.254 + i * 0.061, z, [[0.064, 0, oak], [0.087, 0.035, hemp], [0.058, 0.061, oak]], 8);
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    s.beam([x + 0.164 * Math.sin(a), y + 0.26 * Math.cos(a), z],
      [0.063, 0.026, 0.028], hemp, tilt(Math.atan2(-0.26 * Math.sin(a), 0.164 * Math.cos(a))));
  }
}

function quadBell(s, round) {
  for (const d of sides) {
    course(s, d * 1.06, 1.86, 0.375, 0.439);
    s.beam([d * 1.29, 2.11, 0], [0.157, 0.398, 0.434], ash);
  }
  arch(s, 0, 1.84, 0.77, 0.434, 3.28, true);
  s.beam([0, 3.41, 0], [1.5, 0.16, 0.529], stone);
  s.beam([0, 0.42, 0], [1.09, 0.42, 0.383], ash);
  s.beam([0, 0.86, 0], [1.13, 0.081, 0.473], stone);
  round(s, 0, 0, 0, [[0, 1.62, mortar], [0.56, 1.35, iron], [0.63, 1.37, brass],
    [0.63, 1.45, brass], [0.46, 1.54, oak], [0.37, 2.02, brass], [0.32, 2.11, brass],
    [0.07, 2.24, oak], [0.068, 2.79, iron]], 14);
  round(s, 0, 0, 0, [[0, 1.13, iron], [0.11, 1.23, oak], [0.048, 1.32, brass], [0.048, 1.8, iron]], 8);
}

function quadPost(s, round) {
  round(s, 0, 0, 0, [[0, 0, slate], [0.58, 0, slate], [0.58, 0.21, stone], [0.42, 0.32, chalk],
    [0.364, 1.98, ash], [0.469, 2.05, stone], [0.469, 2.24, chalk], [0.37, 2.34, stone], [0, 2.34, ash]], 8);
}

function quadBanner(s, round, k) {
  const d = k === 77 ? 1 : -1;
  s.beam([0.48 * d, 1.54, 0], [0.055, 1.54, 0.056], iron);
  s.beam([0, 2.93, 0], [0.657, 0.045, 0.046], brass);
  round(s, 0.48 * d, 0, 0, [[0.36, 0, slate], [0.36, 0.236, stone], [0.13, 0.31, chalk]], 8);
  round(s, 0.48 * d, 3, 0, [[0.086, 0, brass], [0.118, 0.108, brass], [0, 0.36, brass]], 6);
  for (let i = -4; i <= 4; i++) {
    const z = 0.068 * Math.sin(i * 1.09), h = 1.015 - Math.abs(i) * 0.051;
    s.beam([i * 0.106 - d * 0.103, 2.92 - h, z], [0.054, h, 0.036], Math.abs(i) === 4 ? brass : crimson);
    for (const sign of sides) s.beam([i * 0.106 - d * 0.103, 2.96 - 2 * h, z + sign * 0.038], [0.054, 0.042, 0.012], brass);
  }
  for (const sign of sides) for (const i of sides)
    s.beam([-d * 0.103 + i * 0.117, 2.136, sign * 0.081], [0.035, 0.296, 0.014], brass, tilt(-i * 0.43));
}

function quadShrine(s, round) {
  s.beam([0, 0.14, 0], [1.05, 0.14, 0.47], slate);
  s.beam([0, 0.839, 0], [0.88, 0.64, 0.263], stone);
  for (const d of sides) {
    s.beam([d * 0.39, 1.646, 0], [0.55, 0.54, 0.26], stone, tilt(-d * 0.721));
    s.beam([d * 0.516, 1.853, 0], [0.726, 0.106, 0.32], chalk, tilt(-d * 0.703));
    s.beam([0, 1.421, d * 0.28], [0.279, 0.279, 0.046], brass, tilt(0.785));
    s.beam([0, 1.421, d * 0.328], [0.209, 0.209, 0.038], blue, tilt(0.785));
    for (let i = -4; i <= 4; i++) {
      const h = 0.19 + 0.069 * Math.cos(i * 2);
      round(s, i * 0.211, 0.259, d * 0.408, [[0.06, 0, leaf], [0.152, h, leaf], [0.09, h + 0.094, crimson], [0, h + 0.19, crimson]], 6);
    }
  }
}

function quadBoard(s) {
  for (const d of sides) {
    s.beam([d * 0.94, 1, 0], [0.074, 1, 0.087], walnut);
    s.beam([d * 0.94, 0.07, 0], [0.139, 0.07, 0.44], oak);
    s.beam([0, 1.297 + d * 0.76, 0], [1.241, 0.07, 0.117], walnut);
    s.beam([d * 1.18, 1.297, 0], [0.06, 0.75, 0.107], oak);
  }
  s.beam([0, 1.297, 0], [1.16, 0.727, 0.092], iron);
  for (let i = -2; i <= 2; i++) for (const d of sides)
    s.beam([d * 0.491, 1.32 + i * 0.191, 0.101], [0.309 + 0.083 * Math.cos(i + d), 0.013, 0.011], stone, tilt(i * 0.032));
}

function quadStocks(s, round, step) {
  const h = Math.abs(step);
  for (const d of sides) {
    const foot = Math.max(0, -d * step), half = 0.798 + (h - foot) / 2;
    s.beam([d * 0.87, foot + half, 0], [0.082, half, 0.086], walnut);
    s.beam([d * 0.87, foot + 0.091, 0], [0.132, 0.091, 0.52], oak);
    s.beam([0, h + 1.24 + d * 0.29, 0], [1.348, 0.105, 0.123], oak);
    for (const x of [0.37, 1.09]) s.beam([x * d, h + 1.24, 0], [0.201, 0.191, 0.117], walnut);
    s.beam([1.24 * d, h + 1.24, 0], [0.048, 0.39, 0.128], iron);
  }
}

function quadRail(s, round) {
  for (const y of [0.19, 1.46, 1.77]) s.beam([0, y, 0], [0.067, 0.041, 0.75], iron);
  for (let i = -2; i <= 2; i++) {
    const z = i * 0.3;
    s.beam([0, 0.983, z], [0.031, 0.983, 0.028], iron);
    round(s, 0, 1.87, z, [[0.035, 0, slate], [0.088, 0.097, iron], [0, 0.32, iron]], 4);
  }
}

function quadTurn(s, round, k) {
  s.beam([0, 1.24, 0], [0.25, 1.24, 0.25], stone);
  for (const y of [0.15, 2.4]) s.beam([0, y, 0], [0.34, 0.15, 0.34], slate);
  for (const y of [0.19, 1.46, 1.77]) {
    if (k !== 1) s.beam([0.5, y, 0], [0.25, 0.041, 0.067], iron);
    if (k) s.beam([0, y, k === 5 ? -0.5 : 0], [0.067, 0.041, k === 5 ? 0.25 : 0.75], iron);
  }
  round(s, 0, 2.54, 0, [[0.39, 0, stone], [0.11, 0.46, stone], [0.14, 0.55, slate], [0, 0.82, stone]], 6);
}

function quadPlinth(s) {
  s.beam([0, 0.52, 0], [1.32, 0.52, 0.508], ash);
  for (const y of [0.09, 1.07]) s.beam([0, y, 0], [1.49, 0.09, 0.606], chalk);
  for (const x of sides) s.beam([x * 1.301, 0.58, 0], [0.103, 0.411, 0.559], stone);
}

function quadCover(s, round) {
  round(s, 0, 0, 0, [[0.62, 0, slate], [0.62, 0.094, stone], [0.521, 0.162, ash], [0.449, 0.135, iron], [0, 0.135, mortar]], 16);
  for (let i = -3; i <= 3; i++) s.beam([i * 0.112, 0.159, 0], [0.031, 0.031, Math.sqrt(0.22 - 0.012 * i * i)], slate);
}

function quadFoot(s, round) {
  round(s, 0, 0, 0, [[0.36, 0, slate], [0.36, 0.27, ash], [0.19, 0.51, stone], [0.13, 0.97, stone], [0, 1.07, chalk]], 8);
}

function quadPier(s) {
  course(s, 0, 5.49, 0.69, 1.453);
  for (const y of [0.43, 4.68, 5.61]) s.beam([0, y, 0], [0.756, 0.134, 1.498], stone);
}

function quadSconce(s, round) {
  s.beam([0, 0.57, 0], [0.084, 0.57, 0.08], iron);
  s.beam([0, 0.72, 0.216], [0.049, 0.352, 0.055], iron, new THREE.Matrix4().makeRotationX(0.69));
  round(s, 0, 0.918, 0.422, [[0.114, 0, iron], [0.216, 0.101, brass], [0.178, 0.389, hemp],
    [0.239, 0.424, iron], [0, 0.611, brass]], 6);
}

export const quadModels = {
  quadGrille, quadVault, quadSpire, quadGallows: (s, round) => quadGallows(s, round, false),
  quadRope: (s, round) => quadGallows(s, round, true), quadBell, quadPost, quadBanner, quadShrine,
  quadBoard, quadStocks, quadRail, quadTurn, quadPlinth, quadFoot, quadCover, quadPier, quadSconce,
  quadLintel: s => arch(s, 0, 2.45, 1.22, 0.61, 4.31, true),
};

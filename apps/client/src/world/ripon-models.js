import * as THREE from 'three';
import { TS } from './tiles.js';

const rgb = n => new THREE.Color(n);
const oak = rgb(0x663c26), chestnut = rgb(0x42221b), walnut = rgb(0x291715), varnish = rgb(0x9e6436);
const gold = rgb(0xc68d37), brass = rgb(0x825225), gleam = rgb(0xf4d178), wax = rgb(0xffe7b6);
const stone = rgb(0x807d86), marble = rgb(0xbcbac0), silver = rgb(0xdddbe0), shadow = rgb(0x494751);
const white = rgb(0xffffff), azure = rgb(0x1a4166), red = rgb(0x892026);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const roll = a => new THREE.Matrix4().makeRotationZ(a);
const front = tilt(Math.PI / 2);
const box = (s, x, y, z, w, h, d, color, rot) => s.beam([x, y, z], [w, h, d], color, rot);

// Reliefs keep the original iconography. Only their inset artwork
// uses this texture. The raised trim samples its white margin.
const margin = 6, side = 8 * TS + 2 * margin;
const art = new Set([0, 5, 6, 22, 32, 33, 56, 57, 58, 59]);
export function riponMaps(maps, pieces, drawer) {
  const panels = pieces.filter(p => p.ripon && art.has(p.pose));
  if (!panels.length) return maps;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, side, side);
  const seen = new Set();
  for (const panel of panels) for (const col of panel.cols) for (const t of col) {
    if (seen.has(t)) continue;
    seen.add(t);
    const x = margin + (t % 8) * TS, y = margin + ((t & 255) >> 3) * TS;
    ctx.fillStyle = panel.style === 'riponAngel' || panel.style === 'riponGlass' ? '#173558' : '#30201d';
    ctx.fillRect(x, y, TS, TS);
    drawer.draw(ctx, t, x, y);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  maps.set('riponArt', map);
  return maps;
}

function inset(s, start, k, w, rows, bottom, top, half, z) {
  s.uv.fill(0.008, start);
  const n = s.pos.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const uv = [(margin + TS * (k % 8) + 0.5 + u * (TS * w - 1)) / side,
      1 - (margin + TS * (k >> 3) + 0.5 + (1 - v) * (TS * rows - 1)) / side];
    s.v([u ? half : -half, v ? top : bottom, z], [0, 0, 1], uv, white);
  }
  s.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
}

function frame(s, round, pose) {
  const start = s.uv.length, crest = pose === 5, h = crest ? 0.54 : 0.595;
  box(s, 0, h, 0.034, 0.543, h, 0.079, crest ? shadow : walnut);
  for (const sign of [-1, 1]) {
    box(s, sign * 0.519, h, 0.119, 0.057, h, 0.054, crest ? stone : brass);
    box(s, 0, h + sign * (h - 0.047), 0.132, 0.543, 0.047, 0.049, crest ? marble : gold);
    box(s, sign * 0.462, h, 0.144, 0.012, h - 0.08, 0.029, crest ? silver : gleam);
    for (const y of [0.07, h * 2 - 0.07])
      box(s, sign * 0.518, y, 0.187, 0.041, 0.041, 0.025, crest ? silver : gleam, roll(Math.PI / 4));
  }
  inset(s, start, pose, 1, 1, 0.084, 2 * h - 0.084, 0.47, 0.119);
}

function relief(s, round, pose) {
  const start = s.uv.length, angel = pose === 32 || pose === 33, glass = pose === 22;
  const height = angel ? 2.96 : glass ? 1.61 : 1.94;
  const half = angel ? 0.613 : 0.503, top = height - (glass ? 0.294 : 0.155);
  box(s, 0, top / 2, 0.046, half, top / 2, 0.101, glass || angel ? azure : shadow);
  box(s, 0, 0.068, 0.153, half + 0.09, 0.068, angel ? 0.31 : 0.17, marble);
  box(s, 0, 0.149, 0.185, half + 0.035, 0.027, angel ? 0.21 : 0.102, stone);
  for (const sign of [-1, 1]) {
    box(s, sign * half, top / 2, 0.161, 0.053, top / 2, 0.081, marble);
    box(s, sign * (half - 0.063), top / 2, 0.171, 0.016, top / 2, 0.043, angel ? gold : stone);
    if (glass) {
      box(s, sign * 0.249, top + 0.121, 0.081, 0.308, 0.05, 0.135, marble, roll(-sign * 0.426));
      box(s, sign * 0.153, top, 0.035, 0.164, 0.067, 0.094, azure);
    }
  }
  if (!glass) {
    box(s, 0, top + 0.065, 0.141, half + 0.095, 0.09, 0.178, marble);
    box(s, 0, top - 0.024, 0.153, half + 0.062, 0.026, 0.135, gold);
  }
  if (angel) {
    const sign = pose === 32 ? -1 : 1;
    for (let i = 0; i < 5; i++)
      box(s, sign * (0.553 - i * 0.021), 2.29 - i * 0.154, 0.245 + i * 0.01, 0.043, 0.274 - i * 0.014,
        0.063, i % 2 ? silver : marble, roll(sign * -0.35));
    round(s, 0, 0.167, 0.196, [[0.3, 0, stone], [0.259, 0.093, marble], [0, 0.093, marble]], 10);
  }
  inset(s, start, pose, 1, angel ? 3 : glass ? 1 : 2, 0.159, top, half - 0.065, 0.154);
}

function altar(s, round, pose) {
  const start = s.uv.length;
  box(s, 0, 0.117, 0, 2.19, 0.117, 1.41, chestnut);
  box(s, 0, 0.263, 0, 2.114, 0.044, 1.36, brass);
  box(s, 0, 0.617, 0, 2.033, 0.329, 1.267, oak);
  box(s, 0, 0.995, 0, 2.163, 0.085, 1.378, gold);
  box(s, 0, 1.033, 0, 2.182, 0.024, 1.403, gleam);
  for (const x of [-1.39, 0, 1.39]) {
    box(s, x, 0.617, 1.283, 0.6, 0.276, 0.058, brass);
    box(s, x, 0.617, 1.338, 0.548, 0.229, 0.024, red);
    box(s, x, 0.617, 1.362, 0.128, 0.128, 0.031, gleam, roll(Math.PI / 4));
  }
  box(s, 0, 2.52, -0.895, 1.791, 1.45, 0.254, chestnut);
  box(s, 0, 2.524, -0.624, 1.143, 1.447, 0.098, brass);
  for (const sign of [-1, 1]) {
    const x = sign * 1.475;
    round(s, x, 1.08, -0.568, [[0.328, 0, brass], [0.328, 0.24, gold], [0.202, 0.341, gleam],
      [0.16, 2.431, gold], [0.286, 2.547, gleam], [0.299, 2.721, gold], [0, 2.721, brass]], 10);
    box(s, sign * 1.094, 2.497, -0.494, 0.063, 1.41, 0.059, gleam);
    box(s, x, 3.9, -0.772, 0.371, 0.107, 0.459, gold);
    box(s, sign * 0.88, 4.058, -0.802, 0.923, 0.082, 0.436, gold, roll(-sign * 0.136));
  }
  box(s, 0, 4.12, -0.332, 0.106, 0.106, 0.064, gleam, roll(Math.PI / 4));
  inset(s, start, pose, 3, 4, 1.09, 3.97, 1.062, -0.518);
}

function pew(s) {
  box(s, 0, 0.478, 0.071, 2.073, 0.072, 0.427, oak);
  box(s, 0, 0.247, -0.222, 2.011, 0.068, 0.083, chestnut);
  box(s, 0, 0.761, -0.415, 2.058, 0.278, 0.057, chestnut, tilt(-0.132));
  box(s, 0, 1.056, -0.455, 2.064, 0.061, 0.093, varnish);
  box(s, 0, 0.465, 0.479, 2.091, 0.035, 0.021, varnish);
  for (const sign of [-1, 1]) {
    const x = sign * 2.056;
    box(s, x, 0.435, 0, 0.099, 0.427, 0.512, oak);
    box(s, x, 0.083, 0, 0.161, 0.083, 0.579, chestnut);
    box(s, x, 0.873, 0, 0.144, 0.059, 0.556, varnish);
    box(s, x, 0.979, -0.389, 0.113, 0.161, 0.139, oak);
    box(s, x, 0.694, 0.524, 0.062, 0.062, 0.024, gold, roll(Math.PI / 4));
  }
}

function organ(s, round) {
  box(s, 0, 0.516, 0, 2.058, 0.516, 0.59, chestnut);
  box(s, 0, 1.675, -0.414, 1.945, 0.719, 0.184, walnut);
  box(s, 0, 1.034, 0, 2.15, 0.077, 0.674, varnish);
  for (const x of [-1.993, -0.78, 0.78, 1.993]) {
    box(s, x, 1.491, -0.224, 0.121, 1.491, 0.42, oak);
    box(s, x, 2.954, -0.212, 0.16, 0.074, 0.47, gold);
    box(s, x, 0.51, 0.561, 0.1, 0.51, 0.074, varnish);
  }
  for (let i = -7; i <= 7; i++) {
    const a = Math.abs(i), x = i * 0.237 + (a < 4 ? 0 : 0.098 * Math.sign(i)), h = 3.18 - Math.min(a, 7 - a) * 0.213;
    round(s, x, 0, 0.015, [[0.038, 1.102, stone], [0.1, 1.516, marble], [0.1, h - 0.09, silver],
      [0.112, h - 0.09, gold], [0.112, h, gleam], [0.078, h, shadow], [0.078, h - 0.08, shadow], [0, h - 0.08, walnut]], 8);
    box(s, x, 1.631, 0.115, 0.047, 0.045, 0.011, shadow);
  }
  for (let i = -10; i <= 10; i++) {
    box(s, i * 0.098, 1.124, 0.468, 0.046, 0.023, 0.176, wax);
    if (i < 10 && ![1, 4].includes((i + 10) % 7))
      box(s, (i + 0.5) * 0.098, 1.16, 0.398, 0.034, 0.017, 0.112, walnut);
  }
}

function books(s) {
  box(s, 0, 1.437, -0.409, 1.365, 1.437, 0.06, walnut);
  for (const x of [-1.306, 0, 1.306]) box(s, x, 1.437, 0, 0.072, 1.437, 0.438, oak);
  box(s, 0, 2.814, 0, 1.442, 0.096, 0.497, varnish);
  const bindings = [red, chestnut, brass, azure, oak, rgb(0x405034)];
  for (let j = 0; j < 5; j++) {
    const y = 0.058 + j * 0.533;
    box(s, 0, y, 0, 1.37, 0.058, 0.448, chestnut);
    for (let i = -6; i <= 6; i++) if (i) {
      const h = 0.153 + (i * i + j) % 4 * 0.014, x = Math.sign(i) * (Math.abs(i) * 0.191 - 0.011);
      box(s, x, y + 0.058 + h, 0.045, 0.089, h, 0.29, bindings[(i + 6 + 2 * j) % 6]);
      box(s, x, y + 0.018 + h * 2, 0.337, 0.078, 0.011, 0.011, gold);
    }
  }
}

function column(s, round) {
  for (const y of [0.108, 3.452]) box(s, 0, y, 0, 0.591, 0.108, 0.591, marble);
  round(s, 0, 0, 0, [[0.561, 0.216, stone], [0.561, 0.331, silver], [0.413, 0.417, marble],
    [0.413, 0.506, stone], [0.362, 0.548, marble], [0.34, 3.013, marble], [0.415, 3.052, silver],
    [0.415, 3.136, stone], [0.544, 3.24, marble], [0.544, 3.344, silver]], 16);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    box(s, 0.351 * Math.sin(a), 1.778, 0.351 * Math.cos(a), 0.042, 1.263, 0.034, stone, turn(a));
  }
}

function votive(s, round, pose) {
  if (pose === 13) {
    box(s, 0, 0.287, 0.054, 0.122, 0.287, 0.08, brass);
    box(s, 0, 0.22, 0.248, 0.047, 0.051, 0.235, gold, tilt(-0.46));
  } else {
    round(s, 0, 0, 0, [[0, 0, brass], [0.351, 0, brass], [0.351, 0.103, gold], [0.183, 0.18, gleam],
      [0.157, 0.303, brass], [0.074, 0.398, gold], [0.074, 1.066, gold], [0.189, 1.175, brass],
      [0.189, 1.23, gleam], [0.077, 1.269, gold], [0.077, 1.468, gold], [0, 1.468, brass]], 10);
  }
  if (pose === 4) {
    round(s, 0, 1.424, 0, [[0, -0.316, brass], [0.22, -0.219, brass], [0.316, 0, gold],
      [0.297, 0.121, gleam], [0.217, 0.222, gold], [0, 0.316, gleam]], 12);
    return;
  }
  for (const x of (pose === 13 ? [0] : [-0.414, 0, 0.414])) {
    const z = pose === 13 ? 0.432 : 0, y = pose === 13 ? 0.34 : x ? 1.32 : 1.39;
    if (x) box(s, x / 2, 1.255, 0, 0.233, 0.038, 0.047, brass, roll(Math.sign(x) * 0.392));
    round(s, x, y, z, [[0.06, 0, brass], [0.142, 0.087, gold], [0.142, 0.12, gleam], [0.062, 0.12, wax],
      [0.062, 0.348, wax], [0.018, 0.348, brass], [0.05, 0.409, gold], [0, 0.54, wax]], 8);
  }
}

function staff(s, round) {
  for (const x of [-0.638, 0.638]) box(s, x, 0.24, 0.071, 0.077, 0.152, 0.14, brass);
  box(s, -0.093, 0.27, 0.2, 1.157, 0.054, 0.058, gold);
  round(s, -1.23, 0.27, 0.2, [[0, -0.137, brass], [0.094, -0.074, gleam], [0.094, 0.074, gold],
    [0, 0.137, brass]], 8, roll(Math.PI / 2));
  box(s, 1.026, 0.27, 0.202, 0.124, 0.27, 0.07, gold);
  box(s, 1.026, 0.27, 0.203, 0.266, 0.108, 0.079, gleam);
  round(s, 1.026, 0.27, 0.282, [[0.092, 0, brass], [0.08, 0.04, red], [0, 0.069, red]], 8, front);
}

function book(s) {
  box(s, 0, 0.043, 0.13, 0.421, 0.043, 0.18, brass);
  box(s, 0, 0.44, 0.093, 0.265, 0.336, 0.097, wax);
  for (const z of [0, 0.2]) box(s, 0, 0.443, z, 0.294, 0.357, 0.021, red);
  box(s, -0.281, 0.443, 0.1, 0.029, 0.357, 0.118, red);
  box(s, 0, 0.457, 0.223, 0.032, 0.202, 0.014, gleam);
  box(s, 0, 0.513, 0.223, 0.139, 0.034, 0.014, gleam);
}

function vase(s, round, pose) {
  const topiary = pose === 44, leaf = rgb(0x31553a), bud = rgb(0x769041);
  round(s, 0, 0, 0, [[0, 0, brass], [0.247, 0, brass], [0.247, 0.087, gold], [0.207, 0.116, marble],
    [0.315, 0.326, silver], [0.214, 0.518, marble], [0.273, 0.574, gold], [0.273, 0.623, gold],
    [0, 0.623, walnut]], 10);
  if (topiary) {
    round(s, 0, 0, 0, [[0.084, 0.623, oak], [0.057, 1.115, chestnut], [0.342, 1.115, leaf],
      [0.467, 1.419, leaf], [0.413, 1.74, bud], [0.263, 1.905, leaf], [0, 1.97, bud]], 9);
  } else for (let i = 0; i < 9; i++) {
    const a = i * 2.4, x = Math.sin(a) * 0.307, z = Math.cos(a) * 0.307;
    const h = 0.978 + i % 3 * 0.052;
    box(s, x * 0.5, (h + 0.617) / 2, z * 0.5, 0.032, (h - 0.617) * 0.65, 0.041, leaf,
      turn(a).multiply(tilt(Math.atan2(0.307, h - 0.617))));
    const bloom = [red, wax, gold][i % 3];
    round(s, x, h, z, [[0, -0.138, bud], [0.114, 0, bloom], [0.093, 0.078, bloom], [0, 0.054, gleam]], 6);
  }
}

export const riponModels = {
  riponAltar: altar, riponAngel: relief, riponGlass: relief, riponTablet: relief, riponFrame: frame, riponCrest: frame,
  riponPew: pew, riponOrgan: organ, riponBooks: books, riponColumn: column, riponStaff: staff, riponBook: book,
  riponCandle: votive, riponOrb: votive, riponSconce: votive, riponVase: vase, riponTopiary: vase,
};

import * as THREE from 'three';
import { TS } from './tiles.js';

const rgb = n => new THREE.Color(n);
const timber = rgb(0x4d291c), walnut = rgb(0x291a17), polish = rgb(0x81452a);
const gold = rgb(0xcb8d35), bronze = rgb(0x895322), gleam = rgb(0xf1ce78), ivory = rgb(0xede0bc);
const iron = rgb(0x26242b), mail = rgb(0x434552), steel = rgb(0x777c8a), edge = rgb(0xbfc2c4);
const stone = rgb(0x746c6d), marble = rgb(0xada196), black = rgb(0x15141d);
const roll = a => new THREE.Matrix4().makeRotationZ(a);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const front = tilt(Math.PI / 2);
const box = (s, x, y, z, w, h, d, color, rot) => s.beam([x, y, z], [w, h, d], color, rot);

// Keep portraits and the inset carvings in the player's own artwork.
// Both models share a single small texture. Untextured trim samples a
// white margin. This atlas has the same lifetime as the other portraits.
const border = 4, width = 6 * TS + border * 2, height = 5 * TS + border * 2;
export function courtMaps(maps, pieces, drawer) {
  const sample = pieces.find(p => p.style === 'courtPanel' || p.style === 'courtPortrait');
  if (!sample) return maps;
  const base = sample.cols[0][0] & ~255;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#2b2022';
  ctx.fillRect(border, border, 6 * TS, 5 * TS);
  for (let j = 0; j < 5; j++) for (let i = 0; i < (j === 4 ? 3 : 6); i++)
    drawer.draw(ctx, base + (j === 4 ? 205 : 128 + 8 * j) + i, border + i * TS, border + j * TS);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  maps.set('courtArt', map);
  return maps;
}

function inset(s, k, bottom, top, half, z) {
  const i = k >= 205 ? k - 205 : k % 8, j = k >= 205 ? 4 : (k - 128) >> 3;
  const start = s.pos.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const uv = [(border + TS * i + 0.5 + u * (TS - 1)) / width,
      1 - (border + TS * j + 0.5 + (1 - v) * (TS - 1)) / height];
    s.v([u ? half : -half, v ? top : bottom, z], [0, 0, 1], uv, rgb(0xffffff));
  }
  s.idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
}

function portrait(s, round, pose) {
  const start = s.uv.length;
  box(s, 0, 0.565, 0.023, 0.525, 0.565, 0.055, walnut);
  for (const side of [-1, 1]) {
    box(s, side * 0.506, 0.565, 0.106, 0.043, 0.565, 0.042, bronze);
    box(s, side * 0.463, 0.565, 0.126, 0.012, 0.53, 0.027, gleam);
    box(s, 0, 0.565 + side * 0.518, 0.106, 0.507, 0.047, 0.045, gold);
    box(s, 0, 0.565 + side * 0.476, 0.126, 0.471, 0.012, 0.023, gleam);
    for (const y of [0.06, 1.07]) box(s, side * 0.502, y, 0.158, 0.032, 0.032, 0.016, gleam, roll(Math.PI / 4));
  }
  s.uv.fill(0.008, start);
  inset(s, pose, 0.078, 1.052, 0.474, 0.089);
}

function panel(s, round, pose) {
  const k = pose & 255, rows = k < 144 ? 4 : 2, high = 1.085 * rows, start = s.uv.length;
  box(s, 0, high / 2, 0.011, 0.748, high / 2, 0.058, iron);
  for (const y of [0.071, high - 0.071]) box(s, 0, y, 0.074, 0.748, 0.071, 0.1, stone);
  if (k % 2 === 0) {
    // Fluted piers project out from the alternating sconce bays.
    box(s, 0, high / 2, 0.136, 0.298, high / 2 - 0.126, 0.071, stone);
    for (const x of [-0.194, 0, 0.194]) box(s, x, high / 2, 0.214, 0.064, high / 2 - 0.121, 0.018, marble);
    for (const y of [0.226, high - 0.226]) {
      box(s, 0, y, 0.186, 0.408, 0.087, 0.111, stone);
      box(s, 0, y, 0.235, 0.434, 0.022, 0.081, marble);
    }
  }
  s.uv.fill(0.008, start);
  for (let j = 0; j < rows; j++) {
    const frame = pose >= 256 && j === rows - 1 ? 157 : k + j * 8;
    inset(s, frame, high - (j + 1) * 1.085, high - j * 1.085, 0.747, 0.082);
  }
}

function guardian(s, round, pose) {
  const facing = turn(pose === 93 ? 0 : pose === 94 ? Math.PI / 2 : -Math.PI / 2);
  const part = (x, y, z, w, h, d, color, angle = 0) => {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(facing);
    s.beam(p.toArray(), [w, h, d], color, angle ? facing.clone().multiply(roll(angle)) : facing);
  };
  for (const [y, half, r, color] of [[0.067, 0.067, 0.634, iron], [0.2, 0.072, 0.562, stone], [0.296, 0.038, 0.605, steel]])
    part(0, y, 0, r, half, r, color);
  round(s, 0, 0, 0, [[0.31, 1.23, iron], [0.38, 1.34, mail], [0.279, 1.598, iron],
    [0.295, 1.69, steel], [0.373, 2.012, mail], [0.34, 2.11, steel], [0.167, 2.24, iron]], 8);
  round(s, 0, 0, 0, [[0.157, 2.171, black], [0.224, 2.29, iron], [0.254, 2.536, steel],
    [0.217, 2.674, mail], [0.081, 2.756, edge], [0, 2.86, steel]], 10);
  part(0, 2.494, 0.235, 0.179, 0.041, 0.023, black);
  part(0, 2.487, 0.27, 0.019, 0.163, 0.015, edge);
  for (const side of [-1, 1]) {
    const x = side * 0.196;
    part(x, 0.424, 0.062, 0.137, 0.093, 0.219, iron);
    part(x, 0.697, 0, 0.125, 0.222, 0.129, mail);
    part(x, 0.704, 0.13, 0.045, 0.194, 0.019, steel);
    part(x, 1.198, 0, 0.137, 0.247, 0.153, iron);
    part(x, 0.976, 0.109, 0.109, 0.11, 0.074, steel, Math.PI / 4);
    part(side * 0.442, 1.843, 0.004, 0.117, 0.209, 0.126, mail, -side * 0.15);
    part(side * 0.437, 2.071, 0, 0.188, 0.137, 0.226, steel, -side * 0.26);
    part(side * 0.474, 1.969, 0, 0.173, 0.029, 0.236, iron, -side * 0.26);
    part(side * 0.308, 1.66, 0.227, 0.101, 0.248, 0.142, steel, -side * 0.946);
    part(side * 0.102, 1.515, 0.378, 0.1, 0.107, 0.117, iron);
    part(side * 0.129, 1.98, 0.334, 0.127, 0.034, 0.043, edge, side * 0.449);
  }
  // Point-down greatsword resting on the plinth.
  part(0, 0.882, 0.431, 0.073, 0.543, 0.031, edge);
  part(0, 0.911, 0.47, 0.022, 0.47, 0.009, steel);
  part(0, 1.41, 0.43, 0.318, 0.032, 0.05, bronze);
  part(0, 1.578, 0.432, 0.047, 0.179, 0.051, iron);
  part(0, 1.776, 0.432, 0.05, 0.05, 0.057, gold, Math.PI / 4);
}

function gate(s) {
  for (const side of [-1, 1]) {
    const x = side * 0.811;
    box(s, x, 1.594, 0, 0.806, 1.594, 0.144, walnut);
    for (let j = -3; j <= 3; j++) box(s, x + j * 0.22, 1.56, 0.14, 0.104, 1.543, 0.033, iron);
    for (const y of [0.154, 1.367, 2.859]) {
      box(s, x, y, 0.188, 0.79, 0.057, 0.026, mail);
      for (const dx of [-0.643, 0, 0.643]) box(s, x + dx, y, 0.223, 0.031, 0.031, 0.021, bronze, roll(0.785));
    }
    box(s, side * 0.281, 1.604, 0.243, 0.077, 0.077, 0.069, gold, roll(0.785));
    const jamb = side * 1.89;
    box(s, jamb, 1.643, 0, 0.252, 1.643, 0.324, stone);
    for (const dx of [-0.147, 0, 0.147]) box(s, jamb + dx, 1.643, 0.326, 0.044, 1.6, 0.035, marble);
    for (const y of [0.147, 3.181]) box(s, jamb, y, 0, 0.328, 0.147, 0.397, steel);
  }
  box(s, 0, 3.664, 0, 2.106, 0.504, 0.256, mail);
  for (const y of [3.36, 4.1, 4.289]) box(s, 0, y, 0, 2.214, 0.071, 0.373, stone);
  for (let i = -4; i <= 4; i++) box(s, i * 0.462, 3.746, 0.278, 0.146, 0.146, 0.073, steel, roll(0.785));
}

function sword(s) {
  box(s, 0, 0.27, 0.068, 0.665, 0.27, 0.054, walnut);
  box(s, 0.17, 0.27, 0.144, 0.401, 0.041, 0.021, edge, roll(0.104));
  box(s, -0.396, 0.21, 0.144, 0.167, 0.034, 0.044, gold, roll(0.104));
  box(s, -0.234, 0.229, 0.143, 0.033, 0.145, 0.044, bronze, roll(0.104));
}

function rack(s, round, pose) {
  box(s, 0, 1.017, -0.229, 1.351, 1.017, 0.169, walnut);
  for (const x of [-1.287, 1.287]) box(s, x, 1.02, -0.037, 0.071, 1.02, 0.143, timber);
  for (let j = 0; j < 9; j++) box(s, 0, 0.216 + j * 0.198, -0.057, 1.22, 0.097, 0.041, j % 2 ? timber : polish);
  for (const y of [0.126, 1.883]) box(s, 0, y, 0, 1.414, 0.091, 0.232, polish);
  if (pose === 82) {
    for (const x of [-0.602, 0.602]) {
      round(s, x, 1.011, 0.02, [[0.514, 0, iron], [0.51, 0.061, edge], [0.451, 0.078, steel],
        [0.421, 0.089, mail], [0.139, 0.187, iron], [0.111, 0.243, steel], [0, 0.267, edge]], 12, front);
      for (let j = 0; j < 8; j++) box(s, x + 0.348 * Math.cos(j * 0.785), 1.011 + 0.348 * Math.sin(j * 0.785),
        0.149, 0.03, 0.03, 0.028, gold, roll(0.785));
    }
  } else for (const side of [-1, 1]) {
    const a = -0.493 * side, z = 0.127 + 0.069 * side;
    box(s, 0.17 * side, 0.929, z, 0.931, 0.05, 0.029, edge, roll(a));
    box(s, -0.638 * side, 1.358, z, 0.041, 0.224, 0.04, gold, roll(a));
    box(s, -0.826 * side, 1.462, z, 0.193, 0.034, 0.033, walnut, roll(a));
    box(s, -1.005 * side, 1.56, z, 0.057, 0.057, 0.052, bronze, roll(a));
  }
}

function sofa(s) {
  const silk = rgb(0xd3b1aa), piping = rgb(0xeee0d5), shadow = rgb(0x906f70);
  for (const side of [-1, 1]) {
    for (const z of [-0.435, 0.467]) {
      box(s, side * 1.822, 0.142, z, 0.077, 0.131, 0.076, timber, roll(side * 0.129));
      box(s, side * 1.831, 0.034, z, 0.079, 0.034, 0.081, gold);
    }
    box(s, side * 1.92, 0.628, 0.02, 0.14, 0.259, 0.507, walnut);
    box(s, side * 1.899, 0.886, 0.054, 0.176, 0.094, 0.538, shadow);
    box(s, side * 1.899, 0.944, 0.054, 0.152, 0.061, 0.527, silk);
    box(s, side * 1.899, 0.893, 0.607, 0.079, 0.079, 0.035, gold, roll(Math.PI / 4));
    box(s, side * 1.047, 1.283, -0.505, 0.8, 0.053, 0.067, timber, roll(-side * 0.112));
  }
  box(s, 0, 0.333, 0, 2.059, 0.114, 0.541, timber);
  box(s, 0, 0.334, 0.552, 2.055, 0.021, 0.023, bronze);
  box(s, 0, 0.801, -0.497, 1.925, 0.404, 0.121, walnut);
  for (let j = -3; j <= 3; j++) {
    const height = 0.835 - 0.082 * Math.abs(j);
    box(s, 0.506 * j, 0.543 + height / 2, -0.366, 0.255, height / 2, 0.119, silk, tilt(-0.097));
    box(s, 0.506 * j, 0.941, -0.234, 0.032, 0.032, 0.014, shadow, roll(Math.PI / 4));
  }
  box(s, 0, 1.348, -0.498, 0.33, 0.103, 0.119, timber);
  box(s, 0, 1.406, -0.335, 0.087, 0.087, 0.051, gold, roll(Math.PI / 4));
  for (let i = -1; i <= 1; i++) {
    box(s, i * 1.139, 0.502, 0.125, 0.564, 0.078, 0.46, silk);
    box(s, i * 1.139, 0.519, 0.592, 0.559, 0.012, 0.012, piping);
  }
}

function stand(s, round, pose) {
  for (const x of [-0.389, 0.389]) for (const z of [-0.326, 0.326]) {
    box(s, x, 0.381, z, 0.051, 0.381, 0.05, timber);
    box(s, x, 0.052, z, 0.061, 0.043, 0.057, gold);
  }
  box(s, 0, 0.654, 0, 0.444, 0.089, 0.38, walnut);
  box(s, 0, 0.759, 0, 0.528, 0.053, 0.459, gold);
  box(s, 0, 0.811, 0, 0.485, 0.017, 0.416, timber);
  if (pose === 212) {
    round(s, 0, 0.828, 0, [[0.134, 0, bronze], [0.225, 0.046, gold], [0.304, 0.167, bronze],
      [0.306, 0.201, gleam], [0, 0.206, walnut]], 10);
    const petals = [0xebaa44, 0xd15d21, 0xffc947].map(rgb);
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4, r = Math.sqrt(j) * 0.082, y = 1.252 - 0.013 * j;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      box(s, x, (y + 1) / 2, z, 0.048, (y - 1) / 2, 0.055, rgb(0x35552e));
      box(s, x, y, z, 0.078, 0.088, 0.078, petals[j % 3], turn(a));
    }
  } else {
    round(s, -0.209, 0.828, 0.069, [[0.119, 0, iron], [0.119, 0.307, rgb(0x3c582f)],
      [0.044, 0.41, iron], [0.044, 0.58, bronze], [0, 0.622, walnut]], 9);
    round(s, 0.138, 0.828, -0.041, [[0.135, 0, mail], [0.185, 0.147, edge], [0.136, 0.27, mail],
      [0.095, 0.293, edge], [0.106, 0.353, steel], [0, 0.356, iron]], 9);
    box(s, 0.31, 1.015, -0.043, 0.066, 0.084, 0.021, bronze);
    for (const side of [-1, 1]) box(s, side * 0.082, 0.937, 0.236, 0.064, 0.062, 0.065, rgb(0x7e2238), roll(0.47));
  }
}

function candles(s, round, pose) {
  const wall = pose === 35, z = wall ? 0.222 : 0;
  if (wall) box(s, 0, 0.356, 0.08, 0.107, 0.267, 0.153, bronze);
  round(s, 0, 0, z, [[wall ? 0.094 : 0.243, 0, bronze], [wall ? 0.131 : 0.249, 0.059, gold],
    [0.062, 0.178, bronze], [0.064, 0.307, gold], [0.128, 0.394, gleam],
    [0.054, 0.462, bronze], [0.041, 0.844, gold]], 8);
  for (let j = wall ? -1 : -2; j <= (wall ? 1 : 2); j++) {
    const x = j * 0.252, y = (wall ? 0.823 : 1.063) - 0.12 * Math.abs(j);
    if (j) {
      box(s, x / 2, 0.56, z, Math.abs(x) / 2, 0.027, 0.023, gold);
      box(s, x, (0.56 + y) / 2, z, 0.026, (y - 0.56) / 2, 0.026, bronze);
    }
    round(s, x, y, z, [[0.054, 0, bronze], [0.107, 0.058, gold], [0.044, 0.07, ivory],
      [0.045, 0.251, ivory], [0.025, 0.252, gold], [0.042, 0.298, gleam], [0, 0.397, ivory]], 7);
  }
}

function clock(s, round) {
  box(s, 0, 1.269, 0.151, 0.334, 1.269, 0.192, timber);
  for (const y of [0.092, 0.329, 1.867, 2.635])
    box(s, 0, y, 0.177, 0.422, 0.079, 0.243, polish);
  box(s, 0, 1.089, 0.35, 0.235, 0.655, 0.026, black);
  for (const x of [-0.274, 0.274]) box(s, x, 1.099, 0.352, 0.037, 0.687, 0.038, bronze);
  box(s, 0, 1.286, 0.385, 0.014, 0.479, 0.016, gleam);
  round(s, 0, 0.759, 0.393, [[0.144, 0, bronze], [0.15, 0.035, gold], [0, 0.063, gleam]], 10, front);
  box(s, 0, 2.248, 0.167, 0.383, 0.334, 0.212, walnut);
  round(s, 0, 2.254, 0.381, [[0.323, 0, bronze], [0.314, 0.044, gold], [0.272, 0.048, ivory],
    [0, 0.051, ivory]], 16, front);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    box(s, -0.238 * Math.sin(a), 2.254 + 0.238 * Math.cos(a), 0.436, 0.008, 0.023, 0.004, walnut, roll(a));
  }
  box(s, 0.084, 2.301, 0.449, 0.011, 0.108, 0.008, iron, roll(-1.05));
  box(s, -0.062, 2.29, 0.45, 0.013, 0.084, 0.009, iron, roll(1.05));
  box(s, 0, 2.7, 0.164, 0.329, 0.05, 0.207, bronze);
}

function drape(s, round, pose) {
  const window = pose === 189, high = window ? 2.43 : 2.82;
  const shade = rgb(0x10313a), velvet = rgb(0x23555b);
  box(s, 0, high / 2, 0.014, 0.746, high / 2, 0.061, shade);
  if (window) {
    box(s, 0, 1.105, 0.075, 0.472, 1.021, 0.018, rgb(0xd9dcce));
    box(s, 0, 1.105, 0.102, 0.028, 1.025, 0.024, walnut);
    for (const y of [0.76, 1.48]) box(s, 0, y, 0.102, 0.449, 0.029, 0.024, walnut);
    box(s, 0, 0.067, 0.078, 0.749, 0.067, 0.139, marble);
  }
  for (let i = -5; i <= 5; i++) {
    if (window && Math.abs(i) < 4) continue;
    box(s, i * 0.127, high / 2, 0.103, 0.076, high / 2 - 0.03, 0.091, i % 2 ? shade : velvet, turn(i % 2 ? -0.48 : 0.48));
  }
  for (let j = -2; j <= 2; j++)
    box(s, j * 0.277, high - 0.146 - 0.037 * (2 - Math.abs(j)), 0.182, 0.168, 0.102, 0.071, velvet, roll(j * 0.12));
  box(s, 0, high - 0.045, 0.224, 0.749, 0.045, 0.057, bronze);
}

function trophy(s, round, pose) {
  const stag = pose === 231;
  const y = stag ? 0.6 : 0.44;
  box(s, 0, y, 0.047, 0.333, y, 0.087, walnut);
  box(s, 0, y, 0.129, 0.286, y - 0.052, 0.044, bronze);
  if (!stag) {
    round(s, 0, y, 0.179, [[0.356, 0, bronze], [0.323, 0.048, gleam], [0.259, 0.071, mail], [0, 0.081, iron]], 10, front);
    box(s, 0, y, 0.259, 0.107, 0.107, 0.025, gold, roll(0.785));
    for (const side of [-1, 1]) box(s, side * 0.191, y + 0.081, 0.26, 0.062, 0.128, 0.019, gold, roll(-side * 0.57));
    return;
  }
  box(s, 0, 0.57, 0.236, 0.194, 0.339, 0.168, timber, tilt(0.31));
  box(s, 0, 0.733, 0.411, 0.218, 0.209, 0.165, polish, tilt(0.39));
  box(s, 0, 0.563, 0.541, 0.142, 0.147, 0.153, timber, tilt(0.418));
  box(s, 0, 0.554, 0.695, 0.088, 0.06, 0.029, black);
  for (const side of [-1, 1]) {
    box(s, side * 0.152, 0.734, 0.59, 0.032, 0.027, 0.022, black);
    box(s, side * 0.257, 0.887, 0.328, 0.166, 0.067, 0.038, timber, roll(side * 0.416));
    box(s, side * 0.326, 1.13, 0.329, 0.038, 0.305, 0.039, ivory, roll(-side * 0.672));
    for (let i = 0; i < 3; i++)
      box(s, side * (0.25 + 0.136 * i), 1.178 + i * 0.139, 0.328, 0.026, 0.122, 0.027, ivory, roll(side * 0.075));
  }
}

export const courtModels = {
  courtGuardian: guardian, courtGate: gate, courtPanel: panel, courtPortrait: portrait, courtRack: rack, courtSword: sword,
  courtClock: clock, courtTorch: candles, courtCandelabrum: candles, courtCrest: trophy, courtHart: trophy,
  courtDrape: drape, courtWindow: drape, courtSofa: sofa, courtStand: stand,
};

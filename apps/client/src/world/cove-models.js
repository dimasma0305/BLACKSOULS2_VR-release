import * as THREE from 'three';

const rgb = c => new THREE.Color(c);
const [soot, basalt, flint, slate, quartz, purple, mauve, violet, indigo, blue, ivory, black] =
  [0x27232d, 0x3a3548, 0x5b5069, 0x756d85, 0xb3aec2, 0x503364, 0x9a739f, 0x6b4685, 0x344467, 0x637ba2, 0xd2cbb3, 0x17151f].map(rgb);
const [ash, tar, oak, cedar, cut, hemp, iron, bronze, gold, red, green] =
  [0x64544f, 0x37221e, 0x5f3b28, 0x875338, 0xb48356, 0xb7925f, 0x464351, 0x94663a, 0xd6a84f, 0x8d2933, 0x39714c].map(rgb);
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const roll = a => new THREE.Matrix4().makeRotationZ(a);
const box = (s, x, y, z, w, h, d, c, r) => s.beam([x, y, z], [w, h, d], c, r);

// An offset crown and staggered ridge keep the same strata visible on all
// sides. The bottom is capped so a slope or a cut cannot expose a hole.
function stone(s, x, z, w, h, d, low, high, point = false) {
  const ring = (rise, radius, shift) => Array.from({ length: 7 }, (_, i) => {
    const a = i * Math.PI * 2 / 7 + 0.3;
    return [x + w * (Math.cos(a) * radius + shift), rise * h * (1 - i % 3 * 0.063),
      z + d * (Math.sin(a) * radius - shift / 2)];
  });
  const foot = ring(0, 1, 0), shoulder = ring(point ? 0.32 : 0.56, 0.86, 0.061);
  const ridge = ring(point ? 0.86 : 0.92, point ? 0.22 : 0.493, -0.125);
  const tip = [x - w * 0.174, h, z + d * 0.121];
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7;
    s.tri([x, 0, z], foot[i], foot[j], low);
    s.tri(foot[i], shoulder[i], foot[j], low);
    s.tri(shoulder[i], shoulder[j], foot[j], low);
    s.tri(shoulder[i], ridge[i], shoulder[j], i % 2 ? low : high);
    s.tri(ridge[i], ridge[j], shoulder[j], high);
    s.tri(tip, ridge[j], ridge[i], high);
  }
}

function shingle(s, round, k) {
  const h = k === 6 ? 0.149 : k === 13 ? 0.19 : k === 14 ? 0.218 : 0.18;
  const [a, b] = k === 14 ? [indigo, blue] : k === 13 ? [purple, mauve] : [flint, slate];
  for (const dx of k >= 37 ? [-0.75, 0.75] : [0]) {
    stone(s, dx - 0.114, 0.009, 0.298, h, 0.24, a, b);
    stone(s, dx + 0.203, 0.165, 0.176, h * 0.73, 0.13, basalt, a);
    stone(s, dx + 0.27, -0.161, 0.134, h * 0.51, 0.149, a, b);
  }
}

function spire(s, round, k) {
  const coral = k === 5, h = coral ? 0.45 : k === 21 ? 2.12 : 1.67;
  const w = coral ? 0.218 : 0.425;
  stone(s, 0, 0, w * 1.55, h * 0.269, w * 1.31, basalt, flint);
  stone(s, 0, -0.06, w, h, w * 0.81, purple, violet, true);
  stone(s, w * 0.92, 0.117, w * 0.52, h * 0.58, w * 0.51, violet, mauve, true);
  stone(s, -w * 0.87, w * 0.63, w * 0.61, h * 0.422, w * 0.54, purple, mauve, true);
}

function boulder(s, round, pose, wide, deep) {
  stone(s, -0.374, 0, wide * 0.69, 1.48, deep * 0.946, basalt, flint);
  stone(s, 0.712, deep * 0.181, 0.715, 1.094, deep * 0.763, flint, slate);
  stone(s, 0.651, -deep * 0.581, 0.536, 0.985, deep * 0.364, basalt, flint);
  stone(s, -0.826, deep * 0.628, 0.486, 0.664, deep * 0.344, basalt, slate);
}

function embers(s, round) {
  round(s, 0, 0, 0, [[0, 0, black], [0.45, 0, black], [0.403, 0.041, soot], [0, 0.058, ash]], 11);
  for (let i = 0; i < 9; i++) {
    const a = i * 2 * Math.PI / 9;
    stone(s, Math.cos(a) * 0.426, Math.sin(a) * 0.418, 0.157, 0.17 + i % 3 * 0.036, 0.139, soot, slate);
  }
  for (const i of [-1, 1]) box(s, 0, 0.126 + i * 0.039, 0, 0.29, 0.041, 0.05, i > 0 ? ash : black, yaw(i * 0.785));
}

function boards(s) {
  for (const i of [-1, 1]) {
    const turn = yaw(i * 0.393);
    box(s, 0, 0.064 + i * 0.032, 0, 0.646, 0.032, 0.108, i > 0 ? cedar : oak, turn);
    for (const side of [-1, 1])
      box(s, side * 0.48, 0.091 + i * 0.032, -i * side * 0.199, 0.025, 0.006, 0.025, iron, turn);
  }
}

function mooring(s, round) {
  round(s, 0, 0, 0, [[0, 0, tar], [0.15, 0, oak], [0.144, 0.261, oak], [0.177, 0.27, hemp],
    [0.178, 0.363, hemp], [0.141, 0.37, oak], [0.148, 0.466, cut], [0, 0.466, cedar]], 9);
}

function coil(s, round, x, y, z, r, h) {
  round(s, x, y, z, [[r, 0, oak], [r, h * 0.76, cut], [r - 0.043, h, hemp],
    [r - 0.099, h, cut], [r - 0.121, h * 0.78, hemp], [r - 0.121, 0, oak], [r, 0, oak]], 14);
}

function rope(s, round) {
  for (const x of [-0.57, 0.57]) {
    for (const r of [0.529, 0.391, 0.253]) coil(s, round, x, 0, 0, r, 0.155);
    for (const r of [0.475, 0.337]) coil(s, round, x, 0.155, 0.029, r, 0.155);
  }
  box(s, 0, 0.063, -0.041, 0.274, 0.058, 0.061, hemp);
}

function banner(s, round) {
  round(s, -0.435, 0, 0, [[0, 0, tar], [0.143, 0, oak], [0.119, 0.37, iron], [0.064, 0.38, cedar],
    [0.064, 2.307, cedar], [0.094, 2.335, bronze], [0.08, 2.415, gold], [0, 2.46, gold]], 8);
  box(s, 0.03, 2.208, 0, 0.547, 0.038, 0.037, oak);
  for (let j = 0; j < 6; j++) {
    const x = -0.313 + 0.158 * j, h = 0.414 - (j % 3) * 0.029;
    box(s, x, 2.203 - h, 0, 0.08, h, 0.021, j % 2 ? black : soot);
  }
  for (const z of [-1, 1]) {
    box(s, 0.077, 1.989, z * 0.029, 0.129, 0.12, 0.013, ivory);
    box(s, 0.077, 1.854, z * 0.028, 0.086, 0.048, 0.015, ivory);
    for (const i of [-1, 1]) {
      box(s, 0.077 + i * 0.061, 1.976, z * 0.045, 0.026, 0.026, 0.007, black);
      box(s, 0.077, 1.69, z * 0.029, 0.221, 0.019, 0.013, ivory, roll(i * 0.434));
    }
  }
}

function chest(s, round, k) {
  const tint = k === 53 ? bronze : k === 61 ? red : green;
  box(s, 0, 0.373, 0, 1.12, 0.373, 0.542, tint);
  const across = roll(Math.PI / 2);
  round(s, 0, 0.694, 0, [[0, -1.108, iron], [0.496, -1.108, tint], [0.496, 1.108, tint], [0, 1.108, iron]], 12, across);
  for (const i of [-1, 1]) {
    round(s, i * 0.821, 0.694, 0, [[0, -0.062, bronze], [0.516, -0.062, gold],
      [0.516, 0.062, gold], [0, 0.062, bronze]], 12, across);
    for (const z of [-1, 1]) {
      box(s, i * 0.821, 0.356, z * 0.548, 0.064, 0.356, 0.026, gold);
      if (i > 0) box(s, 0, 0.697, z * 0.552, 1.14, 0.048, 0.032, bronze);
    }
  }
  box(s, 0, 0.663, 0.589, 0.159, 0.161, 0.037, gold);
  box(s, 0, 0.654, 0.63, 0.027, 0.061, 0.008, black);
}

function raft(s, round) {
  const across = roll(Math.PI / 2);
  for (let j = -2; j <= 2; j++) {
    const z = j * 0.277, r = j % 2 ? 1.351 : 1.423;
    round(s, 0, 0.142, z, [[0, -r, cut], [0.142, -r, cut], [0.142, r, j % 2 ? cedar : oak], [0, r, cut]], 8, across);
  }
  for (const x of [-0.963, 0.963]) {
    box(s, x, 0.311, 0, 0.077, 0.061, 0.701, cedar);
    for (const z of [-0.554, 0.554]) box(s, x, 0.218, z, 0.091, 0.193, 0.058, hemp);
  }
  for (const r of [0.456, 0.319, 0.183]) coil(s, round, 0.208, 0.28, -0.018, r, 0.145);
  for (const r of [0.395, 0.258]) coil(s, round, 0.208, 0.425, -0.018, r, 0.145);
}

function dinghy(s) {
  // The keel sits on the raised bank. Thwarts and ribs span the planked
  // sides, leaving the inside hollow even when cut across its length.
  box(s, 0, 0.068, 0, 1.755, 0.068, 0.112, tar);
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.384, d = 0.668 - 0.025 * j * j;
    box(s, x, 0.155, 0, 0.193, 0.048, d, j % 2 ? cedar : oak);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = 0.224 + 0.161 * i;
      const at = j => [j * (0.423 + i * 0.021), side * (0.65 + 0.103 * i) * (1 - 0.059 * j * j)];
      for (let j = -4; j < 4; j++) {
        const [x, z] = at(j), [u, v] = at(j + 1);
        const r = yaw(Math.atan2(z - v, u - x)), w = Math.hypot(u - x, z - v) / 2 + 0.016;
        box(s, (x + u) / 2, y, (z + v) / 2, w, 0.084, 0.074, i % 2 ? oak : cedar, r);
        if (i === 3) box(s, (x + u) / 2, 0.816, (z + v) / 2, w, 0.034, 0.091, cut, r);
      }
    }
    box(s, side * 1.699, 0.401, 0, 0.12, 0.287, 0.161, tar);
    box(s, side * 1.904, 0.824, 0, 0.109, 0.326, 0.121, cedar);
    box(s, side * 1.132, 0.533, 0, 0.174, 0.049, 0.541, cut);
  }
  box(s, 0, 0.533, 0, 0.18, 0.049, 0.825, cut);
}

export const coveModels = {
  coveShingle: shingle, coveSpire: spire, coveBoulder: boulder, coveEmbers: embers, coveBoards: boards,
  coveMooring: mooring, coveRope: rope, coveBanner: banner, coveChest: chest, coveRaft: raft, coveDinghy: dinghy,
};

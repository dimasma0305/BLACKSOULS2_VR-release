import { Color, Matrix4 } from 'three';

const [chalk, plaster, stone, slate, iron, gilt, brass, oak, wood, walnut, blue,
  linen, bronze, blood, wine, ivory, obsidian] = [
  0xe3e8eb, 0xc6cfce, 0x9d9996, 0x54515d, 0x383135, 0xe3b94f, 0x927235, 0xb78645, 0x865128, 0x4c3222,
  0x2f4da2, 0xe4d0aa, 0x736148, 0xa42023, 0x601520, 0xfcf3df, 0x242027,
].map(c => new Color(c));
const sides = [-1, 1];
const roll = a => new Matrix4().makeRotationZ(a);
const pitch = new Matrix4().makeRotationX(Math.PI / 2);

function coping(s, round, k) {
  // Four samples along the painted top edge of this return.
  const heights = {
    4: [0.05, 0.11, 0.16, 0.21, 0.264], 9: [0.077, 0.094, 0.12, 0.162, 0.193],
    10: [0.192, 0.236, 0.264, 0.236, 0.192], 24: [0.264, 0.195, 0.131, 0.073, 0.05],
    32: [0.264, 0.264, 0.264, 0.264, 0.264], 33: [0.264, 0.243, 0.211, 0.178, 0.136],
    34: [0.136, 0.178, 0.192, 0.178, 0.136],
  }[k];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.375, z = 0.489;
    const h = (heights[i] + heights[i + 1]) * 0.5, dh = heights[i + 1] - heights[i];
    s.beam([x, h / 2 - 0.01, z], [0.1875, h / 2 - 0.01, 0.114], plaster);
    s.beam([x, h - 0.021, z], [Math.hypot(0.375, dh) / 2, 0.021, 0.138], chalk,
      roll(Math.atan2(dh, 0.375)));
  }
}

function seat(s, round, k) {
  const low = k === 157, blueSeat = k === 147;
  const r = low ? 0.346 : 0.473, top = low ? 0.48 : 0.6;
  for (const i of sides) for (const j of sides)
    s.beam([r * i * 0.545, top / 2, r * j * 0.545], [0.047, top / 2, 0.051], wood);
  if (blueSeat) {
    const yaw = new Matrix4().makeRotationY(Math.PI / 4);
    s.beam([0, 0.565, 0], [0.441, 0.056, 0.441], brass, yaw);
    s.beam([0, 0.657, 0], [0.417, 0.054, 0.417], blue, yaw);
    for (const a of sides) s.beam([0, 0.706, 0], [a > 0 ? 0.586 : 0.014, 0.006,
      a < 0 ? 0.586 : 0.014], gilt);
  } else round(s, 0, top, 0, [[0, -0.138, walnut], [r * 0.856, -0.136, wood], [r, -0.036, wood],
    [r, 0.056, brass], [r * 0.87, 0.088, oak], [0, 0.089, oak]], 13);
}

function pew(s) {
  for (const d of sides) {
    s.beam([d * 0.479, 0.68, -0.409], [0.084, 0.68, 0.079], wood);
    s.beam([d * 0.479, 0.282, 0.423], [0.083, 0.282, 0.076], walnut);
    s.beam([d * 0.479, 0.773, 0], [0.066, 0.056, 0.499], oak);
    s.beam([d * 0.479, 0.656, 0.413], [0.064, 0.149, 0.061], wood);
  }
  for (let j = 0; j < 5; j++) {
    s.beam([0, 0.537, (j - 2) * 0.2], [0.545, 0.053, 0.094], j % 2 ? oak : wood);
    s.beam([0, 0.662 + j * 0.133, -0.412], [0.455, 0.062, 0.049], j % 2 ? wood : oak);
  }
  s.beam([0, 1.291, -0.417], [0.558, 0.047, 0.075], brass);
}

function form(s, round, k) {
  round(s, 0, 0, 0, [[0, 0, bronze], [0.392, 0, bronze], [0.331, 0.053, brass],
    [0.127, 0.086, brass], [0.032, 0.105, bronze], [0.025, 1.072, brass],
    [0.143, 1.126, bronze], [0.173, 1.244, linen], [0.348, 1.65, linen], [0.364, 1.767, linen],
    [0.212, 1.863, ivory], [0.061, 1.875, bronze], [0.066, 2.016, bronze], [0, 2.032, brass]], 13);
  round(s, 0, 1.923, 0, [[0, 0, bronze], [0.116, 0.124, linen], [0.182, 0.278, linen],
    [0.157, 0.416, ivory], [0.094, 0.479, ivory], [0, 0.493, ivory]], 12);
  if (k === 76) {
    for (const [x, y, z, w, h] of [[0.087, 2.166, 0.138, 0.056, 0.102], [0.041, 1.734, 0.339, 0.093, 0.073],
      [-0.041, 1.652, 0.324, 0.031, 0.059], [-0.071, 0.062, 0.148, 0.113, 0.019]])
      s.beam([x, y, z], [w, h, 0.042], blood, roll(0.38));
    s.beam([0.034, 1.472, 0.279], [0.023, 0.196, 0.024], wine, new Matrix4().makeRotationX(0.415));
  }
}

function altar(s, round) {
  for (const d of sides) for (const e of sides) {
    s.beam([d * 1.809, 0.489, e * 0.463], [0.102, 0.489, 0.101], walnut);
    s.beam([d * 1.809, 0.123, e * 0.463], [0.133, 0.049, 0.133], brass);
  }
  s.beam([0, 0.906, 0], [2.112, 0.076, 0.608], wood);
  s.beam([0, 0.983, 0], [2.14, 0.016, 0.646], blood);
  for (const side of sides) {
    s.beam([0, 0.792, 0.626 * side], [2.125, 0.189, 0.022], wine);
    s.beam([0, 0.602, 0.629 * side], [2.119, 0.037, 0.023], brass);
    for (let i = 0; i < 11; i++) s.beam([(i - 5) * 0.38, 0.775, 0.652 * side],
      [0.029, 0.186, 0.02], blood, roll(side * 0.231));
    for (let j = 0; j < 2; j++) {
      const x = side * (1.661 - 0.285 * j);
      round(s, x, 0.997, -0.19, [[0, 0, iron], [0.168, 0.038, bronze], [0.052, 0.106, iron],
        [0.039, 0.33, brass], [0.099, 0.379, iron], [0.073, 0.421, gilt], [0, 0.463, ivory]], 7);
    }
  }
  for (const x of [-0.722, 0, 0.722]) round(s, x, 0.997, 0.079, [[0, 0, brass], [0.133, 0.012, bronze],
    [0.283, 0.131, gilt], [0.238, 0.143, ivory], [0, 0.076, blood]], 10);
}

function clock(s, round) {
  s.beam([0, 1.095, 0], [0.274, 1.095, 0.263], walnut);
  for (const y of [0.092, 1.376, 2.291]) s.beam([0, y, 0], [0.413, 0.093, 0.331], oak);
  for (const d of sides) s.beam([d * 0.243, 0.755, 0.291], [0.042, 0.589, 0.061], wood);
  s.beam([0, 1.845, 0], [0.356, 0.354, 0.285], wood);
  s.beam([0, 2.365, 0], [0.24, 0.025, 0.251], brass);
  round(s, 0, 1.836, 0.284, [[0, 0, brass], [0.32, 0.009, brass], [0.309, 0.051, gilt],
    [0.281, 0.059, ivory], [0, 0.061, linen]], 12, pitch);
  s.beam([0.054, 1.935, 0.36], [0.017, 0.119, 0.014], obsidian, roll(-0.5));
  s.beam([-0.048, 1.811, 0.36], [0.066, 0.016, 0.013], obsidian, roll(0.498));
  s.beam([0, 0.86, 0.293], [0.025, 0.478, 0.019], brass);
  round(s, 0, 0.442, 0.316, [[0, -0.053, brass], [0.122, -0.043, bronze], [0.132, 0.021, gilt],
    [0, 0.057, brass]], 9, pitch);
}

function pilaster(s, round) {
  s.beam([0, 0.075, 0], [0.441, 0.075, 0.441], slate);
  round(s, 0, 0.145, 0, [[0, 0, stone], [0.407, 0.021, stone], [0.35, 0.086, plaster],
    [0.315, 0.242, stone], [0.294, 0.301, slate], [0, 0.325, stone]], 10);
}

// The right side continues beyond the map. Each rib has a different
// length. A missing pair of strakes leaves the original walkable notch.
function bow(s, round) {
  const spans = [[-1.5, -2.214, 0.617], [0, -3.71, 2.21], [1.5, -5.21, 0.634],
    [3, -5.21, 2.21], [4.5, -5.21, 3.541]];
  for (const [x, back, front] of spans) {
    const z = (front + back) / 2, depth = (front - back) / 2;
    s.beam([x, 1.459, z], [0.74, 1.459, depth - 0.337], walnut);
    for (let j = 0; j < 7; j++) {
      const p = (j / 6) ** 2, y = 0.197 + 0.415 * j;
      s.beam([x, y, front - 0.307 + p * 0.228], [0.746, 0.19, 0.197], j % 2 ? wood : oak);
      s.beam([x, y, back + 0.236], [0.746, 0.19, 0.178], j % 2 ? oak : wood);
    }
    for (let j = 0; j < 4; j++) s.beam([x + (j - 1.5) * 0.375, 2.925, z],
      [0.176, 0.079, depth - 0.068], j % 2 ? oak : wood);
    for (const d of sides) {
      const a = x + d * 0.59;
      s.beam([a, 1.714, front - 0.007], [0.098, 1.626, 0.078], walnut, new Matrix4().makeRotationX(0.067));
      for (const y of [0.571, 2.428]) s.beam([a, y, front + 0.078 + (y - 1.32) * 0.067],
        [0.063, 0.057, 0.054], brass);
    }
    s.beam([x, 3.114, front - 0.088], [0.748, 0.171, 0.203], wood);
  }
  // Follow the bow with a continuous gunwale, including over the gap.
  // A short crosspiece joins each upright to the projecting top rail.
  const curve = a => 0.65 + 3.04 * Math.sin((a + 2.23) * 0.203);
  for (let i = 0; i < 12; i++) {
    const x = -2.23 + i * 0.622, a = curve(x), b = curve(x + 0.622);
    const yaw = new Matrix4().makeRotationY(-Math.atan2(b - a, 0.622));
    const r = Math.hypot(0.622, b - a) / 2 + 0.018;
    s.beam([x + 0.311, 3.437, (a + b) / 2], [r, 0.143, 0.167], oak, yaw);
    s.beam([x + 0.311, 3.35, (a + b) / 2], [r, 0.037, 0.177], brass, yaw);
  }
  for (const [x, , front] of spans) {
    const z = curve(x);
    s.beam([x, 3.302, (front + z) / 2], [0.136, 0.093, Math.abs(front - z) / 2 + 0.102], walnut);
  }
}

export const marinaModels = {
  marinaAltar: altar, marinaBow: bow, marinaClock: clock, marinaCoping: coping,
  marinaForm: form, marinaPew: pew, marinaPilaster: pilaster, marinaSeat: seat,
};

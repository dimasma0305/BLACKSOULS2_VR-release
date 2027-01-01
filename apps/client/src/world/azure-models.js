import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const blue = rgb(0x426ca1), navy = rgb(0x273d67), sky = rgb(0x78a4ca), edge = rgb(0xb4cbd5);
const milk = rgb(0xf0e9d9), white = rgb(0xd2d6d1), dark = rgb(0x392c2a), oak = rgb(0x92603d);
const iron = rgb(0x30313d), steel = rgb(0x787f89), brass = rgb(0xbe9149), coal = rgb(0x1f2026);
const leaf = rgb(0x5f813c), fern = rgb(0x385435), orange = rgb(0xef9a37), red = rgb(0xac3640);
const box = (s, x, y, z, w, h, d, paint, rot) => s.beam([x, y, z], [w, h, d], paint, rot);
const roll = a => new THREE.Matrix4().makeRotationZ(a);

function table(s, round, pose, wide, deep) {
  for (const x of [0.12 - wide, wide - 0.12]) for (const z of [0.12 - deep, deep - 0.12]) {
    box(s, x, 0.38, z, 0.062, 0.38, 0.062, blue);
    box(s, x, 0.064, z, 0.081, 0.064, 0.081, navy);
  }
  box(s, 0, 0.692, 0, wide - 0.058, 0.075, deep - 0.058, navy);
  box(s, 0, 0.805, 0, wide - 0.006, 0.045, deep - 0.006, white);
}

function dish(s, round, x, y, z, k) {
  round(s, x, y, z, [[0, 0, edge], [0.182, 0, edge], [0.193, 0.042, white],
    [0.36, 0.116, milk], [0.364, 0.153, blue], [0.34, 0.16, milk],
    [0.193, 0.081, white], [0, 0.081, white]], 14);
  if (k < 69) return;
  const rim = k === 70 ? brass : blue;
  round(s, x, y + 0.081, z, [[0, 0, white], [0.102, 0, white], [0.161, 0.213, milk],
    [0.167, 0.279, rim], [0.141, 0.279, white], [0.136, 0.209, white], [0, 0.209, dark]], 10);
  for (const u of [-1, 1]) box(s, x + 0.194, y + 0.244 + u * 0.059, z, 0.063, 0.016, 0.017, rim, roll(-u * 0.39));
  box(s, x + 0.247, y + 0.244, z, 0.018, 0.048, 0.018, rim);
}

function cups(s, round, pose, wide, deep) {
  if (pose >= 256) table(s, round, pose, wide, deep);
  dish(s, round, 0, pose >= 256 ? 0.85 : 0, 0, pose & 255);
}

function fruit(s, round) {
  box(s, 0, 0.041, 0, 0.45, 0.041, 0.296, oak);
  for (const [x, z, c] of [[-0.178, -0.059, orange], [0.149, -0.098, red], [0.044, 0.154, orange]]) {
    round(s, x, 0.082, z, [[0, 0, c], [0.123, 0.052, c], [0.149, 0.159, c],
      [0.083, 0.276, c], [0, 0.268, c]], 8);
    box(s, x, 0.373, z, 0.014, 0.047, 0.014, fern);
  }
}

function pot(s, round) {
  round(s, 0, 0, 0, [[0, 0, navy], [0.18, 0, navy], [0.267, 0.104, blue],
    [0.339, 0.291, white], [0.33, 0.399, blue], [0.16, 0.6, white],
    [0.159, 0.668, sky], [0.193, 0.69, navy], [0.192, 0.74, blue],
    [0.145, 0.74, white], [0.129, 0.591, navy], [0, 0.512, iron]], 12);
}

function planter(s, round, pose) {
  const r = pose === 79 ? 0.253 : 0.36;
  round(s, 0, 0, 0, [[0, 0, navy], [r * 0.68, 0, navy], [r * 0.91, 0.497, sky],
    [r, 0.51, milk], [r, 0.62, blue], [r * 0.94, 0.64, white], [r * 0.79, 0.604, dark], [0, 0.604, dark]], 12);
  const bud = [red, milk, orange, leaf][pose % 4];
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7, x = Math.cos(a), z = Math.sin(a);
    const high = i % 2 ? 0.15 : 0.267;
    const dir = new THREE.Matrix4().makeRotationY(-a).multiply(roll(-0.64));
    box(s, x * r * 0.632, 0.622 + high * 0.63, z * r * 0.632, 0.041, high, 0.084, i % 2 ? leaf : fern, dir);
  }
  for (const i of [-1, 0, 1]) {
    const h = i ? 1.17 : 1.332, x = i * 0.145;
    box(s, x, (0.58 + h) / 2, 0, 0.019, (h - 0.58) / 2, 0.019, leaf);
    round(s, x, h, 0, [[0, -0.073, fern], [0.088, 0, bud], [0.072, 0.088, bud], [0, 0.046, brass]], 6);
  }
}

function lamp(s, round, pose) {
  const h = pose === 7 ? 0.77 : 1.8, r = pose === 7 ? 0.21 : 0.264;
  round(s, 0, 0, 0, [[0, 0, navy], [r * 0.94, 0, navy], [r * 0.93, 0.067, blue],
    [0.051, 0.14, brass], [0.037, h - 0.41, brass], [r, h - 0.343, blue],
    [r, h - 0.31, brass], [r * 0.648, h - 0.057, milk], [r * 0.618, h, blue], [0, h, white]], 12);
}

function frame(s) {
  box(s, 0, 0.345, 0.05, 0.391, 0.345, 0.042, dark);
  box(s, 0, 0.345, 0.089, 0.364, 0.318, 0.02, brass);
  box(s, 0, 0.345, 0.108, 0.322, 0.282, 0.008, sky);
  box(s, 0, 0.193, 0.117, 0.322, 0.13, 0.008, navy);
  box(s, 0.128, 0.489, 0.119, 0.046, 0.046, 0.011, milk, roll(Math.PI / 4));
  box(s, 0, 0.184, -0.094, 0.06, 0.198, 0.03, oak, new THREE.Matrix4().makeRotationX(0.56));
}

// Long cupboards are drawn in profile. Their doors face the room, even
// where a short front-facing unit joins the run at a corner.
function wardrobe(s, round, pose, wide, deep) {
  const sign = pose % 2 ? -1 : 1;
  box(s, 0, 1.12, 0, wide - 0.133, 1.06, deep - 0.051, navy);
  for (const y of [0.08, 2.24]) box(s, 0, y, 0, wide - 0.016, 0.08, deep - 0.014, sky);
  const count = Math.round(deep / 0.75), span = deep / count;
  for (let i = 0; i < count; i++) {
    const z = span * (1 + 2 * i) - deep;
    for (const side of [-1, 1]) {
      const centre = z + side * span / 2;
      box(s, 0.625 * sign, 1.151, centre, 0.035, 0.977, span / 2 - 0.021, blue);
      for (const y of [0.61, 1.635]) box(s, 0.67 * sign, y, centre, 0.018, 0.392, span / 2 - 0.083, sky);
      box(s, 0.691 * sign, 1.102, z + side * 0.09, 0.042, 0.037, 0.032, brass);
    }
  }
}

function cabinet(s, round, pose, wide, deep) {
  const rim = pose >= 154 && pose <= 158;
  const d = rim ? 0.231 : deep - 0.058, x = wide - 0.068;
  const front = rim ? -1 : 1;
  box(s, 0, 0.494, 0, x, 0.466, d - 0.056, navy);
  for (const a of [-1, 1]) {
    box(s, a * x / 2, 0.499, front * (d - 0.052), x / 2 - 0.022, 0.342, 0.028, blue);
    box(s, a * 0.109, 0.656, front * (d - 0.009), 0.032, 0.031, 0.022, brass);
    box(s, a * (x - 0.053), 1.542, -front * d * 0.22, 0.053, 0.672, d * 0.74, blue);
  }
  for (const y of [0.057, 0.941, 2.263]) box(s, 0, y, 0, x + 0.05, 0.057, d, y ? sky : navy);
  box(s, 0, 1.579, -front * (d - 0.058), x, 0.637, 0.056, navy);
  box(s, 0, 1.567, -front * d * 0.18, x, 0.041, d * 0.72, sky);
  if (rim || pose <= 169) {
    for (const a of [-1, 1]) {
      box(s, a * 0.299, 1.594, front * d * 0.568, 0.281, 0.577, 0.025, blue);
      box(s, a * 0.299, 1.594, front * d * 0.568 + front * 0.029, 0.228, 0.503, 0.016, edge);
      box(s, a * 0.148, 1.524, front * d * 0.568 + front * 0.072, 0.028, 0.041, 0.034, brass);
    }
  } else {
    for (const y of [0.998, 1.608]) {
      for (const x of [-0.352, 0, 0.352]) round(s, x, y, -0.042, [[0, 0, white], [0.115, 0, white],
        [0.158, 0.273, milk], [0.156, 0.31, blue], [0.128, 0.315, edge], [0, 0.257, edge]], 9);
    }
  }
}

function kitchen(s, round, pose) {
  const sink = pose < 195, surface = sink ? white : steel;
  box(s, 0, 0.47, 0, 0.733, 0.47, 0.613, sink ? blue : iron);
  box(s, 0, 0.46, 0.631, 0.623, 0.328, 0.037, sink ? sky : coal);
  box(s, 0, 0.74, 0.682, 0.317, 0.031, 0.032, brass);
  box(s, 0, 1.095, -0.64, 0.739, 0.215, 0.052, surface);
  if (sink) {
    for (const a of [-1, 1]) {
      box(s, 0.643 * a, 0.98, 0, 0.102, 0.052, 0.69, milk);
      box(s, 0, 0.98, 0.536 * a, 0.544, 0.052, 0.154, milk);
    }
    box(s, 0, 0.938, 0, 0.542, 0.013, 0.383, edge);
    box(s, 0, 1.22, -0.47, 0.038, 0.24, 0.039, brass);
    box(s, 0, 1.42, -0.311, 0.044, 0.04, 0.184, brass);
    box(s, 0, 1.358, -0.168, 0.041, 0.095, 0.04, brass);
  } else {
    box(s, 0, 0.978, 0, 0.744, 0.053, 0.686, steel);
    for (const a of [-1, 1]) {
      round(s, a * 0.344, 1.031, 0, [[0, 0, coal], [0.267, 0, iron], [0.24, 0.069, iron],
        [0.196, 0.069, steel], [0.162, 0.034, coal], [0, 0.034, coal]], 12);
      box(s, a * 0.344, 1.176, -0.551, 0.051, 0.051, 0.048, brass);
    }
  }
}

export const azureModels = {
  azureLamp: lamp, azureCup: cups, azureFruit: fruit, azurePot: pot, azureFrame: frame, azurePlanter: planter,
  azureWardrobe: wardrobe, azureCabinet: cabinet, azureTable: table, azureSink: kitchen, azureHob: kitchen,
};

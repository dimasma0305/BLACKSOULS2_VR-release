import * as THREE from 'three';

const [oak, grain, bark, seal, brass, white, porcelain, slate, iron, steel, charcoal, smoke, mint, linen,
  leather, indigo, teal, red, green, leaf, violet, glass, grey, tile, stone, black] = [
  0x6b331c, 0xb17639, 0x3c2017, 0x8e4b25, 0xcf9a46, 0xf0ead7, 0xd4d4cb, 0x656269,
  0x36363a, 0x858988, 0x292734, 0x484649, 0x607f7c, 0xc9b877, 0x866142, 0x244660,
  0x247676, 0x972622, 0x375727, 0x699339, 0x824695, 0x678b99, 0x848577, 0xafa993, 0x62615a, 0x19181b,
].map(c => new THREE.Color(c));
const signs = [-1, 1];
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const roll = a => new THREE.Matrix4().makeRotationZ(a);
const axle = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const box = (s, x, y, z, w, h, d, paint, rot) => s.beam([x, y, z], [w, h, d], paint, rot);

// Orient rectangular joinery without resampling a texture or scaling the posts.
function localBox(s, cx, cz, a) {
  const co = Math.cos(a), sn = Math.sin(a), turn = yaw(a);
  return (x, y, z, w, h, d, c) => box(s, cx + co * x + sn * z, y, cz + co * z - sn * x, w, h, d, c, turn);
}

function chair(s, x, z, angle) {
  const plank = localBox(s, x, z, angle);
  for (const d of signs) {
    plank(0.322 * d, 0.617, -0.321, 0.049, 0.617, 0.048, oak);
    plank(0.322 * d, 0.24, 0.321, 0.049, 0.24, 0.048, oak);
    plank(0.322 * d, 0.207, 0, 0.027, 0.034, 0.303, bark);
    plank(0.133 * d, 0.829, -0.327, 0.043, 0.307, 0.038, grain);
  }
  plank(0, 1.139, -0.32, 0.384, 0.111, 0.052, oak);
  plank(0, 0.48, 0, 0.39, 0.046, 0.39, bark);
  plank(0, 0.539, 0, 0.35, 0.021, 0.35, seal);
}

function meal(s, round, pose) {
  const r = pose === 18 ? 0.99 : 0.57;
  round(s, 0, 0, 0, [[0, 0, bark], [0.42, 0, oak], [0.414, 0.081, bark],
    [0.18, 0.19, grain], [0.1, 0.36, oak], [0.144, 0.71, seal], [r - 0.08, 0.789, bark],
    [r, 0.87, oak], [r, 0.925, grain], [r - 0.041, 0.94, seal], [0, 0.94, grain]], 18);
  for (const d of signs) {
    if (pose !== 21) chair(s, d * (pose === 18 ? 1.31 : 1.01), 0, -d * Math.PI / 2);
    if (pose !== 4) chair(s, 0, d * 1.31, d === -1 ? 0 : Math.PI);
  }
}

function cot(s, round, pose, wide) {
  const horizontal = pose === 22 || pose === 40 || pose === 56;
  const w = horizontal ? 0.648 : wide - 0.101;
  const l = horizontal ? wide - 0.087 : 0.842;
  const part = localBox(s, 0, 0, horizontal ? (pose === 22 ? 1 : -1) * Math.PI / 2 : 0);
  for (const d of signs) {
    for (const e of signs) {
      const h = e === -1 ? 0.52 : 0.382;
      part((w - 0.021) * d, h, (l - 0.015) * e, 0.049, h, 0.054, oak);
    }
    part((w - 0.038) * d, 0.411, 0, 0.05, 0.132, l - 0.033, bark);
    part((w - 0.013) * d, 0.466, 0.22 * l, 0.032, 0.177, 0.667 * l, mint);
  }
  part(0, 0.72, -l, w, 0.217, 0.044, seal);
  part(0, 0.5, l, w, 0.129, 0.042, oak);
  part(0, 0.526, 0, w - 0.043, 0.104, l - 0.064, white);
  part(0, 0.682, -0.672 * l, w * 0.625, 0.057, l * 0.181, white);
  part(0, 0.669, l * 0.22, w - 0.012, 0.045, l * 0.67, mint);
  part(0, 0.728, -l * 0.371, w - 0.034, 0.023, 0.065, porcelain);
}


function settee(s, round, pose) {
  const side = pose === 90 || pose === 91;
  const w = pose === 66 ? 0.624 : 1.376;
  const cloth = side ? indigo : pose === 106 ? leather : linen;
  const part = localBox(s, 0, 0, side ? (pose === 90 ? 1 : -1) * Math.PI / 2 : 0);
  for (const d of signs) {
    for (const e of signs) part((w - 0.115) * d, 0.103, e * 0.435, 0.068, 0.103, 0.064, bark);
    part(d * (w - 0.075), 0.494, 0.004, 0.092, 0.287, 0.541, oak);
    part(d * (w - 0.075), 0.769, 0.004, 0.109, 0.042, 0.548, cloth);
    part(d * (w - 0.176) / 2, 0.795, -0.451, (w - 0.191) / 2, 0.318, 0.106, cloth);
    part(d * (w - 0.178) / 2, 0.465, 0.117, (w - 0.193) / 2, 0.095, 0.459, cloth);
  }
  part(0, 0.274, 0, w, 0.114, 0.532, bark);
  part(0, 0.715, -0.556, w, 0.422, 0.054, oak);
  part(0, 1.136, -0.526, w, 0.044, 0.079, grain);
}

function bench(s, round, pose) {
  for (const z of signs) {
    box(s, -0.43, 0.25, z * 0.577, 0.061, 0.25, 0.059, pose === 192 ? bark : iron);
    box(s, 0.43, 0.49, z * 0.577, 0.061, 0.49, 0.059, pose === 192 ? bark : iron);
  }
  box(s, 0, 0.495, 0, 0.521, 0.065, 0.746, leather);
  box(s, 0.448, 0.918, 0, 0.078, 0.192, 0.746, linen);
}

function desk(s) {
  for (const d of signs) {
    for (const e of signs) box(s, d * 0.451, 0.42, e * 1.203, 0.051, 0.42, 0.068, oak);
    box(s, d * 0.452, 0.726, 0, 0.055, 0.111, 1.237, bark);
  }
  box(s, 0, 0.85, 0, 0.612, 0.06, 1.366, seal);
}

function cabinet(s, round, k, wide) {
  const metal = k <= 7, shallow = k === 63 || k === 87 || k === 110;
  const h = k === 110 ? 2.53 : k === 88 ? 2.51 : 2.15;
  const w = wide - 0.036, d = shallow ? 0.295 : 0.56, z = shallow ? -0.405 : 0;
  const frame = metal ? steel : shallow && k !== 110 ? porcelain : oak;
  const trim = metal ? iron : frame === porcelain ? grey : bark;
  const part = localBox(s, 0, z, 0);
  part(0, h / 2, 0.044 - d, w, h / 2, 0.044, trim);
  for (const sign of signs) {
    part(sign * (w - 0.052), h / 2, 0, 0.052, h / 2, d, frame);
    part(0, h / 2 + sign * (h / 2 - 0.052), 0, w, 0.052, d, frame);
    if (metal || k === 88) {
      part(sign * w / 2, h / 2, d, w / 2 - 0.033, h / 2 - 0.074, 0.042, metal ? porcelain : grain);
      if (!metal) part(sign * w / 2, h * 0.657, d + 0.048, w / 2 - 0.107, 0.657, 0.019, glass);
      part(sign * 0.101, h / 2, d + 0.068, 0.026, 0.143, 0.046, metal ? iron : brass);
    }
  }
  if (metal || k === 88) return;
  const covers = [indigo, red, grain, green, leather, linen];
  for (let i = 0; i < 4; i++) {
    const y = 0.079 + i * (h - 0.1) / 4;
    part(0, y, 0, w - 0.1, 0.043, d, frame);
    if (k === 110) {
      for (let j = 0; j < 12; j++) {
        const r = 0.164 + ((j + 2 * i) % 4) * 0.022;
        part((j - 5.5) * 0.218, y + r + 0.043, 0.038, 0.103, r, 0.197, covers[(j + i) % covers.length]);
      }
    } else for (const sign of signs) {
      part(sign * 0.275, y + 0.187, 0.022, 0.203, 0.147, 0.172, (i + sign) % 3 ? white : mint);
      part(sign * 0.275, y + 0.161, 0.206, 0.151, 0.047, 0.019, k === 63 ? teal : red);
    }
  }
}

function light(s) {
  box(s, 0, 1.343, 0, 0.492, 0.868, 0.029, glass);
  for (const sign of signs) {
    box(s, sign * 0.468, 1.155, 0, 0.062, 1.155, 0.067, oak);
    box(s, sign * 0.468, 0.044, 0, 0.089, 0.044, 0.49, bark);
    box(s, 0, 1.343 + sign * 0.868, 0, 0.506, 0.084, 0.073, grain);
    box(s, 0, 1.343 + sign * 0.282, 0, 0.457, 0.03, 0.061, oak);
  }
  box(s, 0, 1.343, 0, 0.03, 0.84, 0.061, oak);
}

function jar(s, round, k) {
  const h = k === 220 ? 0.75 : 0.54;
  round(s, 0, 0, 0, [[0, 0, oak], [0.231 * h, 0, oak], [0.448 * h, h * 0.335, seal],
    [0.463 * h, h * 0.544, grain], [0.243 * h, h * 0.845, seal], [0.291 * h, h * 0.927, oak],
    [0.294 * h, h, grain], [0.211 * h, h, grain], [0.186 * h, h * 0.742, bark], [0, h * 0.642, black]], 14);
}

function fern(s, round, k) {
  const h = k === 211 ? 2.54 : k === 7 ? 1.96 : k === 220 ? 1.66 : 1.04;
  const r = h > 1.1 ? 0.341 : 0.267;
  round(s, 0, 0, 0, [[0, 0, oak], [r * 0.642, 0, oak], [r, 0.369, seal], [r * 1.09, 0.391, grain],
    [r * 1.09, 0.479, seal], [r * 0.838, 0.479, grain], [0, 0.427, bark]], 10);
  const stem = h - 0.453;
  if (k === 220) {
    for (const d of [-1, 0, 1]) {
      const l = stem * (1 - Math.abs(d) * 0.46);
      round(s, d * 0.213, 0.453, 0, [[0.116, 0, green], [0.122, l * 0.869, leaf], [0, l, green]], 8);
    }
    return;
  }
  box(s, 0, 0.453 + stem / 2, 0, 0.036, stem / 2, 0.032, green);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 0.47 + stem * (0.185 + 0.068 * i) - (h < 1.1 ? 0.146 : 0);
    const rot = yaw(a).multiply(roll(-0.649));
    box(s, Math.cos(a) * 0.178, y, -Math.sin(a) * 0.178, 0.096, 0.288, 0.039, i % 2 ? leaf : green, rot);
    if (k >= 251 && i % 2) round(s, 0.325 * Math.cos(a), y + 0.17, -0.325 * Math.sin(a),
      [[0, -0.063, green], [0.084, 0.01, k === 252 ? violet : k === 253 ? brass : red], [0, 0.048, linen]], 6);
  }
}

function logs(s, round) {
  for (let i = 0; i < 3; i++) {
    const r = i === 2 ? 0.158 : 0.16;
    for (let j = 0; j < 3 - i; j++) {
      const l = (i + j) % 2 ? 0.591 : 0.542;
      round(s, (j - 1 + i / 2) * 0.318, 0.16 + i * 0.281, 0,
        [[0, -l, grain], [r * 0.85, -l, grain], [r, -l, oak], [r, l, bark], [r * 0.85, l, grain],
          [0, l, seal]], 12, axle);
    }
  }
}

function crate(s, round, k) {
  const n = k === 218 ? 2 : 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i - (n - 1) / 2) * 1.227, y = 0.585 + j * 1.17;
    box(s, x, y, 0, 0.579, 0.579, 0.556, seal);
    for (const d of signs) {
      box(s, x, y + d * 0.544, 0, 0.609, 0.041, 0.597, grain);
      for (const e of signs) box(s, x + d * 0.545, y, e * 0.556, 0.047, 0.529, 0.042, grain);
      box(s, x, y, d * 0.567, 0.664, 0.054, 0.032, oak, roll(d * Math.PI / 4));
    }
  }
}

function hearth(s, round) {
  box(s, 0, 0.94, -0.516, 2.057, 0.904, 0.088, black);
  box(s, 0, 0.092, 0, 2.173, 0.092, 0.677, stone);
  for (const d of signs) {
    for (let i = 0; i < 5; i++) box(s, d * 1.554, 0.323 + i * 0.278, 0,
      i % 2 ? 0.505 : 0.52, 0.133, 0.547, i % 2 ? grey : stone);
    box(s, d * 0.617, 0.346, 0.103, 0.057, 0.176, 0.26, charcoal);
    box(s, d * 0.617, 0.52, 0.332, 0.048, 0.272, 0.046, iron);
    round(s, 0, 0.415 + d * 0.082, -d * 0.145,
      [[0, -0.9, grain], [0.162, -0.9, bark], [0.162, 0.9, oak], [0, 0.9, grain]], 9, roll(Math.PI / 2));
  }
  box(s, 0, 1.715, 0, 2.093, 0.171, 0.555, grey);
  box(s, 0, 1.946, 0, 2.142, 0.071, 0.598, bark);
  box(s, 0, 2.071, 0, 2.206, 0.059, 0.666, grain);
}

function stove(s, round) {
  for (const d of signs) for (const e of signs)
    box(s, d * 0.42, 0.132, e * 0.447, 0.066, 0.132, 0.066, iron);
  box(s, 0, 0.601, 0, 0.532, 0.386, 0.543, charcoal);
  box(s, 0, 0.591, 0.586, 0.437, 0.279, 0.051, slate);
  box(s, 0, 0.614, 0.64, 0.363, 0.209, 0.017, black);
  for (let i = -2; i <= 2; i++) box(s, 0.132 * i, 0.615, 0.664, 0.017, 0.226, 0.017, iron);
  box(s, 0, 0.993, 0, 0.599, 0.055, 0.606, slate);
  round(s, 0, 1.048, -0.346, [[0.214, 0, iron], [0.214, 0.117, slate], [0.176, 0.135, iron],
    [0.176, 1.745, charcoal], [0.226, 1.771, iron], [0.226, 1.872, slate], [0, 1.872, black]], 12);
}

function faucet(s, x, y, z) {
  box(s, x, y + 0.14, z, 0.034, 0.148, 0.036, steel);
  box(s, x, y + 0.284, z + 0.085, 0.039, 0.036, 0.129, porcelain);
  box(s, x, y + 0.224, z + 0.185, 0.036, 0.041, 0.031, steel);
}

function bath(s, round, k, wide, deep) {
  const along = k === 143, l = (along ? deep : wide) - 0.149;
  const b = localBox(s, 0, 0, along ? 0 : -Math.PI / 2);
  for (const d of signs) {
    for (const e of signs) b(d * 0.465, 0.095, e * (l - 0.231), 0.092, 0.095, 0.09, steel);
    b(0.556 * d, 0.543, 0, 0.073, 0.335, l, porcelain);
    b(0, 0.543, l * d, 0.626, 0.335, 0.063, porcelain);
    b(0.588 * d, 0.889, 0, 0.099, 0.041, l + 0.072, white);
    b(0, 0.889, l * d, 0.502, 0.041, 0.082, white);
  }
  b(0, 0.193, 0, 0.607, 0.086, l, grey);
  b(0, 0.773, 0, 0.511, 0.029, l - 0.042, glass);
}

function basin(s, round, k) {
  const wall = k === 142;
  if (wall) {
    box(s, 0, 0.436, -0.348, 0.165, 0.436, 0.144, porcelain);
    box(s, 0, 0.832, -0.237, 0.498, 0.101, 0.367, porcelain);
    box(s, 0, 0.973, -0.243, 0.56, 0.087, 0.398, white);
  }
  const z = wall ? -0.253 : 0;
  box(s, 0, 1.062, z, 0.422, 0.012, 0.281, steel);
  box(s, 0, 1.075, z, 0.351, 0.009, 0.222, slate);
  faucet(s, 0, 1.06, z - 0.34);
}

function urinal(s, round) {
  box(s, 0, 0.833, -0.355, 0.262, 0.833, 0.131, porcelain);
  box(s, 0, 1.414, -0.247, 0.342, 0.41, 0.134, white);
  box(s, 0, 1.871, -0.274, 0.085, 0.069, 0.077, steel);
  round(s, 0, 0.397, 0.073, [[0.104, 0, porcelain], [0.326, 0.166, white],
    [0.402, 0.343, white], [0.35, 0.348, porcelain], [0, 0.136, steel]], 12);
  box(s, 0, 0.442, -0.013, 0.125, 0.083, 0.279, porcelain);
}

function stool(s, round, k) {
  const pad = k === 204 ? teal : red;
  round(s, 0, 0, 0, [[0, 0, iron], [0.298, 0, iron], [0.31, 0.043, steel],
    [0.075, 0.093, iron], [0.066, 0.472, steel], [0.329, 0.503, iron], [0.361, 0.552, pad],
    [0.323, 0.626, pad], [0, 0.63, pad]], 12);
}


function panel(s, round, k, wide, deep) {
  box(s, 0, 1.272, 0, 0.409, 1.272, deep - 0.017, smoke);
  for (const d of signs) {
    box(s, 0, 1.291, d * (deep - 0.052), 0.482, 1.291, 0.052, slate);
    for (let i = 0; i < 4; i++) box(s, d * 0.422, 1.246, 1.5 * (i - 1.5), 0.051, 1.13, 0.709, steel);
  }
  box(s, 0, 2.547, 0, 0.49, 0.053, deep, porcelain);
}

function fridge(s) {
  box(s, 0, 1.145, 0, 1.381, 1.145, 0.539, iron);
  for (const d of signs) {
    box(s, 0.691 * d, 1.155, 0.54, 0.667, 1.096, 0.075, steel);
    box(s, 0.115 * d, 1.205, 0.651, 0.034, 0.376, 0.046, iron);
    for (let i = 0; i < 3; i++) box(s, 0.691 * d, 0.199 + i * 0.053, 0.622, 0.476, 0.014, 0.012, slate);
  }
}

function counter(s, round, k, wide) {
  const modern = k > 256;
  const w = wide - 0.009;
  box(s, 0, 0.503, 0, w - 0.042, 0.503, 0.56, modern ? slate : bark);
  for (const d of signs) {
    box(s, w * 0.466 * d, 0.525, 0.577, w * 0.437, 0.409, 0.035, modern ? porcelain : seal);
    box(s, w * 0.476 * d, 0.79, 0.635, 0.146, 0.023, 0.036, modern ? grey : brass);
  }
  box(s, 0, 0.997, 0, w, 0.063, 0.672, modern ? tile : grain);
  if (k === 201) basin(s, round, k);
  if (k === 187 || k === 77) {
    box(s, 0, 1.145, -0.147, 0.428, 0.085, 0.227, slate);
    box(s, 0, 1.258, -0.187, 0.096, 0.126, 0.074, iron);
    const w = k === 187 ? 0.404 : 0.812, h = k === 187 ? 0.178 : 0.258;
    box(s, 0, 1.472, -0.122, w, h, 0.091, charcoal);
    box(s, 0, 1.472, -0.025, w - 0.064, h - 0.04, 0.014, indigo);
    box(s, 0, 1.083, 0.382, 0.413, 0.024, 0.15, steel);
  } else if (k === 168 || k === 170) {
    box(s, 0, 1.505, -0.102, w - 0.079, 0.445, 0.426, charcoal);
    for (const d of signs) {
      const x = d * w * 0.463;
      box(s, x, 1.567, 0.354, 0.61, 0.28, 0.052, slate);
      box(s, x, 1.56, 0.415, 0.536, 0.212, 0.019, k === 168 ? black : glass);
      for (const e of signs)
        round(s, x + e * 0.205, 1.163, 0.354, [[0.063, -0.042, steel], [0.063, 0.04, iron], [0, 0.04, slate]], 8, axle);
    }
  }
}

function display(s, round, k) {
  box(s, 0, 0.348, 0, 0.746, 0.348, 0.574, charcoal);
  box(s, 0, 0.703, 0, 0.749, 0.044, 0.611, slate);
  for (const d of signs) {
    for (const e of signs) box(s, 0.717 * d, 1.008, 0.557 * e, 0.029, 0.279, 0.029, steel);
    round(s, 0.348 * d, 0.748, 0, [[0.204, 0, porcelain], [0.286, 0.069, white], [0, 0.022, porcelain]], 10);
    box(s, 0.348 * d, 0.815, 0, 0.153, 0.041, 0.089, white);
    box(s, 0.348 * d, 0.873, 0, 0.173, 0.029, 0.102, (k + d) % 3 ? red : green);
    box(s, 0, 1.281, d * 0.562, 0.746, 0.029, 0.046, steel);
    box(s, 0.717 * d, 1.28, 0, 0.029, 0.029, 0.565, steel);
  }
}

export const lodgingModels = {
  lodgingCot: cot, lodgingMeal: meal, lodgingSettee: settee, lodgingDesk: desk, lodgingBench: bench,
  lodgingChair: (s, round, k) => chair(s, 0, 0, k === 56 ? Math.PI / 2 : 0),
  lodgingBooks: cabinet, lodgingLocker: cabinet, lodgingHutch: cabinet, lodgingLight: light,
  lodgingFern: fern, lodgingJar: jar, lodgingLogs: logs, lodgingCrate: crate, lodgingHearth: hearth,
  lodgingStove: stove, lodgingBath: bath, lodgingBasin: basin, lodgingUrinal: urinal, lodgingStool: stool,
  lodgingFridge: fridge, lodgingPanel: panel, lodgingCounter: counter, lodgingHob: counter,
  lodgingSideboard: counter, lodgingTill: counter, lodgingDisplay: display,
};

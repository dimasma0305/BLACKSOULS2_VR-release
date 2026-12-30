import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [stone, slate, mortar, snow, ice, shadow, oak, timber, split, brass, gold, wine, leaf, pear, plum, glass] =
  [0x807d80, 0x494658, 0xaaaab4, 0xe8f2ff, 0x95b9eb, 0x272432, 0x553827, 0x94633c, 0xbe8a52,
    0x94572c, 0xf2bc64, 0x912a20, 0x4a732e, 0xa5b858, 0x592939, 0x819650].map(c => new THREE.Color(c));
const signs = [-1, 1];
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function icicles(s, round, width, y, z) {
  for (let i = -4; i <= 4; i++) {
    const x = i * width / 5, drop = 0.09 + (i + 4) * 3 % 7 * 0.036;
    round(s, x, y, z, [[0, -drop, ice], [0.046, -0.055, ice], [0.068, 0, snow]], 5);
  }
}

// Oak fascia, blue shadow line and a separate layer of snow. The ends
// stay open on the belfry so the bronze lip can be seen from both sides.
function gable(s, round, eaves, rise, width, depth) {
  const angle = Math.atan2(rise, width), length = Math.hypot(width, rise) / 2;
  for (const side of signs) {
    const turn = tilt(-side * angle);
    const beam = (h, r, d, color) =>
      s.beam([side * width / 2, eaves + rise / 2 + h, 0], [length + 0.032, r, d], color, turn);
    beam(0, 0.119, depth, oak);
    beam(0.145, 0.061, depth + 0.026, ice);
    beam(0.244, 0.063, depth + 0.052, snow);
    for (let i = -2; i <= 2; i++) {
      round(s, side * width, eaves, i * depth * 0.418,
        [[0, -0.16 - (i & 1) * 0.13, ice], [0.064, 0.11, snow]], 5);
    }
  }
}

function bellTower(s, round) {
  for (const side of signs) {
    const x = side * 1.044;
    for (let i = 0; i < 6; i++)
      s.beam([x, i * 0.378 + 0.189, 0], [0.248, 0.188, 0.606], i % 2 ? stone : slate);
    for (const y of [0.13, 2.16]) s.beam([x, y, 0], [0.33, 0.132, 0.688], mortar);
    s.beam([side * 0.69, 2.55, 0], [0.594, 0.166, 0.601], stone, tilt(-side * 0.72));
  }
  s.beam([0, 0.21, 0], [1.386, 0.21, 0.645], slate);
  s.beam([0, 0.468, 0], [1.413, 0.059, 0.687], snow);
  s.beam([0, 2.406, 0], [1.096, 0.12, 0.12], oak);
  s.beam([0, 2.874, 0], [0.36, 0.236, 0.62], mortar);
  round(s, 0, 0, 0, [[0, 0.985, shadow], [0.593, 0.915, brass], [0.63, 0.96, gold],
    [0.603, 1.073, brass], [0.48, 1.164, gold], [0.371, 1.537, brass], [0.35, 1.785, gold],
    [0.29, 1.889, brass], [0.086, 1.976, gold], [0.067, 2.36, brass]], 16);
  sculpt(s, round).oval(0, 0.861, 0, 0.136, 0.181, 0.136, gold, brass);
  gable(s, round, 2.26, 1.375, 1.49, 0.78);
}

function frostDormer(s, round) {
  s.beam([0, 0.54, 0], [1.254, 0.54, 0.564], slate);
  for (const side of signs) {
    const z = side * 0.567;
    s.tri([-1.248 * side, 1.06, z], [1.248 * side, 1.06, z], [0, 2.07, z], stone);
    s.beam([0, 0.699, z], [0.86, 0.48, 0.021], shadow);
    for (const x of [-0.84, -0.42, 0, 0.42, 0.84]) s.beam([x, 0.685, z], [0.047, 0.464, 0.087], timber);
    for (const h of [0.2, 1.135]) s.beam([0, h, z], [1, 0.074, 0.148], mortar);
    s.beam([0, 0.293, z], [1.04, 0.039, 0.185], snow);
  }
  gable(s, round, 0.913, 1.12, 1.464, 0.705);
}

function snowPillow(s, round, k) {
  const { oval } = sculpt(s, round);
  for (let i = -1; i <= 1; i++) {
    const a = 0.646 * i, b = 0.092 * i * i;
    oval(k === 189 ? b : a, 0.012, k === 189 ? a : b, 0.652, i ? 0.23 : 0.297, 0.649, snow, ice);
  }
}

function snowStandard(s, round, side) {
  const post = -side * 0.353;
  round(s, post, 0, 0, [[0.245, 0, slate], [0.202, 0.19, mortar], [0.086, 0.27, brass],
    [0.046, 3.256, timber], [0.105, 3.349, gold], [0, 3.615, brass]], 8);
  s.beam([side * 0.132, 3.162, 0], [0.622, 0.042, 0.044], split);
  for (let i = -2; i <= 2; i++) {
    const x = side * 0.226 + 0.178 * i, z = i & 1 ? -0.023 : 0.021;
    const h = 0.938 - Math.abs(i) * 0.118;
    s.beam([x, 3.138 - h, z], [0.091, h, 0.03], i & 1 ? wine : plum);
    s.beam([x, 3.15 - 2 * h, z], [0.092, 0.032, 0.035], gold);
  }
  for (const face of signs) for (const d of signs) for (const h of signs)
    s.beam([side * 0.226 + d * 0.126, 2.36 + h * 0.215, face * 0.064], [0.028, 0.259, 0.012], gold, tilt(d * h * 0.52));
}

function pineArch(s, round) {
  for (const d of signs) {
    const x = d * 1.5;
    for (let i = -1; i <= 1; i++) {
      round(s, x + i * 0.326, 0, 0, [[0.202, 0, oak], [0.192, 2.83, i ? timber : oak],
        [0.171, 3.27, split], [0, 3.65, oak]], 7);
    }
    for (const h of [0.25, 0.49, 2.599, 2.842])
      s.beam([x, h, 0], [0.54, 0.063, 0.231], h < 0.48 ? slate : brass);
    s.beam([x, 0.125, 0], [0.614, 0.125, 0.38], snow);
    s.beam([d * 0.923, 3.025, 0], [0.102, 0.924, 0.133], timber, tilt(d * 0.96));
  }
  s.beam([0, 3.426, 0], [1.89, 0.143, 0.253], oak);
  s.beam([0, 3.404, 0], [0.215, 0.219, 0.269], brass, tilt(Math.PI / 4));
  gable(s, round, 2.96, 1.647, 2.208, 0.632);
}

function waysideShrine(s, round) {
  const { oval } = sculpt(s, round);
  gable(s, round, 1.136, 0.852, 1.287, 0.526);
  for (let i = -3; i <= 3; i++) {
    const h = 0.946 - Math.abs(i) * 0.102;
    s.beam([i * 0.307, h, -0.133], [0.154, h, 0.122], i & 1 ? oak : timber);
    oval(i * 0.336, 0.465, 0.358, 0.249, 0.269, 0.183, leaf, oak);
    oval(i * 0.336, 0.562 + (i & 1) * 0.11, 0.512, 0.095, 0.097, 0.091, i & 1 ? wine : gold, plum);
  }
  s.beam([0, 0.17, 0.28], [1.197, 0.17, 0.341], slate);
  s.beam([0, 0.347, 0.28], [1.229, 0.053, 0.363], snow);
  s.beam([0, 1.309, 0.027], [0.302, 0.302, 0.067], brass, tilt(Math.PI / 4));
  oval(0, 1.311, 0.114, 0.173, 0.289, 0.131, ice, slate);
}

function waresBoard(s, round, k) {
  for (const d of signs) {
    s.beam([d * 0.446, 0.691, 0], [0.058, 0.691, 0.104], oak);
    s.beam([d * 0.446, 0.089, 0], [0.156, 0.09, 0.24], slate);
  }
  for (let j = 0; j < 3; j++) s.beam([0, 0.807 + 0.263 * j, 0], [0.646, 0.129, 0.119], j === 1 ? oak : timber);
  s.beam([0, 1.512, 0], [0.688, 0.081, 0.164], snow);
  for (const d of signs) {
    const z = d * 0.152;
    if (k === 223) {
      round(s, 0, 0.755, z, [[0.132, 0, gold], [0.201, 0.13, wine], [0.154, 0.278, wine],
        [0.062, 0.336, split], [0.058, 0.499, gold], [0, 0.536, brass]], 8);
    } else for (const side of signs) {
      s.beam([0, 1.088, z], [0.041, 0.395, 0.029], mortar, tilt(side * 0.79));
      s.beam([side * 0.183, 0.902, z], [0.155, 0.032, 0.044], gold, tilt(side * 0.79));
    }
  }
}

function snowSeat(s) {
  for (const side of signs) {
    s.beam([side * 1.047, 0.281, 0], [0.163, 0.281, 0.39], slate);
    s.beam([side * 1.047, 0.091, 0], [0.217, 0.091, 0.457], stone);
  }
  s.beam([0, 0.564, 0], [1.413, 0.094, 0.461], timber);
  s.beam([0, 0.681, 0], [1.432, 0.071, 0.474], snow);
}

function winterGibbet(s, round) {
  const { limb } = sculpt(s, round);
  s.beam([-0.75, 1.707, 0], [0.151, 1.707, 0.152], oak);
  s.beam([0, 3.231, 0], [1.206, 0.128, 0.157], timber);
  s.beam([0, 3.429, 0], [1.24, 0.072, 0.178], snow);
  s.beam([-0.341, 2.801, 0], [0.092, 0.636, 0.107], timber, tilt(-0.785));
  limb([0.761, 2.524, 0], [0.761, 3.163, 0], 0.025, 0.026, split, brass);
  const loop = i => [0.761 + Math.sin(i * Math.PI / 6) * 0.139, 2.262 + Math.cos(i * Math.PI / 6) * 0.274, 0];
  for (let i = 0; i < 12; i++) limb(loop(i), loop(i + 1), 0.024, 0.024, split, brass, 5);
}

function raisedGrille(s, round, k) {
  if (k === 57) {
    for (let j = 0; j < 4; j++) {
      s.beam([0, 3.464, -1.5 * j], [1.498, 0.139, 0.75], slate);
      s.beam([0, 3.29, -1.5 * j], [1.491, 0.081, 0.152], oak);
    }
    s.beam([0, 3.594, 0], [1.52, 0.068, 0.768], snow);
  }
  for (const side of signs) {
    const x = side * 1.436;
    s.beam([x, 1.398, 0], [0.085, 1.398, 0.537], slate);
    for (const h of [0.147, 2.656]) s.beam([x, h, 0], [0.112, 0.147, 0.59], mortar);
  }
  for (let i = -5; i <= 5; i++) {
    round(s, i * 0.275, 0, 0, [[0, 2.22, shadow], [0.058, 2.474, slate],
      [0.045, 3.373, shadow]], 6);
  }
  for (const y of [2.536, 2.942]) s.beam([0, y, 0], [1.53, 0.061, 0.081], timber);
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.185;
    s.beam([Math.sin(a) * 1.947, 1.392 + Math.cos(a) * 1.947, 0],
      [0.196, 0.218, 0.623], i === 0 ? mortar : i & 1 ? slate : stone, tilt(-a));
  }
  icicles(s, round, 1.433, 3.279, 0.619);
}

function winterCounter(s, round, k) {
  const deep = k ? 0.601 : 1.264, n = k ? 4 : 8;
  for (const side of signs) for (const end of signs)
    s.beam([side * 1.267, 0.44, end * (deep - 0.115)], [0.083, 0.44, 0.084], oak);
  for (const end of signs) {
    for (let j = 0; j < 3; j++) s.beam([0, 0.314 + 0.214 * j, end * deep], [1.408, 0.101, 0.042], j === 1 ? timber : oak);
    for (const side of signs) s.beam([side * 1.302, 0.52, end * (deep + 0.052)], [0.057, 0.344, 0.044], split);
  }
  for (let j = 0; j < n; j++)
    s.beam([0, 0.93, (j + 0.5 - n / 2) * 2 * (deep + 0.073) / n], [1.454, 0.074, (deep + 0.067) / n], j % 2 ? timber : split);
}

function winterStall(s, round, k) {
  winterCounter(s, round, k);
  for (const side of signs) {
    s.beam([side * 1.332, 1.207, -0.481], [0.081, 1.207, 0.083], oak);
    s.beam([side * 1.332, 2.084, -0.022], [0.06, 0.638, 0.062], timber, new THREE.Matrix4().makeRotationX(0.86));
  }
  s.beam([0, 2.393, 0], [1.456, 0.073, 0.703], timber);
  s.beam([0, 2.517, 0], [1.474, 0.061, 0.754], ice);
  s.beam([0, 2.629, 0], [1.491, 0.079, 0.765], snow);
  icicles(s, round, 1.483, 2.48, 0.74);
  if (k === 124) return;
  if (k === 116) {
    const { oval } = sculpt(s, round);
    for (const side of signs) {
      for (const edge of signs) s.beam([side * 0.628, 1.155, edge * 0.483], [0.586, 0.151, 0.033], oak);
      for (let i = -1; i <= 1; i++) for (const end of signs)
        oval(side * 0.628 + i * 0.353, 1.322, end * 0.193, 0.193, i ? 0.19 : 0.25, 0.197,
          side === 1 ? gold : i ? leaf : pear, side === 1 ? brass : leaf);
    }
    return;
  }
  if (k === 104) {
    round(s, -0.83, 1, 0, [[0.359, 0, oak], [0.392, 0.108, slate], [0.424, 0.372, timber],
      [0.394, 0.676, oak], [0.391, 0.737, slate], [0.353, 0.793, timber], [0, 0.796, split]], 12);
  }
  for (let i = k === 104 ? 2 : 0; i < 6; i++) {
    const c = [brass, glass, wine][i % 3], h = i % 2 ? 0.529 : 0.68;
    round(s, i * 0.401 - 1.01, 0.997, i % 2 ? 0.143 : -0.103,
      [[0.135, 0, oak], [0.17, 0.069, c], [0.17, h / 2, c], [0.095, h * 0.679, gold],
        [0.058, h * 0.773, c], [0.066, h, c], [0.08, h + 0.02, brass], [0, h + 0.042, split]], 8);
  }
}

export const castletownModels = { bellTower, frostDormer, snowStandard, pineArch, raisedGrille, snowPillow,
  winterCounter, winterStall, snowSeat, winterGibbet, waysideShrine, waresBoard };

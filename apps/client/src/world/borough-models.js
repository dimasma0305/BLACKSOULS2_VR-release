import { Color, Matrix4 } from 'three';

const oak = new Color(0x603720), pine = new Color(0xbe8547), cedar = new Color(0x905830);
const dark = new Color(0x2c2124), iron = new Color(0x52515b), steel = new Color(0x9493a0);
const brass = new Color(0xc48b42), gold = new Color(0xffc454), ivory = new Color(0xf9e9cc);
const pink = new Color(0xef976e), red = new Color(0xb3333b), rust = new Color(0x652226);
const sage = new Color(0x647746), leaf = new Color(0x33573c), blue = new Color(0x446f80);
const ink = new Color(0x192633), grey = new Color(0xac9988), purple = new Color(0x765879);
const lean = angle => new Matrix4().makeRotationZ(angle);
const pitch = angle => new Matrix4().makeRotationX(angle);
const turn = angle => new Matrix4().makeRotationY(angle);

function box(s, color, x, y, z, w, h, d, matrix) {
  s.beam([x, y, z], [w / 2, h / 2, d / 2], color, matrix);
}

function eaves(s, wide, deep, h, rise, count = 5) {
  const angle = Math.atan2(rise, deep), length = Math.hypot(rise, deep);
  for (const side of [-1, 1]) {
    const slope = pitch(angle * side);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      box(s, i % 2 ? cedar : oak, 0, h - 0.128 - rise * t, side * deep * t,
        2 * wide, 0.136, length / count + 0.036, slope);
    }
    box(s, oak, 0, h - rise - 0.162, side * (deep - 0.048), 2 * wide, 0.143, 0.114);
  }
  box(s, pine, 0, h - 0.077, 0, wide * 2, 0.154, 0.167);
}

function boroughEave(s, round, pose, wide, deep) {
  const h = deep > 2 ? 4.37 : 3.35;
  box(s, grey, 0, (h - 0.91) / 2, 0, wide * 1.965, h - 0.91, deep * 1.83);
  for (const side of [-1, 1]) {
    box(s, oak, side * (wide - 0.095), (h - 0.899) / 2, 0, 0.174, h - 0.899, deep * 1.923);
    box(s, dark, 0, h - 1.629, side * deep * 0.921, 0.882, 0.858, 0.078);
    box(s, cedar, 0, h - 1.628, side * deep * 0.948, 0.084, 0.892, 0.062);
    box(s, pine, 0, h - 2.042, side * deep * 0.949, 1.042, 0.093, 0.097);
  }
  eaves(s, wide, deep, h, 0.827);
}

function boroughGable(s, round, pose, wide, deep) {
  const h = pose === 134 ? 5.92 : 4.421, top = h - 1.64;
  box(s, grey, 0, top / 2, 0, wide * 1.87, top, deep * 1.85);
  for (const side of [-1, 1]) {
    const edge = wide * 0.925 * side;
    box(s, dark, edge, top / 2, 0, 0.19, top, deep * 1.92);
    box(s, oak, 0, top - 0.139, deep * side * 0.937, wide * 1.9, 0.207, 0.143);
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      box(s, i % 2 ? oak : cedar, side * wide * t, h - 0.107 - 1.512 * t, 0,
        Math.hypot(wide, 1.512) / 6 + 0.03, 0.157, deep * 2, lean(-side * Math.atan2(1.512, wide)));
      box(s, cedar, side * wide * t * 0.932, top + (1 - t) * 0.727, 0, wide * 0.162, (1 - t) * 1.467, deep * 1.854);
    }
  }
  box(s, dark, 0, h - 0.073, 0, 0.154, 0.146, deep * 2);
  box(s, oak, 0, 1.151, deep * 0.928, 1.672, 2.302, 0.099);
  for (let i = -2; i <= 2; i++) box(s, cedar, i * 0.29, 1.048, deep * 0.939, 0.277, 2.092, 0.087);
  box(s, brass, 0.547, 0.975, deep * 0.956, 0.127, 0.108, 0.154);
}

function boroughStair(s, round, pose, wide, deep) {
  for (let j = 0; j < 12; j++) {
    const step = (j + 1) * 0.197, z = deep - 0.25 - 0.5 * j;
    box(s, iron, 0, step / 2, z, 2.861, step, 0.494);
    box(s, grey, 0, step - 0.024, z, 2.884, 0.056, 0.503);
    if (j % 3 === 2) for (const x of [-1.355, 1.355]) box(s, cedar, x, step + 0.515, z, 0.129, 1.03, 0.131);
  }
  for (const x of [-1.355, 1.355]) box(s, pine, x, 2.363, 0, 0.171, 0.137, 6.005, pitch(0.365));
  box(s, oak, 0, 3.448, -2.75, 2.815, 0.124, 0.195);
}

function boroughPorch(s, round, pose, wide, deep) {
  for (const x of [-2.782, 2.782]) for (const z of [-2.012, 2.012]) {
    box(s, oak, x, 1.249, z, 0.188, 2.498, 0.216);
    box(s, iron, x, 0.211, z, 0.338, 0.422, 0.37);
    box(s, pine, x, 2.266, z, 0.318, 0.127, 0.291);
  }
  for (const z of [-2.013, 2.013]) box(s, cedar, 0, 2.423, z, 5.96, 0.198, 0.19);
  eaves(s, wide, deep, 3.42, 0.774, 8);
}

function boroughTrade(s, round, pose) {
  box(s, oak, 0, 1.043, -0.444, 0.159, 2.086, 0.187);
  box(s, cedar, 0, 1.814, -0.444, 1.284, 0.164, 0.231);
  box(s, oak, 0, 1.162, -0.293, 1.222, 0.824, 0.11);
  for (const side of [-1, 1]) {
    box(s, iron, side * 0.448, 1.672, -0.275, 0.037, 0.246, 0.047);
    box(s, brass, 0, 1.168 + side * 0.328, -0.233, 1.192, 0.061, 0.058);
  }
  const emblem = pose === 64 ? gold : pose === 73 ? red : ivory;
  box(s, emblem, 0, 1.16, -0.19, 0.342, 0.339, 0.07, lean(Math.PI / 4));
  box(s, dark, 0, 1.16, -0.145, 0.173, 0.173, 0.022, lean(Math.PI / 4));
}

function boroughBox(s, round, pose, wide) {
  box(s, cedar, 0, 0.533, 0, wide * 1.532, 1.066, 1.041);
  for (const side of [-1, 1]) {
    for (const h of [0.069, 1.043])
      box(s, pine, 0, h, side * 0.541, wide * 1.693, 0.138, 0.123);
    for (const x of [-wide * 0.773, wide * 0.773])
      box(s, oak, x, 0.551, side * 0.528, 0.106, 0.921, 0.115);
    box(s, pine, 0, 0.546, side * 0.533, Math.hypot(wide * 1.384, 0.812), 0.111, 0.103,
      lean(side * Math.atan2(0.789, wide * 1.384)));
  }
}

function boroughWell(s, round) {
  round(s, 0, 0, 0, [[0.674, 0, iron], [0.666, 0.126, steel], [0.626, 0.15, iron],
    [0.627, 0.964, grey], [0.694, 0.985, steel], [0.694, 1.128, grey], [0.483, 1.128, dark],
    [0.474, 0.735, iron], [0, 0.735, blue]], 12);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 6;
    box(s, i % 2 ? grey : steel, 0.585 * Math.cos(a), 1.197, 0.585 * Math.sin(a), 0.217, 0.18, 0.263, turn(-a));
  }
}

function boroughRail(s, round, pose, wide) {
  if (pose === 120) {
    for (let i = -3; i <= 3; i++)
      round(s, i * 0.401, 0, 0, [[0.179, 0, oak], [0.186, 1.531, cedar],
        [0.178, 1.647, pine], [0, 1.94, pine]], 7);
  } else for (const x of [-1.367, 0, 1.367]) box(s, cedar, x, 0.661, 0, 0.16, 1.322, 0.193);
  for (const y of [0.321, 1.063]) box(s, oak, 0, y, -0.143, 2 * wide, 0.16, 0.136);
}

function boroughTimber(s, round, pose, wide, deep) {
  const across = wide > deep;
  for (const side of [-1, 1]) {
    const x = across ? side * (wide - 0.139) : 0, z = across ? 0 : side * (deep - 0.139);
    box(s, cedar, x, 0.569, z, 0.238, 1.138, 0.236);
    box(s, dark, x, 0.11, z, 0.262, 0.176, 0.27);
  }
  box(s, pine, 0, 0.768, 0, across ? wide * 2 : 0.227, 0.293, across ? 0.231 : deep * 2);
}

function boroughHedge(s, round) {
  for (let i = -2; i <= 2; i++) for (const side of [-1, 1]) {
    round(s, 0.816 * i, 0, 0.561 * side, [[0.122, 0, oak], [0.131, 0.512, cedar],
      [0.601, 0.716, leaf], [0.668, 1.289, leaf], [0.558, 1.803 - 0.074 * Math.abs(i), sage],
      [0, 2.17 - 0.125 * Math.abs(i), sage]], 7);
  }
}

function berry(s, round, x, y, z, r, color) {
  round(s, x, y, z, [[0, -r, color], [0.821 * r, -0.5 * r, color], [r, 0, color],
    [0.769 * r, 0.641 * r, color], [0, r, color]], 7);
}

function boroughBriar(s, round) {
  for (const sign of [-1, 1]) {
    box(s, oak, 0, 0.98, sign * 0.638, 0.102, 1.96, 0.138);
    for (let i = 0; i < 6; i++) {
      const y = 0.297 * i + 0.237, z = sign * 0.388;
      box(s, leaf, 0, y, z, 0.055, 0.055, 0.916, pitch(sign * (i % 2 ? 0.342 : -0.342)));
      berry(s, round, sign * 0.078, y, z, 0.161, i % 2 ? sage : leaf);
    }
  }
}

function wheel(s, round, x, y, z, r) {
  round(s, x, y, z, [[r * 0.82, -0.081, cedar], [r, -0.081, oak], [r, 0.083, dark],
    [r * 0.82, 0.083, pine], [r * 0.82, -0.081, cedar]], 16, pitch(Math.PI / 2));
  for (let i = 0; i < 5; i++) box(s, pine, x, y, z, r * 1.78, 0.056, 0.053, lean(i * Math.PI / 5));
  berry(s, round, x, y, z, 0.149, cedar);
}

function boroughWheel(s, round) {
  box(s, oak, 0, 0.171, 0, 1.36, 0.342, 0.53);
  wheel(s, round, 0, 0.745, 0, 0.647);
}

function boroughWain(s, round) {
  box(s, oak, 0, 0.741, 0, 4.336, 0.189, 0.939);
  for (const side of [-1, 1]) {
    for (const x of [-1.481, 1.481]) wheel(s, round, x, 0.574, side * 0.595, 0.574);
    for (const y of [0.943, 1.153, 1.363]) box(s, cedar, 0, y, side * 0.463, 4.319, 0.2, 0.083);
    box(s, pine, side * 2.11, 1.138, 0, 0.124, 0.662, 0.926);
  }
}

function boroughHay(s) {
  for (let i = -3; i <= 3; i++) box(s, i % 2 ? brass : pine, 0, 0.4455, 0.162 * i, 1.172, 0.891, 0.155);
  for (const x of [-0.348, 0.348]) box(s, oak, x, 0.445, 0, 0.06, 0.89, 1.155);
}

function boroughUrn(s, round) {
  round(s, 0, 0, 0, [[0.284, 0, dark], [0.427, 0.254, oak], [0.463, 0.537, cedar],
    [0.345, 0.82, pine], [0.226, 0.954, oak], [0.273, 1.024, brass], [0.263, 1.096, grey],
    [0.176, 1.09, dark], [0, 0.983, dark]], 11);
}

function boroughArch(s) {
  for (const x of [-1.327, 1.327]) {
    box(s, oak, x, 1.61, 0, 0.33, 3.22, 0.746);
    box(s, dark, x, 0.189, 0, 0.349, 0.378, 0.819);
    box(s, brass, x, 2.689, 0, 0.351, 0.142, 0.817);
  }
  box(s, pine, 0, 3.043, 0, 2.971, 0.16, 0.809);
  eaves(s, 1.5, 0.667, 3.574, 0.297, 3);
}

function boroughSack(s, round, pose) {
  const h = pose === 173 ? 1.186 : 0.813;
  round(s, 0, 0, 0, [[0.358, 0, cedar], [0.453, h * 0.229, grey], [0.41, h * 0.624, grey],
    [0.173, h * 0.751, cedar], [0.156, h * 0.834, oak], [0.203, h, grey], [0, h, cedar]], 9);
}

function boroughStakes(s, round, pose, wide, deep) {
  for (let i = -2; i <= 2; i++) {
    const z = i * deep * 0.388;
    for (const side of [-1, 1]) box(s, cedar, 0, 1.228, z, 0.126, 2.59708, 0.121, lean(side * 0.383));
    box(s, dark, 0, 1.206, z, 0.309, 0.261, 0.233);
  }
  box(s, oak, 0, 1.229, 0, 0.116, 0.123, deep * 2);
}

function boroughNet(s) {
  for (const x of [-1.398, 1.398]) box(s, oak, x, 0.974, 0, 0.163, 1.947, 0.184);
  for (let i = -4; i <= 4; i++) box(s, iron, i * 0.271, 1.06, 0, 0.033, 1.475, 0.042, lean(0.091 * i));
  for (const y of [0.377, 0.647, 0.916, 1.187, 1.459, 1.729]) box(s, y > 1.7 ? pine : grey, 0, y, 0, 2.828, 0.049, 0.058);
}

function boroughDrum(s, round, pose) {
  const h = pose === 143 ? 0.706 : 1.112;
  round(s, 0, 0, 0, [[0.453, 0, oak], [0.506, h * 0.12, iron], [0.552, h * 0.533, cedar],
    [0.486, h * 0.813, oak], [0.46, h * 0.908, iron], [0.452, h, cedar], [0, h, oak]], 12);
}

function boroughChain(s, round, pose, wide, deep) {
  const cross = pose === 161, col = cross ? iron : oak, span = Math.max(wide, deep) - 0.123;
  for (const side of [-1, 1]) box(s, col, cross ? side * span : 0, 0.555, cross ? 0 : side * span, 0.217, 1.11, 0.22);
  const steps = cross ? 10 : 15;
  for (let i = 0; i < steps; i++) {
    const t = (2 * i + 1) / steps - 1;
    box(s, i % 2 ? col : cross ? steel : cedar, cross ? span * t : 0, 0.523 + t * t * 0.414,
      cross ? 0 : span * t, cross ? 0.329 : 0.095, 0.115, cross ? 0.1 : 0.33,
      cross ? lean(0.552 * t) : pitch(-0.374 * t));
  }
}

function boroughCrane(s, round) {
  for (const z of [-0.447, 0.447]) {
    box(s, oak, 0.743, 0.136, z, 2.571, 0.272, 0.214);
    box(s, cedar, 1.385, 1.806, z, 0.286, 3.314, 0.242);
    box(s, pine, 0.69, 1.031, z, 0.148, 2.006, 0.193, lean(-0.654));
  }
  box(s, dark, 0.273, 1.236, 0, 0.241, 0.241, 1.272);
  wheel(s, round, 0.273, 1.236, 0.63, 0.425);
  box(s, cedar, -0.043, 3.448, 0, 3.37, 0.229, 0.31, lean(-0.422));
  box(s, dark, -1.494, 2.771, 0, 0.035, 2.588, 0.037);
  round(s, -1.494, 1.068, 0, [[0.113, 0, oak], [0.324, 0.061, cedar], [0.414, 0.349, cedar],
    [0.409, 0.4, iron], [0.063, 0.693, pine]], 8);
  box(s, dark, 1.386, 3.104, 0, 0.324, 0.715, 0.923);
  box(s, dark, 0, 3.52, 0, 3.164, 0.058, 0.058, lean(-0.417));
  berry(s, round, -1.493, 4.092, 0, 0.188, iron);
}

function boroughSpire(s, round, pose) {
  const h = pose === 210 ? 4.884 : 4.322;
  round(s, 0, 0, 0, [[0.661, 0, dark], [0.646, 0.312, iron], [0.576, 0.41, grey],
    [0.575, 2.462, grey], [0.711, 2.546, iron], [0.717, 2.792, steel], [0.738, 2.818, oak],
    [0.128, h - 0.484, cedar], [0.052, h - 0.461, dark], [0, h, brass]], 10);
  for (const side of [-1, 1]) box(s, dark, 0, 1.578, side * 0.555, 0.248, 0.729, 0.066);
}

function boroughMerlon(s) {
  box(s, iron, 0, 0.595, 0, 1.266, 1.19, 1.219);
  box(s, grey, 0, 1.288, 0, 1.371, 0.248, 1.349);
  for (const side of [-1, 1]) box(s, dark, 0, 0.611, side * 0.614, 0.197, 0.761, 0.064);
}

function boroughGrate(s) {
  for (const i of [-1.394, 1.394]) {
    box(s, grey, 0, 0.0465, i, 2.962, 0.093, 0.173);
    box(s, grey, i, 0.0465, 0, 0.17, 0.093, 2.633);
  }
  for (let i = -4; i <= 4; i++) {
    box(s, iron, i * 0.296, 0.046, 0, 0.072, 0.064, 2.757);
    box(s, dark, 0, 0.047, i * 0.296, 2.747, 0.041, 0.053);
  }
}

function cabinet(s, round, pose, wide) {
  const doors = pose === 0 || pose === 2, h = doors ? 2.793 : 2.698;
  const color = pose === 0 ? sage : cedar;
  box(s, oak, 0, h / 2, -0.107, wide * 1.771, h, 0.863);
  for (const y of [0.126, h - 0.126])
    box(s, color, 0, y, 0, wide * 1.936, 0.236, 1.182);
  for (const sign of [-1, 1]) {
    box(s, color, sign * wide * 0.884, h / 2, 0, 0.154, h - 0.376, 1.082);
    if (doors) {
      const x = sign * wide * 0.404;
      box(s, color, x, 1.409, 0.411, wide * 0.784, 2.254, 0.176);
      for (const y of [0.58, 1.944]) box(s, oak, x, y, 0.505, wide * 0.648, 0.393, 0.028);
      berry(s, round, sign * 0.13, 1.275, 0.529, 0.081, brass);
    }
  }
  if (doors) return;
  for (const y of [0.393, 1.088, 1.813]) {
    box(s, pine, 0, y, 0.444, wide * 1.764, 0.094, 0.396);
    for (let j = -1; j <= 1; j++) {
      const x = j * wide * 0.448, col = j ? leaf : red;
      round(s, x, y + 0.046, 0.459, [[0.105, 0, dark], [0.102, 0.219, col],
        [0.042, 0.304, col], [0.049, 0.489, brass], [0, 0.491, brass]], 7);
    }
  }
}

function boroughHat(s, round, pose) {
  const color = pose === 24 ? ink : oak;
  round(s, 0, 0, 0, [[0.457, 0, dark], [0.476, 0.062, color], [0.302, 0.074, color],
    [0.301, 0.142, brass], [0.278, 0.431, color], [0.213, 0.518, color], [0, 0.518, color]], 12);
}

function boroughHanger(s) {
  box(s, oak, 0, 0.9215, -0.563, 0.091, 1.843, 0.119);
  box(s, iron, 0, 1.709, -0.547, 1.123, 0.092, 0.104);
  for (const side of [-1, 1]) box(s, brass, side * 0.228, 1.41, -0.465, 0.508, 0.058, 0.064, lean(-0.423 * side));
}

function boroughCoat(s, round) {
  round(s, 0, 0, 0, [[0.32, 0, oak], [0.084, 0.103, oak], [0.056, 0.84, cedar],
    [0.391, 0.85, leaf], [0.448, 0.981, sage], [0.266, 1.286, leaf], [0.363, 1.604, leaf],
    [0.159, 1.731, ivory], [0.101, 1.923, brass], [0, 1.923, brass]], 10);
  for (const side of [-1, 1]) box(s, sage, side * 0.373, 1.412, 0, 0.212, 0.548, 0.244, lean(side * 0.397));
}

function boroughPlant(s, round, pose) {
  const h = pose === 46 ? 1.976 : 1.201;
  round(s, 0, 0, 0, [[0.263, 0, dark], [0.361, 0.437, grey], [0.389, 0.45, iron],
    [0.39, 0.544, steel], [0, 0.538, oak]], 10);
  box(s, leaf, 0, h * 0.527, 0, 0.071, h * 0.839, 0.066);
  for (let i = 0; i < 6; i++) {
    const y = 0.618 + (h - 0.828) * i / 6;
    berry(s, round, 0.169 * Math.cos(i * 2), y, 0.158 * Math.sin(i * 2), 0.196, i % 2 ? leaf : sage);
  }
  berry(s, round, 0, h - 0.152, 0, 0.152, pose === 46 ? gold : sage);
}

function boroughBook(s, round, pose) {
  if (pose === 80) {
    for (const side of [-1, 1]) {
      box(s, oak, side * 0.297, 0.024, 0, 0.594, 0.048, 0.811);
      box(s, ivory, side * 0.293, 0.102, 0, 0.548, 0.088, 0.765, lean(side * 0.094));
      for (let i = -2; i <= 2; i++) box(s, grey, side * 0.373, 0.159, 0.102 * i, 0.227, 0.007, 0.014);
    }
    return;
  }
  for (let i = 0; i < 2; i++) {
    box(s, i ? red : oak, 0, 0.065 + i * 0.13, 0, 0.573, 0.13, 0.763, turn(i * 0.211));
    box(s, ivory, 0.034, 0.065 + i * 0.13, 0, 0.531, 0.089, 0.774, turn(i * 0.211));
  }
}

function boroughDish(s, round, pose) {
  const stack = [144, 152, 160, 168, 169].includes(pose);
  round(s, 0, 0, 0, [[0.243, 0, grey], [0.411, 0.107, steel], [0.447, 0.166, ivory],
    [0.407, 0.198, ivory], [0.326, 0.114, ivory], [0, 0.114, ivory]], 12);
  if (stack) for (let i = 0; i < 5; i++)
    berry(s, round, 0.161 * Math.cos(i * 1.3), 0.219, 0.16 * Math.sin(i * 1.3), 0.117, i % 2 ? pine : pose === 168 ? grey : red);
}

function boroughBottles(s, round, pose) {
  for (const [i, color] of [leaf, pose === 142 ? red : oak, blue].entries()) {
    const h = i === 1 ? 0.798 : i ? 0.637 : 0.534;
    round(s, i * 0.276 - 0.272, 0, i === 1 ? -0.068 : 0.1, [[0.109, 0, dark],
      [0.136, h * 0.167, color], [0.134, h * 0.296, ivory], [0.134, h * 0.55, color],
      [0.063, h * 0.651, color], [0.059, h - 0.041, color], [0.073, h, brass], [0, h, brass]], 9);
  }
}

function boroughWalkway(s, round, pose) {
  const x = pose === 101 ? 0.522 : -0.522;
  for (const z of [-0.54, 0.54]) box(s, oak, x, 0.4415, z, 0.178, 0.883, 0.163);
  for (const y of [0.334, 0.744]) box(s, pine, x, y, 0, 0.115, 0.111, 1.5);
}

function boroughFungus(s, round, pose) {
  for (const [x, h] of [[-0.172, 0.617], [0.186, 0.415]])
    round(s, x, 0, x * 0.71, [[0.076, 0, grey], [0.052, h - 0.23, ivory],
      [0.206, h - 0.188, cedar], [0.167, h - 0.071, pose === 5 ? pine : red], [0, h, brass]], 9);
}

function boroughRocks(s, round, pose) {
  for (const [x, z, h] of [[-0.114, -0.16, 0.916], [-0.234, 0.256, 0.437], [0.318, 0.129, 0.674]])
    round(s, x, 0, z, [[0.264, 0, dark], [0.294, h * 0.24, iron], [0.23, h * 0.62, pose === 20 ? purple : grey],
      [0, h, grey]], 5);
}

function boroughStalagmite(s, round) {
  for (const [x, z, h] of [[0, -0.21, 1.897], [-0.303, 0.1, 1.205], [0.207, 0.204, 0.863]])
    round(s, x, 0, z, [[0.282, 0, dark], [0.297, h * 0.27, iron], [0.127, h * 0.821, purple], [0, h, grey]], 6);
}

function boroughDesk(s) {
  for (const x of [-1.211, 1.211]) for (const z of [-0.44, 0.44])
    box(s, oak, x, 0.481, z, 0.211, 0.962, 0.202);
  box(s, cedar, 0, 1.019, 0, 2.887, 0.128, 1.281);
  box(s, dark, 0, 0.717, 0, 2.613, 0.462, 0.963);
  for (const x of [-0.571, 0.571]) {
    box(s, oak, x, 0.727, 0.485, 1.083, 0.381, 0.07);
    box(s, brass, x, 0.716, 0.535, 0.216, 0.049, 0.056);
  }
}

function boroughShelf(s) {
  for (const x of [-1.326, 0, 1.326]) box(s, oak, x, 0.714, -0.51, 0.115, 1.428, 0.323);
  for (const y of [0.065, 0.566, 1.311]) box(s, cedar, 0, y, -0.511, 2.79, 0.117, 0.379);
}

function boroughPortal(s, round, pose) {
  const h = pose === 69 ? 2.624 : 3.175;
  for (const x of [-0.626, 0.626]) {
    box(s, oak, x, h / 2, 0, 0.157, h, 0.382);
    box(s, dark, x, 0.134, 0, 0.212, 0.268, 0.438);
  }
  box(s, cedar, 0, 2.388, 0, 1.432, 0.316, 0.337);
  if (pose === 101) {
    box(s, oak, 0, 2.824, 0, 1.392, 0.701, 0.261);
    box(s, brass, 0, 2.832, 0.148, 1.18, 0.429, 0.041);
    box(s, dark, 0, 2.832, 0.183, 0.092, 0.369, 0.041);
    box(s, dark, 0.107, 2.981, 0.183, 0.245, 0.075, 0.041);
  }
}

function boroughBaluster(s) {
  for (const x of [-0.57, -0.19, 0.19, 0.57])
    box(s, oak, x, 0.668, 0, 0.138, 1.336, 0.149);
  for (const y of [0.104, 1.332]) box(s, cedar, 0, y, 0, 1.5, 0.166, 0.207);
}

function boroughFrame(s) {
  for (const x of [-0.634, 0.634]) box(s, dark, x, 1.31, 0, 0.123, 2.62, 0.218);
  box(s, cedar, 0, 2.552, 0, 1.449, 0.15, 0.235);
}

function boroughWindow(s) {
  for (const x of [-1.361, 1.361]) box(s, oak, x, 1.1495, -1.27, 0.148, 2.299, 0.165);
  for (const y of [0.539, 2.176]) box(s, pine, 0, y, -1.27, 2.872, 0.132, 0.229);
  box(s, ink, 0, 1.346, -1.27, 2.626, 1.577, 0.105);
  box(s, grey, 0, 1.346, -1.27, 0.082, 1.608, 0.159);
  for (const x of [-0.841, 0.497]) box(s, blue, x, 1.4, -1.27, 0.1, 1.335, 0.13, lean(-0.306));
}

function boroughPanel(s) {
  box(s, dark, 0, 0.6665, -0.49, 0.189, 1.333, 0.127);
  box(s, cedar, 0, 0.853, -0.433, 0.983, 0.76, 0.154);
  box(s, iron, 0, 0.853, -0.394, 0.81, 0.598, 0.138);
}

function boroughSprout(s, round, pose) {
  if (pose === 222) {
    berry(s, round, 0, 0.1415, 0, 0.1415, red);
    box(s, cedar, 0.161, 0.198, 0, 0.124, 0.036, 0.03, lean(0.529));
    return;
  }
  box(s, leaf, 0, 0.202, 0, 0.034, 0.404, 0.039);
  for (const side of [-1, 1]) box(s, sage, side * 0.094, 0.398, 0, 0.223, 0.063, 0.114, lean(side * 0.519));
}

export const boroughModels = {
  boroughEave, boroughGable, boroughStair, boroughPorch, boroughTrade,
  boroughBox, boroughWell, boroughRail, boroughTimber, boroughHedge, boroughBriar, boroughWheel,
  boroughWain, boroughHay, boroughUrn, boroughArch, boroughSack, boroughStakes, boroughNet, boroughDrum,
  boroughChain, boroughCrane, boroughSpire, boroughMerlon, boroughGrate, boroughWardrobe: cabinet,
  boroughCupboard: cabinet, boroughHat, boroughHanger, boroughCoat, boroughPlant, boroughBook,
  boroughDish, boroughBottles, boroughWalkway, boroughFungus, boroughRocks, boroughStalagmite,
  boroughDesk, boroughShelf, boroughPortal, boroughBaluster, boroughFrame, boroughWindow,
  boroughPanel, boroughSprout,
};

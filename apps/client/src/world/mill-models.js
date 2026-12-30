import * as THREE from 'three';

const [black, iron, blue, steel, rust, copper, gold, white, glaze, stain, dark, wood, oak, amber, leaf, moss, stone] =
  [0x19191d, 0x393c3e, 0x35464c, 0x929694, 0x653925, 0xa46737, 0xdaad52, 0xbdbcb6, 0x868b89,
    0x62181b, 0x37241f, 0x71422b, 0xad723d, 0xffd574, 0x49752c, 0x77963e, 0x6e6a65].map(v => new THREE.Color(v));
const signs = [-1, 1];
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const pitch = a => new THREE.Matrix4().makeRotationX(a);

function frame(s, w, h, d, color) {
  for (const x of [-w, w]) for (const z of [-d, d]) {
    s.beam([x, h / 2, z], [0.064, h / 2, 0.064], color);
    s.beam([x, 0.053, z], [0.093, 0.053, 0.093], iron);
  }
  for (const side of signs) s.beam([0, h - 0.13, side * d], [w, 0.063, 0.052], color);
}

function tank(s, round, large) {
  const r = large ? 0.93 : 0.588, h = large ? 1.1 : 0.83;
  frame(s, r * 0.84, h, 0.47, rust);
  if (large) {
    s.beam([0, h, 0], [1.309, 0.08, 0.686], iron);
    for (const x of [-1.21, 1.21]) s.beam([x, 0.57, 0.54], [0.072, 0.57, 0.067], rust);
    for (let i = -6; i <= 6; i++) s.beam([i * 0.178, 0.56, 0.535], [0.024, 0.45, 0.026], copper);
    for (const y of [0.16, 0.53, 0.92]) s.beam([0, y, 0.559], [1.21, 0.022, 0.024], rust);
  }
  const u = 3.28 - h;
  round(s, 0, h, 0, [[0, 0, black], [r * 0.8, 0, iron], [r, 0.26, rust], [r, u, large ? copper : rust],
    [r * 0.76, u + 0.132, copper], [r * 0.413, u + 0.213, rust], [r * 0.4, u + 0.319, iron], [0, u + 0.319, iron]], 16);
  for (const y of [h + 0.31, 2.24, 3.17]) round(s, 0, y, 0, [[r, 0, black], [r + 0.041, 0.016, iron],
    [r + 0.041, 0.114, iron], [r, 0.132, steel]], 16);
  const d = r * 0.97;
  round(s, 0, 2.74, d, [[0.195, 0, black], [0.195, 0.114, copper], [0.165, 0.124, steel], [0, 0.124, white]], 12, pitch(Math.PI / 2));
  s.beam([0.029, 2.777, d + 0.129], [0.014, 0.08, 0.009], black, tilt(-0.68));
  s.beam([0, h + 0.69, d], [0.066, 0.067, 0.16], iron);
  s.beam([0, h + 0.69, d + 0.129], [0.179, 0.031, 0.028], stain, tilt(-0.23));
  if (large) {
    s.beam([0.606, 3.76, 0], [0.687, 0.094, 0.096], copper);
    for (const x of [0, 1.21]) s.beam([x, x ? 2.45 : 3.6, 0], [0.097, x ? 1.31 : 0.16, 0.096], rust);
  }
}

function medicine(s, round, k) {
  const red = k >= 134, green = k >= 53 && !red;
  const count = k === 56 ? 5 : [48, 50, 134, 151].includes(k) ? 3 : [43, 46, 54, 135].includes(k) ? 2 : 1;
  const glass = red ? stain : green ? leaf : dark;
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? 0 : (i % 3 - (i >= 3 || count === 2 ? 0.5 : 1)) * 0.339;
    const h = i % 2 ? 0.203 : 0.312;
    round(s, x, 0, count === 5 ? i < 3 ? -0.18 : 0.14 : i % 2 ? 0.113 : -0.049,
      [[0, 0, black], [0.122, 0, glass], [0.135, 0.086, glass], [0.139, 0.089, red ? rust : white],
        [0.139, h, red ? copper : glaze], [0.133, h, glass], [0.131, h + 0.06, glass], [0.062, h + 0.137, glass],
        [0.062, h + 0.269, glass], [0.073, h + 0.275, gold], [0.072, h + 0.317, oak], [0, h + 0.317, oak]], 9);
  }
}

function bowl(s, round, toilet) {
  const z = toilet ? 0.133 : -0.253, h = toilet ? 0.53 : 0.856, r = toilet ? 0.389 : 0.493;
  round(s, 0, 0, z, [[0, 0, black], [0.245, 0, glaze], [0.234, 0.092, white], [0.152, h * 0.42, glaze],
    [r * 0.87, h * 0.78, white], [r, h, glaze], [r, h + 0.042, white], [r - 0.061, h + 0.065, white],
    [r - 0.101, h - 0.054, stain], [0.081, h - 0.154, rust], [0, h - 0.154, black]], 14);
  if (toilet) {
    s.beam([0, 0.715, -0.382], [0.334, 0.519, 0.19], glaze);
    s.beam([0, 1.257, -0.382], [0.364, 0.045, 0.215], white);
    s.beam([0.205, 1.119, -0.18], [0.093, 0.025, 0.037], iron);
    for (let i = 0; i < 3; i++) s.beam([0.076 * i - 0.14, 1.153 - 0.042 * i, -0.188],
      [0.038, 0.087 + i * 0.037, 0.01], stain);
  } else {
    s.beam([0, 0.94, -0.642], [0.58, 0.221, 0.055], glaze);
    s.beam([0, 1.139, -0.564], [0.043, 0.163, 0.043], iron);
    s.beam([0, 1.251, -0.438], [0.041, 0.038, 0.15], steel);
    for (const x of [-0.31, 0.31]) s.beam([x, 1.082, -0.556], [0.064, 0.066, 0.084], iron);
  }
}

function vent(s, wide) {
  const r = wide ? 1.26 : 0.588;
  s.beam([0, 1.058, 0], [r, 1.058, 0.539], rust);
  for (const x of [-r, r]) s.beam([x, 1.121, 0], [0.057, 1.121, 0.584], iron);
  for (const y of [0.098, 2.13]) s.beam([0, y, 0], [r + 0.076, 0.072, 0.612], copper);
  for (const side of signs) {
    s.beam([0, 1.42, 0.545 * side], [r - 0.08, 0.519, 0.032], black);
    for (let i = 0; i < 8; i++) s.beam([0, 1.003 + i * 0.12, 0.592 * side], [r - 0.048, 0.027, 0.072], iron, pitch(side * 0.44));
    s.beam([0, 0.515, side * 0.546], [r - 0.137, 0.283, 0.043], wide ? rust : iron);
    s.beam([r * 0.439, 0.513, side * 0.597], [0.062, 0.124, 0.057], black);
  }
  if (wide) for (const x of [-0.8, 0.8]) for (let i = 0; i < 4; i++)
    s.beam([x, 0.539, 0.639], [0.027, 0.291, 0.035], steel, tilt(Math.PI / 4 * i));
}

export const millModels = {
  millVat(s, round) { tank(s, round, false); },
  rustTank(s, round) { tank(s, round, true); },
  millVent(s) { vent(s, false); },
  compressor(s) { vent(s, true); },
  washBowl(s, round) { bowl(s, round, false); },
  mirrorBowl(s, round) {
    bowl(s, round, false);
    s.beam([0, 1.653, -0.696], [0.379, 0.523, 0.041], glaze);
    for (const a of signs) {
      s.beam([a * 0.398, 1.655, -0.68], [0.036, 0.562, 0.058], rust);
      s.beam([0, 1.657 + 0.518 * a, -0.68], [0.398, 0.043, 0.058], copper);
      s.beam([a * 0.109, 1.64 + a * 0.122, -0.648], [0.025, 0.186, 0.009], white, tilt(-0.54));
    }
  },
  safetyPlate(s) {
    for (let i = -3; i <= 3; i++) {
      s.beam([0, 0.027, i * 0.396], [0.648, 0.027, 0.186], i % 2 ? iron : blue);
      for (let j = -1; j <= 1; j++) s.beam([0.18 * j, 0.059, i * 0.396], [0.033, 0.006, 0.111], gold, turn(0.56));
    }
  },
  paperHeap(s, round, k) {
    for (let i = 0; i < 6; i++) s.beam([0.06 * Math.sin(i), 0.012 + i * 0.024, 0.054 * Math.cos(i)],
      [0.214, 0.012, 0.293], i % 2 ? white : glaze, turn((k + i) * 0.421));
  },
  stainedRags(s, round) {
    for (let i = -2; i <= 2; i++) round(s, i * 0.16, 0, 0.165 * Math.cos(i * 3),
      [[0.189, 0, dark], [0.217, 0.057, stain], [0.154, 0.144 - Math.abs(i) * 0.026, stain], [0, 0.182, rust]], 7);
  },
  cistern(s, round) { bowl(s, round, true); },
  medicine,
  millFence(s) {
    for (let i = -2; i <= 2; i++) s.beam([i * 0.313, 0.61, 0], [0.033, 0.61, 0.035], iron);
    for (const y of [0.092, 1.208]) s.beam([0, y, 0], [0.75, 0.067, 0.068], rust);
  },
  steelTable(s, round, k) {
    frame(s, 1.219, 0.81, 0.477, iron);
    s.beam([0, 0.843, 0], [1.432, 0.069, 0.645], steel);
    for (const z of [-0.636, 0.636]) s.beam([0, 0.898, z], [1.448, 0.058, 0.027], iron);
    if (k === 94) for (let i = 0; i < 6; i++) round(s, 0.181 * i - 0.512, 0.911, Math.cos(i) * 0.162,
      [[0.12 + 0.09 * (i % 3), 0, stain], [0, 0.001 + 0.0006 * i, stain]], 9);
  },
  safetyStack(s, round, k) {
    const side = k === 208 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const h = 0.252 + i * 0.5;
      s.beam([0, h, 0], [0.593, 0.249, 0.427], i % 2 ? iron : blue);
      s.beam([0, h + 0.195, 0], [0.614, 0.042, 0.469], steel);
      for (let j = 0; j < 3; j++) s.beam([(j - 1) * 0.177, h, 0.432], [0.047, 0.093, 0.023], gold, tilt(side * 0.522));
    }
    for (const x of [-0.581, 0.581]) s.beam([x, 1.014, 0], [0.067, 1.014, 0.494], blue);
  },
  oilCan(s, round) {
    round(s, 0, 0, 0, [[0, 0, black], [0.306, 0, iron], [0.309, 0.109, gold],
      [0.292, 0.749, copper], [0.244, 0.786, iron], [0, 0.791, iron]]);
    for (const x of [-0.112, 0.112]) s.beam([x, 0.856, 0], [0.023, 0.076, 0.032], iron);
    s.beam([0, 0.936, 0], [0.137, 0.026, 0.035], steel);
  },
  ironBin(s, round, k) {
    round(s, 0, 0, 0, k === 158 ? [[0, 0, iron], [0.235, 0, steel], [0.235, 0.58, stain],
      [0.239, 0.612, steel], [0, 0.615, iron]] :
      [[0, 0, black], [0.337, 0, iron], [0.418, 0.827, rust], [0.457, 0.862, steel], [0.453, 0.918, iron],
        [0.371, 0.903, iron], [0.292, 0.077, black], [0, 0.077, black]]);
  },
  boneHead(s, round) {
    round(s, 0, 0, 0, [[0, 0, dark], [0.145, 0, white], [0.18, 0.153, glaze], [0.214, 0.215, white],
      [0.187, 0.331, white], [0.11, 0.397, white], [0, 0.411, glaze]], 10);
    for (const x of [-0.086, 0.086]) s.beam([x, 0.185, 0.167], [0.054, 0.049, 0.031], black);
    for (let i = -2; i <= 2; i++) s.beam([i * 0.042, 0.057, 0.142], [0.017, 0.044, 0.035], white);
  },
  streetBracket(s, round, k) {
    const side = k === 213 ? 1 : -1, x = side * 0.194;
    s.beam([side * 0.717, 0.589, 0], [0.058, 0.261, 0.114], iron);
    s.beam([side * 0.432, 0.781, 0], [0.325, 0.043, 0.047], iron);
    s.beam([side * 0.516, 0.626, 0], [0.207, 0.025, 0.026], iron, tilt(-side * 0.668));
    round(s, x, 0.008, 0, [[0, 0, dark], [0.168, 0.093, iron], [0.183, 0.162, copper], [0.233, 0.481, amber],
      [0.26, 0.502, iron], [0.068, 0.649, iron], [0.039, 0.777, gold], [0, 0.777, iron]], 8);
    for (const a of signs) for (const b of signs)
      s.beam([x + a * 0.142, 0.331, b * 0.142], [0.021, 0.181, 0.02], dark);
  },
  townBench(s, round, k) {
    const side = k === 61 ? 1 : -1;
    const plank = (x, y, z, a, b, c, color) => k === 62 ? s.beam([x, y, z], [a, b, c], color) :
      s.beam([-z * side, y, x], [c, b, a], color);
    for (const x of [-1.133, 1.133]) {
      for (const z of [-0.289, 0.289]) plank(x, 0.235, z, 0.073, 0.235, 0.073, dark);
      plank(x, 0.737, -0.309, 0.062, 0.419, 0.068, dark);
      plank(x, 0.362, 0, 0.081, 0.061, 0.428, wood);
    }
    for (let i = -1; i <= 1; i++) {
      plank(0, 0.465, 0.254 * i, 1.335, 0.055, 0.121, i ? wood : oak);
      plank(0, 0.911 + 0.196 * i, -0.21, 1.331, 0.092, 0.056, i ? wood : oak);
    }
  },
  townLogs(s, round) {
    for (const [x, h] of [[-0.419, 0.197], [0, 0.197], [0.419, 0.197], [-0.206, 0.526], [0.206, 0.526]])
      round(s, x, h, -0.473, [[0, 0, oak], [0.197, 0, dark], [0.194, 1.02, wood], [0.145, 1.03, oak],
        [0.083, 1.031, copper], [0, 1.031, oak]], 9, pitch(Math.PI / 2));
  },
  marketCrates(s) {
    for (const [x, h] of [[-0.646, 0.525], [0.646, 0.525], [0.032, 1.58]]) {
      s.beam([x, h, 0], [0.599, 0.492, 0.458], wood);
      for (const a of signs) for (let j = -2; j <= 2; j++)
        s.beam([x + 0.599 * a, h + j * 0.193, 0], [0.018, 0.091, 0.444], j % 2 ? wood : oak);
      for (const a of signs) {
        for (let j = -2; j <= 2; j++) s.beam([x, h + j * 0.193, a * 0.449], [0.607, 0.092, 0.037], j % 2 ? wood : oak);
        for (const b of signs) {
          s.beam([x + a * 0.572, h, b * 0.478], [0.051, 0.522, 0.069], wood);
          s.beam([x, h + a * 0.469, b * 0.479], [0.619, 0.051, 0.064], wood);
        }
        s.beam([x, h, 0.512 * a], [0.641, 0.056, 0.032], oak, tilt(0.668));
        s.beam([x, h + a * 0.482, 0], [0.603, 0.042, 0.449], wood);
      }
    }
  },
  townWell(s, round) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) {
      const a = (i + (j % 2) / 2) * Math.PI / 6;
      s.beam([0.662 * Math.cos(a), 0.129 + 0.258 * j, -0.662 * Math.sin(a)],
        [j === 3 ? 0.151 : 0.121, 0.126, 0.193], (i + j) % 3 ? stone : glaze, turn(a));
    }
    round(s, 0, 0.296, 0, [[0.635, 0, black], [0, 0, blue]]);
    for (const side of signs) {
      s.beam([side * 0.96, 1.23, 0], [0.085, 1.23, 0.093], dark);
      for (let i = -4; i <= 4; i++)
        s.beam([i * 0.288, 2.621, side * 0.364], [0.141, 0.061, 0.459], (i % 2 ? wood : dark), pitch(0.624 * side));
    }
    s.beam([0, 2.911, 0], [1.309, 0.049, 0.084], wood);
    s.beam([0, 1.97, 0], [1.146, 0.07, 0.074], oak);
    s.beam([0, 1.146, 0], [0.023, 0.827, 0.023], copper);
  },
  townBrazier(s, round, k) {
    if (k === 104) {
      round(s, 0, 0, 0, [[0.301, 0, iron], [0.269, 0.075, copper], [0.192, 0.126, iron],
        [0.209, 0.421, amber], [0.297, 0.451, dark], [0.073, 0.597, copper], [0, 0.669, iron]], 8);
      for (const x of signs) for (const z of signs)
        s.beam([x * 0.144, 0.273, z * 0.144], [0.027, 0.192, 0.027], dark);
      return;
    }
    round(s, 0, 0, 0, [[0.388, 0, iron], [0.309, 0.129, iron], [0.156, 0.397, copper],
      [0.144, 1.178, wood], [0.287, 1.292, iron], [0.238, 1.391, gold], [0.046, 1.665, amber], [0, 1.709, amber]], 8);
  },
  townBanner(s, round) {
    s.beam([0, 0.163, 0], [0.426, 0.163, 0.361], stone);
    s.beam([0, 1.802, 0], [0.043, 1.576, 0.045], dark);
    s.beam([0, 3.197, 0], [0.623, 0.049, 0.054], gold);
    for (let i = -4; i <= 4; i++) {
      const h = 0.818 - Math.abs(i) * 0.057;
      s.beam([i * 0.113, 3.181 - h, 0.101 + Math.cos(i * 2) * 0.019], [0.057, h, 0.023], Math.abs(i) === 4 ? white : blue);
    }
  },
  millStones(s, round, k) {
    for (const a of signs) round(s, a * 0.214, 0, -a * 0.137, [[0.335, 0, iron], [0.361, 0.24, stone],
      [0.242, a === 1 || k === 15 ? 0.464 : 0.701, stone], [0, a === 1 || k === 15 ? 0.502 : 0.806, glaze]], 6);
  },
  oldStump(s, round, k) {
    const fallen = k === 5;
    round(s, fallen ? 0.579 : 0, fallen ? 0.243 : 0, 0, [[0, 0, oak], [fallen ? 0.244 : 0.539, 0, dark],
      [0.226, fallen ? 1.194 : 0.612, wood], [0.207, fallen ? 1.209 : 0.628, oak], [0, fallen ? 1.209 : 0.628, copper]],
    9, fallen ? tilt(Math.PI / 2) : null);
  },
  wildBush(s, round) {
    s.beam([0, 0.276, 0], [0.089, 0.276, 0.098], wood);
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI / 3;
      round(s, i ? Math.cos(a) * 0.333 : 0, i ? 0.192 : 0.388, i ? Math.sin(a) * 0.333 : 0,
        [[0.119, 0, leaf], [0.329, 0.22, leaf], [0.246, 0.456, i % 2 ? moss : leaf], [0, 0.594, moss]], 7);
    }
  },
};

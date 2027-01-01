import { Color, Matrix4, Quaternion, Vector3 } from 'three';

const [bark, wood, sap, earth, moss, leaf, spruce, lime, ochre, straw, shade,
  ivory, steel, iron, gold, red, black, amber, brass, grey, flint, shale, web] = [
  0x302316, 0x634527, 0x9c7a42, 0x46351e, 0x486627, 0x719539, 0x1d3d2c, 0x96b745,
  0x947327, 0xe0be61, 0x4d3b16, 0xdbd8ac, 0x667182, 0x242435, 0xdea929,
  0x9a3f1f, 0x14151b, 0xbd6b1f, 0xb08e41, 0x73736a, 0x494b4a, 0x393d45, 0xb4b7aa,
].map(v => new Color(v));
const sides = [-1, 1];
const up = new Vector3(0, 1, 0);
const yaw = angle => new Matrix4().makeRotationY(angle);
const roll = angle => new Matrix4().makeRotationZ(angle);
const horizontal = new Matrix4().makeRotationX(Math.PI / 2);

function bar(s, a, b, r, color, d = r) {
  const v = new Vector3(...b).sub(new Vector3(...a));
  const half = v.length() / 2;
  const turn = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(up, v.normalize()));
  s.beam(a.map((p, i) => (p + b[i]) / 2), [r, half, d], color, turn);
}

function bud(s, round, x, y, z, r, h, c, tint = c) {
  round(s, x, y, z, [[0, -h, c], [r * 0.87, -h * 0.54, c], [r, h * 0.22, c],
    [r * 0.66, h * 0.82, tint], [0, h, tint]], 7);
}

// The border, its waterline and freestanding rocks have different
// profiles. Continuous courses meet at the tile edge without holes.
function bank(s, round, k) {
  const shore = k === 97, h = shore ? 1.24 : k === 41 ? 2.6 : 3.6;
  const base = shore ? shale : earth;
  s.beam([0, (h - 0.24) / 2, 0], [0.748, (h - 0.24) / 2, shore ? 1.492 : 0.748], base);
  for (let i = 0; i < (shore ? 4 : 2); i++) for (const d of sides) {
    const x = d * 0.369, z = 0.742 * (i + (shore ? -1.5 : -0.5));
    const c = shore ? i >= 2 ? flint : grey : i === 1 && k !== 1 ? moss : wood;
    bud(s, round, x, h - 0.31, z, 0.419, 0.31, base, c);
    if (i === 1 && !shore) for (const q of [0.31, 0.67]) {
      s.beam([x, h * q, 0.692], [0.352, h * 0.143, 0.113], k === 41 ? earth : wood, roll(0.046 * d));
    }
  }
}

function rock(s, round, k) {
  const h = k === 156 ? 1.24 : 0.84, salt = k > 179 && k !== 164;
  bud(s, round, -0.095, h / 2, 0, 0.583, h / 2, salt ? shale : earth, salt ? grey : moss);
  bud(s, round, 0.335, 0.223, 0.221, 0.294, 0.223, salt ? flint : wood, salt ? grey : leaf);
}

function hedge(s, round, k) {
  const along = k === 79;
  for (let i = -3; i <= 3; i++) {
    const x = along ? 0 : 0.594 * i, z = along ? 0.594 * i : 0;
    s.beam([x, 0.168, z], [0.047, 0.168, 0.047], wood);
    bud(s, round, x, 0.385, z, 0.425, 0.275, moss, i % 2 ? leaf : lime);
  }
}

function evergreen(s, round, k, wide, deep) {
  const cypress = k === 134;
  const rows = Math.max(1, Math.round(deep / 0.75));
  for (let i = 0; i < rows; i++) {
    const z = (i + 0.5 - rows / 2) * 1.5;
    round(s, 0, 0, z, [[0.469, 0, bark], [0.217, 0.342, wood], [0.146, cypress ? 0.66 : 2.901, bark]], 8);
    if (cypress) {
      round(s, 0, 0, z, [[0, 0.19, spruce], [0.384, 0.347, spruce], [0.491, 1, moss],
        [0.377, 1.861, moss], [0.17, 2.444, leaf], [0, 2.63, lime]], 9);
    } else {
      for (const d of sides) {
        const tip = [d * 0.57, 2.853, z + 0.188 * d];
        bar(s, [0, 1.856, z], tip, 0.094, wood);
        bud(s, round, tip[0], 3.39, tip[2], 0.617, 0.762, spruce, moss);
      }
      bud(s, round, 0, 3.77, z, 0.958, 0.87, moss, leaf);
    }
  }
}

function sedge(s, round, k) {
  const flowers = k === 91, dry = k === 190;
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i, c = Math.cos(a), z = -Math.sin(a);
    const tip = 0.565 - (i % 4) * 0.071;
    s.beam([c * 0.2, tip / 2 + 0.018, z * 0.2], [0.05, tip * 0.554, 0.031],
      dry ? ochre : i % 2 ? moss : leaf, yaw(a).multiply(roll(-0.674)));
    if (flowers && i % 2 === 0) bud(s, round, c * 0.347, tip - 0.024, z * 0.347, 0.075, 0.039, ochre, gold);
  }
  s.beam([0, 0.285, 0], [0.029, 0.285, 0.029], dry ? straw : leaf);
}

function crop(s, round, k, h) {
  const cereal = h > 0.5, c = k < 131 || k >= 160 && k < 163 ? ochre : cereal ? moss : shade;
  for (let i = 0; i < (cereal ? 12 : 8); i++) {
    const a = i * 2.4, r = 0.594 * Math.sqrt(i / 12);
    const x = r * Math.cos(a), z = r * Math.sin(a), l = h * (1 - 0.083 * (i % 4));
    const b = [x + 0.095 * Math.cos(a), 0.76 * l, z + 0.095 * Math.sin(a)];
    bar(s, [x, 0.017, z], b, 0.027, c, 0.034);
    if (cereal) bar(s, [x, 0.28 * l, z], [x + 0.212 * Math.sin(a), 0.64 * l, z + 0.174 * Math.cos(a)], 0.044, leaf, 0.02);
    if (cereal) bud(s, round, b[0], 0.847 * l, b[2], 0.062, 0.153 * l, ochre, straw);
    else s.beam([b[0], l * 0.864, b[2]], [0.033, 0.136 * l, 0.034], straw);
  }
  s.beam([0, 0.102, 0], [0.037, 0.102, 0.037], c);
}

function branch(s, round, k, wide, deep) {
  const along = k === 6 || k === 237, l = (along ? deep : wide) - 0.168;
  const v = (a, b) => along ? [b, 0.103, a] : [a, 0.103, b];
  for (const d of sides) {
    bar(s, v(0, 0), v(l * d, 0.218 * d), 0.094, wood);
    bar(s, v(l * 0.34 * d, 0.073 * d), v(l * 0.682 * d, -0.459 * d), 0.048, bark);
    bar(s, v(l * 0.441 * d, -0.08 * d), v(l * 0.86 * d, -0.18 * d), 0.031, wood);
  }
  bud(s, round, 0, 0.105, 0, 0.124, 0.105, bark, sap);
}

function rook(s, round) {
  round(s, 0, 0, 0, [[0.269, 0, bark], [0.136, 0.814, wood], [0, 0.84, sap]], 7);
  bud(s, round, 0, 1.056, 0, 0.231, 0.252, black, iron);
  bud(s, round, -0.047, 1.302, 0.08, 0.132, 0.128, iron, shale);
  bar(s, [-0.134, 1.306, 0.131], [-0.31, 1.276, 0.181], 0.039, grey);
  bar(s, [0.101, 1.003, 0], [0.409, 0.844, -0.12], 0.074, iron);
}

function cage(s, round, x, y, r, h) {
  round(s, x, y, 0, [[0, 0, iron], [r, 0, iron], [r, h * 0.055, steel], [0, h * 0.055, iron]], 18);
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8, at = (d, b) => [x + Math.cos(a) * r * d, y + h * b, Math.sin(a) * r * d];
    const p = 0.026 * r;
    bar(s, at(0.959, 0.045), at(0.959, 0.612), p, iron);
    bar(s, at(0.959, 0.607), at(0.711, 0.837), p, steel);
    bar(s, at(0.711, 0.832), at(0.086, 0.949), p, iron);
    if (j % 3 === 0) {
      const tip = at(0.983, 0.435);
      bar(s, tip, at(0.839, 0.733), p * 1.3, moss);
      bud(s, round, ...tip, 0.111 * r, 0.067 * h, moss, leaf);
    }
  }
  round(s, x, y, 0, [[r * 0.986, h * 0.578, iron], [r * 0.986, h * 0.629, steel],
    [r * 0.924, h * 0.629, steel], [r * 0.924, h * 0.578, iron]], 18);
  bud(s, round, x, y + h * 0.956, 0, r * 0.154, h * 0.044, steel, iron);
}

function bigTree(s, round, k) {
  const autumn = k <= 49, door = k === 49;
  round(s, 0, 0, 0, [[0.932, 0, bark], [0.754, 0.55, wood], [0.721, 2.05, earth],
    [0.549, 3.65, wood], [0.21, 4.64, earth], [0, 4.72, wood]], 11);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.399, co = Math.cos(a), sn = Math.sin(a), p = (r, h) => [r * co, h, r * sn];
    if (sn < 0.67 || !door) bar(s, p(0.495, 0.668), p(1.207, 0.161), 0.138, wood);
    const top = p(1.704, 3.664 + (j % 3) * 0.32);
    bar(s, p(0, 2.146), top, 0.173, bark);
    if (autumn) {
      bud(s, round, top[0], top[1] + 0.783, top[2], 1.437, 1.118, j % 2 ? amber : red, j % 3 ? amber : gold);
    } else {
      const end = p(2.247, 5.16 + j % 3 * 0.251);
      bar(s, top, end, 0.106, wood);
      bar(s, end, [end[0] - 0.549, 6.116, end[2] + 0.162], 0.051, bark);
      bar(s, top, [top[0] * 1.567, top[1] + 0.496, top[2] + 0.321], 0.067, wood);
    }
  }
  if (autumn) bud(s, round, 0, 5.345, 0, 1.796, 1.285, amber, gold);
  else bar(s, [0, 4.079, 0], [0.449, 6.159, -0.162], 0.049, wood);
  if (door || k === 143) {
    for (let i = -2; i <= 2; i++) s.beam([i * 0.199, 0.889, 0.656],
      [0.097, 0.879 - i * i * 0.048, 0.106], i % 2 ? wood : sap);
    for (const h of [0.358, 1.251]) s.beam([0, h, 0.791], [0.507, 0.056, 0.048], iron);
    s.beam([0.282, 0.859, 0.801], [0.059, 0.047, 0.051], brass);
  } else if (k === 1 || k === 2) {
    for (const d of sides) {
      s.beam([d * 0.274, 1.634, 0.686], [0.19, 0.047, 0.089], bark, roll(0.354 * d));
      s.beam([d * 0.288, 1.52, 0.692], [0.058, 0.041, 0.065], k === 2 ? gold : wood);
    }
    bud(s, round, 0, 1.272, 0.739, 0.104, 0.249, wood, sap);
  } else {
    bar(s, [0, 3.553, 0], [2.314, 3.516, 0], 0.112, wood);
    if (k === 133) {
      cage(s, round, 2.235, 0, 0.987, 2.772);
      bar(s, [2.235, 2.72, 0], [2.235, 3.53, 0], 0.046, iron);
    } else {
      bar(s, [2.094, 2.018, 0], [2.094, 3.531, 0], 0.036, sap);
      round(s, 2.094, 2, 0, [[0.319, -0.029, wood], [0.319, 0.029, sap],
        [0.243, 0.029, sap], [0.243, -0.029, wood]], 12, horizontal);
    }
  }
}

function webbed(s, round) {
  for (const d of sides) {
    bar(s, [0.427 * d, 0.058, 0], [0.524 * d, 0.84, 0], 0.063, bark);
    bar(s, [0.427 * d, 0.058, 0], [-0.524 * d, 0.84, 0], 0.014, web);
    s.beam([0.427 * d, 0.044, 0], [0.117, 0.044, 0.141], earth);
  }
  round(s, 0, 0.452, 0, [[0.321, -0.014, web], [0.321, 0.014, web],
    [0.283, 0.014, web], [0.283, -0.014, web]], 7, horizontal);
  bar(s, [-0.492, 0.438, 0], [0.491, 0.438, 0], 0.01, web);
}

function tower(s, round, k) {
  const cone = k === 52;
  round(s, 0, 0, 0, [[0.597, 0, shale], [0.593, 0.237, grey], [0.447, 0.311, flint],
    [0.449, 1.319, grey], [0.541, 1.427, shale], [0.649, 1.461, cone ? red : wood],
    [0.076, 2.595, cone ? amber : sap], [0, 2.6, brass]], cone ? 9 : 5);
  s.beam([0, 0.876, 0.442], [0.147, 0.24, 0.039], black);
  for (const d of sides) s.beam([d * 0.157, 0.873, 0.452], [0.034, 0.243, 0.043], bark);
}

function spade(s, round, k) {
  const fork = k === 203 || k === 211;
  s.beam([0, 0.939, 0], [0.054, 0.722, 0.049], wood);
  s.beam([0, 1.664, 0], [0.161, 0.046, 0.056], bark);
  s.beam([0, 0.38, 0], [0.233, 0.041, 0.081], flint);
  if (fork) {
    for (let i = -2; i <= 2; i++) s.beam([0.104 * i, 0.187, 0], [0.022, 0.187, 0.034], steel);
  } else {
    s.beam([0, 0.218, 0], [0.216, 0.174, 0.049], steel);
    s.beam([0, 0.051, 0], [0.187, 0.051, 0.052], grey);
  }
}

function logPile(s, round) {
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) {
    const z = (i + j) % 2 ? 0.568 : 0.527;
    round(s, (i - 1 + j / 2) * 0.289, 0.143 + j * 0.257, 0,
      [[0, -z, sap], [0.143, -z, bark], [0.143, z, wood], [0.117, z, sap], [0, z, sap]], 8, horizontal);
  }
}

function shed(s, round) {
  s.beam([0, 1.023, -0.541], [2.089, 1.023, 0.066], bark);
  for (const d of sides) {
    for (const e of sides) s.beam([d * 2.078, 1.062, e * 0.52], [0.097, 1.062, 0.098], wood);
    s.beam([0, 2.254, d * 0.36], [2.233, 0.091, 0.424], wood,
      new Matrix4().makeRotationX(0.482 * d));
    s.beam([0, 1.896, 0.509 * d], [2.162, 0.104, 0.107], sap);
  }
  s.beam([0, 2.486, 0], [2.182, 0.064, 0.084], bark);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8 - i; j++)
    round(s, (j + i / 2 - 3.5) * 0.487, 0.24 + i * 0.43, 0, [[0.239, -0.45, bark],
      [0.239, 0.503, wood], [0.202, 0.503, sap], [0, 0.503, wood]], 8, horizontal);
}

function box(s) {
  s.beam([0, 0.076, 0], [0.44, 0.076, 0.291], bark);
  for (const d of sides) {
    s.beam([0, 0.18, d * 0.264], [0.447, 0.121, 0.037], wood);
    s.beam([d * 0.414, 0.18, 0], [0.04, 0.121, 0.251], sap);
    s.beam([d * 0.175, 0.25, 0], [0.122, 0.07, 0.136], d < 0 ? amber : red);
  }
}

// The forest carcass lies diagonally. Fit the ribs around a curved
// spine, turn the skull towards the open path and curl the tail away
// from its exposed southeast corner.
function bones(s, round) {
  const ribs = [
    [-3.023, 2.127, 1.214, 1.548], [-2.461, 2.825, 0.558, 1.986],
    [-1.693, 3.196, 0.052, 2.231], [-0.869, 3.327, -0.318, 2.302],
    [-0.024, 3.169, -0.607, 2.283], [0.847, 2.887, -0.793, 2.093],
    [1.686, 2.468, -0.911, 1.792], [2.517, 2.068, -0.879, 1.267],
  ];
  let last = [-3.784, 1.433, 2.928];
  for (const [i, [x, y, z, r]] of ribs.entries()) {
    const joint = [x, y, z];
    bar(s, last, joint, 0.147, earth);
    bud(s, round, ...joint, 0.24, 0.193, flint, moss);
    for (const d of sides) {
      const shoulder = [x + 0.18 * d, y * 0.786, z + d * r * 0.651];
      const elbow = [x + 0.366 * d, y * 0.521, z + d * r * 0.9];
      const end = [x + 0.411 * d, 0.091, z + d * r];
      bar(s, joint, shoulder, 0.127, i % 2 ? grey : moss);
      bar(s, shoulder, elbow, 0.118, moss);
      bar(s, elbow, end, 0.1, grey);
      bud(s, round, end[0], 0.086, end[2], 0.159, 0.086, earth, moss);
      bud(s, round, shoulder[0], shoulder[1] + 0.116, shoulder[2], 0.3, 0.181, moss, leaf);
      if ((i + d) % 3) bar(s, shoulder, [shoulder[0] - 0.039, 0.361, shoulder[2] + 0.216], 0.027, leaf);
    }
    last = joint;
  }
  for (const joint of [[3.515, 1.79, -0.535], [4.774, 1.23, 0.108], [5.391, 0.77, 1.502],
    [5.132, 0.456, 2.49], [4.414, 0.174, 3.186], [3.447, 0.128, 3.173]]) {
    bar(s, last, joint, 0.113, moss);
    bud(s, round, ...joint, 0.207, 0.092, moss, lime);
    last = joint;
  }
  for (const d of sides) {
    const x = -3.998 + d * 0.522;
    bar(s, [x, 1.422, 3.023], [x + d * 0.599, 1.99, 2.188], 0.141, grey);
    bar(s, [x + d * 0.599, 1.99, 2.188], [x + d * 0.602, 2.424, 1.542], 0.068, ivory);
    bar(s, [x, 0.992, 3.558], [x + d * 0.19, 1.163, 3.917], 0.168, moss);
    bud(s, round, x, 0.986, 3.896, 0.217, 0.252, black, spruce);
    bar(s, [x - d * 0.205, 1.304, 3.911], [x + d * 0.221, 1.417, 3.769], 0.083, leaf);
    bud(s, round, x - d * 0.309, 0.74, 4.787, 0.112, 0.122, black);
  }
  bud(s, round, -3.998, 1.052, 3.249, 0.882, 0.796, grey, moss);
  bud(s, round, -3.998, 0.59, 4.221, 0.69, 0.576, flint, moss);
  for (let i = -2; i <= 2; i++) s.beam([-3.998 + i * 0.19, 0.171, 4.592], [0.06, 0.165, 0.081], ivory);
  for (const [x, z, dx] of [[-2.42, 0.982, 1.352], [1.531, -0.024, 1.251], [-2.284, -0.332, -1.85]]) {
    const ankle = [x + dx, 0.267, z + 2.18];
    bar(s, [x, 1.31, z], [x + dx, 0.813, z + 1.167], 0.167, moss);
    bar(s, [x + dx, 0.813, z + 1.167], ankle, 0.124, grey);
    for (let j = -1; j <= 1; j++) bar(s, ankle, [ankle[0] + j * 0.348, 0.114, ankle[2] + 0.692], 0.084, moss);
  }
}

function timbers(s, round, k) {
  const fence = k === 63;
  const h = fence ? 1.96 : 2.86, z = fence ? 0.36 : 1.281;
  for (const d of sides) {
    for (const f of sides) s.beam([0.591 * d, h / 2, z * f], [0.111, h / 2, 0.116], wood);
    for (const y of [0.392, h * 0.64]) s.beam([0, y, z * d], [0.718, 0.083, 0.089], bark);
    bar(s, [-0.526, 0.438, z * d], [0.489, 0.621 * h, z * d], 0.074, sap);
  }
  if (!fence) {
    for (let j = 0; j < 8; j++) s.beam([0, h - 0.123, 0.372 * (j - 3.5)],
      [0.748, 0.123, 0.18], j % 2 ? wood : earth);
    for (const d of sides) s.beam([d * 0.518, h - 0.293, 0], [0.112, 0.12, 1.474], bark);
  }
}

function porch(s) {
  for (const d of sides) {
    for (const f of sides) {
      s.beam([d * 2.045, 1.346, f * 1.997], [0.112, 1.346, 0.104], wood);
      bar(s, [d * 2.045, 2.071, f * 1.997], [d * 1.432, 2.656, f * 1.997], 0.066, sap);
    }
    s.beam([d * 1.021, 3.172, 0], [1.235, 0.092, 2.226], shade, roll(-d * 0.503));
    for (let j = -4; j <= 4; j++)
      bar(s, [d * 2.106, 2.532, j * 0.52], [0, 3.741, j * 0.52], 0.064, j % 2 ? wood : sap);
  }
  s.beam([0, 3.759, 0], [0.117, 0.091, 2.23], wood);
}

function windowFrame(s, round, k) {
  s.beam([0, 1.155, 0], [0.675, 1.155, 0.142], earth);
  for (let d = -1; d <= 1; d += 2) {
    round(s, 0, 1.279, d * 0.158, [[0, -0.032, gold], [0.524, -0.032, brass],
      [0.524, 0.032, gold], [0, 0.032, k === 17 ? steel : straw]], 10, horizontal);
    s.beam([0, 1.279, d * 0.198], [0.039, 0.621, 0.054], wood);
    s.beam([0, 1.279, d * 0.198], [0.557, 0.038, 0.054], bark);
  }
}

export const wildwoodModels = {
  wildwoodCleft: bank, wildwoodBank: bank, wildwoodRock: rock, wildwoodBone: bones, wildwoodTower: tower,
  wildwoodCage: (s, round) => cage(s, round, 0, 0, 1.721, 4.58), wildwoodSpade: spade,
  wildwoodWindow: windowFrame, wildwoodSedge: sedge, wildwoodCrop: (s, round, k) => crop(s, round, k, 0.97),
  wildwoodStraw: (s, round, k) => crop(s, round, k, 0.38), wildwoodHedge: hedge,
  wildwoodBundle: (s, round) => round(s, 0, 0, 0, [[0.291, 0, shade], [0.184, 0.227, ochre],
    [0.207, 0.253, earth], [0.181, 0.279, shade], [0.339, 0.53, straw], [0, 0.56, ochre]], 8),
  wildwoodStand: evergreen, wildwoodCypress: evergreen, wildwoodGallows: bigTree, wildwoodGibbet: bigTree,
  wildwoodHollow: bigTree, wildwoodFace: bigTree, wildwoodDoor: bigTree, wildwoodBranch: branch,
  wildwoodRook: rook, wildwoodWeb: webbed, wildwoodFence: timbers, wildwoodShed: shed, wildwoodLogs: logPile,
  wildwoodBox: box, wildwoodGallery: timbers, wildwoodPorch: porch,
};

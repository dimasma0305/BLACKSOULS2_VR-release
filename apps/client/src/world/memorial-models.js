import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const slate = rgb(0x545257), chalk = rgb(0xbbb8b0), trim = rgb(0x999387), moss = rgb(0x647040);
const earth = rgb(0x58402a), oak = rgb(0x936535), leaf = rgb(0x3b552d), gold = rgb(0xd2a943);
const petals = [0xe6e0ce, 0xc286bd, 0x8cb3d3, 0xcb4947, 0xe79137].map(rgb);
const turn = a => new THREE.Matrix4().makeRotationZ(a);
const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);

function wreath(s, round, pose, y) {
  const bloom = petals[pose === 10 ? 4 : pose === 11 ? 3 : pose === 18 ? 2 : pose === 17 ? 1 : 0];
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.218, h = y + (i % 2 ? 0.144 : 0.029);
    s.beam([x, h - 0.095, 0.322], [0.122, 0.146, 0.118], i % 2 ? moss : leaf, turn(i * 0.52));
    round(s, x, h, 0.387, [[0.053, 0, leaf], [0.119, 0.108, bloom],
      [0.049, 0.143, bloom], [0, 0.146, gold]], 6, face);
  }
}

function timberCross(s, round, pose) {
  const tall = pose === 13, height = tall ? 2.93 : 1.56;
  round(s, 0, 0, 0, [[0.601, 0, earth], [0.451, 0.172, earth], [0.204, 0.256, oak], [0, 0.268, earth]], 9);
  s.beam([0, height / 2, 0], [0.083, height / 2, 0.083], oak);
  s.beam([0, height * 0.739, 0.086], [0.534, 0.084, 0.051], oak);
  for (const sign of [-1, 1])
    s.beam([0, height * 0.739, 0.146], [0.016, 0.174, 0.018], earth, turn(sign * 0.79));
  if (!tall && pose !== 78) wreath(s, round, pose, pose === 3 || pose === 11 ? 0.238 : 0.573);
}

function carved(s, round, pose, style) {
  const flower = style === 'flowerMarker', chip = style === 'chippedMarker';
  const type = pose % 8, row = Math.floor(pose % 128 / 16);
  const grey = flower ? pose === 1 ? chalk : pose === 8 ? earth : slate :
    pose >= 128 ? chalk : [chalk, rgb(0x8e6967), rgb(0x778366), rgb(0x857263)][row];
  const rim = grey.clone().lerp(chalk, 0.38), dark = grey.clone().multiplyScalar(0.48);
  const h = flower ? 0.96 : chip ? 0.528 : 1.237;
  s.beam([0, 0.083, 0], [0.562, 0.083, 0.325], dark);
  s.beam([0, 0.193, 0], [0.527, 0.053, 0.292], rim);
  s.beam([0, (h + 0.226) / 2, 0], [0.451, (h - 0.226) / 2, 0.197], grey);
  if (chip) {
    s.beam([-0.082, h, 0], [0.344, 0.101, 0.19], grey, turn(0.196));
    s.beam([0.305, 0.161, 0.326], [0.195, 0.146, 0.141], rim, turn(-0.461));
    return;
  }
  // The round cap is a solid disc on its side. The lower half sits
  // inside the stone, leaving the inscription and back face separate.
  round(s, 0, h, 0, [[0, -0.196, grey], [0.405, -0.196, grey], [0.456, -0.16, rim],
    [0.456, 0.16, rim], [0.402, 0.195, grey], [0, 0.195, grey]], 16, face);
  s.beam([0, (h + 0.307) / 2, 0.202], [0.361, (h - 0.307) / 2, 0.023], dark);
  for (let i = 0; i < 4; i++) {
    const y = h - 0.128 - i * 0.127, gap = Math.sin(pose + i) * 0.07;
    for (const side of [-1, 1]) {
      const width = 0.114 - side * gap / 2 - (i % 3) * 0.013;
      s.beam([gap + side * (width + 0.025), y, 0.228], [width, 0.014, 0.009], rim);
    }
  }
  if (flower) {
    for (const x of [-0.373, 0.373]) s.beam([x, 0.633, 0.203], [0.032, 0.382, 0.035], rim);
    if (pose >= 9) wreath(s, round, pose, 0.229);
    if (pose === 2) for (let j = 0; j < 7; j++)
      s.beam([-0.398 + 0.022 * j, h - j * 0.082, 0.24], [0.074, 0.056, 0.035], j % 2 ? moss : leaf, turn(j));
  } else if (type > 1 || pose >= 128 || pose === 17) {
    const y = h + 0.777;
    s.beam([0, y - 0.081, 0], [0.079, 0.536, 0.098], grey);
    s.beam([0, y, 0], [0.446, 0.08, 0.105], rim);
    if (type === 2 || type === 3 || pose === 17) {
      for (let i = 0; i < 12; i++) {
        if (pose === 17 && i >= 2 && i <= 4) continue;
        const a = i * Math.PI / 6;
        s.beam([0.309 * Math.cos(a), y + 0.309 * Math.sin(a), 0],
          [0.041, 0.091, 0.061], grey, turn(a));
      }
    } else {
      for (const side of [-1, 1])
        s.beam([side * 0.372, y, 0], [0.103, 0.115, 0.108], grey, turn(Math.PI / 4));
    }
    s.beam([0, y, 0.104], [0.092, 0.092, 0.034], dark, turn(Math.PI / 4));
  }
}

const marrow = rgb(0xd1b996), root = rgb(0x987459);
const flesh = [0x522033, 0x7f3948, 0x622939, 0x974851].map(rgb);
function knot(s, round, pose, style) {
  const tall = style === 'rootNest', depth = tall ? 1.41 : 0.68;
  // Follow a low asymmetric mound with an interlocking second layer.
  // Avoid a single visible pivot or an exposed underside from behind.
  function lobe(x, y, z, r, h, material, angle) {
    round(s, x, y, z, [[0, 0, flesh[0]], [r * 0.78, h * 0.078, material],
      [r, h * 0.415, material], [r * 0.86, h * 0.763, material],
      [r * 0.5, h * 0.951, material], [0, h, material]], 10, turn(angle));
  }
  for (let j = -2; j <= 2; j++) {
    const h = 1.249 - Math.abs(j) * 0.242;
    lobe(j * 1.095, 0, 0, 0.662, h, flesh[2 + j % 2], j * 0.064);
    if (tall) {
      for (const side of [-1, 1]) lobe(j * 1.065, 0, side * 0.698,
        0.689, h * 1.55 + side * 0.117, flesh[(j + 3 + side) % 4], j * 0.08);
      lobe(j * 0.87, h, 0, 0.856, h * (1.62 + 0.24 * Math.sin(j * 1.9)),
        flesh[2 - j % 2], 0.186 * Math.sin(j * 3.9));
      const side = j % 2 === 0 ? 1 : -1;
      lobe(j * 0.819, h * 1.513, 0.582 * side, 0.464, 0.831, flesh[3], -0.318 * side);
    }
  }
  const strand = tube(s, round);
  for (const sign of [-1, 1]) {
    let prev;
    for (let i = 0; i <= 24; i++) {
      const x = (i - 12) * 0.224, z = sign * depth * (0.925 - 0.047 * Math.cos(i * 1.16));
      const p = new THREE.Vector3(x, 0.136 + 0.084 * Math.sin(i * 2.35), z);
      if (prev) strand(prev, p, 0.079, marrow);
      if (i % 4 === 2) {
        const bend = 0.244 * Math.sin(i * 2 + sign);
        const mid = new THREE.Vector3(x + bend, tall ? 0.789 + bend : 0.49, z * 1.013);
        const tip = new THREE.Vector3(x * 0.93, tall ? 1.68 - Math.abs(x) * 0.22 : 0.82, z * 0.64);
        strand(p, mid, 0.06, marrow);
        strand(mid, tip, 0.049, marrow);
        strand(mid, new THREE.Vector3(x - 0.312, mid.y + 0.31, z * 0.8), 0.034, root);
        if (tall) {
          const crown = new THREE.Vector3(x * 0.69 + bend, 2.53 - Math.abs(x) * 0.352, sign * 0.805);
          strand(tip, crown, 0.044, marrow);
          strand(crown, new THREE.Vector3(crown.x - 0.36, crown.y + 0.16, sign * 0.533), 0.031, root);
        }
      }
      prev = p;
    }
  }
}

function tube(s, round) {
  return (a, b, radius, material) => {
    const v = new THREE.Vector3().subVectors(b, a), length = v.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    round(s, a.x, a.y, a.z, [[radius, 0, material], [radius, length + 0.031, material]],
      6, new THREE.Matrix4().makeRotationFromQuaternion(q));
  };
}

const hollow = rgb(0x241d25), ivory = rgb(0xc7c2b6);
function skulls(s, round, pose) {
  function skull(x, y, z, side) {
    const front = new THREE.Matrix4().makeRotationX(side * Math.PI / 2);
    round(s, x, y, z, [[0, 0, trim], [0.154, 0, trim], [0.162, 0.137, ivory],
      [0.273, 0.243, ivory], [0.263, 0.408, ivory], [0.182, 0.528, chalk], [0, 0.567, chalk]], 9);
    for (const d of [-1, 1]) {
      round(s, x + d * 0.116, y + 0.288, z + side * 0.175,
        [[0.081, 0, slate], [0.084, 0.073, slate], [0, 0.093, hollow]], 7, front);
      s.beam([x + d * 0.053, y + 0.071, z + side * 0.139], [0.013, 0.048, 0.015], slate);
    }
    s.beam([x, y + 0.18, z + side * 0.218], [0.033, 0.036, 0.024], hollow, turn(0.74));
  }
  for (const side of [-1, 1]) {
    skull(-0.267, 0, side * 0.262, side);
    skull(0.267, 0, side * 0.262, side);
  }
  skull(-0.056, 0.382, 0.038, 1);
  if (pose === 28) {
    for (const sign of [-1, 1]) {
      const z = 0.486 * sign;
      for (const d of [-1, 1]) {
        const rot = turn(d * 0.674);
        round(s, 0, 0.568, z + d * 0.084, [[0, -0.78, trim], [0.129, -0.722, ivory],
          [0.069, -0.553, ivory], [0.066, 0.553, ivory], [0.138, 0.713, ivory], [0, 0.802, trim]], 7, rot);
      }
    }
    skull(0.028, 0.871, -0.127, -1);
  }
}

function maskPillar(s, round, pose) {
  const grey = pose === 181 ? rgb(0x716a6d) : trim;
  round(s, 0, 0, 0, [[0, 0, slate], [0.672, 0, slate], [0.672, 0.173, grey],
    [0.578, 0.246, chalk], [0.579, 0.356, grey], [0.476, 0.425, slate],
    [0.465, 2.263, grey], [0.559, 2.338, chalk], [0.559, 2.442, slate],
    [0.674, 2.496, grey], [0.674, 2.616, grey], [0.604, 2.696, chalk], [0, 2.696, chalk]], 16);
  const serene = pose === 180, scream = pose === 165;
  // One projecting relief on a fluted drum. The back is bare stone.
  for (let j = 2; j <= 10; j++) {
    const a = j * Math.PI / 6;
    round(s, Math.sin(a) * 0.463, 0.401, Math.cos(a) * 0.463,
      [[0.033, 0, slate], [0.033, 1.881, slate]], 6);
  }
  round(s, 0, 0.582, 0.204, [[0, 0.066, slate], [0.281, 0.228, grey],
    [0.442, 0.714, grey], [0.421, 1.166, grey], [0.248, 1.434, chalk], [0, 1.496, grey]]);
  for (const sign of [-1, 1]) {
    const x = sign * 0.192, tilt = (scream ? -0.52 : serene ? 0.06 : 0.29) * sign;
    s.beam([x, 1.57, 0.577], [0.138, serene ? 0.018 : 0.072, 0.052], hollow, turn(tilt));
    s.beam([x, 1.694, 0.574], [0.178, 0.043, 0.077], chalk, turn(tilt));
    if (serene) s.beam([sign * 0.375, 1.309, 0.426], [0.066, 0.502, 0.092], slate, turn(0.113 * sign));
  }
  s.beam([0, 1.437, 0.654], [0.062, 0.143, 0.062], grey, turn(0.086));
  if (scream) {
    round(s, 0, 1.031, 0.463, [[0.235, 0, slate], [0.257, 0.178, grey], [0.206, 0.23, chalk],
      [0.181, 0.202, hollow], [0, 0.184, hollow]], 12, face);
  } else {
    s.beam([0, 1.128, 0.598], [serene ? 0.109 : 0.254, serene ? 0.021 : 0.108, 0.044], hollow);
    if (!serene) for (let j = -2; j <= 2; j++)
      s.beam([j * 0.089, 1.164, 0.643], [0.033, j % 2 ? 0.066 : 0.049, 0.026], ivory);
  }
}

function sinew(s, round, pose) {
  const strand = tube(s, round), heart = pose === 118;
  const h = heart ? 1.69 : 2.61;
  round(s, 0, 0, 0, [[0, 0, flesh[0]], [0.371, 0, flesh[0]], [0.549, h * 0.245, flesh[2]],
    [0.543, h * 0.728, flesh[1]], [0.424, h * 0.937, flesh[2]], [0, h, flesh[3]]]);
  if (pose === 78) {
    for (const sign of [-1, 1]) {
      let last;
      for (let i = 0; i <= 32; i++) {
        const a = i * sign * 0.384 + sign * 1.1;
        const r = 0.512 - Math.max(0, Math.abs(i - 16) - 11) * 0.023;
        const p = new THREE.Vector3(r * Math.cos(a), 0.141 + 0.072 * i, r * Math.sin(a));
        if (last) strand(last, p, 0.103, sign > 0 ? flesh[3] : flesh[0]);
        last = p;
      }
    }
  } else {
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4, y = j * h / 15;
      round(s, 0.361 * Math.sin(a), y, 0.361 * Math.cos(a),
        [[0, 0, flesh[0]], [0.231, 0.137, flesh[1]], [0.24, 0.306, flesh[3]], [0, 0.496, flesh[2]]], 8);
    }
    if (heart) for (const d of [-1, 1])
      strand(new THREE.Vector3(0, 1.21, 0), new THREE.Vector3(0.381 * d, 1.94, 0.062), 0.13, flesh[0]);
  }
}

function labConsole(s) {
  s.beam([0, 0.107, 0], [1.33, 0.107, 0.601], slate);
  s.beam([0, 0.747, 0], [1.24, 0.574, 0.533], ivory);
  for (const sign of [-1, 1]) {
    const x = sign * 0.626;
    s.beam([x, 1.644, -0.128], [0.563, 0.461, 0.396], chalk);
    s.beam([x, 1.681, 0.281], [0.403, 0.283, 0.037], slate);
    s.beam([x, 1.681, 0.319], [0.343, 0.224, 0.011], rgb(0x486461));
    for (let j = 0; j < 4; j++) {
      s.beam([x, 0.481 + j * 0.091, 0.538], [0.285, 0.018, 0.013], slate);
      s.beam([x - 0.261 + j * 0.17, 1.336, 0.459], [0.061, 0.028, 0.068], j ? slate : gold);
    }
  }
}

function boundBook(s) {
  for (const y of [0.023, 0.224]) s.beam([0, y, 0], [0.394, 0.023, 0.522], flesh[0]);
  s.beam([0, 0.124, 0], [0.36, 0.086, 0.491], marrow);
  s.beam([-0.38, 0.127, 0], [0.039, 0.126, 0.52], flesh[2]);
  for (const side of [-1, 1]) {
    s.beam([0, 0.251, 0.45 * side], [0.312, 0.007, 0.018], gold);
    s.beam([side * 0.302, 0.251, 0], [0.015, 0.007, 0.456], gold);
  }
  s.beam([0, 0.252, 0], [0.112, 0.015, 0.112], gold, new THREE.Matrix4().makeRotationY(0.785));
}

function gallowsFrame(s, round, pose) {
  for (const d of [-1, 1]) {
    s.beam([d * 0.568, 0.095, 0], [0.122, 0.095, 0.59], earth);
    s.beam([d * 0.568, 1.349, 0], [0.091, 1.349, 0.104], oak);
    for (const sign of [-1, 1])
      s.beam([d * 0.568, 0.429, sign * 0.252], [0.062, 0.383, 0.058], earth,
        new THREE.Matrix4().makeRotationX(-sign * 0.661));
  }
  s.beam([0, 2.615, 0], [0.728, 0.101, 0.126], earth);
  s.beam([0, 0.256, 0], [0.524, 0.121, 0.187], oak);
  if (pose === 130) {
    round(s, 0, 1.667, 0, [[0.051, 0, root], [0.031, 0.922, marrow]], 7);
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * i / 8;
      s.beam([0.201 * Math.cos(a), 1.418 + 0.274 * Math.sin(a), 0],
        [0.033, 0.061, 0.033], root, turn(Math.atan2(0.201 * Math.sin(a), 0.274 * Math.cos(a))));
    }
  } else {
    s.beam([0, 2.284, 0], [0.498, 0.221, 0.042], trim);
    s.beam([0, 2.081, 0], [0.476, 0.104, 0.048], ivory, turn(-0.191));
    for (const d of [-1, 1]) s.beam([0.37 * d, 0.593, 0], [0.146, 0.224, 0.087], earth);
    s.beam([0, 0.886, 0], [0.501, 0.113, 0.085], oak);
  }
}

function frostPane(s, round, pose) {
  const blue = rgb(0x7799b1), frost = rgb(0xd9f1fb), core = rgb(0xb1d4e6);
  // The broken variant has a through-hole, including at oblique angles.
  const broken = pose === 148;
  for (const sign of [-1, 1]) {
    s.beam([0, 1.33 + sign * 0.919, 0], [0.648, 0.411, 0.257], core);
    s.beam([sign * 0.534, 1.33, 0], [0.114, 0.509, 0.258], broken ? blue : core);
    if (broken) for (const d of [-1, 1])
      s.beam([sign * 0.381, 1.33 + d * 0.455, 0], [0.139, 0.156, 0.261], frost, turn(0.741));
    for (const [y, x, len] of [[0.436, -0.21, 0.387], [2.299, 0.172, 0.378], [2.387, -0.261, 0.277]])
      s.beam([x, y, sign * 0.258], [0.032, len, 0.01], frost, turn(-0.716));
    if (pose === 147) for (const [x, y, r] of [[0.2, 1.126, 0.124], [-0.276, 2.25, 0.093], [-0.121, 1.65, 0.037]]) {
      round(s, x, y, sign * 0.246, [[r * 0.87, 0, flesh[0]], [r, 0.024, flesh[2]],
        [0, 0.028, flesh[1]]], 7, sign > 0 ? face : new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4 + y, q = r * (0.9 + j * 0.25);
        s.beam([x + q * Math.sin(a), y + q * Math.cos(a), sign * 0.265],
          [r * 0.12, r * 0.276, 0.009], flesh[1], turn(-a));
      }
      s.beam([x, y - 1.47 * r, sign * 0.266], [0.146 * r, 2.19 * r, 0.007], flesh[2]);
    }
  }
  if (!broken) s.beam([0, 1.33, 0], [0.421, 0.51, 0.254], core);
  s.beam([0, 0.105, 0], [0.701, 0.105, 0.376], blue);
}

function votiveStone(s, round) {
  const granite = rgb(0x888487), silk = rgb(0x9e2626);
  round(s, 0, 0, 0, [[0, 0, slate], [0.489, 0, slate], [0.486, 0.12, slate],
    [0.427, 0.16, granite], [0.383, 0.226, granite], [0.301, 0.667, granite],
    [0.239, 0.819, trim], [0.132, 0.894, granite], [0, 0.899, granite]], 12);
  round(s, 0, 0.829, 0.026, [[0, 0, slate], [0.17, 0.038, trim], [0.27, 0.167, trim],
    [0.302, 0.338, granite], [0.266, 0.47, trim], [0.162, 0.563, trim], [0, 0.592, trim]], 14);
  round(s, 0, 0.745, 0.015, [[0.266, 0, silk], [0.328, 0.027, silk],
    [0.319, 0.117, silk], [0.182, 0.163, silk], [0, 0.143, silk]], 14);
  s.beam([0, 0.727, 0.321], [0.119, 0.119, 0.022], silk, turn(0.785));
  for (const d of [-1, 1]) {
    s.beam([d * 0.116, 1.108, 0.292], [0.062, 0.013, 0.018], slate, turn(d * 0.094));
    s.beam([d * 0.28, 1.067, 0.046], [0.042, 0.083, 0.064], granite);
    round(s, d * 0.257, 0.351, 0.192, [[0, 0, slate], [0.116, 0.081, granite],
      [0.118, 0.268, granite], [0, 0.43, trim]], 9, turn(d * 0.51));
    round(s, d * 0.042, 0.442, 0.354, [[0, 0, slate], [0.052, 0.039, trim],
      [0.043, 0.17, trim], [0, 0.201, trim]], 8);
  }
  s.beam([0, 1.061, 0.303], [0.027, 0.039, 0.028], trim);
  s.beam([0, 0.991, 0.289], [0.046, 0.009, 0.016], slate);
}

export const memorialModels = {
  carvedMarker: carved, chippedMarker: carved, flowerMarker: carved, timberCross,
  rootNest: knot, rootMat: knot,
  skullHeap: skulls, boneHeap: skulls, maskPillar, sinewPillar: sinew, heartMass: sinew, labConsole,
  frostPane, gallowsFrame, boundBook, votiveStone,
};

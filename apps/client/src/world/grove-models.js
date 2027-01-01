import * as THREE from 'three';

const [bark, dark, wood, bone, amber, straw, gold, oak, leaf, moss, red, plum, purple, silk, iron, ash] =
  [0x695033, 0x2f211e, 0xa17c46, 0xdec688, 0xd97519, 0xd5ac4f, 0xeeb631, 0x62401f,
    0x628438, 0x334e25, 0xb52838, 0x522450, 0xa45091, 0xc3c4bd, 0x474037, 0x88735b].map(c => new THREE.Color(c));
const tau = 2 * Math.PI;
const front = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const across = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

// Round, capped sections overlap at the elbows. A sliced fork has
// wood behind it, even when viewed from the back of the old sprite.
export function twig(s, round, a, b, r, tip, c) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), len = axis.length();
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
  round(s, ...a, [[0, -r * 0.52, c], [r, 0, c], [tip, len, c], [0, len + tip * 0.68, c]], 7, turn);
}

function cord(s, a, b, r, c) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), len = axis.length();
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
  s.beam(a.map((v, j) => (v + b[j]) / 2), [r, len / 2, r], c, turn);
}

function berry(s, round, x, y, z, r, c) {
  round(s, x, y, z, [[0, -r, c], [r * 0.88, -r * 0.46, c], [r, 0, c],
    [r * 0.74, r * 0.72, c], [0, r, c]], 7);
}

function crooked(s, pose, round, short = false) {
  const tone = pose < 56 ? olive : pose >= 104 ? ash : bark;
  const sign = pose % 4 ? -1 : 1;
  const limb = (a, b, r, t, c = tone) => twig(s, round, a, b, r, t, c);
  const joint = [sign * 0.163, 1.313, 0];
  limb([0, 0.087, 0], joint, 0.472, 0.331);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, u = Math.cos(a), v = Math.sin(a);
    const heel = [0.585 * u, 0.215, 0.398 * v];
    limb([0, 0.814, 0], heel, 0.227, 0.193, bark);
    limb(heel, [1.301 * u, 0.019, 0.649 * v], 0.201, 0.064, tone);
    if (pose < 64 && i % 2 === 0) berry(s, round, heel[0], 0.394, heel[2], 0.19, i === 2 ? moss : leaf);
  }
  if (short) {
    round(s, joint[0], 1.22, 0, [[0.317, 0, bark], [0.398, 0.32, tone], [0.302, 0.338, bone],
      [0.264, 0.044, dark], [0, 0.039, dark]], 11);
    for (const d of [-1, 1]) limb(joint, [d * 0.82, 2.16, -0.15], 0.174, 0.067);
    for (const d of [-1, 1]) berry(s, round, d * 0.102, 1.02, 0.39, 0.133, red);
    return;
  }
  const crotch = [-sign * 0.18, 2.389, 0.028];
  limb(joint, crotch, 0.37, 0.272);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.399 + pose * 0.13, u = Math.cos(a), v = Math.sin(a);
    const h = 2.71 + (i % 3) * 0.462, dx = i === 4 ? 0.34 : 0.94;
    const elbow = [u * dx, h - 0.614, v * 0.51], fork = [u * dx * 0.83, h, v * 0.61];
    limb(i < 2 ? joint : crotch, elbow, 0.181, 0.117);
    limb(elbow, fork, 0.128, 0.086);
    const end = [fork[0] + u * 0.427, h + 0.424, fork[2] + v * 0.298];
    limb(fork, end, 0.09, 0.044);
    limb(end, [end[0] - u * 0.116, h + 0.703, end[2] - 0.19], 0.051, 0.004);
    const spur = [fork[0] - u * 0.425, h + 0.302, fork[2] - 0.29];
    limb(fork, spur, 0.068, 0.035);
    limb(spur, [spur[0] + 0.119, h + 0.538, spur[2]], 0.041, 0.004);
    if (pose < 56 && i % 2) {
      const tail = [elbow[0], elbow[1] - 0.59, elbow[2]];
      cord(s, elbow, tail, 0.023, moss);
      berry(s, round, ...tail, 0.089, leaf);
    }
  }
  for (const side of [-1, 1]) {
    round(s, 0.087 * sign, 1.62, side * 0.324,
      [[0.195, -0.082, bark], [0.172, 0.055, wood], [0.123, 0.048, dark], [0, 0, dark]], 9,
      side === 1 ? front : new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    if (pose === 58 || pose === 32) berry(s, round, 0.082 * sign, 1.632, side * 0.331, 0.081, red);
  }
  if (pose === 60 || pose === 8) {
    for (let i = 1; i < 6; i++) cord(s, [0, 1.26 + i * 0.16, 0.26],
      [0.58 + i * 0.091, 2.86 - i * 0.14, 0.31], 0.012, silk);
  }
}

const olive = new THREE.Color(0x6e602e);

function briar(s, pose, round, bush = false) {
  const vertical = pose === 208 || pose === 216 || pose === 224;
  const xyz = (u, y, z) => vertical ? [z, y, u] : [u, y, z];
  for (let j = 0; j < 3; j++) {
    const point = i => {
      const a = i * 1.234 + j * 2.12;
      return xyz((i - 4) * (bush ? 0.136 : 0.183), 0.481 + Math.sin(a) * 0.374, 0.297 * Math.cos(a));
    };
    for (let i = 1; i <= 8; i++) {
      const p = point(i - 1), q = point(i);
      cord(s, p, q, 0.071, j === 0 ? bark : moss);
      const tip = [q[0] * 1.017, q[1] + 0.247, q[2] + (i % 2 ? 0.118 : -0.116)];
      if (i % 2) twig(s, round, q, tip, 0.054, 0.003, bone);
      else berry(s, round, ...q, 0.144, bush ? wood : leaf);
    }
  }
  for (const d of [-1, 1]) s.beam(xyz(d * 0.435, 0.209, 0), [0.067, 0.209, 0.088], dark);
}

function sapling(s, pose, round) {
  const flower = pose === 198;
  let prev = [0, 0.064, 0];
  for (let i = 1; i <= 9; i++) {
    const t = i * 0.711, p = [0.274 * Math.sin(t), 0.263 * i, 0.172 * Math.cos(t)];
    twig(s, round, prev, p, 0.131 - i * 0.01, 0.12 - i * 0.01, bark);
    if (i % 2 === 0) {
      const bud = [p[0] + (i % 4 ? -0.367 : 0.368), p[1] + 0.411, p[2]];
      twig(s, round, p, bud, 0.083, 0.02, wood);
      if (flower) {
        for (let j = 0; j < 5; j++) berry(s, round, bud[0] + 0.128 * Math.cos(j * tau / 5),
          bud[1] + 0.128 * Math.sin(j * tau / 5), bud[2], 0.108, red);
        berry(s, round, ...bud, 0.091, gold);
      }
    }
    prev = p;
  }
}

function grapes(s, round, x, y, z) {
  twig(s, round, [x, y + 0.182, 0], [x, y - 0.584, z], 0.036, 0.015, moss);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.183 - 0.021 * i;
    berry(s, round, x + r * Math.cos(a), y - i * 0.074, z + r * Math.sin(a), 0.119, i % 2 ? plum : purple);
  }
  for (const d of [-1, 1]) s.beam([x + d * 0.148, y + 0.099, z], [0.177, 0.051, 0.154], leaf, tilt(d * 0.328));
}

function arbor(s, pose, round) {
  const web = pose === 232, low = pose === 218, span = web ? 2.533 : 1.626, h = low ? 1.219 : 3.427;
  for (const side of [-1, 1]) {
    const x = side * span;
    twig(s, round, [x, 0, 0], [x, h + 0.31, 0], 0.218, 0.129, bark);
    if (web) {
      twig(s, round, [x, 0.19, 0], [x + side * 0.952, 0.081, 0], 0.218, 0.088, oak);
      twig(s, round, [x, 0.19, 0], [x - side * 1.26, 0.081, 0], 0.218, 0.088, oak);
      twig(s, round, [x, 2.28, 0], [side * 3.471, 3.96, 0], 0.211, 0.033, bark);
      twig(s, round, [x, 1.179, 0], [side * 1.27, 2.88, 0], 0.143, 0.037, wood);
    }
  }
  s.beam([0, h, 0], [span + 0.366, 0.101, 0.123], oak);
  if (!web) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.594;
      berry(s, round, x, h + 0.049, 0, 0.34, i % 2 ? leaf : moss);
      grapes(s, round, x, h - 0.115, i % 2 ? 0.211 : -0.218);
    }
    return;
  }
  // Leave a clear passage even at the lowest point of the web.
  const strand = (i, j) => {
    const u = i / 6;
    return [u * span, h - (1 - u * u) * 0.48 - j * (0.157 + u * u * 0.371), 0.088 * Math.sin(i)];
  };
  for (let j = 0; j <= 4; j++) for (let i = -6; i <= 6; i++) {
    const a = strand(i, j);
    if (i < 6) cord(s, a, strand(i + 1, j), 0.018, silk);
    if (j) cord(s, a, strand(i, j - 1), 0.011, silk);
  }
}

function sunflower(s, pose, round) {
  const h = pose === 62 ? 2.286 : pose === 78 ? 1.411 : 1.09;
  twig(s, round, [0, 0.033, 0], [0, h, 0], 0.07, 0.043, moss);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    const turn = new THREE.Matrix4().makeRotationY(a).multiply(tilt(0.416));
    s.beam([0.234 * Math.cos(a), h * (0.158 + i * 0.099), -0.234 * Math.sin(a)], [0.282, 0.036, 0.109], leaf, turn);
  }
  for (let i = 0; i < 15; i++) {
    const a = i * tau / 15;
    s.beam([0.397 * Math.cos(a), h + 0.397 * Math.sin(a), 0],
      [0.179, 0.072, 0.044], i % 2 ? gold : straw, tilt(a));
  }
  round(s, 0, h, 0, [[0, -0.092, moss], [0.284, -0.045, moss], [0.279, 0.092, amber],
    [0.229, 0.112, oak], [0, 0.154, dark]], 14, front);
}

function squash(s, round, x, y, z, r, face) {
  for (let j = 0; j < 9; j++) {
    const a = j * tau / 9;
    round(s, x + Math.cos(a) * 0.41 * r, y, z + Math.sin(a) * 0.41 * r,
      [[0, 0, oak], [0.433, 0.096, amber], [0.581, 0.685, amber], [0.54, 1.166, amber],
        [0.28, 1.44, gold], [0, 1.46, amber]].map(([w, h, c]) => [w * r, h * r, c]), 8);
  }
  twig(s, round, [x, y + 1.217 * r, z], [x + r * 0.128, y + r * 1.786, z], r * 0.187, r * 0.112, moss);
  if (face) {
    for (const d of [-1, 1]) s.beam([x + d * r * 0.327, y + r, z + 0.861 * r],
      [r * 0.159, r * 0.133, r * 0.065], dark, tilt(-d * 0.42));
    for (let i = -2; i <= 2; i++) s.beam([x + i * r * 0.161, y + r * (0.485 + i * i * 0.033), z + 0.904 * r],
      [r * 0.091, r * 0.076, r * 0.078], dark);
  }
}

function pumpkins(s, pose, round) {
  const patch = pose < 227 || pose === 244;
  if (patch) for (const d of [-1, 1]) {
    squash(s, round, 0.326 * d, 0, 0.184 * d, 0.362, false);
    for (let i = 0; i < 3; i++) berry(s, round, (i - 1) * 0.384, 0.219, d * 0.456, 0.227, leaf);
  }
  else squash(s, round, 0, 0, 0, pose === 236 ? 0.366 : 0.594, [240, 241, 242, 248, 249, 250].includes(pose));
}

function bale(s, x, y, z) {
  for (let j = 0; j < 6; j++)
    s.beam([x, y + 0.09 + j * 0.173, z], [0.703 - 0.016 * (j % 3), 0.091, 0.589], j % 2 ? straw : wood);
  for (const d of [-1, 1]) s.beam([x + d * 0.403, y + 0.52, z], [0.033, 0.534, 0.607], oak);
}

function cart(s, pose, round) {
  const hay = pose === 197, w = hay ? 2.07 : 1.225, z = hay ? 0.914 : 0.451;
  s.beam([0, 0.641, 0], [w, 0.091, z], dark);
  for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      s.beam([0, 0.785 + 0.178 * j, d * z], [w, 0.083, 0.055], j % 2 ? wood : bark);
      s.beam([w * d, 0.785 + 0.178 * j, 0], [0.056, 0.083, z], j % 2 ? wood : bark);
    }
    const x = d * 0.713 * w;
    s.beam([x, 0.531, 0], [0.076, 0.076, z + 0.236], oak);
    for (const side of [-1, 1]) {
      const at = side * (z + 0.143);
      round(s, x, 0.55, at, [[0.436, -0.077, wood], [0.541, -0.077, oak], [0.541, 0.077, iron],
        [0.436, 0.077, wood], [0.436, -0.077, oak]], 16, front);
      for (let j = 0; j < 5; j++) s.beam([x, 0.55, at], [0.458, 0.031, 0.036], wood, tilt(j * Math.PI / 5));
      berry(s, round, x, 0.55, at, 0.129, iron);
    }
  }
  if (hay) for (let i = -1; i <= 1; i++) {
    bale(s, 1.348 * i, 0.741, 0);
    berry(s, round, i * 1.164, 1.751, 0, 0.848, straw);
  }
  else for (const side of [-1, 1]) squash(s, round, side * 0.515, 0.79, 0, 0.504, false);
}

export const groveModels = {
  ivyStump(s, _, round) {
    round(s, 0, 0, 0, [[0, 0, dark], [1.12, 0, dark], [0.78, 0.94, bark],
      [0.63, 2.7, bark], [0.7, 3.86, olive], [0.54, 3.83, wood], [0.39, 3.41, dark], [0, 3.33, dark]], 12);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10, x = Math.sin(a), z = Math.cos(a);
      const limb = (r, y) => [r * x, y, r * z];
      twig(s, round, limb(0.54, 2.8 - (i % 3) * 0.56), limb(1.33, 0.08), 0.162, 0.247, i % 3 ? oak : olive);
      const tip = limb(0.673, 3.99 + (i * 3 % 5) * 0.173);
      twig(s, round, limb(0.52, 2.57), tip, 0.181, 0.064, i % 2 ? bark : olive);
      const elbow = limb(1.03, 2.47 + (i % 3) * 0.435);
      twig(s, round, limb(0.551, elbow[1] - 0.51), elbow, 0.093, 0.066, dark);
      twig(s, round, elbow, limb(1.212, elbow[1] + 0.49), 0.082, 0.036, oak);
      for (let j = 0; j < 3; j++) {
        const [u, y, v] = limb(1.18, elbow[1] + 0.4 - j * 0.133);
        berry(s, round, u + z * (j - 1) * 0.17, y, v - x * (j - 1) * 0.17, 0.174, j ? moss : leaf);
      }
    }
  },
  strawWatcher(s, _, round) {
    const coat = new THREE.Color(0x497699), seam = new THREE.Color(0x213646);
    s.beam([0, 1.01, 0], [0.071, 1.01, 0.071], wood);
    s.beam([0, 1.663, 0], [0.751, 0.05, 0.059], bark);
    round(s, 0, 0.655, 0, [[0, 0, seam], [0.421, 0, seam], [0.387, 0.064, coat],
      [0.318, 0.619, coat], [0.346, 0.957, coat], [0.192, 1.113, seam], [0, 1.13, seam]], 10);
    s.beam([0, 1.13, 0.337], [0.021, 0.463, 0.027], seam);
    for (const sign of [-1, 1]) {
      round(s, sign * 0.402, 1.639, 0, [[0, -0.204, coat], [0.187, -0.2, coat],
        [0.223, 0.174, coat], [0.224, 0.222, seam], [0, 0.228, seam]], 8, across);
      for (let j = -1; j <= 1; j++)
        cord(s, [sign * 0.584, 1.62, 0], [sign * 0.79, 1.64 + j * 0.106, 0.03], 0.024, straw);
    }
    berry(s, round, 0, 1.928, 0, 0.301, bone);
    for (const sign of [-1, 1]) berry(s, round, sign * 0.12, 1.943, 0.258, 0.035, dark);
    round(s, 0, 2.043, 0, [[0, 0, oak], [0.665, 0, wood], [0.663, 0.053, gold],
      [0.399, 0.231, straw], [0.389, 0.271, oak], [0, 0.534, straw]], 14);
  },
  splitTrunk(s, _, round) {
    round(s, 0, 0, 0, [[0, 0, dark], [0.697, 0, dark], [0.479, 0.648, bark], [0.416, 1.884, dark],
      [0.291, 1.89, wood], [0, 1.462, dark]], 12);
    for (let i = 0; i < 9; i++) {
      const a = i * tau / 9, x = Math.sin(a), z = Math.cos(a);
      twig(s, round, [x * 0.312, 0.565, z * 0.298], [x * 0.608, 0.03, z * 1.413], 0.211, 0.057, bark);
      twig(s, round, [x * 0.34, 1.31, z * 0.34], [x * 0.496, 2.1 + (i * 7 % 9) * 0.201, z * 0.485],
        0.221, 0.028, i % 2 ? dark : bark);
    }
  },
  shelfLog(s, _, round) {
    round(s, 0, 0.439, 0, [[0, -1.37, wood], [0.363, -1.37, bone], [0.441, -1.382, bark],
      [0.473, 0, olive], [0.436, 1.382, bark], [0.332, 1.369, wood], [0, 1.369, dark]], 12, front);
    for (const z of [-0.795, 0.278]) {
      twig(s, round, [-0.327, 0.619, z], [-0.507, 0.94, z], 0.062, 0.053, bone);
      round(s, -0.507, 0.92, z, [[0, 0, bone], [0.206, 0.012, red], [0.153, 0.127, red], [0, 0.173, amber]], 9);
    }
  },
  bowedRoot(s, _, round) {
    for (let j = 0; j < 2; j++) {
      const point = t => [1.377 * Math.sin(t), 1.055 * Math.cos(t), 0.19 * Math.sin(2 * t + j * 3)];
      for (let i = -4; i < 4; i++) twig(s, round, point(i * tau / 16), point((i + 1) * tau / 16),
        j ? 0.094 : 0.173, j ? 0.081 : 0.157, j ? oak : bark);
    }
  },
  rootHeap(s, _, round) {
    for (let i = 0; i < 7; i++) {
      const y = i < 4 ? 0.131 : 0.364, z = (i % 4 - 1.5) * 0.244;
      const elbow = [0.317 * Math.sin(i), y + 0.154, z];
      twig(s, round, [-1.357, y, z], elbow, 0.123, 0.162, i % 2 ? olive : oak);
      twig(s, round, elbow, [1.315, y, -z], 0.139, 0.088, bark);
      twig(s, round, elbow, [0.716, y + 0.532, z + 0.263], 0.073, 0.032, wood);
      berry(s, round, 0.716, y + 0.532, z + 0.263, 0.113, moss);
    }
  },
  antlerBones(s, _, round) {
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7;
      twig(s, round, [0, 0.284, 0], [0.594 * Math.sin(a), 0.083, 0.594 * Math.cos(a)], 0.191, 0.108, wood);
    }
    berry(s, round, 0, 0.507, 0, 0.296, bone);
    for (const d of [-1, 1]) {
      berry(s, round, d * 0.131, 0.528, 0.222, 0.084, dark);
      twig(s, round, [0, 0.6, 0], [d * 0.528, 0.819, 0], 0.086, 0.052, bone);
      twig(s, round, [d * 0.528, 0.819, 0], [d * 0.614, 1.126, -0.179], 0.063, 0.006, bone);
    }
  },
  vineStake(s, _, round) {
    for (const d of [-1, 1]) {
      s.beam([d * 0.468, 0.838, 0], [0.092, 0.838, 0.11], oak);
      twig(s, round, [d * 0.471, 1.547, 0], [d * 0.262, 1.865, 0.101], 0.113, 0.057, bark);
    }
    for (const y of [0.382, 1.184]) s.beam([0, y, 0.134], [0.736, 0.074, 0.068], wood, tilt(0.171));
  },
  crookedTree: crooked, heartStump: (s, pose, round) => crooked(s, pose, round, true),
  hollowLog(s, _, round) {
    round(s, 0, 0.451, 0, [[0.301, -1.327, dark], [0.456, -1.327, bone], [0.464, 1.327, bark],
      [0.319, 1.327, wood], [0.301, -1.327, dark]], 11, across);
    twig(s, round, [0.347, 0.72, 0], [0.767, 1.067, 0.166], 0.123, 0.071, bark);
  },
  briar, thornBush: (s, pose, round) => briar(s, pose, round, true), sapling, scarletVine: sapling,
  webArc: arbor, vineArc: arbor, vineRow: arbor, sunflower, shortSunflower: sunflower, squash: pumpkins,
  strawBale: s => bale(s, 0, 0, 0), baleStack(s) {
    bale(s, -0.708, 0, 0);
    bale(s, 0.708, 0, 0);
    bale(s, 0, 1.057, 0);
  },
  hayrick(s, _, round) {
    round(s, 0, 0, 0, [[0, 0, wood], [1.129, 0, wood], [1.312, 0.468, straw], [1.09, 1.221, straw],
      [0.564, 1.858, straw], [0, 2.044, gold]], 16);
  },
  strawGuard(s, _, round) {
    s.beam([0, 1.06, 0], [0.068, 1.06, 0.061], wood);
    s.beam([0, 1.659, 0], [0.723, 0.078, 0.083], wood);
    round(s, 0, 0.694, 0, [[0, 0, moss], [0.473, 0, moss], [0.213, 0.604, bark],
      [0.431, 1.021, moss], [0, 1.12, moss]], 8);
    squash(s, round, 0, 1.778, 0, 0.369, true);
    round(s, 0, 2.238, 0, [[0, 0, oak], [0.526, 0, bark], [0.315, 0.093, wood],
      [0.221, 0.276, bark], [0, 0.29, wood]], 9);
  },
  hayWain: cart, squashCart: cart,
};

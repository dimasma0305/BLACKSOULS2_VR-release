import * as THREE from 'three';

const [oak, caramel, shadow, gold, amber, orange, honey, wheat, linen, pine, leaf, olive,
  brass, soot, iron, cream, scarlet, black, shell, flint, grey, moss] =
  [0x663619, 0xae642d, 0x462810, 0xe5ac3c, 0xd37319, 0xfa9c31, 0xffd44b, 0xf3c777, 0xeee0c0,
    0x284722, 0x689230, 0x899b3b, 0xba8140, 0x29211d, 0x56504d, 0xffefb1, 0xa53c2a,
    0x1a1513, 0xb9b6ae, 0x524e50, 0x848384, 0x587249].map(c => new THREE.Color(c));
const tau = Math.PI * 2;
const sides = [-1, 1];
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function limb(s, a, b, r, paint) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const length = v.length();
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  s.beam(a.map((p, i) => (p + b[i]) / 2), [r, length / 2, r], paint, new THREE.Matrix4().makeRotationFromQuaternion(rotation));
}

function melon(s, round, x, y, z, size, tint) {
  // Eight individual ribs meet a flat bottom. The darker inset between
  // them also remains visible on the inside of a cut.
  const rows = [[0, 0, amber], [0.147, 0, amber], [0.224, 0.33, tint],
    [0.179, 0.671, tint], [0.117, 0.749, orange], [0, 0.767, gold]];
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, d = size * 0.327;
    round(s, x + d * Math.sin(a), y, z + d * Math.cos(a),
      rows.map(([r, h, c]) => [size * r, size * h, c]), 6);
  }
  round(s, x, y, z, [[0, 0, oak], [size * 0.219, 0, amber], [size * 0.24, 0.69 * size, amber],
    [size * 0.104, 0.763 * size, pine], [size * 0.066, 0.864 * size, leaf], [0, 0.864 * size, leaf]], 8);
}

function pumpkin(s, round, k) {
  const carved = k === 105 || k === 113;
  melon(s, round, 0, 0, 0, 1.17, carved ? honey : amber);
  if (carved) {
    for (const d of sides) s.beam([d * 0.201, 0.544, 0.567], [0.111, 0.058, 0.061], shadow, tilt(0.32 * d));
    for (let i = -2; i <= 2; i++)
      s.beam([i * 0.113, 0.237 + 0.018 * i * i, 0.57 - 0.018 * i * i], [0.058, 0.035, 0.071], shadow);
  }
}

function lantern(s, round, k) {
  round(s, 0, 0, 0, [[0, 0, shadow], [0.429, 0, oak], [0.283, 0.086, oak],
    [0.132, 0.18, brass], [0.102, 0.492, brass], [0.376, 0.566, caramel], [0, 0.566, oak]]);
  melon(s, round, 0, 0.56, 0, 0.985, k === 106 ? orange : gold);
  for (const d of sides) s.beam([d * 0.157, 1, 0.476], [0.081, 0.04, 0.047], soot, tilt(d * 0.23));
  s.beam([0, 0.81, 0.476], [0.148, 0.039, 0.045], soot);
}

function vine(s, round, k) {
  const blossom = k === 23, tall = blossom ? 2.12 : 1.92, hand = k % 2 ? 1 : -1;
  let p = [0, 0.075, 0];
  for (let i = 1; i <= 7; i++) {
    const q = [hand * Math.sin(i * 0.729) * 0.167, i * tall / 7, 0.019 * Math.cos(i)];
    limb(s, p, q, i < 4 ? 0.061 : 0.037, pine);
    if (i < 7) {
      const a = 2.43 * i;
      const tip = [q[0] + Math.cos(a) * 0.352, q[1] + 0.119, Math.sin(a) * 0.372];
      limb(s, q, tip, 0.093, i % 2 ? olive : leaf);
      s.beam(tip, [0.151, 0.111, 0.129], blossom ? gold : leaf, tilt(-0.32 * hand));
    }
    p = q;
  }
  round(s, 0, 0, 0, [[0, 0, shadow], [0.33, 0, oak], [0.422, 0.091, leaf], [0, 0.189, pine]], 9);
  if (!blossom) melon(s, round, hand * 0.165, 0.644, 0.172, 0.713, k >= 54 ? honey : moss);
}

function trellis(s, round, k) {
  const side = k === 171 ? -1 : 1;
  for (const d of sides) {
    s.beam([1.172 * d, 1.324, 0], [0.091, 1.324, 0.084], oak);
    s.beam([0, 1.241 + d * 0.639, 0], [1.28, 0.063, 0.054], caramel);
    for (let j = 0; j < 4; j++) {
      const x = j * 0.681 - 1.03;
      s.beam([x, 1.382 + d * 0.56 + side * x * 0.284, 0.069],
        [0.381, 0.44, 0.328], j % 2 ? leaf : pine, tilt(-side * 0.231));
      s.beam([x + 0.096, 1.167 + d * 0.495 + side * x * 0.284, 0.356], [0.204, 0.223, 0.146], olive, tilt(side * d * 0.206));
    }
  }
  limb(s, [-1.28, 1.34 - side * 1.245, 0.32], [1.28, 1.34 + side * 1.245, 0.32], 0.096, pine);
}

function bloom(s, round) {
  round(s, 0, 0, 0, [[0, 0, shadow], [0.236, 0, oak], [0.328, 0.437, caramel],
    [0.337, 0.51, brass], [0, 0.51, pine]]);
  for (let i = 0; i < 8; i++) {
    const x = Math.sin(2.4 * i) * 0.301, z = Math.cos(2.4 * i) * 0.299;
    limb(s, [0, 0.469, 0], [x, 0.78, z], 0.071, leaf);
    s.beam([x, i % 2 ? 0.816 : 0.777, z], [0.113, 0.107, 0.12], i % 3 ? scarlet : honey, tilt(0.75));
  }
}

function cushion(s, round) {
  round(s, 0, 0, 0, [[0, 0, shadow], [0.341, 0, amber], [0.486, 0.13, orange],
    [0.492, 0.16, wheat], [0.438, 0.243, amber], [0.32, 0.32, gold], [0, 0.29, amber]], 10);
}

function bed(s, round, pose, wide, deep) {
  for (const d of sides) {
    for (const e of sides)
      s.beam([d * (wide - 0.152), 0.252, e * (deep - 0.173)], [0.081, 0.252, 0.081], oak);
    s.beam([d * (wide - 0.086), 0.49, 0], [0.084, 0.158, deep - 0.028], caramel);
  }
  s.beam([0, 0.915, 0.091 - deep], [wide - 0.014, 0.49, 0.091], amber);
  s.beam([0, 0.64, 0.078], [wide - 0.111, 0.147, deep - 0.219], linen);
  s.beam([0, 0.858, 0.491], [wide - 0.039, 0.085, deep - 0.573], orange);
  const count = pose === 32 ? 8 : 4;
  for (let i = 0; i < count; i++) {
    const w = (wide - 0.039) / count;
    s.beam([w * (i * 2 + 1 - count), 0.949, 0.491], [w, 0.012, deep - 0.573], i % 2 ? honey : wheat);
  }
  for (const d of sides) {
    s.beam([0, 0.967, 0.49 + d * (deep - 0.696)], [wide - 0.039, 0.013, 0.059], gold);
    if (pose === 32 || d === 1) s.beam([pose === 32 ? d * 0.652 : 0, 0.924, 0.491 - deep], [0.53, 0.156, 0.273], cream, yaw(0.034));
  }
  melon(s, round, 0, 0.871, 0.17 - deep, 0.589, amber);
}

function table(s, round, k, wide) {
  if (k === 37) {
    round(s, 0, 0, 0, [[0, 0, shadow], [0.429, 0, oak], [0.152, 0.112, oak], [0.132, 0.53, caramel],
      [0.599, 0.55, shadow], [0.612, 0.67, oak], [0, 0.67, honey]], 12);
    return;
  }
  for (const d of sides) {
    for (const e of sides)
      s.beam([d * (wide - 0.483), 0.396, e * 0.427], [0.077, 0.396, 0.078], oak);
    s.beam([0, 0.68, d * 0.482], [wide - 0.341, 0.084, 0.058], caramel);
  }
  s.beam([0, 0.792, 0], [wide - 0.067, 0.071, 0.632], oak);
  s.beam([0, 0.878, 0], [1.351, 0.031, 0.667], gold);
  for (const d of sides) {
    for (const e of sides)
      s.beam([1.132 * e, 0.914, 0.477 * d], [0.102, 0.009, 0.078], cream, yaw(0.785));
    s.beam([0, 0.574, 0.646 * d], [1.35, 0.313, 0.023], amber);
    s.beam([0, 0.299, 0.662 * d], [1.353, 0.03, 0.018], gold);
  }
}

function sofa(s, round, pose, wide) {
  const side = pose === 96 ? -1 : 1;
  for (const d of sides) {
    for (const e of sides)
      s.beam([d * (wide - 0.213), 0.16, e * 0.401], [0.082, 0.16, 0.084], oak);
    s.beam([d * (wide - 0.168), 0.668, 0], [0.149, 0.332, 0.579], amber);
    s.beam([d * (wide - 0.168), 1, 0], [0.16, 0.073, 0.588], honey);
  }
  s.beam([0, 0.361, 0], [wide - 0.061, 0.122, 0.577], caramel);
  s.beam([0, 0.526, 0.094 * side], [wide - 0.263, 0.065, 0.518], wheat);
  s.beam([0, 0.942, -0.467 * side], [wide - 0.172, 0.452, 0.111], orange);
  const n = pose === 91 ? 3 : 11;
  for (let i = 0; i < n; i++) {
    const w = (wide - 0.251) / n;
    s.beam([(i * 2 + 1 - n) * w, 1.007, -0.363 * side], [w - 0.015, 0.413, 0.061], i % 2 ? amber : orange);
  }
}

function cupboard(s, round, k, wide) {
  s.beam([0, 0.12, 0], [wide - 0.021, 0.12, 0.499], oak);
  s.beam([0, 0.969, 0], [wide - 0.082, 0.801, 0.454], caramel);
  s.beam([0, 1.803, 0], [wide - 0.045, 0.073, 0.499], amber);
  if (k === 92) {
    s.beam([0, 0.968, 0.47], [wide - 0.163, 0.733, 0.029], shadow);
    for (let j = 0; j < 2; j++) {
      const y = 0.288 + j * 0.731;
      s.beam([0, y, 0.528], [wide - 0.102, 0.034, 0.163], oak);
      for (let i = 0; i < 12; i++) {
        const h = 0.236 + 0.079 * Math.sin(i * 1.87 + j);
        s.beam([(i - 5.5) * 0.211, y + h, 0.553], [0.097, h, 0.09], [scarlet, leaf, honey, amber][(i + j) % 4]);
      }
    }
    for (const d of sides) melon(s, round, d * 0.267, 1.875, 0, 0.516, orange);
  } else {
    for (const d of sides) {
      s.beam([0, 0.988 + d * 0.38, 0.467], [0.54, 0.346, 0.047], k === 5 ? amber : gold);
      s.beam([0, 0.988 + d * 0.38, 0.557], [0.108, 0.033, 0.062], brass);
    }
    melon(s, round, 0, 1.872, 0, 0.644, k === 5 ? orange : gold);
  }
}


function hearth(s, round, k, wide) {
  s.beam([0, 0.818, -0.54], [wide - 0.277, 0.818, 0.124], soot);
  for (const d of sides) {
    s.beam([1.473 * d, 0.807, 0], [0.673, 0.807, 0.563], oak);
    for (let i = 0; i < 4; i++)
      s.beam([1.465 * d, 0.206 + 0.399 * i, 0], [0.708, 0.19, 0.61], i % 2 ? amber : caramel);
    s.beam([0, 0.149, d * 0.166], [0.782, 0.138, 0.121], soot, yaw(0.15 * d));
    s.beam([0, 0.272, d * 0.121], [0.569, 0.041, 0.082], scarlet);
  }
  s.beam([0, 1.758, 0], [wide - 0.054, 0.208, 0.623], caramel);
  s.beam([0, 2.089, 0], [wide - 0.165, 0.134, 0.576], oak);
  s.beam([0, 2.293, 0], [wide - 0.031, 0.077, 0.699], wheat);
  for (let i = -5; i <= 5; i++)
    s.beam([i * 0.381, 2.066, 0.597], [0.18, 0.107, 0.063], i % 2 ? leaf : olive, tilt(i % 2 ? 0.35 : -0.35));
}

function pot(s, round) {
  round(s, 0, 0, -0.224, [[0, 0, shadow], [1.094, 0, oak], [1.381, 0.124, amber],
    [1.766, 0.857, orange], [1.768, 1.276, gold], [1.63, 1.57, gold],
    [1.773, 1.64, brass], [1.773, 1.772, honey], [1.52, 1.772, wheat],
    [1.47, 1.481, amber], [1.38, 1.481, cream], [0, 1.481, honey]], 24);
  for (const d of sides) {
    s.beam([d * 1.815, 1.322, -0.224], [0.214, 0.099, 0.308], brass);
    limb(s, [d * 0.421, 0.019, 2.119], [d * 0.421, 2, 1.557], 0.068, oak);
  }
  for (let i = 1; i <= 5; i++)
    s.beam([0, i * 0.36, 2.138 - i * 0.102], [0.463, 0.057, 0.091], caramel);
}

function kegs(s, round) {
  for (const d of sides) {
    round(s, d * 0.722, 0, 0, [[0, 0, oak], [0.504, 0, oak], [0.638, 0.744, caramel],
      [0.515, 1.476, caramel], [0.482, 1.516, brass], [0, 1.516, wheat]], 14);
    for (const side of sides) {
      const y = 0.746 + side * 0.487;
      round(s, d * 0.722, y, 0, [[0.514, -0.064, iron], [0.585, -0.064, iron],
        [0.585, 0.064, iron], [0.514, 0.064, brass]], 14);
    }
  }
}

function crate(s, round, k) {
  function box(x, y, size) {
    const w = 0.675 * size, h = 0.595 * size;
    s.beam([x, y + h, 0], [w - 0.034, h, w - 0.041], oak);
    for (const d of sides) {
      s.beam([x, y + h, d * (w - 0.041)], [1.182 * w, 0.059, 0.039], caramel, tilt(-0.69 * d));
      s.beam([x + d * (w - 0.065), y + h, 0], [0.062, h, w], caramel);
      s.beam([x, y + h + d * (h - 0.06), 0], [w, 0.06, w], brass);
    }
  }
  if (k === 181) box(0, 0, 1);
  else {
    for (const d of sides) box(0.72 * d, 0, 1);
    box(0, 1.19, 0.674);
  }
}

function rail(s, round, k) {
  const cap = k !== 232 && k !== 236;
  s.beam([0, 0.493, 0], [0.089, 0.493, 0.089], oak);
  for (const h of [0.37, 0.933]) s.beam([0, h, 0], [0.085, 0.085, 0.75], pine);
  for (const d of sides) {
    limb(s, [0, 0.37, 0], [0, 0.94, d * 0.519], 0.052, leaf);
    s.beam([0, 0.723, d * 0.369], [0.12, 0.089, 0.127], olive, yaw(0.45 * d));
  }
  if (cap) melon(s, round, 0, 0.988, 0, 0.465, gold);
}

function coral(s, round, k) {
  const c = k === 80 ? scarlet : k === 82 ? amber : k === 96 ? gold : linen;
  round(s, 0, 0, 0, [[0, 0, flint], [0.378, 0, flint], [0.227, 0.212, grey], [0, 0.26, c]], 8);
  for (let i = -2; i <= 2; i++) {
    const z = i % 2 * 0.139;
    const joint = [0.197 * i, 0.573, z], tip = [0.241 * i, 1.319 - i * i * 0.089, z];
    limb(s, [0, 0.127, 0], joint, 0.062, c);
    limb(s, joint, tip, 0.046, c);
    for (const d of sides) {
      const end = [tip[0] + 0.088 * d, tip[1] - 0.294, z + d * 0.219];
      limb(s, joint, end, 0.041, c);
      limb(s, end, [end[0], end[1] + 0.148, end[2]], 0.036, c);
    }
  }
}

function rock(s, round, k) {
  const h = k === 146 ? 2.68 : 1.27;
  round(s, 0, 0, 0, [[0, 0, flint], [0.649, 0, flint], [0.623, 0.234 * h, grey],
    [0.414, 0.855 * h, grey], [0.239, h, shell], [0, h, shell]], 7);
  for (let i = 0; i < 5; i++) {
    const a = tau * i / 5, v = h * (0.482 + 0.143 * Math.sin(i * 2.6));
    round(s, 0.498 * Math.cos(a), 0, 0.496 * Math.sin(a), [[0, 0, flint], [0.228, 0, flint],
      [0.249, v * 0.66, grey], [0.142, v, shell], [0, v, grey]], 6);
  }
}

function stick(s, round, k) {
  limb(s, [-0.544, 0.1, -0.382], [0.463, 0.1, 0.313], 0.072, oak);
  if (k === 106) {
    s.beam([0.469, 0.107, 0.325], [0.164, 0.107, 0.147], brass, yaw(-0.604));
    s.beam([0.491, 0.169, 0.339], [0.067, 0.046, 0.061], gold);
  } else {
    limb(s, [0, 0.082, 0], [0.396, 0.112, -0.131], 0.048, oak);
    limb(s, [0.186, 0.083, 0.131], [0.303, 0.151, 0.462], 0.047, caramel);
  }
}

const glass = [0xbe4750, 0xe0a831, 0x5c9d43, 0x54aace, 0xb148ad].map(c => new THREE.Color(c));
function flask(s, round, k) {
  const c = glass[k - 107], rotation = yaw(-0.72).multiply(tilt(Math.PI / 2));
  round(s, 0, 0.131, 0, [[0, -0.332, grey], [0.113, -0.332, c], [0.131, -0.274, c],
    [0.131, 0.061, c], [0.062, 0.133, c], [0.062, 0.209, c],
    [0.077, 0.209, shell], [0.077, 0.246, shell], [0.056, 0.246, caramel],
    [0.056, 0.309, oak], [0, 0.309, oak]], 8, rotation);
}

function arch(s, round, k, wide) {
  // All of the low stone stays on the jamb tiles, including the scattered
  // rocks at the foot. Only the keystone and teeth span the passage.
  for (const d of sides) {
    const x = d * (wide - 0.75);
    round(s, x, 0, 0, [[0, 0, flint], [0.687, 0, flint], [0.699, 1.296, grey],
      [0.565, 2.097, flint], [0.711, 3.582, grey], [0, 4.169, flint]], 7);
    for (let i = 0; i < 5; i++) {
      const h = 0.426 + i * 0.776;
      s.beam([x, h, 0], [0.589, 0.419, 0.589], i % 2 ? flint : grey, yaw(d * 0.089 * Math.cos(i)));
    }
  }
  s.beam([0, 4.034, 0], [wide - 0.187, 0.546, 0.518], flint);
  const n = k === 139 ? 8 : 6, w = (wide - 0.133) / n;
  for (let i = 0; i < n; i++) {
    const x = (2 * i + 1 - n) * w;
    const y = 3.439 - 0.28 * Math.abs(x) / wide;
    const h = 4.82 - y - 0.111 * (i % 3);
    s.beam([x, y + h / 2, 0], [w - 0.005, h / 2, 0.614], i % 2 ? grey : flint, yaw(0.063 * Math.sin(i)));
    round(s, x, 0, 0.284, [[0, 2.83 + 0.129 * (i % 3), shell], [0.102, y - 0.061, grey], [0.242, y + 0.144, grey]], 6);
  }
}

export const gourdModels = {
  gourdPumpkin: pumpkin, gourdLantern: lantern, gourdVine: vine, gourdGarland: vine, gourdTrellis: trellis,
  gourdBloom: bloom, gourdBed: bed, gourdCushion: cushion, gourdStand: table, gourdTable: table,
  gourdSofa: sofa, gourdSeat: sofa, gourdCupboard: cupboard, gourdShelf: cupboard, gourdHearth: hearth,
  gourdPot: pot, gourdKegs: kegs, gourdCrate: crate, gourdRail: rail, gourdCoral: coral,
  gourdRock: rock, gourdStick: stick, gourdFlask: flask, gourdArch: arch,
};

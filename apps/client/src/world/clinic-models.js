import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [charcoal, iron, zinc, steel, rust, sage, olive, pine, leaf, moss, soil, oak, chestnut, sand, clay, chalk,
  kraft, tape, paper, writing, red, cream, slate, stone, dark] = [
  0x202228, 0x434244, 0x818889, 0xb8babc, 0x793525, 0x70765a, 0x414b38,
  0x203221, 0x586d34, 0x859250, 0x32231b, 0x775039, 0x482d20, 0xb59266, 0x98583d, 0xd7c6a9,
  0x997959, 0xd3b388, 0xd1cabb, 0x524946, 0x922429, 0xefe3cb, 0x595657, 0x8c877e, 0x363539,
].map(c => new THREE.Color(c));
const signs = [-1, 1];
const spin = a => new THREE.Matrix4().makeRotationZ(a);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);

function wire(s, round, pose, style) {
  const crest = style === 'wireCrest', h = crest ? 1.2 : 2;
  for (const d of signs) {
    s.beam([d * 0.708, h / 2, 0], [0.042, h / 2, 0.053], iron);
    s.beam([d * 0.708, 0.069, 0], [0.064, 0.069, 0.084], zinc);
  }
  for (const y of [0.068, h - 0.039]) s.beam([0, y, 0], [0.748, 0.046, 0.053], iron);
  // Clip each wire to the inside of its bay. Adjacent bays can be
  // sliced apart without leaving strips suspended over the opening.
  for (const d of signs) for (let i = -5; i < 6; i++) {
    const c = h * 0.5 + i * 0.303;
    const lo = Math.max(-0.676, 0.079 - c), hi = Math.min(0.676, h - 0.061 - c);
    if (hi <= lo) continue;
    const mid = (lo + hi) * 0.5;
    s.beam([d * mid, c + mid, d * 0.014], [(hi - lo) / Math.SQRT2, 0.013, 0.013], d < 0 ? zinc : steel, spin(d * Math.PI / 4));
  }
  if (crest) {
    s.beam([0, 1.435, 0.086], [0.029, 0.291, 0.028], iron, tilt(0.36));
    for (let j = 1; j <= 3; j++) {
      const y = h + 0.145 * j, z = 0.145 * j * 0.36;
      s.beam([0, y, z], [0.75, 0.018, 0.018], zinc);
      for (const d of signs) s.beam([0.391 * d, y, z], [0.021, 0.088, 0.021], iron, spin(0.64));
    }
  }
}

function screenReturn(s, round, pose, style, deep) {
  for (const side of signs) s.beam([0, 1.001, side * (deep - 0.052)], [0.101, 1.001, 0.045], charcoal);
  s.beam([0, 1, 0], [0.061, 1, deep - 0.063], iron);
  for (const y of [0.103, 1.06, 1.956]) s.beam([0, y, 0], [0.104, 0.046, deep], charcoal);
}

function refuseSkip(s, round, pose, style, deep) {
  const { oval } = sculpt(s, round), d = deep - 0.134, half = pose ? 0.664 : 1.363;
  s.beam([0, 0.083, 0], [half, 0.083, d], charcoal);
  for (const side of signs) {
    s.beam([side * half, 0.575, 0], [0.041, 0.471, d], iron);
    s.beam([0, 0.575, side * d], [half + 0.04, 0.471, 0.054], slate);
    s.beam([0, 1.042, side * d], [half + 0.078, 0.049, 0.079], zinc);
    s.beam([side * half, 1.042, 0], [0.066, 0.049, d], zinc);
    for (const x of pose ? [-0.52, 0.52] : [-1.24, -0.42, 0.42, 1.24])
      s.beam([x, 0.58, side * (d + 0.053)], [0.04, 0.442, 0.039], x > 1 ? rust : iron);
  }
  s.beam([0, 0.731, 0], [half, 0.021, d], soil);
  for (let i = 0; i < (pose ? 2 : 5); i++) {
    const x = (i - (pose ? 0.5 : 2)) * 0.512, z = (i % 2 - 0.5) * d * 0.655;
    oval(x, 0.938, z, 0.333, i % 2 ? 0.326 : 0.256, d * 0.61, i % 3 ? dark : olive, charcoal);
    s.beam([x, 1.161, z], [0.072, 0.123, 0.092], charcoal, spin(0.334));
  }
}

// The autumn leaves painted across the paving stay with the floor.
// Build four-sided leaf clusters around short stems above the soil.
function foliage(s, round, x, y, z, scale) {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, c = Math.cos(a), d = Math.sin(a), h = 0.49 + i % 4 * 0.128;
    const p = [x, y, z], q = [x + scale * c * 0.48, y + scale * h, z + scale * d * 0.48];
    const mid = [x + scale * c * 0.203, y + scale * (h * 0.67), z + scale * d * 0.203];
    const u = [mid[0] + scale * d * 0.152, mid[1] - scale * 0.086, mid[2] - scale * c * 0.152];
    const v = [mid[0] - scale * d * 0.152, mid[1] - scale * 0.086, mid[2] + scale * c * 0.152];
    for (const tri of [[p, mid, u], [u, mid, q], [q, mid, v], [v, mid, p]]) {
      s.tri(...tri, i % 3 ? leaf : moss);
      s.tri(...tri.reverse(), i % 3 ? olive : leaf);
    }
  }
}

function courtPlanter(s, round) {
  const { oval, limb } = sculpt(s, round);
  round(s, 0, 0, 0, [[0.519, 0, chestnut], [0.586, 0.077, clay], [0.665, 0.452, clay], [0.738, 0.47, sand],
    [0.737, 0.563, clay], [0.633, 0.589, chalk], [0.599, 0.515, chestnut], [0, 0.514, soil]], 16);
  limb([0, 0.391, 0], [-0.097, 2.678, 0.034], 0.226, 0.155, oak, chestnut);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), height = 2.55 + 0.311 * (i % 3);
    limb([0, 1.237 + i % 3 * 0.271, 0], [0.811 * x, height, 0.807 * z], 0.124, 0.045, oak, chestnut, 6);
    oval(x * 0.744, height, z * 0.733, 0.742, 0.792, 0.729, i % 2 ? leaf : olive, pine);
    for (const d of signs)
      foliage(s, round, x * 1.29, height + d * 0.372, z * 1.29, 0.64);
  }
  oval(0, 3.49, 0, 0.958, 0.768, 0.957, leaf, pine);
  foliage(s, round, 0, 3.718, 0, 0.782);
}

function hangingFern(s, round) {
  round(s, 0, 0, 0, [[0.26, 0, charcoal], [0.463, 0.237, sage], [0.48, 0.321, olive], [0, 0.311, soil]], 9);
  foliage(s, round, 0, 0.284, 0, 0.97);
}

function waitingBench(s, round, k) {
  const along = k === 110;
  const beam = (x, y, z, a, b, c, mat) =>
    s.beam(along ? [z, y, x] : [x, y, z], [a, b, c], mat, along ? turn(Math.PI / 2) : undefined);
  for (let i = -1; i <= 1; i++) beam(0, 0.513, i * 0.243, 1.362, 0.057, 0.116, i ? chestnut : oak);
  for (const side of signs) {
    beam(side * 0.989, 0.392, 0, 0.079, 0.076, 0.365, iron);
    for (const d of signs) beam(side * 0.989, 0.169, d * 0.237, 0.054, 0.169, 0.061, charcoal);
  }
  beam(0, 0.198, 0, 1.074, 0.05, 0.056, iron);
}

function masonry(s, round, pose, style) {
  const { oval } = sculpt(s, round);
  if (style === 'wallSpout') {
    s.beam([0, 0.766, -0.316], [0.487, 0.766, 0.115], slate);
    s.beam([0, 1.484, -0.318], [0.597, 0.122, 0.187], stone);
    round(s, 0, 1.119, -0.204, [[0.103, 0, dark], [0.083, 0.332, zinc], [0.126, 0.354, iron]],
      8, tilt(Math.PI / 2));
    round(s, 0, 0, 0.174, [[0.261, 0, slate], [0.213, 0.361, stone], [0.484, 0.619, stone],
      [0.483, 0.71, chalk], [0.414, 0.717, stone], [0.299, 0.581, slate], [0, 0.559, dark]], 12);
  } else if (style === 'bronzeFinial') {
    round(s, 0, 0, 0, [[0.431, 0, slate], [0.378, 0.182, stone], [0.244, 0.229, olive], [0.127, 1.317, sage],
      [0.174, 1.392, olive], [0.078, 1.573, sand]], 9);
    oval(0, 1.623, 0.043, 0.163, 0.209, 0.162, sand, olive);
    const { limb } = sculpt(s, round);
    for (const d of signs) {
      limb([0.146 * d, 1.343, 0], [0.232 * d, 1.097, 0.091], 0.103, 0.08, sage, olive);
      limb([0.232 * d, 1.097, 0.091], [0.027 * d, 1.302, 0.214], 0.081, 0.047, sand, olive);
      limb([0.16 * d, 0.266, 0.134], [0.094 * d, 1.011, 0.114], 0.049, 0.023, sage, olive);
    }
  } else if (style === 'brokenFlute') {
    round(s, 0, 0, 0, [[0.46, 0, slate], [0.46, 0.18, stone], [0.358, 0.307, chalk], [0.324, 1.402, stone],
      [0, 1.533, chalk]], 12);
    for (let i = 0; i < 9; i++) s.beam([0.313 * Math.cos(i * 0.698), 0.749, 0.313 * Math.sin(i * 0.698)],
      [0.03, 0.449 + 0.128 * Math.sin(i * 2), 0.03], slate);
  } else {
    const h = style === 'stoneMarker' ? 1.95 : 1.53;
    s.beam([0, h / 2, 0], [0.502, h / 2, 0.234], stone);
    for (const y of [0.117, h - 0.102]) s.beam([0, y, 0], [0.579, 0.103, 0.303], slate);
    for (let i = 0; i < 6; i++) s.beam([0, 0.534 + i * 0.118, 0.236], [0.271 - i % 3 * 0.054, 0.018, 0.012], dark);
  }
}

function carton(s, x, y, z, w, h, d, tint = kraft) {
  s.beam([x, y + h, z], [w, h, d], tint);
  s.beam([x, y + 2 * h, z], [w * 0.169, 0.011, d], tape);
  s.beam([x, y + h * 1.68, z + d], [w * 0.169, h * 0.321, 0.011], tape);
  s.beam([x - 0.411 * w, y + h * 0.7, z + d], [w * 0.309, h * 0.277, 0.012], paper);
  s.beam([x - 0.411 * w, y + h * 0.7, z + d + 0.014], [w * 0.193, 0.014, 0.005], writing);
}

function supplies(s, round, k, style, deep) {
  if (style === 'sealedBoxes') {
    carton(s, -0.276, 0, 0.016, 0.352, 0.283, 0.398);
    carton(s, 0.361, 0, -0.067, 0.275, 0.337, 0.295, sand);
    carton(s, -0.28, 0.571, 0, 0.298, 0.221, 0.317, sand);
  } else if (style === 'plantCrate') {
    if (k === 199) {
      for (const d of signs) carton(s, 0, 0, d * (deep - 0.467), 0.549, 0.383, 0.447);
      foliage(s, round, 0, 0.76, deep - 0.467, 0.603);
    } else {
      s.beam([0, 0.215, 0], [0.493, 0.215, 0.447], kraft);
      for (const d of signs) s.beam([0.562 * d, 0.479, 0], [0.12, 0.017, 0.451], sand, spin(d * 0.459));
      s.beam([0, 0.433, 0], [0.437, 0.012, 0.376], soil);
      foliage(s, round, 0, 0.421, 0, 0.72);
    }
  } else if (style === 'wardTrolley') {
    for (const h of [0.186, 0.763]) s.beam([0, h, 0], [0.452, 0.042, 0.349], zinc);
    for (const d of signs) for (const e of signs) {
      s.beam([d * 0.414, 0.605, e * 0.311], [0.031, 0.505, 0.031], iron);
      round(s, d * 0.414, 0.098, e * 0.311, [[0.092, -0.037, dark], [0.092, 0.037, charcoal],
        [0, 0.043, zinc]], 8, tilt(Math.PI / 2));
    }
    carton(s, 0, 0.231, 0, 0.334, 0.194, 0.296);
    s.beam([0, 1.099, -0.306], [0.435, 0.028, 0.028], steel);
  } else {
    // The extended uprights meet the floor on a loose shelf. Wall
    // racks instead have a shallow bracket on their back.
    const d = k ? 0.283 : 0.439, rows = k ? 2 : 3, half = k ? 0.822 : 1.409;
    for (const x of [-1.371, 0, 1.371]) {
      for (const side of signs) s.beam([x, half, d * side], [0.041, half, 0.044], olive);
      if (k) s.beam([x, half, -d], [0.083, half, 0.083], iron);
    }
    for (let j = 0; j <= rows; j++) {
      const y = 0.082 + j * (k ? 0.755 : 0.88);
      s.beam([0, y, 0], [1.421, 0.05, d + 0.055], iron);
      if (j === rows) break;
      for (const side of signs) {
        const x = 0.676 * side;
        carton(s, x - 0.307, y + 0.057, 0, 0.283, 0.306, d * 0.83, j === 2 && k !== 1 ? paper : kraft);
        carton(s, x + 0.292, y + 0.057, 0, 0.291, 0.261 + (k ? 0.039 : 0.074) * (j % 2), d * 0.84, j === 1 ? sand : chalk);
      }
    }
  }
}

function sideRack(s, round, count, style) {
  for (let i = 0; i < count; i++) {
    const z = 1.5 * (i - (count - 1) / 2);
    const store = style === 'sideStores';
    s.beam([0, 1.296, z], [0.069, 1.296, 0.749], store ? olive : zinc);
    for (const d of signs) s.beam([0.052, 1.302, z + d * 0.702], [0.08, 1.302, 0.04], iron);
    if (store) for (let j = 0; j < 3; j++) {
      const y = 0.186 + j * 0.816;
      s.beam([0.165, y, z], [0.219, 0.051, 0.726], iron);
      for (const d of signs) {
        s.beam([0.227, y + 0.334, z + d * 0.318], [0.137, 0.275, 0.291], j === 1 ? kraft : sage);
        s.beam([0.367, y + 0.386, z + d * 0.318], [0.018, 0.07, 0.149], paper);
      }
    } else for (const y of [0.122, 2.543])
      s.beam([0.123, y, z], [0.104, 0.051, 0.73], steel);
  }
}

function wardLocker(s, round, k) {
  const paint = k === 148 ? sage : zinc;
  s.beam([0, 1.137, 0], [0.714, 1.137, 0.411], iron);
  for (const d of signs) {
    const x = d * 0.342;
    s.beam([x, 1.16, 0.429], [0.33, 1.073, 0.027], paint);
    for (const h of [0.257, 0.321, 1.94, 2.01, 2.08])
      s.beam([x, h, 0.464], [0.21, 0.017, 0.015], charcoal);
    s.beam([x + 0.221, 1.132, 0.481], [0.028, 0.106, 0.037], dark);
  }
  s.beam([0, 2.28, 0], [0.722, 0.034, 0.472], steel);
}

function recordsDesk(s, round, k) {
  const light = k === 236, wood = light ? sand : chestnut;
  for (const d of signs) {
    s.beam([d * 1.232, 0.464, 0], [0.114, 0.464, 1.841], wood);
    s.beam([d * 1.136, 0.4, -1.567], [0.244, 0.4, 0.421], oak);
    for (let j = 0; j < 3; j++) {
      s.beam([d * 1.136, 0.177 + j * 0.249, -1.132], [0.221, 0.113, 0.033], wood);
      s.beam([d * 1.136, 0.188 + j * 0.249, -1.091], [0.085, 0.019, 0.032], dark);
    }
  }
  s.beam([0, 0.935, 0], [1.405, 0.071, 2.118], wood);
  for (let j = 0; j < 6; j++) {
    const x = Math.sin(j * 2.3) * 0.907, z = (j - 2.5) * 0.624;
    const a = j * 1.534, rot = turn(a);
    s.beam([x, 1.025, z], [0.273, 0.016, 0.367], j === 4 ? rust : paper, rot);
    for (let i = -1; i <= 1; i++)
      s.beam([x + i * 0.079 * Math.sin(a), 1.044, z + i * 0.079 * Math.cos(a)], [0.177, 0.005, 0.009], writing, rot);
  }
}

function noticeBoard(s) {
  for (const d of signs) {
    s.beam([d * 0.554, 1.026, 0], [0.038, 1.026, 0.041], iron);
    s.beam([d * 0.554, 0.063, 0], [0.069, 0.063, 0.416], iron);
  }
  s.beam([0, 1.493, 0], [0.697, 0.63, 0.058], zinc);
  s.beam([0, 1.493, 0.059], [0.635, 0.57, 0.017], cream);
  for (let i = 0; i < 5; i++) s.beam([-0.083, 1.833 - i * 0.163, 0.081], [0.415 - 0.061 * (i % 3), 0.012, 0.01], i ? writing : red);
}

export const clinicModels = { wireCrest: wire, wireBay: wire, screenReturn, refuseSkip,
  courtPlanter, hangingFern, waitingBench, stoneMarker: masonry, boundaryStone: masonry,
  bronzeFinial: masonry, wallSpout: masonry, brokenFlute: masonry,
  sealedBoxes: supplies, plantCrate: supplies, wardTrolley: supplies, supplyRack: supplies,
  sideStores: sideRack, sideDivider: sideRack, wardLocker, recordsDesk, noticeBoard };

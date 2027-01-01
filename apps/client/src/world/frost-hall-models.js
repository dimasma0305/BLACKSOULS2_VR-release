import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const [deep, blue, facet, sky, frost, white, steel, cloth, dark, brass] =
  [0x1e407e, 0x356ccd, 0x558fde, 0x83c9ff, 0xc2e9ff, 0xebfaff, 0x7188af, 0x203664, 0x151c36, 0xeab969]
    .map(value => new THREE.Color(value));
const sides = [-1, 1];
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

// A dark inset between pale bands makes the separate facets visible
// under both the bright snow sky and the unlit dungeon light.
function pier(s, round, x, z, h, r, square = false) {
  const ring = square ? 4 : 10, scale = square ? Math.SQRT2 * r : r;
  round(s, x, 0, z, [[0, 0, deep], [scale, 0, blue], [scale, 0.097 * h, facet],
    [0.94 * scale, 0.106 * h, frost], [0.94 * scale, 0.124 * h, sky],
    [0.71 * scale, 0.169 * h, blue], [0.718 * scale, 0.794 * h, facet],
    [0.973 * scale, 0.851 * h, sky], [scale, 0.867 * h, white], [scale, 0.889 * h, blue],
    [0.885 * scale, 0.894 * h, deep], [scale, 0.923 * h, facet],
    [scale, 0.982 * h, sky], [0.953 * scale, h, frost], [0, h, sky]], ring, square ? turn(Math.PI / 4) : undefined);
  for (const d of sides) for (const a of sides) {
    const t = r * (square ? 0.688 : 0.504);
    s.beam([x + a * t, h * 0.486, z + d * t], [0.04 * r, h * 0.335, 0.04 * r], sky);
  }
}

function gem(s, round, x, y, z, r, h, bright = sky) {
  round(s, x, y, z, [[0, -h, deep], [r, -h * 0.195, blue], [r * 0.84, h * 0.345, bright],
    [0, h, white]], 6, turn(0.38));
}

function rib(s, round, x, z, half, start, end, r) {
  const { limb } = sculpt(s, round);
  for (const d of sides) {
    const point = u => [x + d * half * (1 - u * u), start + u * (end - start), z];
    for (let j = 0; j < 5; j++)
      limb(point(j / 5), point((j + 1) / 5), r, r, j % 2 ? sky : facet, blue, 7);
  }
}

function gateway(s, round, k) {
  const small = k === 40, facade = k === 168, h = small ? 3.25 : 3.9;
  const z = k === 130 ? 0.15 : 0, x = small ? 1.48 : 1.54;
  for (const d of sides) {
    pier(s, round, x * d, z, h, small ? 0.462 : 0.581);
    gem(s, round, x * d, h + 0.191, z, 0.38, 0.797);
    if (!small) {
      const back = k === 130 ? -0.52 : 0;
      pier(s, round, d * 2.951, back, 5.38, 0.706, true);
      for (const sign of sides) {
        const face = back + sign * 0.514;
        gem(s, round, d * 2.951, 2.38, face, 0.172, 0.563);
        for (let j = 0; j < 3; j++) s.beam([d * 2.951, 0.852 + 1.8 * j, face],
          [0.547, 0.041, 0.081], frost);
      }
      s.beam([d * 2.28, 3.649, z], [0.93, 0.196, 0.415], facet);
    }
  }
  const peak = small ? 4.73 : 5.46;
  for (const sign of sides) {
    rib(s, round, 0, z + sign * 0.208, x, h - 0.29, peak, 0.184);
    rib(s, round, 0, z + sign * 0.254, x - 0.313, h - 0.36, peak - 0.496, 0.094);
  }
  for (let j = -3; j <= 3; j++) {
    const u = j * 0.284, top = peak - (peak - h) * Math.abs(j) * 0.195;
    gem(s, round, u, top - 0.439, z, 0.104, 0.586 + (j === 0 ? 0.279 : 0));
  }
  gem(s, round, 0, peak, z, 0.263, small ? 0.4 : 0.536);
  if (!small) {
    s.beam([0, 5.313, z], [3.219, 0.189, 0.382], facet);
    s.beam([0, 5.53, z], [3.397, 0.057, 0.431], frost);
    if (facade) for (const d of sides) gem(s, round, d * 2.936, 5.48, 0, 0.278, 0.54);
  }
}

function iceCanopy(s, round) {
  // The outer pair sits one row behind the inner pair. Rib the two
  // vaults together so the side seen from the main path is also closed.
  const { limb } = sculpt(s, round);
  for (const d of sides) {
    pier(s, round, 3 * d, -0.75, 4.52, 0.457);
    pier(s, round, 1.5 * d, 0.75, 3.63, 0.398);
    limb([3 * d, 4.35, -0.75], [1.5 * d, 3.53, 0.75], 0.169, 0.173, sky, blue);
    limb([0, 7.18, -0.75], [1.5 * d, 3.59, 0.75], 0.121, 0.162, facet, blue);
    gem(s, round, d * 1.474, 5.37, -0.75, 0.192, 0.576);
  }
  for (const [x, z, h, high] of [[3, -0.75, 4.418, 7.213], [1.5, 0.75, 3.47, 5.338]]) {
    rib(s, round, 0, z, x, h, high, 0.212);
    rib(s, round, 0, z, x - 0.284, h - 0.172, high - 0.543, 0.092);
    gem(s, round, 0, high - 0.333, z, 0.29, 0.627);
  }
  limb([0, 7.21, -0.75], [0, 5.32, 0.75], 0.176, 0.136, frost, facet);
}

function sculpture(s, round, k) {
  const { limb, oval } = sculpt(s, round);
  const wing = k !== 47, scale = wing ? 1 : 0.565, d = k === 61 ? -1 : 1;
  const i = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, deep], [0.709, 0, blue], [0.747, 0.203, sky], [0.619, 0.373, facet],
    [0.676, 0.449, white], [0, 0.46, sky]], 12);
  s.lathe([[0.625, 0.454, blue], [0.717, 0.647, frost], [0.743, 0.869, facet],
    [0.476, 1.646, blue], [0.389, 2.232, sky], [0.58, 2.806, facet],
    [0.541, 3.178, sky], [0.224, 3.401, frost], [0, 3.599, blue]],
  { sides: 24, lobes: a => 1 + 0.137 * Math.cos(9 * a) });
  oval(0, 3.745, 0, 0.399, 0.533, 0.392, sky, blue);
  oval(0, 3.694, 0.297, 0.268, 0.304, 0.203, frost, facet);
  for (const sign of sides) {
    for (let j = 0; j < 3; j++)
      limb([0.318 * sign, 3.883, j * 0.146 - 0.163], [0.496 * sign, 2.854 - 0.119 * j, j * 0.171 - 0.243],
        0.108, 0.067, sky, facet, 6);
    if (wing && d === sign) {
      limb([sign * 0.421, 3.123, 0], [sign * 0.896, 3.98, 0.145], 0.226, 0.149, sky, blue);
      limb([sign * 0.896, 3.98, 0.145], [0.626 * sign, 4.727, 0.107], 0.158, 0.124, frost, facet);
      gem(s, round, sign * 0.617, 4.871, 0.107, 0.316, 0.439);
    } else {
      limb([sign * 0.398, 3.091, 0], [sign * 0.59, 2.49, 0.233], 0.208, 0.178, sky, blue);
      limb([sign * 0.59, 2.49, 0.233], [0.065 * sign, 2.935, 0.568], 0.176, 0.107, frost, facet);
    }
  }
  if (wing) {
    limb([0, 2.774, -0.25], [-1.295 * d, 3.847, -0.479], 0.31, 0.265, sky, facet);
    for (let j = 0; j < 8; j++) {
      const u = j / 7;
      limb([-0.484 * d, 2.77 + 0.49 * u, -0.321], [-(1.42 + 0.71 * u) * d, 2.39 + 2.217 * u, -0.388 - 0.254 * u],
        0.203, 0.062, j % 2 ? sky : frost, facet, 6);
    }
  } else for (let j = i; j < s.pos.length; j++) s.pos[j] *= scale;
}

function balusters(s, round, y, z) {
  s.beam([0, y + 0.093, z], [0.75, 0.093, 0.148], blue);
  s.beam([0, y + 0.941, z], [0.75, 0.087, 0.139], facet);
  s.beam([0, y + 1.047, z], [0.75, 0.026, 0.157], frost);
  for (let j = -2; j <= 2; j++) round(s, j * 0.297, y, z, [[0.091, 0.16, blue], [0.101, 0.281, sky],
    [0.048, 0.381, facet], [0.051, 0.714, sky], [0.097, 0.802, frost], [0.097, 0.875, facet]], 7);
}

function parapet(s, round, k, style) {
  const front = style === 'iceParapet', end = k === 208 || k === 210;
  const h = front || k === 25 || k === 27 ? 1.35 : 0.556;
  const depth = h > 1 ? 2.25 : 1.5;
  s.beam([0, h / 2, 0], [0.75, h / 2, depth], blue);
  s.beam([0, h - 0.133, 0], [0.751, 0.115, depth + 0.012], facet);
  s.beam([0, h - 0.036, 0], [0.754, 0.036, depth + 0.02], sky);
  for (let i = -2; i <= 2; i++) {
    const r = h * (0.33 + 0.103 * Math.cos(i * 4));
    gem(s, round, i * 0.289, h - r, depth, 0.127, r);
  }
  balusters(s, round, h, depth - 0.213);
  if (end) {
    const x = k === 208 ? -0.61 : 0.61;
    s.beam([x, h + 0.085, 0], [0.124, 0.085, depth - 0.162], blue);
    s.beam([x, h + 0.964, 0], [0.124, 0.086, depth - 0.162], frost);
    for (let i = -6; i <= 6; i++)
      s.beam([x, h + 0.494, i * 0.304], [0.051, 0.427, 0.053], sky);
  }
}

function iceBay(s, round, k) {
  if (k === 190) {
    balusters(s, round, 0, 0);
    for (const d of sides) {
      s.beam([d * 0.683, 2.68, 0], [0.066, 2.68, 0.107], sky);
      gem(s, round, d * 0.478, 4.384, 0, 0.09, 0.411);
    }
    rib(s, round, 0, 0, 0.66, 4.143, 5.25, 0.106);
    s.beam([0, 5.459, 0], [0.75, 0.277, 0.169], facet);
    s.beam([0, 5.208, 0], [0.75, 0.064, 0.182], frost);
  } else {
    for (const d of sides) pier(s, round, 0, d * 1.5, 5.74, 0.683, true);
    s.beam([0, 2.857, 0], [0.492, 2.857, 1.491], blue);
    for (let j = 0; j < 4; j++) gem(s, round, 0, 0.772 + j * 1.36, 2.012, 0.219, 0.487);
  }
}

export const hallModels = {
  iceCanopy, iceDoor: gateway, icePortico: gateway, icePortal: gateway,
  wingedIce: sculpture, prayingIce: sculpture, iceParapet: parapet, iceReturn: parapet,
  iceMullion: iceBay, iceWindow: iceBay,
  iceBalusters(s, round) { balusters(s, round, 0, 0); },
  iceEnd(s, round) { pier(s, round, 0, 0, 1.28, 0.524, true); },
  flutedIce(s, round) { pier(s, round, 0, 0, 4.42, 0.567); },
  cutIcePier(s, round) {
    pier(s, round, 0, 0, 5.24, 1.195, true);
    for (const d of sides) for (let j = 0; j < 3; j++) {
      const y = 1.254 + 1.432 * j;
      s.beam([0, y - 0.36, d * 0.865], [0.876, 0.057, 0.072], frost);
      gem(s, round, 0, y + 0.207, d * 0.868, 0.21, 0.399);
    }
  },
  iceMirror(s, round) {
    pier(s, round, 0, 0, 3.92, 0.633, true);
    for (const d of sides) {
      s.beam([0, 1.953, d * 0.463], [0.39, 1.059, 0.021], sky);
      gem(s, round, 0, 1.953, d * 0.484, 0.203, 0.651);
    }
  },
  iceLancet(s, round) {
    pier(s, round, 0, 0, 3.343, 0.384);
    gem(s, round, 0, 3.721, 0, 0.487, 1.219);
    for (const d of sides) gem(s, round, d * 0.284, 3.356, 0, 0.164, 0.77);
  },
  blueStandard(s, round) {
    pier(s, round, 0, 0, 1.035, 0.411, true);
    round(s, 0, 0, 0, [[0.058, 0.957, steel], [0.049, 3.213, sky], [0, 3.352, frost]], 8);
    s.beam([0, 3.087, 0], [0.598, 0.04, 0.047], sky);
    for (let j = -3; j <= 3; j++) {
      const z = 0.089 + 0.035 * Math.cos(j * 2.04), tip = 1.177 + Math.abs(j) * 0.123;
      s.beam([j * 0.141, (3.107 + tip) / 2, z], [0.072, (3.107 - tip) / 2, 0.036], Math.abs(j) === 3 ? steel : cloth);
    }
    gem(s, round, 0, 2.219, 0.166, 0.144, 0.396);
  },
  toyPenguin(s, round) {
    const { oval } = sculpt(s, round);
    oval(0, 0.246, 0, 0.188, 0.222, 0.163, facet, blue);
    oval(0, 0.218, 0.094, 0.142, 0.173, 0.088, white, sky);
    oval(0, 0.473, 0, 0.161, 0.142, 0.15, sky, blue);
    for (const d of sides) {
      oval(d * 0.09, 0.036, 0.073, 0.078, 0.036, 0.097, brass, steel);
      oval(d * 0.069, 0.498, 0.131, 0.026, 0.027, 0.022, dark, dark);
      s.beam([0.184 * d, 0.275, 0], [0.038, 0.116, 0.074], blue, tilt(0.35 * d));
    }
    oval(0, 0.444, 0.155, 0.054, 0.032, 0.068, brass, steel);
  },
};

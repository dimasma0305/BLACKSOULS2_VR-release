import { Color, Matrix4 } from 'three';
import { twig } from './grove-models.js';

const [pearl, silver, azure, brass, ink, steel, iron, oak, sand, white, flame, glow, red] =
  [0xd5d8ec, 0x95a4c4, 0x42658f, 0xc1975c, 0x241e28, 0x596071, 0x383643, 0x764525,
    0xaf865b, 0xe1d0b8, 0xd65b14, 0xffd569, 0x762b23].map(c => new Color(c));
const tilt = a => new Matrix4().makeRotationZ(a);
const spin = a => new Matrix4().makeRotationY(a);

function gallery(s, round, end) {
  for (const d of [-1, 1]) {
    const x = 3.56 * d;
    round(s, x, 0, 0, [[0.19, 0, azure], [0.19, 0.38, pearl], [0.116, 0.45, silver],
      [0.103, 2.26, pearl], [0.19, 2.32, azure], [0.18, 2.56, silver]], 8);
    const a = -d * 0.387;
    s.beam([x * 0.5, 3.17, 0], [1.925, 0.112, 0.19], silver, tilt(a));
    for (const z of [-0.183, 0.183])
      s.beam([x * 0.5, 3.192, z], [1.928, 0.051, 0.022], pearl, tilt(a));
    s.beam([x, 2.414, 0], [0.073, 0.057, 1.5], azure);
  }
  s.beam([0, 3.905, end ? -0.75 : 0], [0.156, 0.164, end ? 0.75 : 1.5], silver);
  round(s, 0, 3.606, 0, [[0, 0, pearl], [0.233, 0.182, azure], [0.23, 0.371, pearl]], 8);
}

function counter(s, round, k) {
  const trim = k === 208 ? azure : red;
  s.beam([0, 0.452, 0], [2.83, 0.452, 0.58], oak);
  for (let j = -5; j <= 5; j++) s.beam([j * 0.51, 0.47, 0.596], [0.233, 0.402, 0.045], j % 2 ? oak : sand);
  s.beam([0, 0.972, 0], [2.908, 0.101, 0.719], steel);
  for (const d of [-1, 1]) {
    s.beam([d * 2.641, 1.508, 0], [0.158, 1.508, 0.566], iron);
    for (const y of [1.247, 2.6]) s.beam([d * 2.641, y, 0], [0.202, 0.08, 0.597], brass);
  }
  s.beam([0, 3.17, 0], [2.941, 0.48, 0.7], iron);
  for (let j = -4; j <= 4; j++) s.beam([j * 0.639, 3.185, 0], [0.307, 0.421, 0.734], trim);
  s.beam([0, 2.647, 0.694], [1.421, 0.207, 0.091], sand);
  for (let j = -5; j <= 5; j++) s.beam([j * 0.203, 2.67, 0.798], [0.056, 0.109, 0.02], oak, tilt(j * 1.67));
  round(s, -1.941, 1.079, 0.157, [[0.253, 0, ink], [0.201, 0.09, brass], [0.166, 0.363, white], [0, 0.461, brass]], 8);
}

function box(s, x, z, w, h, depth) {
  s.beam([x, h / 2, z], [w, h / 2, depth], oak);
  for (let j = -2; j <= 2; j++) s.beam([x + w * j * 0.4, h, z], [w * 0.191, 0.034, depth], sand);
  for (const d of [-1, 1]) {
    s.beam([x + d * w * 0.74, h / 2, z], [0.066, h / 2 + 0.029, depth + 0.054], iron);
    for (let j = 1; j < 4; j++) s.beam([x, h * j / 4, z + d * depth], [w, 0.021, 0.023], sand);
  }
}

function sack(s, round, x, z, h) {
  round(s, x, h, z, [[0.387, 0, sand], [0.583, 0.241, white], [0.466, 0.557, white],
    [0.196, 0.678, sand], [0.11, 0.704, oak], [0.19, 0.803, white]], 9);
}

export const depthsModels = {
  depthsRib: gallery, depthsCounter: counter,
  depthsCargo(s) {
    for (const x of [-0.69, 0.69]) box(s, x, 0, 0.637, 1.25, 0.588);
  },
  depthsFreight(s, round) {
    box(s, 0, 0, 1.299, 0.786, 1.255);
    for (const x of [-0.593, 0.601]) for (const z of [-0.573, 0.593]) sack(s, round, x, z, 0.8);
  },
  depthsSack(s, round) { sack(s, round, 0, 0, 0); },
  depthsAmmo(s, round) {
    box(s, 0, 0, 0.608, 0.5, 0.593);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      round(s, i * 0.332, 0.533, j * 0.332, [[0.145, 0, brass],
        [0.118, 0.208, red], [0.076, 0.304, brass], [0, 0.388, ink]], 8);
    }
  },
  depthsIron(s) {
    box(s, 0, 0, 1.248, 0.731, 1.269);
    for (let i = 0; i < 13; i++) {
      const a = i * 7.43;
      s.beam([Math.cos(a) * 0.449, 0.824 + i * 0.03, Math.sin(a) * 0.45],
        [0.82, 0.049, 0.081], i % 2 ? steel : iron, spin(a));
    }
  },
  depthsPyre(s, round) {
    for (let j = 0; j < 7; j++) {
      const x = Math.sin(j * 2.27), z = Math.cos(j * 2.27);
      twig(s, round, [x, 0.126, z], [-x * 0.843, 0.142 + j * 0.046, -z * 0.843], 0.113, 0.102, oak);
      round(s, 0.412 * x, 0.196, 0.412 * z, [[0.186, 0, red], [0.24, 0.17, flame],
        [0.092, 0.519, glow], [0, 0.865 - j * 0.037, flame]], 6);
    }
  },
};

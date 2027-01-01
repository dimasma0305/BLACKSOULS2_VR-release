import * as THREE from 'three';
import { twig } from './grove-models.js';

const [ivy, leaf, lime, moss, water, mint, cream, wine, rose, peach, bronze, umber, shadow, lead, pearl, stone] =
  [0x154023, 0x2c6527, 0x789432, 0x657a23, 0x193b3c, 0x72ca86, 0xf2d7cc, 0x890833, 0xc7255b,
    0xeb7a9f, 0xa36f42, 0x64442c, 0x262c35, 0x50525a, 0xd0d5d8, 0x909ca4].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const tau = Math.PI * 2;

function rosebud(s, x, y, z, color, r) {
  s.beam([x, y, z], [r, r * 0.52, r * 0.74], color, tilt(0.74));
  s.beam([x, y, z], [r * 0.57, r, r * 0.81], color, tilt(0.74));
  s.beam([x, y + 0.019, z], [r * 0.49, r * 0.47, r], color === wine ? rose : cream);
}

function gate(s, round, k) {
  const lined = k === 184 || k === 208 || k === 232;
  const [dark, bright] = k === 184 ? [umber, bronze] : k === 208 ? [shadow, lead] :
    k === 232 ? [stone, pearl] : [ivy, leaf];
  const c = k === 12 || k === 212 ? peach : k === 84 || k === 236 ? rose :
    k === 36 ? cream : k === 56 ? wine : null;
  function decorate(x, y, angle, j) {
    const turn = tilt(-angle);
    if (lined) {
      s.beam([x, y, 0], [0.313, 0.424, 0.545], j % 3 ? dark : bright, turn);
      s.beam([x, y, 0], [0.277, 0.338, 0.567], bright, turn);
    } else {
      s.beam([x, y, 0], [0.333, 0.354, 0.339], j % 3 ? ivy : leaf, turn);
      for (const sign of [-1, 1]) {
        const dx = Math.sin(j * 1.62) * 0.131;
        s.beam([x + dx, y - 0.044, sign * 0.31], [0.249, 0.188, 0.091], j % 3 ? leaf : moss, tilt(j * 2.15));
        rosebud(s, x - dx, y - 0.036, sign * 0.407, c || wine, c ? 0.139 : 0.097);
      }
    }
  }
  for (const sign of [-1, 1]) {
    const x = 2.25 * sign;
    s.beam([x, 0.935, 0], [0.374, 0.935, 0.396], dark);
    s.beam([x, 0.126, 0], [0.474, 0.126, 0.512], bright);
    for (let j = 0; j < 3; j++) decorate(x, 0.426 + j * 0.571, sign * Math.PI / 2, j);
    if (!lined && !c) s.beam([x * 0.826, 0.952, 0], [0.031, 0.952, 0.251], mint);
  }
  for (let i = -6; i <= 6; i++) {
    const a = i * Math.PI / 13, x = Math.sin(a), y = Math.cos(a);
    decorate(x * 2.25, 1.84 + y * 2.25, a, i + 6);
    if (!lined && !c) s.beam([x * 1.879, 1.84 + y * 1.879, 0], [0.232, 0.055, 0.245], mint, tilt(-a));
  }
}

function lotus(s, round, x, y, z) {
  for (let j = 0; j < 8; j++) {
    const a = j * tau / 8;
    const turn = new THREE.Matrix4().makeRotationY(-a).multiply(tilt(0.58));
    s.beam([x + 0.163 * Math.cos(a), y + 0.142, z + 0.163 * Math.sin(a)],
      [0.193, 0.041, 0.079], j % 2 ? peach : rose, turn);
  }
  round(s, x, y, z, [[0, 0, wine], [0.126, 0, wine], [0.169, 0.189, rose], [0.098, 0.301, cream], [0, 0.319, peach]], 8);
}

export const heartwayModels = {
  heartwayRose: gate, heartwayVault: gate,
  heartwayLog(s, round, k) {
    const sign = k === 56 ? 1 : -1;
    const path = i => [i * 0.734, 0.365 + Math.cos(i * 0.392) * 0.108, sign * i * 0.407];
    for (let i = -4; i < 4; i++) {
      const a = path(i), b = path(i + 1);
      twig(s, round, a, b, 0.371, 0.364, water);
      twig(s, round, [a[0], a[1] + 0.139, a[2]], [b[0], b[1] + 0.139, b[2]], 0.251, 0.237, i % 2 ? moss : ivy);
    }
    lotus(s, round, 0, 0.717, 0);
  },
  heartwayPads(s, round, k, wide, deep) {
    const w = Math.round(wide / 0.75), h = Math.round(deep / 0.75);
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
      const x = (i - (w - 1) / 2) * 1.162, z = (j - (h - 1) / 2) * 1.163;
      const c = (i + j) % 2 ? moss : lime;
      round(s, x, 0, z, [[0, 0, ivy], [0.481, 0, ivy], [0.589, 0.061, c], [0, 0.085, c]], 10);
      s.beam([x, 0.08, z + 0.234], [0.026, 0.009, 0.231], ivy);
      if (k !== 47 && k !== 78 && i === Math.floor(w / 2) && j === Math.floor(h / 2))
        lotus(s, round, x, 0.078, z);
    }
  },
};

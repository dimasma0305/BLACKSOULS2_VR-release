import * as THREE from 'three';
import { twig } from './grove-models.js';

const [shadow, oak, moss, leaf, tip, blue, ice, berry, dark, slate, pale, snow] = [
  0x2a2726, 0x63523a, 0x164529, 0x24703c, 0x458749, 0x128fa8, 0x96f6ed, 0xb84214,
  0x22202d, 0x38374c, 0x57566d, 0xcdd7ed,
].map(n => new THREE.Color(n));

function canopy(s, round, k, wide) {
  const fruit = k === 136 || k === 145, edge = wide - 0.21;
  const limb = (a, b, r, t, c) => twig(s, round, a, b, r, t, c);
  for (const sign of [-1, 1]) {
    const a = [sign * edge, 0.09, 0], b = [sign * (edge + 0.05), 1.68, -0.09];
    const c = [sign * (edge - 0.13), 2.78, 0], d = [0, 3.03, 0];
    limb(a, b, 0.173, 0.124, shadow);
    limb(b, c, 0.136, 0.09, oak);
    limb(c, d, fruit ? 0.066 : 0.143, 0.083, fruit ? moss : oak);
    for (const j of [-1, 1])
      limb([a[0], 0.41, 0], [a[0] - sign * 0.09, 0.037, j * 0.44], 0.108, 0.052, oak);
    round(s, ...a, [[0, -0.09, shadow], [0.193, -0.09, shadow], [0.14, 0.17, oak]], 7);
  }
  const n = Math.round(wide / 0.226);
  for (let i = 0; i <= n; i++) {
    const t = 2 * i / n - 1, x = (edge - 0.13) * t, y = 3.03 - Math.abs(t) * 0.25;
    const sign = (i + k) % 2 ? 1 : -1;
    const peak = 3.49 - 0.087 * (i % 3);
    limb([x, y, 0], [x + sign * 0.099, peak - 0.12, sign * 0.24], 0.047, 0.026, moss);
    round(s, x + sign * 0.099, peak, sign * 0.24,
      [[0, -0.408, moss], [0.228, -0.251, leaf], [0.175, -0.134, i % 3 ? leaf : tip], [0, 0, tip]], 5);
    if (fruit && i % 2 === 0) {
      const bottom = y - 0.54 + i % 3 * 0.085;
      limb([x, y, 0], [x, bottom + 0.14, 0], 0.026, 0.013, leaf);
      round(s, x, bottom, 0, [[0, 0, ice], [0.107, 0.073, ice], [0.108, 0.139, blue], [0, 0.209, blue]], 7);
    }
  }
}

function rock(s, round, k, wide) {
  const loose = k === 38 || k === 46 || k === 168;
  const count = loose ? k === 38 ? 2 : 4 : k === 170 || k >= 176 ? 6 : 3;
  const high = loose ? 0.19 : k === 6 ? 1.91 : k === 170 ? 1.08 : wide > 1 ? 0.95 : 0.68;
  const radius = loose ? 0.158 : Math.min(0.71, wide * 0.68);
  const cap = k === 6 || k === 22 || k === 31;
  for (let i = 0; i < count; i++) {
    const angle = (i - 1) * 2.4, size = i ? 0.54 + i % 3 * 0.143 : 1;
    const r = radius * size, h = i ? high * size * 0.83 : high;
    const z = i ? Math.sin(angle) * (0.67 - r) : 0;
    const x = i ? Math.cos(angle) * (wide - r - 0.053) : -wide * 0.123;
    round(s, x, 0, z, [[0, 0, dark], [r * 0.86, 0, dark], [r, h * 0.39, slate],
      [r * 0.77, h * 0.78, pale], [r * 0.45, h * 0.93, cap ? snow : slate], [0, h, cap ? snow : pale]],
    5 + i % 2, new THREE.Matrix4().makeRotationY(angle + k));
  }
}

export const thicketModels = {
  thicketCrown: canopy,
  thicketVine: canopy,
  thicketShale: rock,
  thicketRoot(s, round, k, wide) {
    const bend = [0.113, 0.422, -0.087];
    round(s, ...bend, [[0, -0.422, shadow], [0.315, -0.422, shadow], [0.28, 0.04, oak], [0, 0.248, moss]], 7);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * i / 3, x = Math.cos(a) * (wide - 0.095), z = Math.sin(a) * 0.62;
      const elbow = [x * 0.57, i % 2 ? 0.19 : 0.335, z * 0.42 + 0.085];
      twig(s, round, bend, elbow, 0.181, 0.119, oak);
      twig(s, round, elbow, [x, 0.054, z], 0.119, 0.045, k === 124 ? moss : oak);
    }
  },
  thicketSeed(s, round, k) {
    const c = k === 237 ? ice : k === 238 ? berry : moss;
    round(s, 0, 0, 0, [[0, 0, shadow], [0.129, 0, shadow], [0.18, 0.11, c], [0, 0.27, c]], 7);
    if (k === 239) {
      twig(s, round, [0, 0.121, 0], [0, 0.46, 0], 0.034, 0.02, moss);
      for (const sign of [-1, 1])
        twig(s, round, [0, 0.317, 0], [sign * 0.261, 0.524, 0], 0.081, 0.04, leaf);
    }
  },
};

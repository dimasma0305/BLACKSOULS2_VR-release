import * as THREE from 'three';

const [ivy, leaf, tip, moss, gold, ivory, linen, pewter, slate, stone, bronze, shadow, oak, honey, glass, rose, violet] =
  [0x294622, 0x498325, 0x99b237, 0x738535, 0xd6ad58, 0xf6f1e4, 0xd3cabc, 0xa6a99e,
    0x535951, 0xdad8c2, 0x8c896b, 0x303737, 0x673821, 0xb77942, 0x70909a, 0xd3434c, 0x8869d1].map(v => new THREE.Color(v));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const spin = a => new THREE.Matrix4().makeRotationY(a);
const axle = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const tau = Math.PI * 2;

function sprig(s, x, y, z, c, size) {
  s.beam([x, y, z], [size, size * 0.59, size * 0.94], c, tilt(0.61));
  s.beam([x, y, z], [size * 0.51, size, size * 0.96], c, tilt(0.61));
  s.beam([x, y + size * 0.24, z], [size * 0.4, size * 0.4, size * 1.08], gold);
}

function bush(s, round, k) {
  const top = k === 56 ? 1.36 : k >= 32 && k <= 34 ? 1.11 : 0.69;
  const box = k >= 32 && k <= 34;
  const c = [rose, violet, ivory, gold, rose, violet, ivy, violet][k % 8];
  if (box) {
    s.beam([0, 0.49, 0], [0.72, 0.49, 0.62], leaf);
    s.beam([0, 0.97, 0], [0.67, 0.119, 0.57], moss);
  } else {
    round(s, 0, 0, 0, [[0, 0, ivy], [0.32, 0, ivy], [0.57, 0.36 * top, leaf],
      [0.47, 0.74 * top, leaf], [0.26, 0.9 * top, moss], [0, top, tip]], 8);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + k, x = Math.cos(a), z = Math.sin(a), r = box ? 0.612 : 0.43;
    s.beam([r * x, top * 0.53, r * z], [0.13, top * 0.34, 0.143], i % 2 ? leaf : moss, tilt(-x * 0.52));
    if (![24, 25, 30, 32, 56].includes(k)) sprig(s, x * r, top * (0.71 + 0.11 * (i % 2)), z * r, c, 0.096);
  }
}

function spiral(s, round) {
  const rings = [[0, 0, ivy], [0.43, 0, ivy]];
  for (let i = 0; i < 4; i++) {
    const y = i * 0.68, r = 0.68 - i * 0.024;
    rings.push([r, y + 0.14, ivy], [r, y + 0.52, leaf], [r - 0.14, y + 0.68, tip]);
  }
  round(s, 0, 0, 0, [...rings, [0, 2.89, tip]], 12);
}

function arch(s, round) {
  for (const d of [-1, 1]) {
    round(s, d * 3, 0, 0, [[0, 0, ivy], [0.68, 0, ivy], [0.61, 3.67, leaf], [0.49, 4.08, tip], [0, 4.14, tip]], 10);
    for (let i = 0; i < 14; i++) {
      const a = i * 1.83;
      sprig(s, d * 3 + Math.cos(a) * 0.605, 0.32 + i * 0.26, Math.sin(a) * 0.6, ivory, 0.092);
    }
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8;
      s.beam([d * 2.67 * t, 3.88 - 0.6 * Math.sin(Math.PI * t), 0],
        [0.22, 0.135, 0.29], i % 2 ? ivory : linen, tilt(-0.6 * d * Math.cos(Math.PI * t)));
    }
    s.beam([d * 2.46, 2.51, 0], [0.13, 1.31, 0.24], linen);
  }
  s.beam([0, 3.96, 0], [3.15, 0.355, 0.46], leaf);
  for (let i = -7; i <= 7; i++) {
    s.beam([i * 0.428, 4.19, 0], [0.231, 0.17, 0.447], i % 2 ? moss : tip);
    for (const d of [-1, 1]) sprig(s, i * 0.428, 3.97, d * 0.454, ivory, 0.119);
  }
  round(s, 0, 2.64, 0, [[0, 0, gold], [0.12, 0.07, gold], [0.39, 0.15, bronze],
    [0.28, 0.32, gold], [0.23, 0.66, gold], [0.07, 0.73, bronze], [0.05, 1, gold]], 12);
}

function bench(s, round, pose) {
  for (const d of [-1, 1]) {
    for (const z of [-0.337, 0.337]) s.beam([0.89 * d, 0.26, z], [0.079, 0.26, 0.071], slate);
    s.beam([0.89 * d, 0.79, -0.34], [0.068, 0.44, 0.067], slate);
    round(s, d * 1.245, 0, 0, [[0, 0, oak], [0.167, 0, oak], [0.223, 0.47, honey],
      [0.251, 0.51, leaf], [0, 0.8, ivy]], 7);
    for (let j = -1; j <= 1; j++) sprig(s, d * 1.23, 0.71, j * 0.176, pose === 54 ? violet : rose, 0.132);
  }
  for (let i = 0; i < 4; i++) {
    s.beam([0, 0.51, i * 0.216 - 0.324], [1.05, 0.05, 0.102], honey);
    s.beam([0, 0.76 + i * 0.146, -0.295], [1.05, 0.066, 0.05], honey);
  }
}

function table(s, round) {
  round(s, 0, 0, 0, [[0, 0, oak], [0.51, 0, oak], [0.18, 0.23, oak],
    [0.18, 0.89, honey], [1.28, 1, linen], [1.3, 1.11, linen], [1.23, 1.16, ivory], [0, 1.16, ivory]], 24);
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24, h = 0.35 + 0.084 * Math.cos(a * 4);
    s.beam([Math.sin(a) * 1.279, 1.088 - h, Math.cos(a) * 1.279], [0.18, h, 0.042],
      i % 3 ? ivory : linen, spin(a));
  }
}

function coach(s, round) {
  s.beam([0, 0.68, 0], [1.343, 0.118, 0.742], slate);
  s.beam([0, 1.131, 0], [0.912, 0.4, 0.724], pewter);
  s.beam([0, 1.776, 0], [0.929, 0.323, 0.664], glass);
  s.beam([0, 2.134, 0], [1.063, 0.116, 0.858], ivory);
  s.beam([0, 2.33, 0], [0.916, 0.12, 0.748], pewter);
  for (const d of [-1, 1]) {
    s.beam([d * 0.924, 1.373, 0], [0.044, 0.083, 0.76], ivory);
    s.beam([0, 1.347, d * 0.752], [1, 0.073, 0.052], gold);
    s.beam([0, 1.77, d * 0.683], [0.049, 0.31, 0.05], ivory);
    s.beam([d * 0.89, 0.547, 0], [0.09, 0.09, 1.09], slate);
    for (const e of [-1, 1]) {
      const x = d * 0.89, z = e * 1.05;
      s.beam([x, 1.745, e * 0.683], [0.073, 0.377, 0.072], ivory);
      round(s, x, 0.55, z, [[0.447, -0.076, slate], [0.55, -0.076, pewter],
        [0.55, 0.076, slate], [0.447, 0.076, pewter], [0.447, -0.076, slate]], 16, axle);
      for (let i = 0; i < 6; i++) s.beam([x, 0.55, z], [0.474, 0.023, 0.032], pewter, tilt(i * tau / 12));
      round(s, x, 0.55, z, [[0, -0.141, bronze], [0.13, -0.127, gold],
        [0.13, 0.127, bronze], [0, 0.141, gold]], 8, axle);
    }
  }
}

function rail(s, round, pose) {
  s.beam([0, 0.133, 0], [0.75, 0.133, 0.315], pewter);
  s.beam([0, 1.121, 0], [0.75, 0.084, 0.331], stone);
  for (const d of [-1, 1]) {
    s.beam([d * 0.665, 0.74, 0], [0.085, 0.54, 0.225], pewter);
    round(s, d * 0.225, 0, 0, [[0.15, 0.25, stone], [0.103, 0.444, slate],
      [0.16, 0.68, stone], [0.076, 0.924, bronze], [0.14, 1.08, stone]], 7);
  }
  if (pose === 70) {
    s.beam([0, 1.275, 0], [0.28, 0.097, 0.25], ivy);
    for (let j = -1; j <= 1; j++) sprig(s, j * 0.193, j ? 1.452 : 1.54, 0, j ? rose : ivory, 0.151);
  }
}

function kerb(s, round, pose) {
  const x = pose % 8 === 4 ? 0.406 : -0.406;
  s.beam([x, 0.23, 0], [0.255, 0.23, 0.75], pewter);
  s.beam([x, 0.507, 0], [0.291, 0.06, 0.75], stone);
  s.beam([x, 0.659, 0], [0.32, 0.121, 0.31], slate);
}

function guardian(s, round, pose) {
  const d = pose === 80 ? 1 : -1;
  for (const [y, w, h, c] of [[0.09, 1.06, 0.09, slate], [0.47, 0.92, 0.29, bronze],
    [0.85, 1, 0.09, pewter], [0.985, 0.87, 0.045, shadow]]) s.beam([0, y, 0], [w, h, 0.64], c);
  round(s, 0, 1, 0, [[0.64, 0, slate], [0.68, 0.17, bronze], [0.31, 1.17, slate],
    [0.43, 1.67, pewter], [0.142, 1.78, bronze], [0.117, 1.91, slate],
    [0.235, 2.03, bronze], [0.263, 2.29, pewter], [0, 2.5, slate]], 10);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      s.beam([(0.475 + 0.157 * i) * e, 2.63 + 0.064 * i, -0.29],
        [0.157, 0.69 + 0.088 * i, 0.123], i % 2 ? slate : bronze, tilt(-e * 0.48));
    }
    s.beam([e * 0.487, 2.54 + d * e * 0.24, 0.26], [0.32, 0.11, 0.124], pewter, tilt(0.52 * d));
  }
  s.beam([0, 2.57, 0.428], [0.044, 1.96, 0.044], bronze, tilt(-d * 0.586));
  s.beam([1.055 * d, 4.149, 0.428], [0.085, 0.108, 0.085], pewter, tilt(-d * 0.586));
}

export const bowerModels = {
  bowerGuardian: guardian, bowerBench: bench, bowerTable: table, bowerCoach: coach, bowerKerb: kerb,
  bowerArch: arch, bowerRail: rail, bowerBush: bush, bowerSpiral: spiral,
};

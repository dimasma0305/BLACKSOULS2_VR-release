import * as THREE from 'three';

const [bark, root, sap, shade, leaf, vein, bloom, throat, petal, pollen, seed, ivory] =
  [0x482821, 0x875043, 0x716436, 0x123e2d, 0x398541, 0x93b755, 0xaa3c42, 0x4d1129,
    0xb42765, 0xeeb758, 0x9e4b28, 0xfce3ac].map(n => new THREE.Color(n));
const tau = Math.PI * 2;

function stem(s, a, b, r, color) {
  const d = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a));
  const length = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  s.beam(a.map((v, i) => (v + b[i]) / 2), [r, length * 0.5, r], color, new THREE.Matrix4().makeRotationFromQuaternion(q));
}

// A folded blade has a raised spine and two faces on each half.
function blade(s, base, a, reach, width, arch, rise, tint = leaf, rib = vein) {
  const at = (t, w, h) => [base[0] + reach * t * Math.cos(a) - w * Math.sin(a),
    base[1] + h, base[2] + reach * t * Math.sin(a) + w * Math.cos(a)];
  const mid = at(0.52, 0, arch + width * 0.43), tip = at(1, 0, rise);
  for (const d of [-1, 1]) {
    const edge = at(0.58, d * width, arch);
    s.tri(base, edge, mid, tint);
    s.tri(mid, edge, tip, rib);
    s.tri(base, mid, edge, shade);
    s.tri(mid, tip, edge, tint);
  }
}

function palm(s, round, fan) {
  const height = fan ? 2.61 : 0.49;
  round(s, 0, 0, 0, [[0, 0, bark], [0.33, 0, bark], [0.24, 0.36, root],
    [0.147, height, bark], [0, height, sap]], 9);
  for (let j = 0; j < (fan ? 10 : 9); j++) {
    const a = j * 2.399, level = j % 3, r = fan ? 0.89 - level * 0.17 : 0.493;
    const anchor = [r * Math.cos(a), height + level * (fan ? 0.686 : 0.38), r * Math.sin(a) * 0.68];
    stem(s, [0, fan ? 0.163 + 0.11 * j : 0.274, 0], anchor, fan ? 0.073 : 0.036, j % 2 ? root : sap);
    for (let n = -3; n <= 3; n++) {
      const spread = (fan ? 1.211 : 0.886) - 0.044 * n * n;
      blade(s, anchor, a + n * 0.386, spread, spread * 0.142, 0.304 + level * 0.085,
        -0.342 + level * 0.191, j % 2 ? leaf : shade, n % 2 ? leaf : vein);
    }
  }
}

function trap(s, round, large) {
  for (let i = 0; i < (large ? 8 : 5); i++) {
    const a = i * 2.399, size = large ? 1 : 0.61;
    const p = [Math.cos(a) * 0.94 * size, (1.01 + i % 3 * 0.45) * size, Math.sin(a) * 0.493 * size];
    const bend = [p[0] * 0.47, p[1] * 0.78, p[2] * 0.37];
    stem(s, [0, 0.036, 0], bend, size * 0.064, shade);
    stem(s, bend, p, size * 0.055, leaf);
    blade(s, [0, 0.028, 0], a, size * 0.85, 0.185 * size, 0.199, 0.063);
    // An open, concave mouth. Rotate the ring of teeth with its lip.
    const axis = new THREE.Vector3(Math.cos(a), 0.576, Math.sin(a)).normalize();
    const rot = new THREE.Matrix4().makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis));
    round(s, ...p, [[0, -0.09, shade], [0.23, 0.015, shade], [0.338, 0.172, leaf],
      [0.328, 0.23, vein], [0.288, 0.237, petal], [0.231, 0.149, petal],
      [0, 0.063, throat]].map(([r, h, c]) => [r * size, h * size, c]), 10, rot);
    for (let j = 0; j < 10; j++) {
      const t = (j + 0.5) * tau / 10;
      const point = h => new THREE.Vector3(0.29 * Math.cos(t), h, 0.29 * Math.sin(t))
        .multiplyScalar(size).applyMatrix4(rot).toArray().map((v, k) => v + p[k]);
      stem(s, point(0.212), point(0.326), 0.012 * size, ivory);
    }
  }
}

function orchid(s, round, wide, pose) {
  for (let i = 0; i < 9; i++)
    blade(s, [0, 0.038, 0], i * 2.4, wide ? 1.22 : 0.68, wide ? 0.374 : 0.169,
      0.6 + i % 3 * 0.108, 0.1 + (i % 4) * 0.182, shade, leaf);
  for (let i = 0; i < (wide ? 6 : 3); i++) {
    const a = i * 2.4, x = (wide ? 0.986 : 0.384) * Math.cos(a), z = 0.43 * Math.sin(a);
    const h = (wide ? 2.119 : 1.233) + i % 3 * 0.342;
    stem(s, [0, 0.042, 0], [x, h, z], 0.064, leaf);
    const color = wide ? seed : pose === 168 ? bloom : vein;
    round(s, x, h, z, [[0, -0.416, shade], [0.143, -0.346, leaf], [0.176, -0.234, color],
      [0.113, 0, color], [0.211, 0.058, pollen], [0.162, 0.087, color], [0, -0.107, throat]], 8);
    blade(s, [x, h + 0.017, z], a, 0.281, 0.089, 0.228, 0.289, color, pollen);
  }
}

function flower(s, round) {
  for (let j = 0; j < 6; j++) {
    const a = j * tau / 6;
    blade(s, [0, 0.035, 0], a + 0.4, 0.69, 0.212, 0.129, 0.039);
    const x = Math.cos(a) * 0.396, z = Math.sin(a) * 0.396;
    round(s, x, 0.247, z, [[0, -0.188, throat], [0.29, 0, bloom], [0.261, 0.119, bloom],
      [0, 0.17, seed]], 8);
    round(s, x, 0.41, z, [[0.047, -0.011, ivory], [0, 0.02, ivory]], 5);
  }
  round(s, 0, 0, 0, [[0.176, 0, throat], [0.343, 0.337, bloom], [0.287, 0.481, seed],
    [0.161, 0.493, pollen], [0.14, 0.446, throat], [0, 0.249, throat]], 12);
}

function snag(s, round) {
  round(s, 0, 0, 0, [[0, 0, bark], [0.763, 0, bark], [0.53, 0.316, root],
    [0.492, 1.208, bark], [0.528, 1.452, shade], [0.39, 1.479, sap], [0, 1.29, shade]], 11);
  for (let i = 0; i < 9; i++) {
    const a = i * tau / 9, u = Math.cos(a), v = Math.sin(a);
    stem(s, [u * 0.416, 1.221, v * 0.416], [u * 0.698, 0.118, v * 0.63], 0.073, i % 2 ? root : bark);
    stem(s, [u * 0.693, 0.123, v * 0.625], [u * 1.26, 0.067, v * 0.68], 0.066, bark);
    blade(s, [u * 0.364, 1.412, v * 0.364], a, 0.371, 0.145, 0.211, 0.19 + 0.1 * Math.cos(i));
  }
}

export const botanicalModels = {
  caveSprout(s) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, x = 0.27 * Math.cos(a), z = 0.27 * Math.sin(a);
      stem(s, [x, 0, z], [x, 0.135, z], 0.016, sap);
      for (let j = 0; j < 3; j++) blade(s, [x, 0.127, z], a + j * tau / 3, 0.233, 0.085, 0.123, 0.061);
    }
  },
  fanPalm: (s, _, round) => palm(s, round, true), broadFern: (s, _, round) => palm(s, round, false),
  flytrap: (s, _, round) => trap(s, round, false), flytrapPatch: (s, _, round) => trap(s, round, true),
  orchidThicket: (s, _, round) => orchid(s, round, true), pitcherPlant: (s, pose, round) => orchid(s, round, false, pose),
  carrionBloom: (s, _, round) => flower(s, round), mossSnag: (s, _, round) => snag(s, round),
};

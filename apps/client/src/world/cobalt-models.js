import * as THREE from 'three';

const [navy, blue, sky, glaze, iron, gold, shade] = [
  0x173964, 0x265889, 0x407ebb, 0x83bde1, 0x21344c, 0xbf9c57, 0x14283b,
].map(n => new THREE.Color(n));
const tau = Math.PI * 2;

function cobaltLid(s, round) {
  round(s, 0, 0, 0, [[0, 0, navy], [0.506, 0, navy], [0.536, 0.038, blue], [0.536, 0.095, sky],
    [0.501, 0.132, glaze], [0.463, 0.132, sky], [0.451, 0.077, navy], [0, 0.077, navy]], 18);
  for (let j = -3; j <= 3; j++) {
    const z = j * 0.125, w = Math.sqrt(0.451 ** 2 - z * z);
    s.beam([0, 0.088, z], [w, 0.022, 0.059], j % 2 ? blue : sky);
  }
  for (const x of [-0.23, 0.23]) {
    s.beam([x, 0.128, 0], [0.037, 0.019, 0.361], navy);
    for (const z of [-0.299, 0.299]) s.beam([x, 0.148, z], [0.015, 0.002, 0.015], gold);
  }
}

function cobaltCask(s, round, pose) {
  const capped = pose === 240;
  // Turn the stave profile back down the inside of the lip. A broken
  // barrel exposes the inner wall and a recessed base below the hoops.
  s.lathe([[0, 0, navy], [0.489, 0, navy], [0.509, 0.095, blue, 0.009],
    [0.581, 0.587, sky, 0.012], [0.513, 1.084, blue, 0.009], [0.521, 1.165, sky],
    [0.464, 1.18, glaze], [0.438, 1.137, sky], [0.443, 1.078, blue],
    [0.51, 0.586, navy], [0.435, 0.096, shade], [0, 0.096, shade]], { staves: 14 });
  for (const [y, r] of [[0.108, 0.548], [0.575, 0.612], [1.079, 0.552]]) {
    round(s, 0, y, 0, [[r - 0.052, -0.047, navy], [r, -0.039, iron], [r, 0.034, navy],
      [r - 0.052, 0.047, sky]], 16);
    for (let i = 0; i < 8; i++) {
      const a = tau * (i + 0.25) / 8;
      s.beam([r * 0.98 * Math.sin(a), y, r * 0.98 * Math.cos(a)], [0.021, 0.021, 0.014],
        gold, new THREE.Matrix4().makeRotationY(a));
    }
  }
  if (capped) for (let i = -3; i <= 3; i++) {
    const z = i * 0.126;
    s.beam([0, 1.064, z], [Math.sqrt(0.459 ** 2 - z * z), 0.035, 0.06], i % 2 ? blue : sky);
  }
}

function cobaltRail(s, round, pose) {
  const x = pose % 2 ? 0.15 : -0.15;
  // A thin painted picket fence. Rails on neighbouring sections touch
  // at the tile boundary but can be cut independently.
  for (const z of [-0.633, 0.633]) {
    s.beam([x, 0.566, z], [0.092, 0.566, 0.094], blue);
    s.beam([x, 0.089, z], [0.115, 0.089, 0.111], navy);
    round(s, x, 1.116, z, [[0.113, 0, navy], [0.113, 0.057, sky],
      [0.072, 0.106, glaze], [0, 0.134, sky]], 8);
  }
  for (let j = -3; j <= 3; j++) {
    const z = j * 0.15;
    s.beam([x, 0.601, z], [0.043, 0.455, 0.063], j % 2 ? blue : sky);
    for (const side of [-1, 1]) s.beam([x + side * 0.044, 0.521, z - 0.034], [0.004, 0.282, 0.006], navy);
  }
  for (const [y, color] of [[0.237, navy], [0.948, blue], [1.058, sky]]) {
    s.beam([x, y, 0], [0.085, 0.053, 0.75], color);
    if (y < 1) for (const z of [-0.457, 0, 0.457]) for (const side of [-1, 1])
      s.beam([x + side * 0.086, y, z], [0.008, 0.019, 0.019], gold);
  }
}

export const cobaltModels = { cobaltLid, cobaltCask, cobaltRail };

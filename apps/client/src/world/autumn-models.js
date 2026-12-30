import * as THREE from 'three';

const [umber, earth, warm, sun, ochre, amber, red, yellow, shade, damp] =
  [0x453422, 0x725435, 0x967144, 0xb3925b, 0xa17b30, 0xbf8027, 0xad501e, 0xcab641, 0x614421, 0x485245]
    .map(c => new THREE.Color(c));
const turn = a => new THREE.Matrix4().makeRotationY(a);
const leaves = [yellow, amber, red, ochre];

function scatter(s, n, seed, place) {
  for (let i = 0; i < n; i++) {
    const a = seed + i * 2.4;
    const [x, y, z] = place(i / n, a);
    s.beam([x, y, z], [0.044, 0.014, 0.089], leaves[(i + seed) % 4],
      turn(a * 5).multiply(new THREE.Matrix4().makeRotationX(0.22 * Math.sin(a))));
  }
}

export const autumnModels = {
  leafDrift(s, round, pose) {
    const seed = pose >> 8;
    round(s, 0, 0, 0, [[0, 0, shade], [1.33, 0.013, shade], [1.06, 0.167, ochre],
      [0.53, 0.345, ochre], [0, 0.415, amber]], 13, turn(seed));
    scatter(s, 108, seed, (t, a) => {
      const r = Math.sqrt(t) * 1.4;
      const y = r < 0.53 ? 0.415 - r * 0.132 : r < 1.06 ? 0.345 - (r - 0.53) * 0.336 :
        Math.max(0.012, 0.167 - (r - 1.06) * 0.57);
      return [r * Math.sin(a), y, r * Math.cos(a)];
    });
  },
  riverStones(s, round, pose) {
    const seed = pose >> 8, k = pose & 255;
    const rock = (x, z, h, r, tone) => round(s, x, 0, z,
      [[0, 0, umber], [r * 0.87, 0.007, damp], [r, h * 0.31, earth],
        [r * 0.79, h * 0.79, tone], [r * 0.45, h, warm], [0, h, sun]], 6, turn(seed + x));
    rock(-0.183, -0.121, k === 102 ? 0.823 : 0.67, 0.476, warm);
    rock(0.344, 0.102, 0.482, 0.375, k === 103 ? red : earth);
    rock(-0.137, 0.394, 0.296, 0.264, warm);
    scatter(s, 5, seed, (t, a) => [-0.18 + Math.sin(a) * 0.142, k === 102 ? 0.829 : 0.676, -0.12 + Math.cos(a) * 0.142]);
  },
  emberBank(s, round, pose) {
    const seed = pose >> 8, k = pose & 255;
    const side = k === 56 || k === 32 ? 1 : k === 58 ? -1 : 0;
    // A packed core closes the seams between neighbours. Round the
    // exposed end and project separate fractured stones on both faces.
    s.beam([side * 0.09, 0.643, 0], [side ? 0.66 : 0.75, 0.643, 0.518], earth);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.45, h = 1.28 + 0.04 * ((i + seed) % 3);
      for (const dir of [-1, 1]) {
        const r = 0.3 + 0.024 * ((i + seed + dir + 2) % 3);
        round(s, x, 0, dir * 0.371, [[0, 0, umber], [r, 0.001, umber],
          [r * 0.95, 0.246, earth], [r * 0.77, 0.712, warm], [r, h - 0.16, earth],
          [r * 0.78, h, ochre], [0, h, amber]], 6, turn(i + seed));
      }
    }
    s.beam([side * 0.044, 1.309, 0], [0.75 - Math.abs(side) * 0.044, 0.067, 0.587], ochre);
    scatter(s, 21, seed, (t, a) => [(t - 0.47) * 1.15, 1.379, Math.cos(a) * 0.48]);
  },
  leafSteps(s, round, pose) {
    const seed = pose >> 8;
    // The path's original end heights are level. Keep both transitions
    // shallow enough to step over without introducing a collision wall.
    for (let j = 0; j < 6; j++) {
      const z = j * 0.5 - 1.25, h = 0.036 + (5 - j) * 0.029;
      const split = (j % 2 ? 0.19 : -0.23) + 0.02 * seed;
      s.beam([(split - 0.75) / 2, h / 2, z], [(split + 0.75) / 2, h / 2, 0.249], j % 2 ? warm : earth);
      s.beam([(split + 0.75) / 2, h / 2, z], [(0.75 - split) / 2, h / 2, 0.249], j % 2 ? earth : warm);
      s.beam([0, h - 0.017, z + 0.224], [0.75, 0.017, 0.027], sun);
      scatter(s, 4, seed + j, (t, a) => [Math.sin(a) * 0.62, h + 0.002, z + 0.33 * (t - 0.5)]);
    }
  },
};

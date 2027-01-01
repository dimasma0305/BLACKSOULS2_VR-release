import * as THREE from 'three';

const [vellum, gilt, ink, ribbon, edge] =
  [0xead6aa, 0xb48042, 0x513921, 0x922e30, 0xc7a573].map(v => new THREE.Color(v));

function parchment(s, round, pose, wide) {
  const chart = pose === 66, w = wide - (chart ? 0.27 : 0.24), r = chart ? 0.08 : 0.0395;
  s.beam([0, 0.014, 0], [w, 0.014, 0.432], vellum);
  for (const d of [-1, 1]) {
    round(s, d * w, r, 0, [[0, -0.473, ink], [r, -0.473, gilt], [r, -0.43, edge],
      [r, 0.43, vellum], [r, 0.473, gilt], [0, 0.473, ink]], 10, new THREE.Matrix4().makeRotationX(Math.PI / 2));
    s.beam([0, 0.031, d * 0.376], [w, 0.003, 0.008], gilt);
  }
  if (pose === 89) return;
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * 0.094;
    if (chart) {
      const l = 0.14 + 0.063 * Math.min(i, 5 - i);
      for (const d of [-1, 1])
        s.beam([d * 0.51 + Math.cos(i + d) * 0.107, 0.03, z], [l, 0.002, 0.048], edge);
    } else s.beam([-w * 0.1, 0.031, z], [w * (i === 5 ? 0.44 : 0.65), 0.003, 0.012], ink);
  }
  for (const d of [-1, 1]) s.beam([w * 0.61, 0.036, 0.222], [0.074, 0.003, 0.013],
    ribbon, new THREE.Matrix4().makeRotationY(d * 0.78));
}

export const folioModels = { folioChart: parchment, folioLeaf: parchment };

import { Color, Matrix4 } from 'three';
import { twig } from './grove-models.js';

const [ash, slate, dark, stone, brass, bone, ink, purple, lilac, wine, gold] =
  [0x716976, 0x423d52, 0x292438, 0x99939b, 0xba895a, 0xd2bf98, 0x17121f,
    0x623698, 0xb685ed, 0x7a2436, 0xe6b858].map(c => new Color(c));
const tau = Math.PI * 2;
const turn = a => new Matrix4().makeRotationY(a);

function rail(s, round, pose) {
  s.beam([0, 0.105, 0], [0.361, 0.105, 0.75], slate);
  s.beam([0, 0.97, 0], [0.32, 0.11, 0.75], ash);
  if (pose) {
    s.beam([0, 0.65, 0], [0.47, 0.65, 0.47], dark);
    for (const h of [0.13, 1.14, 1.36]) s.beam([0, h, 0], [0.57, 0.105, 0.57], h === 1.14 ? brass : ash);
    round(s, 0, 1.46, 0, [[0.63, 0, slate], [0.38, 0.21, wine], [0.14, 0.89, wine],
      [0.1, 1, brass], [0.13, 1.13, gold], [0, 1.36, brass]], 8);
  } else {
    for (const z of [-0.51, 0, 0.51])
      round(s, 0, 0.21, z, [[0.22, 0, slate], [0.22, 0.09, ash], [0.1, 0.19, dark],
        [0.16, 0.43, ash], [0.12, 0.55, slate], [0.23, 0.65, ash]], 8);
  }
}

function column(s, round) {
  s.beam([0, 0.134, 0], [0.69, 0.134, 0.69], dark);
  round(s, 0, 0, 0, [[0.66, 0.268, slate], [0.64, 0.39, ash], [0.47, 0.58, dark],
    [0.55, 0.78, slate], [0.44, 0.89, ash], [0.4, 4.63, slate], [0.53, 4.77, ash],
    [0.47, 4.9, dark], [0.69, 5.35, ash], [0.67, 5.52, dark]], 12);
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    s.beam([0.408 * Math.sin(a), 2.77, 0.408 * Math.cos(a)], [0.038, 1.9, 0.063], dark, turn(a));
    round(s, 0.518 * Math.sin(a), 4.92, 0.518 * Math.cos(a),
      [[0.076, 0, dark], [0.139, 0.413, slate], [0.074, 0.48, brass]], 5);
  }
  s.beam([0, 5.665, 0], [0.71, 0.145, 0.71], slate);
}

function skull(s, round, x, y, z, scale) {
  round(s, x, y, z, [[0.17, 0, ash], [0.169, 0.11, bone], [0.254, 0.2, bone],
    [0.23, 0.37, bone], [0.14, 0.465, bone], [0, 0.49, bone]].map(([r, h, c]) =>
    [r * scale, h * scale, c]), 9);
  for (const d of [-1, 1]) s.beam([x + d * 0.101 * scale, y + 0.225 * scale, z + 0.205 * scale],
    [0.065 * scale, 0.063 * scale, 0.043 * scale], ink);
}

function niche(s, round) {
  for (const h of [0.13, 0.94, 2.11]) s.beam([0, h, 0], [0.67, 0.13, 0.62], ash);
  s.beam([0, 0.55, 0], [0.55, 0.31, 0.54], slate);
  s.beam([0, 1.5, -0.19], [0.51, 0.53, 0.288], ink);
  for (const d of [-1, 1]) round(s, d * 0.481, 1.07, 0.324,
    [[0.18, 0, slate], [0.104, 0.21, ash], [0.104, 0.74, slate], [0.18, 0.92, ash]], 8);
  skull(s, round, 0, 1.07, 0.281, 1.24);
  round(s, 0, 2.24, 0, [[0.65, 0, dark], [0.5, 0.14, slate], [0.17, 0.32, ash]], 8);
}

function tomb(s, round) {
  s.beam([0, 0.095, 0], [1.29, 0.095, 1.41], slate);
  s.beam([-0.44, 0.24, 0], [0.66, 0.05, 1.31], ink);
  for (const d of [-1, 1]) {
    s.beam([-0.44, 0.465, d * 1.24], [0.7, 0.28, 0.092], ash);
    s.beam([-0.44 + d * 0.6, 0.465, 0], [0.1, 0.28, 1.16], stone);
    s.beam([-0.44 + d * 0.61, 0.72, 0], [0.118, 0.051, 1.28], ash);
    twig(s, round, [-0.44 + d * 0.13, 0.32, 0.13], [-0.44 + d * 0.23, 0.34, 1.03], 0.074, 0.051, bone);
    for (let j = 0; j < 4; j++)
      twig(s, round, [-0.44, 0.43, j * 0.12 - 0.39], [-0.44 + d * 0.29, 0.34, j * 0.12 - 0.44],
        0.045, 0.034, bone);
  }
  skull(s, round, -0.44, 0.3, -0.78, 1.09);
  const a = -0.62, tilt = new Matrix4().makeRotationZ(a);
  const lid = (h, z, w, t, l, c) =>
    s.beam([0.852 - h * Math.sin(a), 0.654 + h * Math.cos(a), z], [w, t, l], c, tilt);
  lid(0, 0, 0.613, 0.124, 1.29, ash);
  lid(0.126, 0, 0.512, 0.048, 1.17, slate);
  lid(0.196, -0.11, 0.055, 0.032, 0.69, brass);
  lid(0.196, -0.47, 0.312, 0.032, 0.065, brass);
}

function seal(s, round) {
  round(s, 0, 0, 0, [[1.46, 0, dark], [1.446, 0.051, slate], [1.328, 0.082, ash],
    [1.208, 0.06, ink], [1, 0.087, purple], [0.64, 0.056, ink],
    [0.51, 0.075, purple], [0.16, 0.061, lilac], [0, 0.061, purple]], 24);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    s.beam([Math.sin(a) * 1.28, 0.085, Math.cos(a) * 1.28], [0.037, 0.032, 0.131],
      i % 3 ? brass : gold, turn(a));
    if (i % 2 === 0) s.beam([Math.sin(a) * 0.464, 0.091, Math.cos(a) * 0.464],
      [0.806, 0.013, 0.018], lilac, turn(a));
  }
}

function guardian(s, round) {
  s.beam([0, 0.161, 0], [0.698, 0.161, 0.699], slate);
  round(s, 0, 0.322, 0, [[0.705, 0, ash], [0.49, 0.21, dark], [0.62, 0.73, slate],
    [0.71, 0.859, ash], [0.7, 0.98, dark]], 8);
  round(s, 0, 1.3, 0, [[0.43, 0, dark], [0.448, 0.29, slate], [0.299, 0.71, dark],
    [0.53, 1.16, slate], [0.27, 1.438, ash]], 8);
  round(s, 0, 2.55, 0.194, [[0.25, 0, slate], [0.45, 0.293, dark],
    [0.386, 0.612, slate], [0.185, 0.752, ash]], 8);
  s.beam([0, 2.814, 0.574], [0.266, 0.116, 0.248], slate);
  for (const d of [-1, 1]) {
    const line = (a, b, r, tip, c) => twig(s, round, [d * a[0], a[1], a[2]], [d * b[0], b[1], b[2]], r, tip, c);
    line([0.238, 3.095, 0.14], [0.51, 3.65, 0.026], 0.169, 0, dark);
    line([0.103, 2.99, 0.596], [0.318, 3.037, 0.447], 0.042, 0.03, wine);
    line([0.225, 1.402, 0.342], [0.512, 1.778, 0.14], 0.204, 0.144, ash);
    line([0.4, 2.398, 0.103], [0.428, 1.395, 0.5], 0.188, 0.105, slate);
    for (let n = -1; n <= 1; n++) line([0.41, 1.421, 0.47], [0.431 + n * 0.098, 1.272, 0.702], 0.061, 0, ash);
    const elbow = [1.58, 3.652, -0.418];
    line([0.319, 2.215, -0.198], elbow, 0.181, 0.146, dark);
    line(elbow, [1.347, 4.72, -0.514], 0.141, 0, slate);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      line([0.617 + 0.91 * t, 2.55 + 1.063 * t, -0.349],
        [0.731 + 1.337 * t, 1.931 + 0.82 * t * t, -0.427], 0.168, 0, i % 2 ? dark : slate);
    }
  }
  const tail = [[0, 1.57, -0.309], [-0.47, 1.84, -0.522], [-0.938, 1.352, -0.439],
    [-0.661, 1.017, -0.154], [-0.546, 1.147, 0.07]];
  for (let j = 1; j < tail.length; j++) twig(s, round, tail[j - 1], tail[j], 0.16 - 0.03 * j, 0.12 - 0.03 * j, slate);
}

export const spireModels = {
  spireRail: rail, spireColumn: column, spireNiche: niche,
  spireTomb: tomb, spireSeal: seal, spireGuardian: guardian,
};

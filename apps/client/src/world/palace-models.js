import * as THREE from 'three';
import { wardModels } from './ward-models.js';

const color = hex => new THREE.Color(hex);
const brass = color(0xb39052), iron = color(0x373237), blade = color(0xcac7bb);
const ash = color(0x706758), limestone = color(0xb7aa91), shadow = color(0x38322c);
const stone = color(0x345050), moss = color(0x52675b), salt = color(0x8ba9a4);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function palaceGuard(s, round, pose) {
  const start = s.pos.length;
  wardModels.oldArmour(s, round, 'oldArmour');
  if (pose === 95) return;
  // An upright poleaxe with a socket, cheeks and a pointed finial.
  round(s, -0.53, 0, 0.37, [[0.06, 0, brass], [0.035, 0.2, iron], [0.035, 2.58, iron],
    [0.072, 2.61, brass], [0.072, 2.86, brass], [0.11, 2.96, blade], [0, 3.29, blade]], 8);
  for (const sign of [-1, 1]) {
    s.beam([-0.53, 2.74 + sign * 0.061, 0.46], [0.043, 0.116, 0.13], ash, new THREE.Matrix4().makeRotationX(sign * 0.38));
  }
  s.beam([-0.53, 2.74, 0.609], [0.027, 0.228, 0.055], blade);
  const turn = new THREE.Matrix4().makeRotationY(pose === 71 ? Math.PI / 2 : -Math.PI / 2);
  const v = new THREE.Vector3();
  for (const a of [s.pos, s.nor])
    for (let i = start; i < a.length; i += 3) v.fromArray(a, i).applyMatrix4(turn).toArray(a, i);
}

// A half arch per cell. The seam at the crown is also the damage seam.
function vaultBay(s, round, pose) {
  const side = pose === 130 ? 1 : -1, cx = -side * 0.75;
  const red = color(0x7a1c28), velvet = color(0x491621);
  s.beam([0, 1.82, -0.23], [0.75, 1.82, 0.46], shadow);
  for (let j = 0; j < 7; j++) {
    const r = (j + 0.5) * 0.18, h = 2.1 + Math.sqrt(1.28 ** 2 - r ** 2);
    s.beam([cx + side * r, h / 2, 0.264], [0.091, h / 2, j % 2 ? 0.052 : 0.043], j % 2 ? velvet : red);
  }
  const x = side * 0.63;
  s.beam([x, 1.04, 0.39], [0.119, 1.04, 0.18], ash);
  s.beam([x, 1.04, 0.57], [0.069, 0.92, 0.035], limestone);
  for (const y of [0.1, 2.02]) s.beam([side * 0.6, y, 0.402], [0.149, 0.1, 0.249], limestone);
  const step = Math.PI / 14;
  for (let j = 0; j < 7; j++) {
    const a = (j + 0.5) * step;
    s.beam([cx + side * 1.344 * Math.cos(a), 2.1 + 1.344 * Math.sin(a), 0.398],
      [0.129, 0.156, 0.184], j % 2 ? ash : limestone, tilt(side * a));
  }
  s.beam([0, 3.6, 0.34], [0.75, 0.061, 0.31], limestone);
  s.beam([0, 3.48, 0.358], [0.75, 0.046, 0.264], brass);
  s.beam([x, 2.966, 0.332], [0.042, 0.238, 0.053], brass);
  s.beam([x, 3.039, 0.333], [0.116, 0.041, 0.056], brass);
  s.beam([0, 0.114, 0.32], [0.75, 0.114, 0.312], ash);
}

function masonry(s, deep, pier, across) {
  const box = (x, y, z, a, b, c, mat) => s.beam(across ? [x, y, z] : [z, y, x],
    across ? [a, b, c] : [c, b, a], mat);
  const d = deep - 0.16;
  box(0, 1.84, 0, 0.75, 1.84, d, stone);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const split = i % 2 ? 0.24 : -0.24;
      for (const [left, right] of [[-0.75, split], [split, 0.75]]) {
        box((left + right) / 2, 0.42 + i * 0.305, sign * d, (right - left) / 2 - 0.009,
          0.145, 0.029, i < 4 || right === 0.75 && i % 3 === 0 ? moss : stone);
      }
    }
    if (pier) {
      box(0, 1.674, sign * (d + 0.055), 0.214, 1.421, 0.093, moss);
      box(0, 1.682, sign * (d + 0.09), 0.139, 1.387, 0.061, stone);
      box(0, 3.07, sign * (d + 0.072), 0.285, 0.101, 0.082, salt);
      for (const side of [-1, 1]) s.beam([side * 0.153, 3.354, sign * (d + 0.083)],
        [0.071, 0.261, 0.072], salt, tilt(side * 0.64));
    }
  }
  box(0, 0.13, 0, 0.75, 0.13, deep, moss);
  box(0, 3.43, 0, 0.75, 0.115, d + 0.068, stone);
  box(0, 3.637, 0, 0.75, 0.093, deep, salt);
}

export const palaceModels = {
  palaceGuard, vaultBay,
  pondPier: (s, round, pose, deep) => masonry(s, deep, true, true),
  pondBastion: (s, round, pose, deep) => masonry(s, deep, false, true),
  pondReturn: (s, round, pose, deep) => masonry(s, deep, false, false),
};

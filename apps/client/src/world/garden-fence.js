import * as THREE from 'three';

// One closed timber section per damage owner. End grain is visible
// when the adjacent panel breaks. All lengths are in metres.
const color = hex => new THREE.Color(hex);
const oak = color(0x91643a), dark = color(0x513019), edge = color(0xb08a4f);
const strap = color(0x423c32), pin = color(0xd3ae66), red = color(0xa02b23);
const leaf = color(0x466829), petals = [color(0xe2cb6d), color(0x85abdb), color(0xf4ead8)];

export function gardenFence(s, style, pose) {
  const beam = (...args) => s.beam(...args);
  const side = [176, 184, 200].includes(pose) ? -1 : 1;
  const front = pose === 200 || pose === 202, back = pose === 176 || pose === 178;
  const z = front ? 0.75 : 0;
  const post = (x, cz) => {
    beam([x, 0.834, cz], [0.114, 0.834, 0.114], dark);
    for (const y of [0.172, 1.44]) {
      beam([x, y, cz], [0.124, 0.055, 0.124], strap);
      beam([x, y, cz + 0.125], [0.031, 0.028, 0.012], pin);
    }
    beam([x, 1.69, cz], [0.144, 0.052, 0.144], edge);
  };
  function rails(vertical, a, b, axis) {
    const center = (a + b) / 2, half = (b - a) / 2;
    const bar = (u, y, w, h, d, c) => vertical ?
      beam([axis, y, u], [d, h, w], c) : beam([u, y, axis], [w, h, d], c);
    bar(center, 0.24, half, 0.106, 0.082, dark);
    bar(center, 0.343, half, 0.038, 0.097, oak);
    bar(center, 1.48, half, 0.113, 0.093, oak);
    bar(center, 1.608, half, 0.032, 0.115, edge);
    const n = Math.round(half * 4);
    for (let j = 0; j < n; j++) {
      const u = a + (b - a) * (j + 0.5) / n;
      bar(u, 0.876, 0.064, 0.504, 0.059, j % 2 ? dark : oak);
    }
  }
  if (style === 'gardenReturn') {
    rails(true, -0.75, 0.75, side * 0.375);
    post(side * 0.375, 0);
    if (pose === 196) {
      post(0.375, -0.619);
      beam([0.225, 1.577, -0.619], [0.269, 0.084, 0.123], oak);
      beam([0.095, 1.456, -0.619], [0.128, 0.045, 0.086], edge);
    }
    return;
  }
  if (front || back) {
    const x = side * 0.375;
    rails(false, Math.min(x, -side * 0.75), Math.max(x, -side * 0.75), z);
    rails(true, front ? -1.5 : 0, 0.75, x);
    post(x, z);
    if (front) post(x, -0.75);
    return;
  }
  rails(false, -0.75, 0.75, 0);
  const end = pose === 210 ? 1 : -1;
  post(style === 'gateRail' ? end * 0.57 : 0, 0);
  if (style === 'gateRail' && pose === 228) {
    // Red letter box on the right of the Witch's House gate.
    beam([-0.285, 1.196, 0.244], [0.39, 0.259, 0.158], red);
    beam([-0.285, 1.47, 0.255], [0.416, 0.04, 0.189], dark);
    beam([-0.285, 1.273, 0.407], [0.282, 0.038, 0.013], strap);
    beam([-0.12, 1.113, 0.415], [0.071, 0.028, 0.021], pin);
  } else if (style === 'flowerRail') {
    const d = pose === 169 || pose === 185 ? -1 : 1;
    beam([0, 1.212, d * 0.238], [0.48, 0.169, 0.17], dark);
    beam([0, 1.337, d * 0.24], [0.513, 0.056, 0.192], oak);
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.19, y = 1.424 + 0.068 * Math.cos(j * 4);
      const angle = new THREE.Matrix4().makeRotationZ(0.46 * Math.sin(j * 2));
      beam([x, y, d * 0.34], [0.119, 0.162, 0.101], leaf, angle);
      if (pose >= 208) beam([x, y + 0.104, d * 0.462], [0.074, 0.076, 0.06],
        petals[j % 2 ? 2 : pose - 208], angle);
    }
  }
}

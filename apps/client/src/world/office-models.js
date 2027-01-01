import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const dark = rgb(0x35231e), wood = rgb(0x633f30), trim = rgb(0x966447), gold = rgb(0xb58d51);
const steel = rgb(0x767b7e), black = rgb(0x201f21), skin = rgb(0x39373a), linen = rgb(0xe9e2d9);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const spin = a => new THREE.Matrix4().makeRotationZ(a);
const yaw = a => new THREE.Matrix4().makeRotationY(a);

// Model in local coordinates facing south. Rotated views need the backs,
// feet, seams and cushions to turn together inside the authored footprint.
function turned(s, quarterTurns) {
  const rotation = yaw(quarterTurns * Math.PI / 2);
  return (x, y, z, half, color, rot) => {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(rotation);
    s.beam(p.toArray(), half, color, rot ? rotation.clone().multiply(rot) : rotation);
  };
}

function sofa(s, round, pose) {
  const facing = { 50: 1, 51: -1, 53: -1, 62: 2, 69: 1, 74: 2 };
  const box = turned(s, facing[pose] || 0);
  const [base, cushion, cord] = (pose === 40 || pose === 53 || pose === 69 ?
    [0x3d251e, 0x623f31, 0x85583e] : pose === 62 ?
    [0x102d42, 0x1e465b, 0x4a7782] : [0x1f1c1c, 0x353335, 0x585251]).map(rgb);
  box(0, 0.26, 0, [1.314, 0.1, 0.559], base);
  box(0, 0.242, 0.56, [1.302, 0.018, 0.012], cord);
  box(0, 0.74, -0.493, [1.3, 0.43, 0.115], base);
  for (const side of [-1, 1]) {
    for (const z of [-0.46, 0.45]) {
      box(side * 1.186, 0.09, z, [0.062, 0.09, 0.062], dark);
      box(side * 1.186, 0.037, z, [0.066, 0.015, 0.066], gold);
    }
    box(side * 1.232, 0.526, 0.05, [0.102, 0.202, 0.515], base);
    box(side * 1.232, 0.738, 0.05, [0.115, 0.048, 0.526], cushion);
    box(side * 0.563, 0.447, 0.086, [0.559, 0.093, 0.489], cushion);
    box(side * 0.563, 0.475, 0.58, [0.552, 0.009, 0.011], cord);
    box(side * 0.563, 0.829, -0.33, [0.558, 0.309, 0.128], cushion, tilt(-0.11));
    for (const x of [0.297, 0.82]) box(side * x, 0.875, -0.203, [0.028, 0.028, 0.014], base, spin(0.785));
    if (pose === 40 || pose === 69)
      box(side * 0.844, 0.799, -0.053, [0.259, 0.233, 0.106], pose === 40 ? linen : rgb(0x709087),
        spin(-0.17 * side).multiply(tilt(-0.24)));
  }
}

function chair(s, round, pose) {
  const box = turned(s, pose === 67 ? 2 : [64, 86, 94].includes(pose) ? 1 : -1);
  const pale = [64, 65, 94, 95].includes(pose), leather = pose === 67 ? skin : rgb(pale ? 0xbe955b : 0x816540);
  const edge = pose === 67 ? black : rgb(pale ? 0x976a43 : 0x61492f);
  for (const side of [-1, 1]) {
    for (const z of [-0.312, 0.307]) box(side * 0.311, 0.177, z, [0.051, 0.177, 0.05], dark);
    box(side * 0.38, 0.509, 0.033, [0.065, 0.184, 0.391], edge);
    box(side * 0.38, 0.69, 0.033, [0.077, 0.047, 0.401], leather);
  }
  box(0, 0.341, 0, [0.431, 0.067, 0.409], edge);
  box(0, 0.468, 0.065, [0.312, 0.072, 0.366], leather);
  box(0, 0.729, -0.354, [0.435, 0.411, 0.095], edge);
  box(0, 0.815, -0.219, [0.323, 0.286, 0.085], leather, tilt(-0.111));
  for (const x of [-0.124, 0.124]) box(x, 0.857, -0.133, [0.021, 0.021, 0.015], edge, spin(0.785));
}

function wheelchair(s, round) {
  const axle = spin(-Math.PI / 2);
  s.beam([0, 0.486, 0], [0.324, 0.054, 0.31], skin);
  s.beam([0, 0.802, -0.276], [0.323, 0.298, 0.045], black);
  for (const side of [-1, 1]) {
    const x = side * 0.361;
    s.beam([side * 0.307, 0.728, -0.326], [0.022, 0.376, 0.026], steel);
    s.beam([side * 0.307, 1.102, -0.43], [0.03, 0.028, 0.122], black);
    s.beam([side * 0.31, 0.714, 0.02], [0.041, 0.038, 0.325], skin);
    s.beam([side * 0.31, 0.428, 0.246], [0.024, 0.269, 0.024], steel);
    s.beam([side * 0.31, 0.313, 0.382], [0.026, 0.211, 0.023], steel, tilt(-0.56));
    s.beam([side * 0.189, 0.14, 0.513], [0.144, 0.023, 0.112], skin);
    round(s, x, 0.097, 0.26, [[0.097, -0.025, black], [0.097, 0.025, black]], 10, axle);
    round(s, x, 0.354, -0.171, [[0.058, -0.055, steel], [0.058, 0.055, steel]], 10, axle);
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8;
      s.beam([x, 0.354 + 0.324 * Math.cos(a), -0.171 + 0.324 * Math.sin(a)], [0.034, 0.028, 0.067], black, tilt(a));
      if (j < 8) s.beam([x, 0.354, -0.171], [0.009, 0.314, 0.008], steel, tilt(a));
    }
  }
}

function desk(s, round, pose) {
  const box = turned(s, pose === 93 ? 1 : 0);
  const pine = rgb(0xcbac77);
  for (const x of [-1.204, 1.204]) {
    for (const z of [-0.476, 0.476]) box(x, 0.394, z, [0.059, 0.394, 0.059], steel);
    box(x, 0.192, 0, [0.034, 0.036, 0.464], steel);
  }
  box(0, 0.653, -0.488, [1.233, 0.13, 0.053], trim);
  box(0, 0.8, 0, [1.394, 0.042, 0.6], trim);
  box(0, 0.845, 0, [1.411, 0.025, 0.614], pine);
}

function table(s) {
  // A single long walnut table with clipped corners. All ten floor tiles
  // share one damage and rewind owner.
  for (const side of [-1, 1]) {
    const x = side * 2.983;
    for (const z of [-0.942, 0.942]) {
      s.beam([x, 0.388, z], [0.119, 0.388, 0.119], dark);
      for (const y of [0.089, 0.623]) s.beam([x, y, z], [0.14, 0.045, 0.14], wood);
      s.beam([x, 0.134, z], [0.128, 0.011, 0.128], gold);
    }
    s.beam([0, 0.66, 0.942 * side], [3.04, 0.1, 0.087], wood);
    s.beam([x, 0.66, 0], [0.085, 0.1, 0.931], wood);
    s.beam([0, 0.727, 1.049 * side], [3.09, 0.018, 0.033], trim);
  }
  for (let j = -5; j <= 5; j++) {
    const end = Math.max(0, Math.abs(j) - 2), span = 3.622 - end * end * 0.031;
    s.beam([0, 0.806, j * 0.253], [span, 0.056, 0.127], dark);
    s.beam([0, 0.878, j * 0.253], [span + 0.024, 0.032, 0.126], j % 2 ? wood : rgb(0x5b392b));
  }
}

function bed(s) {
  const blue = rgb(0x233146), braid = rgb(0x526078), white = rgb(0xdad6d2);
  for (const x of [-1.235, 1.235]) {
    for (const z of [-1.916, 1.916]) s.beam([x, 0.235, z], [0.096, 0.235, 0.096], dark);
    s.beam([x, 0.858, -1.953], [0.102, 0.482, 0.105], white);
  }
  s.beam([0, 0.349, 0], [1.343, 0.13, 2.041], dark);
  s.beam([0, 0.899, -1.957], [1.234, 0.436, 0.089], linen);
  s.beam([0, 0.59, 0], [1.314, 0.132, 1.87], white);
  for (const side of [-1, 1])
    s.beam([side * 0.604, 0.815, -1.384], [0.536, 0.115, 0.302], linen, yaw(-side * 0.166));
  s.beam([0, 0.753, 0.573], [1.333, 0.056, 1.368], blue);
  for (let i = -3; i <= 3; i++) s.beam([i * 0.371, 0.806, 0.549], [0.011, 0.008, 1.331], braid);
  s.beam([0, 0.553, 1.957], [1.333, 0.253, 0.04], blue);
  s.beam([0, 0.368, 2.001], [1.327, 0.023, 0.015], braid);
  s.beam([0.238, 0.84, 0.421], [0.953, 0.059, 1.046], linen, yaw(-0.183));
  s.beam([0.155, 0.929, -0.249], [1.021, 0.052, 0.195], white, yaw(0.219));
}

function cabinet(s) {
  const white = rgb(0xc7c1b7);
  s.beam([0.074, 1.055, 0], [0.137, 1.055, 1.106], white);
  for (const y of [0.071, 2.039]) s.beam([0.112, y, 0], [0.178, 0.071, 1.137], linen);
  for (const side of [-1, 1]) {
    s.beam([0.234, 1.06, side * 0.551], [0.026, 0.895, 0.544], linen);
    s.beam([0.26, 1.06, side * 0.555], [0.006, 0.838, 0.489], white);
    s.beam([0.29, 1.04, side * 0.095], [0.029, 0.083, 0.023], steel);
  }
}

function stand(s) {
  s.beam([0, 0.417, 0], [0.527, 0.417, 0.491], black);
  s.beam([0, 0.83, 0], [0.551, 0.04, 0.522], skin);
  for (const height of [0.205, 0.439, 0.673]) {
    s.beam([0, height, 0.501], [0.466, 0.106, 0.024], skin);
    s.beam([0, height + 0.034, 0.543], [0.123, 0.02, 0.025], steel);
  }
}

export const officeModels = {
  officeSofa: sofa, officeChair: chair, officeWheelchair: wheelchair, officeDesk: desk,
  officeTable: table, officeBed: bed, officeStand: stand, officeCabinet: cabinet,
};

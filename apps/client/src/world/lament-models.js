import * as THREE from 'three';
import { buildBoat } from './boats.js';

const [walnut, teak, ash, bark, drift, chalk, basalt, shale, stone, silver, ivory,
  pine, grass, lime, moss, bud, mauve, rose, pollen] = [
  0x402c20, 0x8d6242, 0xd2a667, 0x564d46, 0x968c7e, 0xd7cabb, 0x454440, 0x656460, 0x8d8a81,
  0xb3ada0, 0xf4edde, 0x29492a, 0x557e35, 0x94b74c, 0x727536, 0x467741, 0x804488, 0xd26abd, 0xffd34d,
].map(n => new THREE.Color(n));
const tau = Math.PI * 2;

function ground(s, first) {
  let low = Infinity;
  for (let i = first + 1; i < s.pos.length; i += 3) low = Math.min(low, s.pos[i]);
  for (let i = first + 1; i < s.pos.length; i += 3) s.pos[i] -= low;
}

function lamentSkiff(s, round, pose, wide, deep) {
  const first = s.pos.length;
  buildBoat(s, { style: 'boat', wide: wide - 0.028, deep }, [walnut, teak, ash]);
  // The two drawings face opposite directions. Turn the entire hull
  // and the thwarts together, keeping the same outward winding.
  if (pose === 40) for (const v of [s.pos, s.nor]) for (let i = first; i < v.length; i += 3) {
    v[i] *= -1;
    v[i + 2] *= -1;
  }
  ground(s, first);
}

function branch(s, round, a, b, r, tip, color, end) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), length = axis.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  const first = s.pos.length;
  round(s, ...a, [[0, 0, end], [r, 0, color], [tip, length, color], [0, length, end]],
    7, new THREE.Matrix4().makeRotationFromQuaternion(turn));
  if (!a[1]) for (let i = first + 1; i < s.pos.length; i += 3) s.pos[i] = Math.max(0, s.pos[i]);
}

function lamentDriftwood(s, round, pose, wide) {
  const first = s.pos.length, r = wide * 0.874;
  branch(s, round, [-r, 0.168, 0.25], [r, 0.171, -0.16], 0.172, 0.122, drift, chalk);
  branch(s, round, [-r * 0.66, 0.112, -0.36], [r * 0.55, 0.363, 0.298], 0.111, 0.082, chalk, drift);
  branch(s, round, [-r * 0.24, 0.194, 0.096], [-r * 0.62, 0.402, 0.457], 0.084, 0.057, drift, chalk);
  branch(s, round, [r * 0.47, 0.197, -0.051], [r * 0.655, 0.301, -0.502], 0.077, 0.043, bark, chalk);
  ground(s, first);
}

function lamentStone(s, round, pose) {
  const tall = pose >= 28;
  const h = pose === 12 ? 0.57 : pose === 13 ? 0.83 : pose === 28 ? 1.98 : 2.26;
  const r = pose % 2 ? 0.59 : 0.47;
  round(s, 0, 0, 0, [[0, 0, basalt], [r * 0.94, 0, basalt], [r, h * 0.19, shale],
    [r * 0.79, h * 0.79, stone], [r * 0.56, h * 0.96, silver], [0, h, stone]], 9);
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6 + pose, ridge = h * (0.38 + 0.15 * (i * 7 % 4)), tone = i % 2 ? shale : stone;
    round(s, Math.cos(a) * r * 0.72, 0, Math.sin(a) * r * 0.72,
      [[0, 0, basalt], [0.241, 0, basalt], [0.19, ridge * 0.78, tone], [0.124, ridge, silver],
        [0, ridge + 0.015, stone]], tall ? 6 : 5);
  }
  if (tall) for (const side of [-1, 1]) {
    const x = side * (pose === 28 ? 0.166 : 0.102), z = side * (r * 0.81);
    round(s, x, h * 0.54, z, [[0.13, 0, basalt], [0.122, 0.148, shale],
      [0.061, 0.208, basalt], [0, 0.209, basalt]], 7);
  }
}

function lamentShingle(s, round) {
  // Small enough for the figures on the starting map to stand among them.
  for (const [x, z, r, h] of [[-0.16, 0.097, 0.142, 0.087], [0.154, -0.144, 0.179, 0.104],
    [0.229, 0.186, 0.076, 0.064]]) {
    round(s, x, 0, z, [[0, 0, stone], [r, 0, stone], [r * 0.85, h * 0.68, silver], [0, h, chalk]], 6);
  }
}

// Closed foliage with a folded upper surface and darker underside.
function leaf(s, [x, y, z], a, radius, w, rise, arch, color, edge) {
  const dx = Math.cos(a), dz = Math.sin(a);
  const at = (u, v, h) => [x + radius * u * dx - w * v * dz, y + h, z + radius * u * dz + w * v * dx];
  const points = [[x, y, z], at(0.45, 1, arch), at(1, 0, rise), at(0.45, -1, arch)];
  const top = at(0.45, 0, arch + w * 0.55), base = at(0.45, 0, arch - w * 0.19);
  for (let i = 0; i < 4; i++) {
    const p = points[i], q = points[(i + 1) % 4];
    s.tri(p, q, top, i === 1 || i === 2 ? edge : color);
    s.tri(q, p, base, color);
  }
}

function lamentGrass(s, round, pose) {
  const big = pose === 36, h = big ? 0.51 : 0.34;
  for (let i = 0; i < (big ? 18 : 9); i++) {
    const r = (i * 5 % 9) / 8, a = pose + i * 2.4, y = h * (0.39 + 0.61 * r);
    leaf(s, [Math.cos(a) * 0.099, 0, Math.sin(a) * 0.099], a, (0.503 - 0.406 * r) * (big ? 1 : 0.61),
      big ? 0.069 : 0.042, y, y * 0.76, big ? moss : grass, i % 3 ? lime : grass);
  }
}

function lamentSeedling(s, round) {
  for (const [x, z, h] of [[0.167, -0.12, 0.25], [-0.036, 0.181, 0.132], [-0.226, -0.096, 0.076]]) {
    round(s, x, 0, z, [[0.021, 0, pine], [0.013, h, grass], [0, h, lime]], 5);
    for (let i = 0; i < 3; i++)
      leaf(s, [x, h * 0.8, z], i * tau / 3 + z, h * 0.56, h * 0.164, h * 0.34, h * 0.26, pine, grass);
  }
}

function lamentBlooms(s, round, pose) {
  const n = pose === 30 ? 1 : pose === 31 ? 7 : 4;
  const h = n === 1 ? 0.36 : n === 7 ? 0.58 : 0.46;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = i ? (n === 7 ? 0.353 : 0.246) : 0;
    const x = r * Math.cos(a), z = r * Math.sin(a), y = h - 0.049 - (i % 4) * 0.055;
    round(s, x, 0, z, [[0.021, 0, pine], [0.014, y, grass], [0.042, y + 0.01, pollen],
      [0, y + 0.038, pollen]], 6);
    for (let j = 0; j < 4; j++)
      leaf(s, [x, 0.046, z], a + j * tau / 4, 0.205, 0.068, 0.107, 0.092, pine, bud);
    for (let j = 0; j < 5; j++)
      leaf(s, [x, y, z], a + j * tau / 5, 0.111, 0.059, 0.045, 0.017, n === 1 ? chalk : mauve, n === 1 ? ivory : rose);
  }
}

function lamentMangrove(s, round, pose) {
  const mature = pose === 15, top = mature ? 2.32 : 1.95;
  const fork = [0.029, 0.95, 0], fan = [0, 0.53, 0];
  for (let i = 0; i < (mature ? 6 : 4); i++) {
    const a = i * tau / (mature ? 6 : 4), reach = 0.551 - (i % 3) * 0.059;
    const foot = [reach * Math.cos(a), 0, reach * Math.sin(a)];
    const knee = [foot[0] * 0.664, 0.312, foot[2] * 0.664];
    branch(s, round, foot, knee, 0.047, 0.07, bark, bark);
    branch(s, round, knee, fan, 0.07, 0.085, bark, bark);
  }
  branch(s, round, fan, fork, 0.132, 0.091, bark, drift);
  const n = mature ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = i ? 0.213 + 0.068 * (i % 3) : 0;
    const head = [r * Math.cos(a), top - 0.352 - (i ? 0.2 + (i % 3) * 0.127 : 0), r * Math.sin(a)];
    branch(s, round, fork, head, 0.057, 0.032, bark, bark);
    for (let j = 0; j < 9; j++) {
      const y = j % 3;
      leaf(s, head, a + 2.4 * j, 0.325 - y * 0.077, 0.133, 0.234 * y - 0.116, 0.129 * y,
        j % 2 ? pine : grass, y < 2 ? bud : lime);
    }
  }
}

export const lamentModels = {
  lamentSkiff, lamentStone, lamentShingle, lamentDriftwood, lamentMangrove, lamentGrass, lamentSeedling, lamentBlooms,
};

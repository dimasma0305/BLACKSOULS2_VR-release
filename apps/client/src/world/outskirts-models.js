import * as THREE from 'three';

const [dark, timber, oak, brass, iron, clay, lip, shade, block, pale, rust, carpet, ink] = [
  0x422c1a, 0x714926, 0x936840, 0xc09a50, 0x433e3b, 0x9a7141, 0xc09865,
  0x4d473a, 0x897e65, 0xb6ac91, 0x7a2b13, 0xab3d1d, 0x271c14,
].map(c => new THREE.Color(c));

function rail(s, a, b, r, color) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const half = d.length() / 2;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  s.beam(a.map((v, i) => (v + b[i]) * 0.5), [r, half, r], color, new THREE.Matrix4().makeRotationFromQuaternion(q));
}

function towerJar(s, round, pose) {
  const small = pose === 103, h = small ? 0.86 : 1.285;
  round(s, 0, 0, 0, [[0, 0, dark], [0.254, 0, dark], [0.3, 0.11, clay], [0.483, 0.63, clay],
    [0.421, 0.774, lip], [0.23, 0.847, clay], [0.26, 0.921, lip], [0.27, 0.984, clay],
    [0.2, 1, lip], [0.149, 0.91, dark], [0, 0.86, ink]].map(([w, y, c]) => [w, h * y, c]));
  for (const d of [-1, 1]) {
    const bend = [d * 0.55, h * 0.823, 0];
    rail(s, [d * 0.196, h * 0.89, 0], bend, 0.045, lip);
    rail(s, bend, [d * 0.43, h * 0.475, 0], 0.052, clay);
  }
}

function towerCask(s, round) {
  round(s, 0, 0, 0, [[0, 0, dark], [0.345, 0, timber], [0.369, 0.13, oak], [0.39, 0.15, iron],
    [0.396, 0.212, iron], [0.379, 0.237, timber], [0.442, 0.75, oak], [0.461, 0.762, iron],
    [0.47, 0.836, iron], [0.449, 0.84, timber], [0.459, 0.923, oak], [0.403, 0.923, timber],
    [0.318, 0.12, dark], [0, 0.116, dark]]);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 6;
    rail(s, [Math.cos(a) * 0.374, 0.21, Math.sin(a) * 0.374],
      [Math.cos(a) * 0.441, 0.76, Math.sin(a) * 0.441], 0.012, dark);
  }
}

function towerChest(s, round, pose) {
  const bound = pose === 97, h = bound ? 1.27 : 1.08;
  for (let i = 0; i < 6; i++)
    s.beam([(i - 2.5) * 0.193, h / 2, 0], [0.095, h / 2, 0.513], i % 2 ? timber : oak);
  for (const d of [-1, 1]) {
    for (const y of [0.087, h - 0.087]) s.beam([0, y, 0], [0.632, 0.082, 0.56], dark);
    s.beam([d * 0.556, h / 2, 0], [0.067, h / 2, 0.544], timber);
    if (bound) {
      s.beam([0, h * 0.485, 0], [0.607, 0.052, 0.56], iron);
      s.beam([0, h * 0.726, d * 0.522], [0.38, 0.184, 0.018], pale);
      for (let i = -1; i <= 1; i++) s.beam([0, h * 0.73 + i * 0.078, d * 0.55], [i ? 0.213 : 0.314, 0.015, 0.012], ink);
    } else rail(s, [-0.49, 0.135, d * 0.544], [0.49, h - 0.135, d * 0.544], 0.062, oak);
  }
}

function towerLocker(s, round) {
  s.beam([0, 0.506, 0], [0.67, 0.506, 0.533], timber);
  round(s, 0, 0.952, 0, [[0, -0.661, dark], [0.43, -0.661, timber],
    [0.43, 0.661, dark], [0, 0.661, timber]], 16, new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI / 11;
    s.beam([0, 0.952 + 0.405 * Math.sin(a), 0.474 * Math.cos(a)], [0.659, 0.077, 0.114],
      i % 2 ? timber : oak, new THREE.Matrix4().makeRotationX(-a));
  }
  for (const d of [-1, 1]) {
    s.beam([d * 0.477, 0.526, 0], [0.061, 0.526, 0.566], iron);
    for (const y of [0.1, 0.841]) s.beam([0, y, 0], [0.694, 0.069, 0.583], dark);
    s.beam([0, 0.795, d * 0.59], [0.098, 0.136, 0.029], brass);
    s.beam([0, 0.805, d * 0.633], [0.024, 0.051, 0.016], ink);
  }
}

// Breaches have splintered sides, a recessed black centre and a rim at
// floor level. Keep the crosswise break separate from the taller stump.
function towerBreak(s, round, pose) {
  const long = pose === 101, x = long ? 1.34 : 0.591, z = long ? 0.516 : 1.22;
  s.beam([0, 0.056, 0], [x, 0.056, z], ink);
  for (const d of [-1, 1]) {
    s.beam([0, 0.133, d * z], [x, 0.077, 0.072], oak);
    s.beam([d * x, 0.141, 0], [0.077, 0.091, z], timber);
    for (let i = 0; i < 5; i++) {
      const h = (long ? 0.66 : 1.63) * (0.51 + (i * 3 % 5) * 0.12);
      const p = long ? [d * (x - 0.082), 0.19, (i - 2) * 0.212] : [d * x, 0.178, -0.9 + i * 0.405];
      rail(s, p, [p[0] - d * 0.134, h, p[2]], long ? 0.098 : 0.148, i % 2 ? dark : timber);
    }
  }
}

function towerPane(s) {
  s.beam([0, 1.47, 0], [0.745, 1.47, 0.059], ink);
  for (const d of [-1, 1]) {
    s.beam([d * 0.669, 1.47, 0], [0.078, 1.47, 0.126], timber);
    s.beam([d * 0.213, 1.47, 0], [0.034, 1.47, 0.087], oak);
  }
  for (const y of [0.112, 0.982, 1.846, 2.828]) s.beam([0, y, 0], [0.741, 0.101, 0.111], dark);
}

function towerArch(s) {
  for (let i = -3; i <= 3; i++) {
    const h = 3.64 + Math.sqrt(1.266 ** 2 - (i * 0.334) ** 2);
    s.beam([i * 0.334, h / 2, 0], [0.056, h / 2, 0.079], dark);
  }
  for (const d of [-1, 1]) {
    s.beam([1.287 * d, 1.84, 0], [0.158, 1.84, 0.226], timber);
    for (const y of [0.256, 3.492]) s.beam([1.287 * d, y, 0], [0.188, 0.135, 0.249], oak);
  }
  for (const y of [0.116, 1.779, 3.605]) s.beam([0, y, 0], [1.246, 0.108, 0.115], timber);
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) * Math.PI / 16;
    s.beam([1.27 * Math.cos(a), 3.625 + 1.27 * Math.sin(a), 0], [0.137, 0.142, 0.191],
      i % 2 ? oak : timber, new THREE.Matrix4().makeRotationZ(a));
  }
}

function towerGatePier(s, round) {
  for (const d of [-1, 1]) {
    const x = d * 0.464, tone = d < 0 ? shade : pale;
    s.beam([x, 2.012, 0], [0.424, 2.012, 0.449], tone);
    for (const y of [0.11, 0.286, 1.462, 2.72, 3.686, 3.906])
      s.beam([x, y, 0], [0.473, 0.104, 0.513], y === 0.11 ? shade : block);
    for (const z of [-0.429, 0.429]) for (const a of [-0.262, 0, 0.262])
      round(s, x + a, 0.156, z, [[0.072, 0, block], [0.064, 3.676, tone]], 6);
  }
}

function towerTwins(s, round, k) {
  s.beam([0, 0.171, 0], [0.586, 0.171, 0.452], shade);
  s.beam([0, 0.407, 0], [0.632, 0.073, 0.488], block);
  for (const d of [-1, 1]) {
    const bend = [d * 0.438, 0.964, 0], head = [d * 0.213, 1.537, 0];
    rail(s, [0, 0.372, 0], bend, 0.163, k === 232 ? block : shade);
    rail(s, bend, head, 0.171, block);
    round(s, ...head, [[0.12, -0.176, shade], [0.22, 0.034, block], [0.19, 0.213, pale], [0, 0.321, block]], 9);
  }
}

// Two wall courses continue over the north-south aisle. Only the
// corbels hang down at the walls and the centre has full headroom.
function towerCrossing(s) {
  s.beam([0, 3.371, 0], [0.42, 0.203, 1.523], block);
  for (const d of [-1, 1]) {
    // Narrow pilasters dress the supporting walls, leaving the lane
    // clear. Their feet are also the pieces left behind after a cut.
    s.beam([0, 1.394, d * 1.526], [0.302, 1.394, 0.091], block);
    s.beam([0, 0.152, d * 1.526], [0.401, 0.152, 0.134], shade);
    for (const edge of [-1, 1])
      s.beam([edge * 0.286, 1.49, d * 1.438], [0.061, 1.205, 0.038], pale);
    s.beam([d * 0.409, 3.448, 0], [0.067, 0.096, 1.526], pale);
    s.beam([0, 2.963, d * 1.336], [0.411, 0.266, 0.208], shade);
    rail(s, [0, 2.798, d * 1.364], [0, 3.172, d * 0.823], 0.123, block);
  }
}

function sideRail(s, x0, x1, z0, z1, y0, y1) {
  const at = (t, h) => [x0 + t * (x1 - x0), y0 + (y1 - y0) * t + h, z0 + (z1 - z0) * t];
  for (const y of [0.174, 0.929]) rail(s, at(0, y), at(1, y), 0.061, block);
  rail(s, at(0, 1.008), at(1, 1.008), 0.057, pale);
  const count = Math.ceil(Math.abs(x1 - x0) / 0.56);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    rail(s, at(t, 0), at(t, 0.981), 0.054, shade);
    rail(s, at(t, 0.719), at(t, 0.833), 0.093, block);
  }
}

function towerStair(s, round, k, wide) {
  const dir = k === 130 ? 1 : -1, red = k === 156;
  // The sky stair turns in plan. Follow the level of the walk surface
  // instead of adding an unsupported second rise to each short tread.
  const count = Math.round(wide * 4), run = wide / count;
  for (let i = 0; i < count; i++) {
    const x = -wide + (i * 2 + 1) * run, z = x * dir * 0.5;
    s.beam([x, 0.054, z], [run - 0.003, 0.054, 0.977], i % 2 ? shade : block);
    if (red) s.beam([x, 0.119, z], [run, 0.012, 0.604], i % 2 ? carpet : rust);
  }
  for (const d of [-1, 1]) sideRail(s, -wide, wide, d * 0.92 - wide * dir / 2,
    d * 0.92 + wide * dir / 2, 0.058, 0.058);
}

function towerCrook(s) {
  s.beam([0, 0.073, -0.172], [1.499, 0.073, 0.514], shade);
  sideRail(s, -1.5, 1.5, 0.294, 0.294, 0, 0);
}

function galleryStair(s, round, k, wide) {
  const red = k === 156, count = red ? 16 : 36, run = wide / count;
  const rise = i => red ? 0.037 * Math.min(i, count - i) : i * 0.142;
  for (let i = 0; i < count; i++) {
    const x = -wide + run * (2 * i + 1), h = rise(i) + 0.13;
    s.beam([x, h - 0.066, 0], [run, 0.066, 0.723], i % 2 ? shade : block);
    s.beam([x, h + 0.018, 0], [run, 0.025, red ? 0.58 : 0.737], red ? carpet : pale);
  }
  for (const d of [-1, 1]) for (const a of [-1, 1]) {
    const x0 = a < 0 ? -wide : 0, x1 = x0 + wide, z = d * 0.669;
    const y0 = rise(a < 0 ? 0 : count / 2), y1 = rise(a < 0 ? count / 2 : count);
    rail(s, [x0, y0 + 0.114, z], [x1, y1 + 0.114, z], 0.114, shade);
    sideRail(s, x0, x1, z, z, y0 + 0.098, y1 + 0.098);
  }
}

export const outskirtsModels = { towerCask, towerJar, towerLocker, towerChest, towerBreak, towerPane, towerArch,
  towerGatePier, towerTwins, towerCrossing, towerCrook, towerStair, galleryStair };

import * as THREE from 'three';
import { gourdModels } from './gourd-models.js';
import { officeModels } from './office-models.js';

const [coal, iron, steel, silver, oak, wood, brass, gold, cream, chalk, red, wine,
  pink, blue, mint, green, pine, orange, squash, amber, plum] =
  [0x251c1a, 0x39363b, 0x797c81, 0xb7c1c2, 0x553120, 0xa36232, 0xbb803f, 0xffcb59, 0xffefbf, 0xefeef1,
    0xcd372b, 0x8a221b, 0xf39c9e, 0x4a84ae, 0xb8e1e0, 0x699238, 0x245239, 0xf89115, 0xc36209,
    0xffb51e, 0x994067].map(value => new THREE.Color(value));
const sides = [-1, 1];
const tau = Math.PI * 2;
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const roll = a => new THREE.Matrix4().makeRotationX(a);

function orb(s, round, x, y, z, r, c) {
  round(s, x, y, z, [[0, -r, c], [0.707 * r, -0.707 * r, c], [r, 0, c],
    [0.707 * r, 0.707 * r, c], [0, r, c]], 10);
}

function legs(s, w, d, h, c) {
  for (const a of sides) for (const b of sides)
    s.beam([a * w, h / 2, b * d], [0.047, h / 2, 0.047], c);
}

// A single closed, ribbed shell with a narrower footprint front to back.
// Its front stops at the threshold. The scripted door remains in front.
function inn(s, round) {
  const first = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, squash], [5.63, 0, squash], [6.47, 1.49, squash],
    [6.691, 3.319, orange], [6.213, 4.744, orange], [5.052, 5.844, amber],
    [2.918, 6.728, amber], [1.28, 6.614, orange], [0, 6.24, squash]], 64);
  const normal = new THREE.Vector3(), seam = new THREE.Color();
  for (let i = first; i < s.pos.length; i += 3) {
    const a = Math.atan2(s.pos[i], s.pos[i + 2]), c = Math.cos(8 * a);
    const f = 0.958 + 0.042 * c;
    s.pos[i] *= f;
    s.pos[i + 2] *= 0.527 * f;
    // d(radius)/d(angle) tilts the normals into the seams.
    normal.fromArray(s.nor, i);
    const da = -0.336 * Math.sin(8 * a) / f * Math.hypot(normal.x, normal.z);
    normal.x -= da * Math.cos(a);
    normal.z = (normal.z + da * Math.sin(a)) / 0.527;
    normal.normalize().toArray(s.nor, i);
    if (c < 0) seam.fromArray(s.col, i).multiplyScalar(1 + 0.183 * c).toArray(s.col, i);
  }
  round(s, 0, 6.269, 0, [[0, 0, pine], [0.87, 0, green], [0.53, 0.617, pine],
    [0.348, 1.216, green], [0, 1.216, pine]], 10);
  for (const a of sides) {
    s.beam([a * 0.834, 1.034, 3.26], [0.128, 1.034, 0.353], wood);
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) * Math.PI / 16;
      s.beam([a * 0.845 * Math.sin(t), 2.069 + 0.859 * Math.cos(t), 3.332],
        [0.089, 0.123, 0.284], i % 2 ? brass : wood, tilt(-a * t));
    }
  }
  for (const a of [0, -1, 1]) {
    const x = 3.569 * a, z = a ? 2.765 : 3.467;
    s.beam([x, 4.087, z], [0.53, 0.632, 0.174], oak, yaw(a * 0.329));
    s.beam([x, 4.087, z + 0.073], [0.423, 0.504, 0.146], coal, yaw(a * 0.329));
    for (const b of sides)
      s.beam([x + b * 0.217, 4.087, z + 0.241 - b * a * 0.074], [0.03, 0.519, 0.031], brass);
    s.beam([x, 4.128, z + 0.241], [0.487, 0.037, 0.037], wood, yaw(a * 0.329));
  }
  // The two square rear corners of the original footprint lie beyond
  // the curved pumpkin. Ground trellises occupy those collision cells.
  for (const a of sides) {
    const x = a * 5.943;
    s.beam([x, 0.419, -2.876], [0.563, 0.419, 0.539], oak);
    for (const h of [0.179, 0.729]) s.beam([x, h, -2.876], [0.617, 0.061, 0.575], brass);
    for (let j = 0; j < 5; j++) {
      const z = -2.867 + j * 0.323, y = 1.068 + j * 0.278;
      s.beam([x - j * a * 0.157, y, z], [0.102, 0.105, 0.371], pine, roll(-0.75));
      orb(s, round, x - j * a * 0.157, y, z, 0.36, j % 2 ? pine : green);
    }
  }
  for (const a of sides) for (let j = 0; j < 9; j++) {
    const x = 1.145 + j * 0.547, y = 0.319 + 0.035 * j * j;
    const z = 3.052 * Math.sqrt(1 - (x / 6.69) ** 2);
    s.beam([x * a, y, z], [0.324, 0.116, 0.314], pine, tilt(a * 0.118 * j));
    s.beam([(x + 0.072) * a, y + 0.189, z + 0.139], [0.289, 0.187, 0.237], green, tilt(j));
    if (j % 3 === 1) orb(s, round, x * a, y, z + 0.283, 0.179, gold);
  }
}

function pumpkin(s, round, k) {
  gourdModels.gourdPumpkin(s, round, k === 24 ? 104 : 105);
  if (k === 34) round(s, 0, 0.759, 0, [[0, 0, wine], [0.617, 0, wine], [0.392, 0.074, red],
    [0.237, 0.368, wine], [0, 0.586, red]], 10);
}

function candy(s, round, k) {
  if (k < 42) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.355, z = Math.sin(i * 3.96) * 0.222;
      round(s, x, 0, z, [[0, 0, wood], [0.134, 0, amber], [0.153, 0.151, orange], [0, 0.243, amber]], 8);
      s.beam([x, 0.128, z + 0.132], [0.074, 0.028, 0.016], oak);
    }
  } else if (k < 200) {
    const count = k <= 185 ? 1 : 3;
    for (let i = 0; i < count; i++) orb(s, round, (i - (count - 1) / 2) * 0.348, 0.2115,
      (i % 2 ? 0.14 : -0.14), 0.2115, [wood, green, plum][(k - 184 + i) % 3]);
  } else {
    const tint = [pink, plum, red, wine][k - 201];
    orb(s, round, 0, 0.179, 0, 0.179, tint);
    for (const a of sides) s.beam([a * 0.259, 0.173, 0], [0.132, 0.119, 0.149], tint, tilt(a * 0.303));
  }
}

function candle(s, round, k) {
  round(s, 0, 0, 0, [[0, 0, iron], [0.319, 0, steel], [0.162, 0.247, iron],
    [0.162, 2.452, cream], [0, 2.452, cream]], 12);
  for (let j = 0; j < 7; j++) round(s, 0, 0.359 + j * 0.308, 0,
    [[0.156, -0.041, chalk], [0.17, 0, k === 21 ? pink : mint], [0.17, 0.117, k === 21 ? plum : green],
      [0.156, 0.133, chalk]], 12, tilt(0.321));
  s.beam([0, 2.537, 0], [0.016, 0.134, 0.016], coal);
}

function shelf(s, round, k, w) {
  const rail = k < 80 ? wood : k < 96 ? green : blue, style = (k >> 1) % 4;
  s.beam([0, 1.048, -0.474], [w - 0.053, 1.048, 0.069], coal);
  for (const a of sides) s.beam([a * (w - 0.081), 1.082, 0], [0.061, 1.082, 0.527], oak);
  s.beam([0, 2.141, 0], [w - 0.016, 0.1, 0.589], rail);
  for (let j = 0; j < 3; j++) {
    const y = 0.072 + j * 0.663;
    s.beam([0, y, 0], [w - 0.055, 0.072, 0.531], rail);
    if (style === 3 || k === 116) continue;
    const n = Math.round(w * 3.815);
    for (let i = 0; i < n; i++) {
      const x = (2 * i + 1 - n) * (w - 0.146) / n;
      const tint = [red, mint, pine, plum, blue, gold][(i + j + k) % 6];
      round(s, x, y + 0.072, 0.159, [[0, 0, coal], [0.143, 0, tint], [0.159, 0.252, tint],
        [0.082, 0.337, tint], [0.082, 0.444, brass], [0, 0.444, wood]], 8);
    }
  }
  if (style === 0 || k === 116) {
    s.beam([0, 1.026, 0.51], [0.033, 1.026, 0.046], rail);
    for (const a of sides) s.beam([a * 0.103, 1.078, 0.566], [0.026, 0.116, 0.037], brass);
  }
}

function bed(s) {
  legs(s, 0.522, 0.566, 0.517, oak);
  s.beam([0, 0.492, 0], [0.651, 0.152, 0.681], wine);
  s.beam([0, 0.685, 0.181], [0.614, 0.113, 0.471], brass);
  s.beam([0, 0.775, -0.453], [0.546, 0.14, 0.198], chalk);
}

function glass(s, round, k) {
  const h = k === 233 ? 0.071 : 0.595;
  const c = [red, plum, blue, mint, gold][k - 233];
  s.beam([0, h, 0], [0.664, h, 0.661], c);
  s.beam([0, h, 0], [0.712, h * 0.868, 0.637], c);
  s.beam([0, h, 0], [0.639, h * 0.868, 0.713], c);
  s.beam([0, h * 1.092, 0.714], [0.041, h * 0.72, 0.009], chalk, tilt(-0.705));
}

function globe(s, round, k) {
  round(s, 0, 0, 0, [[0, 0, iron], [0.4, 0, steel], [0.39, 0.159, silver], [0.219, 0.217, iron],
    [0.165, 0.925, steel], [0.397, 1.141, silver], [0.448, 1.32, steel], [0, 1.219, coal]], 12);
  if (k === 240) orb(s, round, 0, 1.573, 0, 0.363, blue);
}

function lamp(s, round, k) {
  if (k === 46) {
    round(s, 0, 0, 0, [[0, 0, coal], [0.417, 0, iron], [0.361, 0.143, steel],
      [0.089, 0.195, iron], [0.089, 0.624, iron], [0.314, 0.75, brass], [0.269, 1.296, cream],
      [0.358, 1.339, steel], [0, 1.579, iron]], 8);
    for (const a of sides) for (const b of sides)
      s.beam([a * 0.21, 1, b * 0.21], [0.019, 0.356, 0.019], iron);
    return;
  }
  round(s, -0.594, 0, 0, [[0, 0, wine], [0.15, 0, brass], [0.109, 0.306, wine],
    [0.047, 0.377, red], [0.047, 3.733, red], [0, 3.733, red]], 10);
  s.beam([-0.263, 3.687, 0], [0.331, 0.049, 0.051], wine);
  round(s, 0, 2.244, 0, [[0, 0, chalk], [0.264, 0.098, cream], [0.393, 0.347, gold],
    [0.352, 0.589, amber], [0.125, 0.762, gold], [0.095, 0.875, red],
    [0.033, 0.901, wine], [0.033, 1.446, wine], [0, 1.446, wine]], 16);
}

function chair(s, round, k) {
  const c = k === 52 ? green : pine;
  legs(s, 0.338, 0.25, 0.472, oak);
  s.beam([0, 0.475, 0], [0.446, 0.065, 0.389], c);
  for (let i = -2; i <= 2; i++) s.beam([i * 0.184, 0.808, -0.35], [0.028, 0.404, 0.024], c);
  s.beam([0, 1.193, -0.35], [0.414, 0.043, 0.037], green);
}

function kitchen(s, round) {
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.478;
    s.beam([x, 0.489, 0], [0.733, 0.489, 0.558], chalk);
    s.beam([x, 0.965, 0], [0.739, 0.079, 0.652], silver);
    s.beam([x, 1.174, -0.577], [0.736, 0.174, 0.071], cream);
    for (const a of sides) {
      s.beam([x + a * 0.353, 0.479, 0.566], [0.333, 0.391, 0.033], red);
      s.beam([x + a * 0.159, 0.716, 0.612], [0.088, 0.025, 0.024], steel);
      if (i === 1) for (const b of sides) round(s, x + a * 0.332, 1.041, b * 0.229,
        [[0.217, 0, iron], [0.217, 0.055, iron], [0, 0.055, coal]], 10);
    }
  }
  s.beam([0, 1.041, 0.041], [0.539, 0.014, 0.351], steel);
  s.beam([0, 1.182, -0.364], [0.029, 0.155, 0.029], steel);
  s.beam([0, 1.311, -0.198], [0.029, 0.027, 0.162], silver);
}

function bottles(s, round, k) {
  const cabinet = k === 52, n = cabinet ? 6 : k === 85 || k === 86 || k === 87 ? 1 : 3;
  if (cabinet) {
    legs(s, 1.296, 0.395, 0.91, wine);
    s.beam([0, 0.866, 0], [1.403, 0.089, 0.486], red);
    s.beam([0, 1.284, -0.399], [1.391, 0.358, 0.064], wine);
  }
  for (let i = 0; i < n; i++) {
    const c = [wine, red, pine, brass][(i + k) % 4], h = cabinet ? 0.942 : 0;
    round(s, (i - (n - 1) / 2) * 0.385, h, 0, [[0, 0, coal], [0.161, 0, c], [0.161, 0.175, c],
      [0.161, 0.184, cream], [0.161, 0.375, cream], [0.161, 0.384, c], [0.06, 0.461, c],
      [0.06, cabinet ? 0.626 : 0.781, c], [0.071, cabinet ? 0.7 : 0.854, gold], [0, cabinet ? 0.7 : 0.854, wood]], 10);
  }
}

function seat(s, round, k, w) {
  if (k === 140 || k === 148) {
    const c = k === 140 ? red : steel;
    round(s, 0, 0, 0, [[0, 0, coal], [0.281, 0, iron], [0.369, 0.569, c],
      [0.431, 0.637, c], [0.404, 0.747, c], [0, 0.751, c]], 14);
    return;
  }
  legs(s, w - 0.427, 0.357, 0.412, steel);
  s.beam([0, 0.374, 0], [w - 0.141, 0.048, 0.4], steel);
  for (let i = -2; i <= 2; i++) {
    const z = k === 204 ? 0.306 : -0.306;
    s.beam([i * 0.806, 0.471, 0], [0.389, 0.069, 0.419], chalk);
    s.beam([i * 0.806, 0.764, z], [0.389, 0.324, 0.09], chalk);
  }
}

function bench(s) {
  legs(s, 0.577, 0.226, 0.438, steel);
  s.beam([0, 0.377, 0], [0.749, 0.106, 0.316], red);
}

function cake(s, round, k) {
  const c = k === 240 ? pink : wood;
  for (let i = 0; i < 3; i++) {
    const r = 0.632 - 0.153 * i;
    round(s, 0, i * 0.464, 0, [[0, 0, wine], [r, 0, c], [r, 0.319, c],
      [r + 0.011, 0.403, chalk], [r - 0.024, 0.464, chalk], [0, 0.464, chalk]], 14);
    for (let j = 0; j < 7; j++) orb(s, round, r * Math.cos(j * tau / 7),
      0.348 + i * 0.464, r * Math.sin(j * tau / 7), 0.093, cream);
  }
  orb(s, round, 0, 1.529, 0, 0.173, k === 240 ? mint : green);
}

function table(s, round) {
  legs(s, 0.931, 0.596, 0.854, steel);
  round(s, 0, 0, 0, [[0, 0.776, steel], [1.387, 0.776, steel], [1.415, 0.853, silver],
    [1.331, 0.893, chalk], [0, 0.893, chalk]], 20);
}

function wheel(s, round, k) {
  const first = s.pos.length;
  officeModels.officeWheelchair(s, round);
  const m = yaw(k === 67 ? 0 : k === 68 ? Math.PI / 2 : -Math.PI / 2);
  const v = new THREE.Vector3();
  for (const a of [s.pos, s.nor]) for (let i = first; i < a.length; i += 3)
    v.fromArray(a, i).applyMatrix4(m).toArray(a, i);
}

function rail(s, round) {
  round(s, 0, 0, 0, [[0, 0, iron], [0.302, 0, iron], [0.308, 0.066, steel],
    [0.031, 0.119, steel], [0.031, 2.066, silver], [0, 2.066, silver]], 8);
  s.beam([0, 2.052, 0], [0.24, 0.032, 0.021], silver);
  s.beam([0.168, 1.792, 0], [0.108, 0.203, 0.052], mint);
  s.beam([0.168, 1.637, 0], [0.107, 0.037, 0.056], chalk);
}

function curtain(s) {
  for (const a of sides) {
    s.beam([1.337 * a, 1.141, 0], [0.033, 1.141, 0.031], steel);
    s.beam([1.337 * a, 0.038, 0], [0.104, 0.038, 0.437], iron);
  }
  s.beam([0, 2.238, 0], [1.403, 0.027, 0.029], silver);
  for (let i = -6; i <= 6; i++)
    s.beam([i * 0.201, 1.233, 0], [0.129, 0.982, 0.026], i % 2 ? mint : chalk, yaw(i % 2 ? 0.539 : -0.539));
}

function screen(s) {
  s.beam([0, 0.046, 0], [0.318, 0.046, 0.26], steel);
  s.beam([0, 0.539, 0], [0.057, 0.539, 0.049], silver);
  s.beam([0, 1.051, 0], [0.519, 0.434, 0.086], iron);
  s.beam([0, 1.051, 0.082], [0.452, 0.373, 0.026], coal);
  for (const x of sides) s.beam([0.216 * x, 1.095, 0.104], [0.103, 0.206, 0.016], steel, tilt(0.19 * x));
}

function ward(s) {
  legs(s, 0.491, 1.696, 0.711, steel);
  s.beam([0, 0.699, 0], [0.646, 0.19, 1.961], mint);
  s.beam([0, 0.936, -1.501], [0.536, 0.138, 0.354], chalk);
  for (const a of sides) {
    s.beam([0, 1.102, 1.98 * a], [0.623, 0.047, 0.036], silver);
    for (const b of sides) s.beam([0.59 * b, 0.758, 1.98 * a], [0.038, 0.378, 0.037], silver);
  }
}

function gift(s) {
  s.beam([0, 0.347, 0], [0.448, 0.347, 0.434], chalk);
  s.beam([0, 0.661, 0], [0.473, 0.074, 0.449], cream);
  for (const [w, d] of [[0.069, 0.455], [0.479, 0.067]])
    s.beam([0, 0.398, 0], [w, 0.398, d], red);
}

function candelabra(s, round) {
  round(s, 0, 0, 0, [[0, 0, oak], [0.249, 0, brass], [0.054, 0.101, gold],
    [0.054, 0.379, brass], [0, 0.379, brass]], 8);
  s.beam([0, 0.327, 0], [0.296, 0.034, 0.032], gold);
  for (let i = -1; i <= 1; i++) {
    const y = i ? 0.642 : 0.785;
    round(s, i * 0.266, 0, 0, [[0, 0.352, brass], [0.072, 0.352, gold],
      [0.047, 0.419, cream], [0.047, y, cream], [0, y, cream]], 8);
  }
}

function fir(s, round, k) {
  const a = k === 55 ? 0.574 : 1;
  round(s, 0, 0, 0, [[0, 0, oak], [0.37 * a, 0, oak], [0.476 * a, 0.508, wood], [0, 0.508, wood]], 8);
  for (let i = 0; i < 4; i++) {
    const r = (1.136 - i * 0.19) * a, y = (0.436 + 0.603 * i) * a;
    round(s, 0, y, 0, [[0, 0, pine], [r, 0, pine], [r * 0.948, 0.167 * a, green],
      [r * 0.697, 0.224 * a, pine], [0, 1.018 * a, green]], 10);
    for (let j = 0; j < 8; j++) {
      const t = j * tau / 8 + i;
      orb(s, round, r * 0.889 * Math.sin(t), y + 0.21 * a, r * 0.889 * Math.cos(t), 0.104 * a,
        [gold, red, k === 75 ? chalk : pink, blue][(i + j) % 4]);
    }
  }
  for (let i = 0; i < 5; i++) s.beam([0, 3.292 * a, 0], [0.053 * a, 0.282 * a, 0.067 * a], gold, tilt(i * Math.PI / 5));
  if (k !== 55) for (const b of sides) {
    s.beam([0.651 * b, 0.266, 0.587], [0.293, 0.266, 0.274], b < 0 ? pink : blue);
    s.beam([0.651 * b, 0.274, 0.587], [0.037, 0.274, 0.279], gold);
  }
}

function deer(s, round) {
  legs(s, 0.281, 0.158, 0.59, wood);
  s.beam([0, 0.613, 0], [0.403, 0.154, 0.217], wood);
  s.beam([-0.346, 0.828, 0], [0.117, 0.258, 0.135], wood, tilt(0.343));
  orb(s, round, -0.447, 1.025, 0, 0.184, wood);
  orb(s, round, -0.611, 1.007, 0, 0.079, red);
  for (const a of sides) {
    s.beam([-0.396, 1.248, 0.108 * a], [0.026, 0.166, 0.031], brass, roll(0.361 * a));
    s.beam([-0.342, 1.307, 0.139 * a], [0.088, 0.034, 0.027], brass, tilt(0.522));
  }
}

function sleigh(s, round) {
  for (const a of sides) {
    s.beam([0, 0.064, a * 0.391], [1.316, 0.064, 0.069], brass);
    s.beam([0, 0.652, a * 0.441], [1.148, 0.312, 0.056], red);
    s.beam([0, 0.968, a * 0.446], [1.185, 0.031, 0.069], gold);
    for (const b of sides) s.beam([0.826 * b, 0.312, a * 0.391], [0.049, 0.267, 0.053], wood);
  }
  s.beam([0, 0.471, 0], [1.147, 0.123, 0.44], wine);
  s.beam([1.109, 0.886, 0], [0.077, 0.53, 0.494], red, tilt(-0.14));
  orb(s, round, 0.202, 1.004, 0, 0.464, red);
  orb(s, round, 0.202, 1.457, 0, 0.319, cream);
  orb(s, round, 0.166, 1.447, 0, 0.285, chalk);
  round(s, 0.207, 1.647, 0, [[0, 0, red], [0.376, 0, red], [0, 0.27, red]], 10);
}

function locker(s) {
  s.beam([0, 1.281, 0], [0.743, 1.281, 1.358], iron);
  for (const j of [-1, 1]) {
    s.beam([0, 1.281 + 0.631 * j, 1.351], [0.699, 0.59, 0.057], coal);
    s.beam([0, 1.567 + 0.631 * j, 1.413], [0.238, 0.053, 0.044], steel);
    for (let i = -1; i <= 1; i++) s.beam([i * 0.347, 1.132 + 0.591 * j, 1.417], [0.057, 0.134, 0.011], oak);
  }
}

// Keep the two original frames on the panel. A white margin in the
// runtime texture supplies the vertex-coloured frame and easel.
export function treatsMaps(maps, pieces, drawer) {
  const p = pieces.find(p => p.style === 'treatsPortrait');
  if (!p || maps.has(p.style)) return;
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 40, 72);
  ctx.fillStyle = '#221e18';
  ctx.fillRect(4, 4, 32, 64);
  p.cols[0].forEach((t, j) => drawer.draw(ctx, t, 4, 36 - 32 * j));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  maps.set(p.style, texture);
}

function portrait(s) {
  const start = s.uv.length;
  legs(s, 0.482, 0.213, 0.52, oak);
  s.beam([0, 1.314, 0], [0.597, 1, 0.209], oak);
  for (const a of sides) {
    s.beam([a * 0.534, 1.314, 0.199], [0.044, 1, 0.047], brass);
    s.beam([0, 1.314 + 0.936 * a, 0.203], [0.516, 0.047, 0.046], brass);
  }
  s.uv.fill(0.024, start);
  const first = s.pos.length / 3, white = new THREE.Color(0xffffff);
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]])
    s.v([u - 0.5, 0.412 + v * 1.805, 0.214], [0, 0, 1], [(4 + 32 * u) / 40, (4 + 64 * v) / 72], white);
  s.idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

export const treatsModels = {
  treatsInn: inn, treatsPumpkin: pumpkin, treatsCandy: candy, treatsCandle: candle, treatsShelf: shelf,
  treatsBed: bed, treatsGlass: glass, treatsGlobe: globe, treatsLamp: lamp, treatsChair: chair,
  treatsKitchen: kitchen, treatsBottle: bottles, treatsSeat: seat, treatsBench: bench, treatsCake: cake,
  treatsTable: table, treatsWheel: wheel, treatsRail: rail, treatsScreen: screen, treatsCurtain: curtain,
  treatsWard: ward, treatsGift: gift, treatsCandelabra: candelabra, treatsFir: fir, treatsDeer: deer,
  treatsSleigh: sleigh, treatsLocker: locker, treatsPortrait: portrait,
};

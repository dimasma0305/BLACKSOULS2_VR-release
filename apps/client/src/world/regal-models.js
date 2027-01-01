import * as THREE from 'three';
import { sculpt } from './winter-models.js';
import { queenModels } from './queen-models.js';

const [walnut, oak, tan, leather, hide, velvet, silk, gold, brass, cream, slate, stone, chalk, ink, leaf, green] =
  [0x36211b, 0x784527, 0xb78349, 0x61331e, 0x925334, 0x701222, 0xb62635, 0xe4b05a,
    0x9c632b, 0xffefcd, 0x514c50, 0x968c80, 0xd7ccb2, 0x241724, 0x89a23c, 0x355225].map(c => new THREE.Color(c));
const signs = [-1, 1];
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);

function seating(s, round, k, wide, deep) {
  const lateral = k === 35 || k === 36 || k === 116;
  const length = lateral ? deep : wide, seats = Math.round(length / 0.75);
  const rotation = turn(k === 48 ? Math.PI : lateral ? k === 36 ? -Math.PI / 2 : Math.PI / 2 : 0);
  const beam = (x, y, z, w, h, d, c) =>
    s.beam(new THREE.Vector3(x, y, z).applyMatrix4(rotation).toArray(), [w, h, d], c, rotation);
  const stool = k >= 106, cover = stool ? k === 120 || k === 249 ? oak : cream : hide;
  const l = length - 0.071;
  beam(0, 0.261, 0, l, 0.077, 0.549, walnut);
  beam(0, 0.284, 0, l - 0.035, 0.024, 0.566, tan);
  for (const d of signs) for (let i = 0; i <= seats; i++) {
    if (i % 2 && i < seats) continue;
    const x = (l - 0.131) * (2 * i / seats - 1);
    beam(x, 0.121, d * 0.429, 0.071, 0.121, 0.083, oak);
    beam(x, 0.038, d * 0.429, 0.082, 0.038, 0.092, brass);
  }
  const span = (l - (stool ? 0 : 0.182)) / seats;
  for (let i = 0; i < seats; i++) {
    const x = (2 * i + 1 - seats) * span;
    beam(x, 0.418, 0.034, span - 0.009, 0.097, 0.532, stool ? tan : leather);
    beam(x, 0.522, 0.04, span - 0.027, stool ? 0.048 : 0.058, 0.501, cover);
    if (stool) continue;
    beam(x, 0.888, -0.486, span, 0.503, 0.124, walnut);
    beam(x, 0.959, -0.368, span - 0.014, 0.389, 0.142, leather);
    for (let j = -1; j <= 1; j++) {
      beam(x + j * span * 0.64, 1.183, -0.222, span * 0.308, 0.158, 0.048, hide);
      beam(x + j * span * 0.64, 1.084, -0.167, 0.023, 0.024, 0.016, gold);
    }
  }
  if (stool) return;
  for (const d of signs) {
    const x = d * (l - 0.086);
    beam(x, 0.574, 0, 0.087, 0.304, 0.545, leather);
    beam(x, 0.862, 0, 0.106, 0.073, 0.574, hide);
    beam(x, 0.776, 0.561, 0.052, 0.055, 0.023, brass);
  }
}

function bed(s, round, k, wide, deep) {
  const red = k === 165, fabric = red ? velvet : leather, edging = red ? silk : tan;
  const x = wide - 0.257, z = deep - 0.254;
  s.beam([0, 0.377, 0], [x + 0.076, 0.134, z], walnut);
  s.beam([0, 0.547, 0], [x, 0.121, z], cream);
  s.beam([0, 0.676, z * 0.258], [x + 0.008, 0.059, z * 0.728], fabric);
  s.beam([0, 0.543, z], [x - 0.047, 0.191, 0.052], fabric);
  s.beam([0, 0.415, z + 0.06], [x - 0.067, 0.027, 0.016], gold);
  s.beam([0, 0.736, -z * 0.449], [x, 0.014, 0.081], gold);
  s.beam([0, 3.063, 0], [x + 0.178, 0.117, z + 0.169], walnut);
  s.beam([0, 3.178, 0], [x + 0.195, 0.041, z + 0.19], brass);
  for (const d of signs) {
    s.beam([d * x * 0.458, 0.736, -z * 0.739], [x * 0.384, 0.086, z * 0.157], cream, turn(0.051 * d));
    s.beam([0, 2.944, z * d], [x + 0.116, 0.074, 0.126], fabric);
    for (const e of signs) {
      round(s, x * d, 0, z * e, [[0.16, 0, oak], [0.16, 0.123, brass], [0.099, 0.163, walnut],
        [0.087, 2.819, oak], [0.168, 2.942, gold], [0.149, 3.19, brass], [0, 3.27, gold]], 8);
      for (let j = 0; j < 5; j++) {
        const a = j / 4, u = d * (x - 0.48 * a + 0.098);
        const front = z * e + e * (j % 2 ? 0.119 : 0.063);
        s.beam([u + d * a * 0.167, 2.211, front], [0.093, 0.787, 0.053], j % 2 ? edging : fabric, tilt(d * a * 0.223));
        s.beam([u + d * a * 0.166, 0.998, front], [0.089, 0.515, 0.051], j % 2 ? edging : fabric, tilt(-d * a * 0.31));
      }
      s.beam([x * d, 1.49, z * e], [0.172, 0.053, 0.204], gold);
    }
    for (let j = 1; j <= 3; j++)
      s.beam([x * d * j / 4, 0.742, z * 0.24], [0.049, 0.009, 0.048], brass, turn(Math.PI / 4));
  }
}

function throne(s, round) {
  // Leave room in front for the occupant, including after a page change.
  s.beam([0, 0.116, 0], [2.16, 0.116, 1.41], walnut);
  s.beam([0, 0.247, 0], [2.087, 0.041, 1.36], brass);
  s.beam([0, 0.442, -0.255], [1.486, 0.183, 0.91], oak);
  s.beam([0, 0.683, -0.184], [1.268, 0.103, 0.907], silk);
  s.beam([0, 2.314, -1.263], [1.963, 1.976, 0.062], velvet);
  for (const d of signs) {
    s.beam([1.86 * d, 2.291, -1.196], [0.048, 1.984, 0.025], gold);
    s.beam([1.413 * d, 0.778, -0.197], [0.132, 0.532, 0.931], brass);
    s.beam([1.414 * d, 1.291, -0.22], [0.16, 0.054, 0.974], gold);
    for (let i = 0; i < 4; i++) {
      const x = d * (0.196 + 0.365 * i), h = 3.742 - i * i * 0.06;
      s.beam([x, (h + 0.65) / 2, -0.967], [0.187, (h - 0.65) / 2, 0.142], brass);
      s.beam([x, (h + 0.544) / 2, -0.855], [0.178, (h - 0.783) / 2, 0.114], i % 2 ? silk : velvet);
      for (let j = 0; j < 4; j++)
        s.beam([x, 1.165 + j * 0.544, -0.729], [0.045, 0.045, 0.018], gold, tilt(0.785));
      s.beam([x, h, -0.931], [0.226, 0.067, 0.196], gold, tilt(-d * i * 0.277));
    }
    round(s, 1.497 * d, 0.234, -0.939, [[0.145, 0, oak], [0.104, 3.09, brass],
      [0.181, 3.19, gold], [0, 3.497, gold]], 8);
  }
  s.beam([0, 3.855, -0.963], [0.206, 0.206, 0.101], gold, tilt(0.785));
  s.beam([0, 3.861, -0.845], [0.105, 0.105, 0.05], silk, tilt(0.785));
}

function missal(s, round) {
  for (const d of signs) {
    s.beam([d * 0.969, 0.534, 0], [0.154, 0.534, 0.435], walnut);
    s.beam([d * 1.082, 1.197, 0], [0.054, 0.212, 0.054], cream);
    round(s, d * 1.082, 1.41, 0, [[0.041, 0, brass], [0, 0.059, gold]], 6);
    s.beam([d * 0.406, 1.194, 0], [0.415, 0.085, 0.472], cream, tilt(0.232 * d));
    for (let i = -4; i <= 4; i++)
      s.beam([d * 0.409, 1.283, 0.088 * i], [0.284, 0.009, 0.011], i === -4 ? silk : ink, tilt(0.232 * d));
  }
  s.beam([0, 0.992, 0], [1.36, 0.086, 0.492], oak);
  s.beam([0, 0.657, 0.408], [0.75, 0.426, 0.108], velvet);
  for (const d of signs) s.beam([d * 0.676, 0.654, 0.523], [0.036, 0.426, 0.01], gold);
  s.beam([0, 0.68, 0.526], [0.152, 0.152, 0.018], gold, tilt(0.785));
}

function crown(s, round) {
  round(s, 0, 0, 0, [[0, 0, walnut], [0.441, 0, brass], [0.331, 0.116, oak], [0.274, 0.646, walnut],
    [0.455, 0.711, gold], [0, 0.711, oak]], 8);
  s.beam([0, 0.809, 0], [0.511, 0.103, 0.452], velvet);
  round(s, 0, 0.912, 0, [[0.279, 0, brass], [0.304, 0.082, gold], [0.343, 0.161, brass],
    [0.281, 0.177, gold], [0.253, 0.264, silk], [0, 0.294, velvet]], 12);
  for (let j = 0; j < 8; j++) {
    const a = j * Math.PI / 4;
    round(s, Math.sin(a) * 0.315, 1.017, Math.cos(a) * 0.315,
      [[0.103, 0, brass], [0.027, 0.187, gold], [0.058, 0.233, gold], [0, 0.29, gold]], 6);
  }
}

function palm(s, round) {
  round(s, 0, 0, 0, [[0, 0, slate], [0.267, 0, stone], [0.461, 0.199, chalk], [0.38, 0.388, stone],
    [0.282, 0.441, chalk], [0, 0.428, walnut]], 10);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = 0.426 - i * 0.027, h = 0.367 + 0.071 * i;
    s.beam([r * Math.sin(a) * 0.61, 0.393 + h / 2, r * Math.cos(a) * 0.61],
      [0.116, h * 0.545, 0.028], i % 2 ? green : leaf,
      turn(a).multiply(new THREE.Matrix4().makeRotationX(r * 1.92)));
  }
}

function urn(s, round, k) {
  const body = k === 248 ? stone : oak, rim = k === 248 ? chalk : tan;
  round(s, 0, 0, 0, [[0, 0, slate], [0.294, 0, body], [0.369, 0.098, slate],
    [0.52, 0.465, body], [0.493, 0.659, rim], [0.322, 0.789, body], [0.323, 0.849, body],
    [0.38, 0.887, rim], [0.379, 0.946, body], [0.272, 0.946, rim], [0.267, 0.818, slate],
    [0.39, 0.58, ink], [0, 0.498, ink]], 14);
  if (k === 241) round(s, 0, 0.862, 0, [[0.447, 0, chalk], [0.339, 0.146, cream], [0, 0.174, cream]], 12);
}

function rushStool(s, round) {
  for (const d of signs) for (const e of signs)
    s.beam([0.261 * d, 0.159, 0.261 * e], [0.072, 0.159, 0.071], walnut, tilt(d * 0.152));
  round(s, 0, 0.229, 0, [[0, 0, walnut], [0.479, 0, oak], [0.49, 0.088, walnut], [0.481, 0.134, tan],
    [0.444, 0.188, oak], [0.401, 0.217, tan], [0.364, 0.244, oak], [0.296, 0.265, tan], [0, 0.281, tan]], 14);
}

function fern(s, round) {
  const { limb } = sculpt(s, round);
  s.beam([0, 0.079, 0], [0.377, 0.079, 0.377], slate);
  s.beam([0, 0.187, 0], [0.316, 0.045, 0.316], chalk);
  round(s, 0, 0, 0, [[0.25, 0.211, stone], [0.153, 0.523, chalk], [0.155, 0.712, stone],
    [0.302, 0.795, slate], [0.427, 1.084, stone], [0.461, 1.157, chalk], [0, 1.159, walnut]], 10);
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4, x = Math.cos(a), z = Math.sin(a), r = j < 8 ? 0.531 : 0.245;
    const h = 1.388 + 0.055 * j;
    const bend = [x * r * 0.574, h, z * r * 0.574];
    limb([x * 0.072, 1.123, z * 0.072], bend, 0.06, 0.129, leaf, green, 5);
    limb(bend, [x * r, h - (j < 8 ? 0.25 : -0.052), z * r], 0.126, 0.018, green, leaf, 5);
  }
}

function beast(s, round, k) {
  const { limb, oval } = sculpt(s, round), winged = k === 77;
  const side = k === 45 ? -1 : 1;
  s.beam([0, 0.116, 0], [1.432, 0.116, 0.691], slate);
  s.beam([0, 0.248, 0], [1.38, 0.071, 0.644], stone);
  s.beam([0, 0.309, 0], [1.402, 0.037, 0.664], chalk);
  oval(winged ? 0 : -side * 0.237, 0.751, -0.128, winged ? 0.526 : 0.914, 0.461, 0.438, stone, slate);
  const x = winged ? 0 : 0.544 * side, z = winged ? 0.215 : 0;
  for (const d of signs) {
    const u = winged ? d * 0.316 : side * 1.164, v = winged ? 0.563 : d * 0.289;
    limb([x + (winged ? 0.333 * d : 0), 0.961, winged ? 0.071 : v], [u, 0.475, v],
      0.182, 0.111, stone, slate);
    oval(u, 0.457, v, 0.197, 0.126, 0.147, chalk, stone);
    if (winged) {
      limb([0.24 * d, 0.925, -0.192], [1.081 * d, 2.297, -0.431], 0.221, 0.143, stone, slate);
      for (let j = 0; j < 6; j++)
        limb([(0.976 - j * 0.114) * d, 2.225 - j * 0.118, -0.385],
          [(1.371 - j * 0.152) * d, 1.35 - j * 0.183, -0.123],
          0.144, 0.044, j % 2 ? chalk : stone, slate, 6);
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = 0.6283 * i;
    oval(x + 0.373 * Math.cos(a), 1.265 + 0.364 * Math.sin(a), z - 0.076, 0.16, 0.23, 0.196, stone, slate);
  }
  oval(x, 1.351, z + 0.088, 0.35, 0.354, 0.255, chalk, stone);
  oval(x, 1.224, z + 0.341, 0.202, 0.139, 0.125, stone, slate);
  for (const d of signs) {
    oval(x + 0.158 * d, 1.415, z + 0.293, 0.074, 0.048, 0.055, slate, ink);
    limb([x + 0.236 * d, 1.52, z], [x + 0.377 * d, 1.887, z - 0.012], 0.136, 0.03, chalk, stone, 6);
  }
}

function angel(s, round, k) {
  const { limb, oval } = sculpt(s, round);
  const large = k === 161;
  const first = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, slate], [0.703, 0, stone], [0.7, 0.171, chalk], [0.529, 0.216, stone],
    [0.628, 0.389, chalk], [0, 0.401, stone]], 10);
  s.lathe([[0, 0.337, slate], [0.593, 0.378, stone], [0.526, 1.213, chalk], [0.319, 1.979, stone],
    [0.396, 2.526, chalk], [0.443, 2.884, stone], [0, 3.152, slate]], { sides: 24, lobes: a => 1 + 0.145 * Math.cos(8 * a) });
  oval(0, 3.353, 0, 0.352, 0.491, 0.326, stone, slate);
  oval(0, 3.292, 0.226, 0.234, 0.294, 0.206, chalk, stone);
  for (const d of signs) {
    limb([0.311 * d, 3.566, 0.076], [0.316 * d, 2.859, 0.315], 0.126, 0.077, stone, slate);
    limb([0.367 * d, 2.844, 0], [0.538 * d, 2.354, 0.189], 0.162, 0.144, chalk, stone);
    limb([0.538 * d, 2.354, 0.189], [0.058 * d, large ? 2.53 : 2.971, 0.542], 0.145, 0.087, stone, slate);
    if (large) for (let j = 0; j < 8; j++)
      limb([0.366 * d, 2.582 + j * 0.068, -0.202],
        [(0.705 + 0.199 * j) * d, 2.637 + 0.159 * j, -0.421],
        0.162, 0.039, j % 2 ? chalk : stone, slate, 6);
  }
  if (!large) for (let j = first; j < s.pos.length; j++) s.pos[j] *= 0.656;
}

export const regalModels = {
  regalFern: fern, regalUrn: urn, regalRushStool: rushStool, regalFootrest: seating,
  regalChair: seating, regalSettee: seating, regalStool: seating, regalBench: seating, regalBed: bed,
  regalThrone: throne, regalMissal: missal, regalCrown: crown, regalPalm: palm, regalFlowers: queenModels.courtFlowers,
  regalLion: beast, regalChimera: beast, regalAngel: angel, regalPrayer: angel,
};

import { Color, Matrix4 } from 'three';
import { twig } from './grove-models.js';

const [oak, pine, bark, red, brass, amber, white, ivory, brown, moss, green, linen, shade, jade, rose] =
  [0x6a391d, 0xad7247, 0x35251a, 0xee462c, 0xae6b13, 0xffb52b, 0xffefcb, 0xb7b0aa,
    0x744a1e, 0x44551a, 0x688c21, 0xccb798, 0x564c52, 0x3e7750, 0xcb4675].map(c => new Color(c));
const tilt = a => new Matrix4().makeRotationZ(a);
const turn = a => new Matrix4().makeRotationY(a);

function flower(s, round, x, y, z, c) {
  round(s, x, y, z, [[0.115, 0, moss], [0.203, 0.121, green], [0.154, 0.187, moss],
    [0.102, 0.217, c], [0.114, 0.287, c], [0.053, 0.304, amber]], 6);
}

function hedge(s, round, k) {
  for (let j = 0; j < 26; j++) {
    const a = (j % 13) * 0.114 + (j < 13 ? 0 : 0.057);
    const r = 1.238 - (j < 13 ? 0 : 0.391) + 0.085 * Math.cos(16 * a);
    const x = (k === 28 ? 1 : -1) * (r * Math.cos(a) - 0.215);
    const z = r * Math.sin(a) - 0.351;
    s.beam([x, 0.123, z], [0.229, 0.132, 0.213], j % 2 ? moss : green, turn(a));
    flower(s, round, x, 0.19 + 0.037 * Math.cos(j * 0.866), z, j % 5 ? red : white);
  }
}

function vine(s, round) {
  let prev = [0, 0.05, 0];
  for (let i = 0; i < 9; i++) {
    const a = i * 1.179, x = 0.179 * Math.cos(a), z = 0.179 * Math.sin(a), h = (i + 1) * 0.194;
    const next = [x, h, z];
    twig(s, round, prev, next, 0.064, 0.046, i % 2 ? oak : green);
    s.beam([x * 1.53, h - 0.021, z * 1.53], [0.126, 0.061, 0.141], i % 2 ? green : moss, turn(a).multiply(tilt(0.51)));
    prev = next;
  }
}

function linenLine(s, round) {
  for (const d of [-1, 1]) {
    s.beam([d * 1.5, 1.242, 0], [0.101, 1.242, 0.101], pine);
    s.beam([d * 1.5, 0.154, 0], [0.261, 0.154, 0.271], oak);
    twig(s, round, [0, 2.067, 0], [d * 1.5, 2.35, 0], 0.035, 0.035, ivory);
  }
  for (let j = -3; j <= 3; j++) {
    const h = 2.064 + Math.abs(j) * 0.041;
    s.beam([j * 0.227, h - 0.519, 0], [0.127, 0.519, 0.038], j % 2 ? linen : ivory, turn(0.274 * (j % 2 ? 1 : -1)));
  }
}

function table(s, round, k) {
  const c = k === 192 ? linen : k === 194 ? rose : k === 196 ? jade : white;
  for (const x of [-1.042, 1.042]) for (const z of [-1.022, 1.022])
    round(s, x, 0, z, [[0.162, 0, oak], [0.086, 0.42, pine], [0.147, 0.592, brown], [0.111, 0.83, oak]], 8);
  s.beam([0, 0.872, 0], [1.286, 0.084, 1.274], oak);
  s.beam([0, 0.981, 0], [1.301, 0.036, 1.299], c);
  for (const d of [-1, 1]) {
    s.beam([d * 1.295, 0.826, 0], [0.033, 0.178, 1.3], c);
    s.beam([0, 0.826, d * 1.292], [1.297, 0.178, 0.033], c);
    for (const z of [-0.676, 0.676]) {
      round(s, d * 0.764, 1.022, z, [[0.261, 0, linen], [0.306, 0.051, white], [0.211, 0.064, ivory],
        [0.198, 0.092, brown], [0.156, 0.158, red], [0.059, 0.182, amber]], 10);
      round(s, d * 0.304, 1.023, z, [[0.079, 0, brass], [0.021, 0.101, amber], [0.099, 0.215, brass]], 8);
    }
  }
  round(s, 0, 1.013, 0, [[0.181, 0, white], [0.133, 0.198, linen]], 9);
  for (const d of [-1, 0, 1]) flower(s, round, d * 0.167, 1.18, d * 0.051, rose);
}

function light(s, round, h, w) {
  round(s, 0, 0, 0, [[w, 0, brown], [w, 0.102, brass], [0.089, 0.217, amber],
    [0.068, h - 0.589, brown], [w, h - 0.48, brass], [w, h - 0.368, brown],
    [0.157, h - 0.35, amber], [0.129, h - 0.173, white], [0, h, amber]], 10);
}

function bed(s) {
  s.beam([0, 0.234, 0], [1.324, 0.234, 0.701], bark);
  for (const x of [-0.671, 0.671]) {
    s.beam([x, 0.806, -0.62], [0.636, 0.591, 0.091], oak);
    s.beam([x, 0.571, 0], [0.631, 0.117, 0.666], linen);
    s.beam([x, 0.853, -0.364], [0.577, 0.151, 0.204], white);
    s.beam([x, 0.778, 0.247], [0.634, 0.105, 0.466], ivory);
    s.beam([x, 0.807, 0.637], [0.672, 0.115, 0.09], pine);
  }
}

export const phantomModels = {
  phantomVine: vine, phantomFlowers: hedge, phantomLine: linenLine,
  phantomTable: table, phantomBed: bed,
  phantomBrazier(s, r) { light(s, r, 0.93, 0.349); },
  phantomTorch(s, r) { light(s, r, 2.141, 0.277); },
  phantomCandle(s, r) { light(s, r, 1.01, 0.179); },
  phantomLamp(s, round) {
    light(s, round, 1.367, 0.261);
    for (const d of [-1, 1]) {
      twig(s, round, [0, 0.461, 0], [d * 0.794, 0.737, 0], 0.055, 0.038, brass);
      round(s, d * 0.794, 0.721, 0, [[0.068, 0, amber], [0.081, 0.326, white], [0, 0.519, amber]], 8);
    }
  },
  phantomCurtain(s) {
    s.beam([0, 2.797, 0], [2.231, 0.073, 0.119], oak);
    for (const d of [-1, 1]) s.beam([d * 2.091, 1.406, 0], [0.062, 1.406, 0.113], pine);
    for (let j = -9; j <= 9; j++) s.beam([j * 0.216, 1.419, 0], [0.143, 1.362, 0.068],
      j % 2 ? ivory : white, turn(j % 2 ? -0.59 : 0.59));
  },
  phantomBeam(s, round, k) {
    s.beam([0, 2.985, 0], [0.75, 0.167, 0.107], pine);
    s.beam([0, 2.887, 0], [0.75, 0.049, 0.133], oak);
    if (k !== 241) {
      s.beam([-0.493, 1.591, 0], [0.107, 1.591, 0.151], oak);
      s.beam([-0.493, 2.811, 0], [0.175, 0.124, 0.174], brass);
    }
  },
  phantomWindow(s) {
    s.beam([0, 1.493, 0], [0.455, 1.493, 0.077], white);
    for (const d of [-1, 1]) {
      s.beam([d * 0.49, 1.38, 0], [0.088, 1.38, 0.172], ivory);
      s.beam([d * 0.254, 2.972, 0], [0.082, 0.348, 0.172], pine, tilt(0.838 * d));
    }
    s.beam([0, 0.124, 0], [0.64, 0.124, 0.399], shade);
  },
  phantomWell(s, round) {
    round(s, 0, 0, 0, [[0.552, 0, oak], [0.571, 0.57, pine], [0.671, 0.732, oak],
      [0.652, 0.904, pine], [0.464, 0.903, oak], [0.465, 0.38, bark], [0, 0.38, jade]], 12);
  },
  phantomLoaf(s, round, k, w) {
    s.beam([0, 0.194, 0], [w * 0.91, 0.194, 0.519], oak);
    for (let i = -1; i <= 1; i++) for (const z of [-0.204, 0.204])
      round(s, i * w * 0.553, 0.396, z, [[0.123, 0, brown], [0.218, 0.126, pine],
        [0.181, 0.269, amber], [0.054, 0.354, linen]], 8);
  },
  phantomPot(s, round) {
    round(s, 0, 0, 0, [[0.23, 0, oak], [0.391, 0.449, pine], [0.315, 0.734, brown]], 9);
    for (let i = 0; i < 6; i++) flower(s, round, 0.241 * Math.cos(i * 1.047), 0.722, 0.241 * Math.sin(i * 1.047), rose);
  },
  phantomStump(s, round) {
    round(s, 0, 0, 0, [[0.54, 0, bark], [0.398, 0.21, oak],
      [0.387, 0.586, brown], [0.301, 0.588, pine]], 8);
    twig(s, round, [0.294, 0.216, 0], [0.546, 0.426, 0], 0.134, 0.066, bark);
  },
};

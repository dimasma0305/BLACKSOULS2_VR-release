import { Color, Matrix4 } from 'three';

const oak = new Color(0x603720), pine = new Color(0xbe8547), cedar = new Color(0x905830);
const dark = new Color(0x2c2124), iron = new Color(0x52515b), steel = new Color(0x9493a0);
const brass = new Color(0xc48b42), gold = new Color(0xffc454), ivory = new Color(0xf9e9cc);
const pink = new Color(0xef976e), red = new Color(0xb3333b), rust = new Color(0x652226);
const violet = new Color(0x47395b), lilac = new Color(0x796693), blue = new Color(0x446f80);
const lean = angle => new Matrix4().makeRotationZ(angle);
const pitch = angle => new Matrix4().makeRotationX(angle);
const turn = angle => new Matrix4().makeRotationY(angle);

function pageantCanopy(s, round) {
  for (const x of [-1.293, 1.293]) for (const z of [-1.233, 1.233])
    round(s, x, 0, z, [[0.149, 0, dark], [0.121, 0.19, brass], [0.082, 0.22, cedar],
      [0.082, 2.18, oak], [0.126, 2.22, brass], [0.103, 2.37, oak]], 8);
  for (const side of [-1, 1]) {
    s.beam([side * 1.29, 2.335, 0], [0.081, 0.078, 1.347], oak);
    s.beam([0, 2.335, side * 1.23], [1.351, 0.078, 0.074], cedar);
    for (let i = -3; i <= 3; i++) {
      const col = i % 2 ? ivory : pink;
      s.beam([i * 0.426, 2.853, side * 0.728], [0.213, 0.043, 0.906], col, pitch(side * 0.615));
      s.beam([i * 0.426, 2.259, side * 1.43], [0.21, 0.11, 0.036], col);
      s.beam([i * 0.426, 2.148, side * 1.43], [0.211, 0.019, 0.038], brass);
    }
    round(s, side * 1.424, 3.305, 0, [[0.067, 0, cedar], [0.091, 0.119, brass],
      [0.083, 0.187, gold], [0, 0.265, brass]], 8);
  }
  s.beam([0, 3.369, 0], [1.492, 0.042, 0.069], brass);
}

function pageantSpout(s, round, pose) {
  const side = pose === 32 ? 1 : -1;
  round(s, 0, 0, 0, [[0.324, 0, dark], [0.317, 0.093, brass], [0.18, 0.165, oak],
    [0.15, 0.91, brass], [0.232, 0.967, dark], [0.23, 1.143, brass],
    [0.148, 1.18, cedar], [0.091, 1.263, brass], [0, 1.29, gold]], 10);
  round(s, 0, 1.03, 0, [[0.107, 0, cedar], [0.09, 0.356, brass], [0.131, 0.39, oak],
    [0.127, 0.474, brass], [0.078, 0.474, dark], [0, 0.415, dark]], 8, lean(side * 1.71));
  s.beam([0, 0.738, 0.164], [0.185, 0.042, 0.041], brass, lean(side * 0.34));
}

function pageantBoat(s, round, pose) {
  const flip = pose === 145 ? 1 : -1;
  // A shallow keel and thick, overlapping strakes. Width tapers
  // gradually at the stern and sharply at the raised prow.
  const sections = [[-1.93, 0.54], [-1.14, 0.84], [0.58, 0.92], [1.5, 0.614], [2.12, 0.048]];
  for (const [j, color] of [dark, oak, cedar, pine].entries()) {
    const scale = 0.66 + j * 0.11;
    for (const side of [-1, 1]) for (let i = 1; i < sections.length; i++) {
      const [a, p] = sections[i - 1], [b, q] = sections[i];
      const dx = flip * (b - a), dz = side * scale * (q - p);
      s.beam([flip * (a + b) / 2, j * 0.219 + 0.119, side * scale * (p + q) / 2],
        [Math.hypot(dx, dz) / 2 + 0.027, 0.119, 0.061], color, turn(-Math.atan2(dz, dx)));
    }
    s.beam([-flip * 1.931, j * 0.219 + 0.119, 0], [0.066, 0.119, scale * 0.558], color);
  }
  for (let i = 0; i <= 13; i++) {
    const x = -1.756 + 0.283 * i;
    const [, b] = sections.find(([p]) => p > x);
    const n = sections.findIndex(([p]) => p > x), [u, a] = sections[n - 1];
    const span = a + (b - a) * (x - u) / (sections[n][0] - u);
    s.beam([flip * x, 0.105, 0], [0.142, 0.087, span * 0.691], i % 2 ? oak : cedar);
  }
  s.beam([2.091 * flip, 0.703, 0], [0.071, 0.593, 0.103], cedar, lean(-flip * 0.158));
  s.beam([2.182 * flip, 1.286, 0], [0.077, 0.034, 0.118], brass);
  for (const x of [-1.203, 0.572]) {
    s.beam([flip * x, 0.736, 0], [0.16, 0.041, x < 0 ? 0.791 : 0.829], pine);
    for (const side of [-1, 1])
      s.beam([flip * x, 0.424, side * 0.529], [0.078, 0.274, 0.04], oak);
  }
}

function pageantCrate(s, round, pose) {
  const light = pose === 150 ? pine : cedar;
  s.beam([0, 0.569, 0], [0.539, 0.569, 0.539], pose === 150 ? cedar : oak);
  for (const side of [-1, 1]) {
    for (const y of [0.074, 1.102]) {
      s.beam([0, y, side * 0.552], [0.619, 0.074, 0.068], light);
      s.beam([side * 0.552, y, 0], [0.068, 0.074, 0.496], light);
    }
    for (const x of [-0.537, 0.537])
      s.beam([x, 0.581, side * 0.531], [0.077, 0.487, 0.079], light);
    s.beam([0, 0.567, side * 0.552], [0.631, 0.062, 0.047], light, lean(side * 0.768));
    s.beam([side * 0.557, 0.567, 0], [0.047, 0.062, 0.631], light, pitch(side * 0.768));
  }
}

function pageantOre(s, round) {
  s.beam([0, 0.44, 0], [0.553, 0.44, 0.523], dark);
  for (const side of [-1, 1]) {
    s.beam([side * 0.542, 0.479, 0], [0.049, 0.479, 0.561], oak);
    for (const y of [0.16, 0.471, 0.782])
      s.beam([0, y, side * 0.535], [0.581, 0.149, 0.045], cedar);
    for (const x of [-0.452, 0.452])
      s.beam([x, 0.462, side * 0.59], [0.055, 0.46, 0.021], iron);
  }
  for (let i = 0; i < 7; i++) {
    const col = [blue, iron, steel][i % 3];
    round(s, i ? 0.33 * Math.cos(i) : 0, i ? 0.841 : 1.006, i ? 0.321 * Math.sin(i) : 0,
      [[0.196, 0, iron], [0.188, 0.18, col], [0.079, 0.29, steel], [0, 0.33, col]], 5);
  }
}

function pageantBarrel(s, round) {
  round(s, 0, 0, 0, [[0, 0, oak], [0.438, 0, cedar], [0.471, 0.076, iron],
    [0.48, 0.134, dark], [0.48, 0.158, oak], [0.531, 0.6, cedar],
    [0.551, 0.602, iron], [0.552, 0.704, dark], [0.528, 0.705, cedar],
    [0.489, 1.135, pine], [0.49, 1.136, iron], [0.478, 1.216, dark],
    [0.447, 1.326, pine], [0.394, 1.326, cedar], [0.384, 1.281, oak], [0, 1.281, cedar]], 14);
  for (const z of [-0.18, 0, 0.18]) s.beam([0, 1.281, z], [z ? 0.337 : 0.38, 0.01, 0.007], oak);
}

function pageantRail(s) {
  s.beam([-2.79, 1.054, -0.525], [0.088, 1.054, 0.116], iron);
  s.beam([-2.79, 0.128, -0.525], [0.155, 0.128, 0.166], dark);
  s.beam([-2.77, 1.701, -0.136], [0.062, 0.51, 0.062], steel, pitch(0.801));
  for (let i = 0; i < 10; i++)
    s.beam([-2.706 + i * 0.6, 2.098, 0], [0.098, 0.063, 0.637], iron);
  for (const z of [-0.497, 0.497]) {
    s.beam([0, 2.217, z], [3, 0.069, 0.041], dark);
    s.beam([0, 2.294, z], [3, 0.037, 0.087], steel);
  }
}

function pageantBalloon(s, round, pose) {
  const col = pose === 236 ? brass : red;
  round(s, 0, 0, 0, [[0.124, 0, iron], [0.094, 0.082, brass], [0.015, 0.109, oak],
    [0.014, 0.706, oak], [0.076, 0.778, col], [0.041, 0.853, col], [0.32, 0.92, col],
    [0.532, 1.222, col], [0.563, 1.55, col], [0.457, 1.842, col], [0.262, 1.986, col],
    [0, 2.019, col]], 14);
  for (const side of [-1, 1]) {
    round(s, side * 0.333, 1.746, 0, [[0.223, 0, col], [0.034, 0.444, col], [0, 0.444, ivory]], 6);
    s.beam([side * 0.197, 1.493, 0.507], [0.036, 0.077, 0.038], dark);
    s.beam([side * 0.086, 1.234, 0.531], [0.084, 0.018, 0.023], dark, lean(side * 0.297));
  }
  s.beam([0, 1.343, 0.552], [0.046, 0.022, 0.018], ivory);
}

function pageantSign(s, round, pose) {
  const bracket = pose === 30, tall = pose >= 8 && pose <= 15;
  const high = bracket ? 3.12 : tall ? 2.31 : 1.39;
  const x = bracket ? -0.75 : 0, z = pose === 25 || pose === 26 ? -0.57 : 0;
  s.beam([x, high / 2, z], [0.093, high / 2, 0.106], cedar);
  s.beam([x, 0.112, z], [0.134, 0.112, 0.138], oak);
  if (bracket) {
    s.beam([0.255, 3.026, 0], [1.135, 0.088, 0.136], oak);
    s.beam([-0.45, 2.65, 0], [0.467, 0.065, 0.056], cedar, lean(0.798));
    for (const a of [0.298, 1.143]) s.beam([a, 2.858, 0], [0.022, 0.133, 0.032], iron);
  }
  const notice = pose >= 14;
  const dir = [1, 4, 10, 12].includes(pose) ? -1 : 1;
  const u = bracket ? 0.728 : 0, v = high - (bracket ? 0.697 : 0.393);
  if (notice) {
    s.beam([u, v, z + 0.13], [0.628, 0.299, 0.057], oak);
    for (const y of [-0.17, 0, 0.17])
      s.beam([u, v + y, z + 0.185], [0.575, 0.078, 0.026], pine);
    for (const a of [-0.48, 0.48]) s.beam([u + a, v, z + 0.21], [0.032, 0.26, 0.021], brass);
    s.beam([u, v, z + 0.216], [0.276, 0.172, 0.017], ivory);
    for (const y of [-0.058, 0.05])
      s.beam([u, v + y, z + 0.236], [y < 0 ? 0.137 : 0.189, 0.014, 0.008], cedar);
  } else {
    for (const side of pose === 9 ? [1, -1] : [dir]) {
      const y = side === -1 && pose === 9 ? v - 0.421 : v;
      s.beam([u, y, z + 0.145], [0.516, 0.124, 0.057], pine);
      if (pose !== 8 && pose !== 2)
        s.beam([side * 0.498, y, z + 0.151], [0.146, 0.146, 0.062], cedar, lean(0.785));
      s.beam([0, y, z + 0.213], [0.031, 0.034, 0.013], dark);
    }
  }
}

function pageantFence(s, round, pose, wide, deep) {
  const x = pose === 38 ? -0.615 : 0.615;
  const n = Math.round(deep * 4);
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * (2 * deep) / n - deep;
    s.beam([x, 0.798, z], [0.063, 0.798, 0.227], i % 2 ? oak : cedar);
    if (i % 3) s.beam([x, 0.899, z + 0.054], [0.065, 0.257 + (i % 3) * 0.107, 0.039], rust);
  }
  for (const y of [0.291, 1.244, 1.594])
    s.beam([x, y, 0], [0.103, 0.056, deep], y > 1.5 ? pine : dark);
}

function pageantCastle(s, round) {
  round(s, 0, 0, 0, [[1.01, 0, dark], [1.384, 0.427, violet],
    [1.428, 0.611, lilac], [0, 0.617, violet]], 9);
  s.beam([0, 1.123, 0], [1.167, 0.641, 0.682], violet);
  s.beam([0, 1.07, 0.693], [0.419, 0.514, 0.067], dark);
  for (const x of [-0.292, -0.138, 0, 0.138, 0.292])
    s.beam([x, 1.177, 0.772], [0.027, 0.397, 0.026], iron);
  for (const [x, z, h, r] of [[0, -0.368, 4.32, 0.661], [-1.123, 0.42, 3.14, 0.435],
    [1.123, 0.42, 3.14, 0.435], [-0.932, -0.561, 3.537, 0.312], [0.932, -0.561, 3.537, 0.312]]) {
    round(s, x, 0, z, [[r, 0.31, violet], [r, 0.58, lilac], [r * 0.868, 0.624, violet],
      [r * 0.868, h * 0.655, violet], [r * 1.05, h * 0.689, lilac], [r * 1.07, h * 0.721, violet],
      [r * 1.075, h * 0.731, dark], [0.057, h - 0.136, violet], [0, h, brass]], 8);
    for (const a of [-0.162, 0.162])
      s.beam([x + a, h * 0.571, z + r * 0.78], [0.055, 0.188, 0.037], dark);
  }
}

function pageantFireplace(s, round) {
  s.beam([0, 1.046, -0.492], [1.228, 1.046, 0.146], dark);
  s.beam([0, 0.117, 0], [1.42, 0.117, 0.697], iron);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      s.beam([side * 1.02, 0.398 + i * 0.333, -0.075], [0.281, 0.159, 0.544],
        i % 2 ? steel : iron);
    s.beam([0, 0.382, 0.065 + side * 0.16], [0.61, 0.101, 0.09], rust, turn(side * 0.213));
    round(s, side * 0.215, 0.371, 0, [[0.215, 0, rust], [0.257, 0.247, red],
      [0.109, 0.486, pink], [0, side < 0 ? 0.886 : 0.69, gold]], 6);
  }
  s.beam([0, 2.078, -0.069], [1.313, 0.227, 0.548], iron);
  s.beam([0, 2.303, -0.069], [1.348, 0.035, 0.587], brass);
  s.beam([0, 2.409, -0.069], [1.405, 0.073, 0.62], cedar);
  for (let i = -3; i <= 3; i++)
    s.beam([i * 0.18, 0.455, 0.431], [0.024, 0.217, 0.028], iron);
}

export const pageantModels = {
  pageantCanopy, pageantRail, pageantBoat, pageantCrate, pageantBarrel, pageantOre,
  pageantSpout, pageantBalloon, pageantFence, pageantSign, pageantCastle, pageantFireplace,
};

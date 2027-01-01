import { Color, Matrix4 } from 'three';

const ink = new Color(0x201921), navy = new Color(0x1e335b), blue = new Color(0x235993);
const iron = new Color(0x4a4142), oak = new Color(0x7f4930), pine = new Color(0xb47741);
const gilt = new Color(0xf7cd6f), gold = new Color(0xd6a337), bronze = new Color(0x945b27);
const rose = new Color(0xc74665), red = new Color(0xba2537), maroon = new Color(0x801832), wine = new Color(0x501832);
const pearl = new Color(0xf9dfce), marble = new Color(0xe2d9cc), limestone = new Color(0xb7afa4), stone = new Color(0x827b79);
const lean = r => new Matrix4().makeRotationZ(r);
const pitch = r => new Matrix4().makeRotationX(r);

function panel(s, a, b, c, d, tint) {
  s.tri(a, b, c, tint, 0.21);
  s.tri(c, d, a, tint, 0.21);
}

function pennant(s, x, base, length, height, colors) {
  // A tapered double-sided pennant with stitched stripes. Retain
  // both faces even on clients with backface culling.
  const seam = (i, j) => [x + length * i / 3,
    base + height * (0.29 * i / 3 + (1 - i / 3) * j / 3), i === 1 ? 0.136 : -0.043 * i];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const a = seam(i, j), b = seam(i + 1, j), c = seam(i + 1, j + 1), d = seam(i, j + 1);
    s.tri(a, b, d, colors[j]);
    s.tri(d, b, a, colors[j]);
    if (i !== 2) {
      s.tri(b, c, d, colors[j]);
      s.tri(d, c, b, colors[j]);
    }
  }
}

function entertainTent(s, round, pose) {
  const circus = pose === 0, peak = circus ? 4.71 : 4.49;
  const radius = circus ? 3.56 : 2.192;
  // Walk the perimeter once. On the square pavilion eight seams run
  // from each side to the cap. The round tent has radial blue stripes.
  function rim(i, x, y, z) {
    const a = i * Math.PI / 16;
    if (circus) return [x * Math.sin(a), y, z * Math.cos(a)];
    const u = (i + 4) % 32, v = u % 8 / 4 - 1;
    return u < 8 ? [x * v, y, z] : u < 16 ? [x, y, -z * v] : u < 24 ? [-x * v, y, -z] : [-x, y, z * v];
  }
  for (let i = 0; i < 32; i++) {
    const stripe = i % 2 ? gold : circus ? blue : red;
    const at = (n, r, h, d) => rim(i + n, r, h, d);
    const band = (r, h, d, R, H, D, tint) =>
      panel(s, at(0, r, h, d), at(1, r, h, d), at(1, R, H, D), at(0, R, H, D), tint);
    const flare = i % 2 === 0 ? 0.055 : 0;
    const hem = 2.806 + (i % 2 ? -0.081 : 0.054);
    band(radius, 0, 1.447, radius - 0.145, 1.63, 1.289, i % 2 ? maroon : red);
    band(radius - 0.145, 1.63, 1.289, radius, 2.915, 1.447, i % 2 ? red : maroon);
    s.tri(at(1, radius, 0, 1.447), at(0, radius, 0, 1.447), [0, 0, 0], wine);
    band(radius, 2.915, 1.447, 3.59, 2.923, 1.49, wine);
    band(3.59, 2.923, 1.49, 3.664, 3.023, 1.504, bronze);
    band(3.664, 3.023, 1.504, 3.674, 3.118, 1.509, gilt);
    band(3.674, 3.118, 1.509, 1.846, 3.75, 0.934, stripe);
    band(1.846, 3.75, 0.934, 0.515, peak, 0.345, stripe);
    s.tri(at(0, 0.515, peak, 0.345), at(1, 0.515, peak, 0.345), [0, peak + 0.024, 0], bronze);
    const a = at(0, 3.597, 2.986, 1.502), b = at(1, 3.597, 2.986, 1.502);
    const tip = [(a[0] + b[0]) * (0.506 + flare * 0.1), hem, (a[2] + b[2]) * 0.506];
    s.tri(a, tip, b, i % 2 ? wine : red);
    s.tri(b, tip, a, maroon);
  }
  // The entrance stays within the two blocked rows of the gallery.
  s.beam([0, 1.368, 1.411], [0.931, 1.368, 0.049], ink);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (0.44 + 0.174 * i);
      s.beam([x, 1.402, 1.472], [0.104, 1.328, 0.034], i % 2 ? navy : blue, lean(side * 0.178));
    }
    s.beam([side * 0.881, 1.355, 1.469], [0.056, 1.355, 0.067], oak);
    s.beam([side * 0.699, 0.792, 1.512], [0.218, 0.051, 0.043], gold);
  }
  s.beam([0, 2.689, 1.474], [0.997, 0.099, 0.072], gold);
  const high = circus ? 5.88 : 5.62;
  round(s, 0, peak - 0.088, 0, [[0, 0, bronze], [0.497, 0.041, bronze], [0.421, 0.194, gilt],
    [0.226, 0.265, gold], [0.074, 0.349, bronze], [0.04, 0.986, oak], [0, 1.064, gold]], 12);
  s.beam([0, high - 0.104, 0], [0.048, 0.104, 0.048], bronze);
  pennant(s, 0, high - 0.544, 0.854, 0.486, circus ? [wine, rose, red] : [gold, gold, gilt]);
  if (circus) {
    s.beam([-3, 0.217, 2.25], [0.091, 0.217, 0.105], oak);
    s.beam([-3, 1.618, 1.472], [0.031, 1.451, 0.036], gold, pitch(-0.561));
  }
}

function entertainBanner(s, round, pose) {
  if (pose === 84) {
    round(s, -0.75, 0, 0, [[0, 0, ink], [0.287, 0, oak], [0.288, 0.097, bronze], [0.185, 0.181, gold],
      [0.069, 0.318, oak], [0.049, 3.521, pine], [0.117, 3.612, gold], [0, 3.78, gilt]], 10);
    pennant(s, -0.75, 2.371, 2.116, 1.168, [navy, red, gold]);
    return;
  }
  for (const x of [-0.564, 0.564]) {
    s.beam([x, 1.443, 0], [0.036, 1.443, 0.042], ink);
    s.beam([x, 2.861, 0], [0.069, 0.109, 0.067], gold);
  }
  s.beam([0, 2.78, 0], [0.628, 0.056, 0.062], maroon);
  const colors = [wine, rose, pearl, red, pearl, rose, wine];
  const corner = (i, j) => [1.045 * (i / 7 - 0.5), 2.811 - (0.437 - 0.006 * Math.abs(3.5 - i)) * j,
    [0, 0.139, 0.074, -0.071, 0.041, 0.132][j]];
  for (const [i, color] of colors.entries()) for (let j = 0; j < 5; j++) {
    const a = corner(i, j), b = corner(i, j + 1), c = corner(i + 1, j + 1), d = corner(i + 1, j);
    panel(s, a, b, c, d, color);
    panel(s, d, c, b, a, color);
  }
}

function entertainCrate(s) {
  s.beam([0, 0.407, 0], [0.582, 0.407, 0.478], oak);
  for (let j = -2; j <= 2; j++) s.beam([0, 0.836, j * 0.192], [0.597, 0.037, 0.091], pine);
  for (const z of [-0.482, 0.482]) {
    for (const y of [0.075, 0.768]) s.beam([0, y, z], [0.628, 0.071, 0.048], pine);
    for (const y of [0.267, 0.422, 0.568]) s.beam([0, y, z], [0.571, 0.008, 0.012], wine);
  }
  for (const x of [-0.492, 0.492]) {
    s.beam([x, 0.864, 0], [0.061, 0.029, 0.511], bronze);
    for (const z of [-0.527, 0.527]) s.beam([x, 0.422, z], [0.06, 0.421, 0.023], bronze);
  }
}

function entertainCasks(s, round) {
  for (const [x, y] of [[-0.336, 0.337], [0.336, 0.337], [0, 0.923]]) {
    round(s, x, y, -0.514, [[0, 0, pine], [0.282, 0, oak], [0.294, 0.066, iron], [0.29, 0.096, oak],
      [0.318, 0.239, pine], [0.329, 0.291, iron], [0.33, 0.325, iron], [0.337, 0.513, pine],
      [0.329, 0.688, oak], [0.328, 0.735, iron], [0.322, 0.763, iron], [0.287, 0.92, pine],
      [0.288, 0.989, iron], [0.271, 1.028, oak], [0.238, 1.028, oak], [0.23, 0.994, pine],
      [0, 0.994, pine]], 12, pitch(Math.PI / 2));
    s.beam([x + 0.127, y + 0.039, 0.49], [0.041, 0.043, 0.012], bronze, lean(0.78));
  }
}

function entertainStool(s, round) {
  // The red stools surround the gaming tables. The machines behind
  // them are separate paintings on the right bank of this tilesheet.
  round(s, 0, 0, 0, [[0, 0, ink], [0.412, 0, ink], [0.424, 0.068, iron], [0.238, 0.103, bronze],
    [0.094, 0.154, iron], [0.088, 0.48, ink], [0.382, 0.508, bronze], [0.418, 0.569, maroon],
    [0.413, 0.658, red], [0.342, 0.704, rose], [0, 0.72, red]], 14);
}

function entertainWagon(s, round) {
  s.beam([0, 0.746, 0], [1.339, 0.176, 0.994], oak);
  for (const x of [-0.896, 0.896]) {
    s.beam([x, 0.487, 0], [0.094, 0.088, 1.319], iron);
    for (const z of [-1.245, 1.245]) {
      round(s, x, 0.487, z, [[0.357, -0.073, pine], [0.479, -0.074, oak], [0.487, -0.028, iron],
        [0.487, 0.038, iron], [0.471, 0.074, oak], [0.357, 0.074, pine], [0.357, -0.073, pine]], 16, pitch(Math.PI / 2));
      for (let i = 0; i < 5; i++) s.beam([x, 0.487, z], [0.386, 0.038, 0.048], pine, lean(i * Math.PI / 5));
      s.beam([x, 0.487, z], [0.104, 0.105, 0.132], bronze);
    }
  }
  for (let j = 0; j < 4; j++)
    s.beam([0, 0.976 + j * 0.166, 0], [1.326, 0.08, 0.982], j % 2 ? oak : pine);
  for (const z of [-1.017, 1.017]) for (const x of [-1.187, -0.412, 0.412, 1.187])
    s.beam([x, 1.354, z], [0.064, 0.583, 0.058], oak);
  // Canvas over a series of hoops. The near and far ends retain their
  // recessed curtain openings.
  const bow = (j, x, pad = 0) => [x, 1.512 + (1.276 + pad) * Math.sin(j * Math.PI / 12),
    (1.074 + pad) * Math.cos(j * Math.PI / 12)];
  for (let j = 0; j < 12; j++) {
    panel(s, bow(j, -1.365), bow(j, 1.365), bow(j + 1, 1.365), bow(j + 1, -1.365), j % 2 ? marble : pearl);
    for (const x of [-1.268, -0.437, 0.437, 1.268])
      panel(s, bow(j, x - 0.048, 0.032), bow(j, x + 0.048, 0.032), bow(j + 1, x + 0.048, 0.032),
        bow(j + 1, x - 0.048, 0.032), bronze);
    for (const side of [-1, 1]) {
      const a = bow(j, side * 1.365), b = bow(j + 1, side * 1.365);
      s.tri(side > 0 ? b : a, side > 0 ? a : b, [side * 1.309, 1.511, 0], j > 3 && j < 8 ? wine : limestone);
    }
  }
}

function entertainStatue(s, round, pose) {
  const beds = pose === 48, wide = beds ? 2.903 : 0.724;
  s.beam([0, 0.119, 0], [wide, 0.119, 1.423], stone);
  s.beam([0, 0.294, 0], [wide - 0.032, 0.056, 1.377], marble);
  s.beam([0, 0.421, 0], [wide - 0.118, 0.071, 1.263], limestone);
  const base = beds ? 1.119 : 0.684;
  s.beam([0, 0.681, 0], [base - 0.114, 0.189, 0.812], stone);
  s.beam([0, 0.906, 0], [base, 0.071, 0.902], marble);
  round(s, 0, 0.948, 0, [[0, 0, stone], [0.611, 0.051, limestone], [0.702, 0.139, marble],
    [0.556, 0.594, limestone], [0.465, 1.325, marble], [0.358, 1.711, marble],
    [0.399, 1.817, stone], [0.362, 1.953, limestone], [0.476, 2.366, marble],
    [0.386, 2.603, marble], [0.181, 2.736, limestone], [0.162, 2.951, marble], [0, 3.023, marble]], 12);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const rot = new Matrix4().makeRotationY(a).multiply(pitch(-0.148));
    s.beam([0.501 * Math.sin(a), 1.839, 0.501 * Math.cos(a)], [0.057, 0.781, 0.051], marble, rot);
  }
  // A bowed head, braided hair and a garland held against the drapery.
  round(s, 0, 3.745, 0.044, [[0, 0, limestone], [0.243, 0.114, marble], [0.344, 0.34, marble],
    [0.357, 0.616, limestone], [0.289, 0.738, marble], [0, 0.865, marble]], 11);
  s.beam([0, 4.077, 0.376], [0.046, 0.073, 0.061], marble, pitch(-0.38));
  for (const side of [-1, 1]) {
    s.beam([side * 0.111, 4.171, 0.359], [0.079, 0.014, 0.021], stone, lean(-0.156 * side));
    s.beam([side * 0.451, 3.138, 0.079], [0.131, 0.375, 0.154], limestone, lean(0.21 * side));
    s.beam([side * 0.334, 2.931, 0.278], [0.129, 0.332, 0.139],
      marble, lean(side * 0.972).multiply(pitch(0.782)));
    for (let i = 0; i < 4; i++) {
      round(s, side * (0.326 - 0.019 * i), 4.129 - i * 0.219, -0.051 - i * 0.048,
        [[0, 0, stone], [0.144, 0.151, limestone], [0.133, 0.259, marble], [0, 0.312, marble]], 8);
    }
    if (!beds) continue;
    const x = side * 1.984;
    s.beam([x, 0.664, 0], [0.725, 0.175, 0.946], stone);
    s.beam([x, 0.863, 0], [0.786, 0.074, 1.012], marble);
    const green = new Color(0x3d572b);
    for (let j = -1; j <= 1; j++) for (const d of [-1, 1]) {
      round(s, x + d * 0.319, 0.934, j * 0.538, [[0, 0, green], [0.361, 0.129, green],
        [0.241, 0.319, green], [0.101, 0.391, green], [0.184, 0.544, j === d ? red : rose],
        [0, 0.656, j === d ? pearl : red]], 8);
    }
  }
  for (let i = -2; i <= 2; i++) round(s, i * 0.116, 2.913, 0.46, [
    [0, 0, stone], [0.113, 0.096, limestone], [0.069, 0.177, marble], [0, 0.184, pearl],
  ], 7);
}

export const entertainModels = {
  entertainTent, entertainBanner, entertainCasks, entertainCrate, entertainStool, entertainWagon, entertainStatue,
};

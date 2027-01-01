import * as THREE from 'three';

const [dark, oak, wood, gold, bronze, pale, marble, iron, coal, crimson, plum, red, green, leaf, flame] =
  [0x301d1c, 0x65432e, 0x8e6246, 0xd8ad5f, 0x98652c, 0xede2bb, 0xa59792, 0x56515a, 0x272430,
    0x7d2134, 0x4d253f, 0xbc3548, 0x2b5533, 0x6b9039, 0xffca64].map(hex => new THREE.Color(hex));
const tilt = angle => new THREE.Matrix4().makeRotationZ(angle);
const sides = [-1, 1];

function galleryBaluster(s, round, pose) {
  const x = pose < 128 ? 0.65 : -0.65;
  for (const y of [0.075, 0.94]) {
    s.beam([x, y, 0], [0.093, 0.075, 0.75], oak);
    s.beam([x, y + 0.081, 0], [0.097, 0.018, 0.75], gold);
  }
  for (const z of [-0.63, -0.21, 0.21, 0.63])
    round(s, x, 0.15, z, [[0.081, 0, wood], [0.056, 0.17, oak], [0.082, 0.32, bronze],
      [0.082, 0.398, gold], [0.047, 0.46, oak], [0.077, 0.73, wood]], 8);
}

function courtArch(s, round, pose, style) {
  const short = pose === 26, open = style === 'courtPortal', lattice = style === 'latticeBay';
  const height = short ? 3.02 : open ? 3.58 : 4.14, spring = height - 1.19;
  const z = open ? 0 : -0.08;
  if (!open) {
    s.beam([0, height / 2, z - 0.363], [1.49, height / 2, 0.164], lattice ? coal : dark);
    if (lattice) {
      for (let i = -4; i <= 4; i++)
        s.beam([i * 0.267, 1.79, z - 0.095], [0.025, 1.79 - i * i * 0.012, 0.072], iron);
      for (let i = 0; i < 12; i++)
        s.beam([0, 0.18 + 0.274 * i, z - 0.028], [1.188, 0.027, 0.064], i % 4 ? iron : bronze);
    } else {
      for (let i = -6; i <= 6; i++)
        s.beam([0.185 * i, 0.438 * height, z - 0.078], [0.098, 0.425 * height, i % 2 ? 0.14 : 0.21],
          short ? crimson : oak);
      for (const d of sides) for (let j = 0; j < 4; j++) {
        s.beam([d * (0.52 + j * 0.127), spring + j * 0.053, z + 0.133],
          [0.102, 0.745, 0.113], j === 0 ? gold : short ? red : wood, tilt(d * 0.796));
      }
    }
  }
  // The jambs and the underside of the arch are visible from both rooms.
  for (const d of sides) {
    const x = 1.326 * d;
    s.beam([x, height / 2, z], [0.174, height / 2, 0.294], oak);
    for (const y of [0.189, spring - 0.154, height - 0.115]) {
      s.beam([x, y, z], [0.174, 0.09, 0.351], wood);
      s.beam([x, y + 0.08, z], [0.174, 0.027, 0.369], gold);
    }
    for (const e of sides) s.beam([x, spring / 2, z + e * 0.303], [0.044, spring / 2, 0.034], bronze);
  }
  s.beam([0, height - 0.092, z], [1.5, 0.092, 0.31], wood);
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.138, bottom = spring + 0.83 * Math.sqrt(1 - (x / 1.18) ** 2);
    s.beam([x, (height + bottom) / 2 - 0.09, z], [0.07, (height - bottom) / 2 - 0.09, 0.252], oak);
    s.beam([x, bottom, z], [0.07, 0.091, 0.306], i % 2 ? bronze : gold);
  }
  s.beam([0, height - 0.354, z], [0.116, 0.173, 0.346], gold);
}

function foldingScreen(s) {
  for (const d of sides) {
    s.beam([0.684 * d, 1.02, 0], [0.063, 1.02, 0.096], dark);
    s.beam([0.684 * d, 0.09, 0], [0.066, 0.089, 0.298], bronze);
    s.beam([0.334 * d, 1.071, 0], [0.312, 0.837, 0.052], wood);
    s.beam([0.334 * d, 1.057, 0], [0.257, 0.719, 0.063], marble);
    s.beam([0.336 * d, 1.96, 0], [0.077, 0.452, 0.103], oak, tilt(-d * 0.857));
    for (const e of sides) s.beam([0.334 * d, 1.29 + 0.4 * e, 0], [0.019, 0.292, 0.081], gold, tilt(0.6 * e * d));
  }
  s.beam([0, 0.991, 0], [0.035, 0.814, 0.082], bronze);
}

function queenEffigy(s, round) {
  // Dark cast metal, with a fluted robe on a two-tier marble plinth.
  s.beam([0, 0.116, 0], [0.597, 0.116, 0.542], coal);
  s.beam([0, 0.241, 0], [0.557, 0.064, 0.502], marble);
  round(s, 0, 0.305, 0, [[0.502, 0, iron], [0.488, 0.113, coal], [0.33, 0.619, iron],
    [0.211, 1.089, coal], [0.325, 1.37, iron], [0.286, 1.495, iron], [0.116, 1.54, coal],
    [0.113, 1.61, iron], [0.201, 1.704, iron], [0.233, 1.941, iron], [0.15, 2.031, coal], [0, 2.09, coal]], 12);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const spin = new THREE.Matrix4().makeRotationY(a);
    s.beam([0.34 * Math.sin(a), 0.881, 0.34 * Math.cos(a)], [0.049, 0.519, 0.059],
      i % 2 ? coal : iron, spin.multiply(new THREE.Matrix4().makeRotationX(-0.216)));
    s.beam([0.209 * Math.sin(a), 2.421, 0.209 * Math.cos(a)], [0.051, i % 2 ? 0.119 : 0.198, 0.042], iron);
  }
  round(s, 0, 2.298, 0, [[0.243, 0, coal], [0.245, 0.081, marble], [0.211, 0.12, iron]], 10);
  for (const d of sides) {
    s.beam([0.087 * d, 2.128, 0.208], [0.049, 0.019, 0.028], coal, tilt(d * 0.21));
    s.beam([0.346 * d, 1.674, 0.087], [0.094, 0.239, 0.118], iron, tilt(d * 0.41));
    s.beam([0.268 * d, 1.548, 0.302], [0.112, 0.23, 0.083], coal, tilt(-d * 1.06));
  }
  s.beam([0, 2.062, 0.217], [0.032, 0.071, 0.047], iron);
  s.beam([0, 1.637, 0.375], [0.061, 0.083, 0.051], crimson, tilt(0.74));
  round(s, -0.493, 0.286, 0.319, [[0.039, 0, coal], [0.033, 2.068, iron],
    [0.102, 2.214, marble], [0, 2.45, iron]], 8);
}

function clubSeat(s, round, pose, style) {
  const seats = style === 'clubChair' ? 1 : 3, half = seats * 0.677;
  for (const d of sides) {
    for (const e of sides) {
      round(s, d * (half - 0.143), 0, e * 0.415, [[0.045, 0, bronze], [0.071, 0.12, wood], [0.055, 0.22, dark]], 8);
    }
    s.beam([(half - 0.085) * d, 0.506, 0], [0.081, 0.295, 0.526], dark);
    s.beam([(half - 0.094) * d, 0.806, 0], [0.092, 0.044, 0.534], plum);
  }
  s.beam([0, 0.267, 0], [half, 0.079, 0.547], dark);
  for (let i = 0; i < seats; i++) {
    const x = (i - (seats - 1) / 2) * 1.226;
    s.beam([x, 0.449, 0.068], [0.54, 0.111, 0.453], plum);
    s.beam([x, 0.823, -0.424], [0.609, 0.431, 0.114], dark);
    for (let j = -2; j <= 2; j++) {
      const h = 1.36 - 0.044 * j * j;
      s.beam([x + j * 0.226, (h + 0.5) / 2, -0.342], [0.112, (h - 0.5) / 2, 0.109], plum);
      s.beam([x + j * 0.226, 0.977, -0.227], [0.021, 0.021, 0.014], gold);
    }
  }
}

function phonograph(s, round) {
  for (const d of sides) for (const e of sides)
    s.beam([0.377 * d, 0.252, 0.32 * e], [0.066, 0.252, 0.069], oak);
  s.beam([0, 0.591, 0], [0.501, 0.173, 0.434], dark);
  s.beam([0, 0.612, 0.43], [0.416, 0.094, 0.026], wood);
  s.beam([0, 0.612, 0.468], [0.069, 0.024, 0.029], gold);
  round(s, -0.07, 0.764, 0.06, [[0.31, 0, gold], [0.31, 0.041, coal], [0.079, 0.041, coal], [0, 0.061, red]]);
  s.beam([0.302, 0.94, -0.263], [0.042, 0.182, 0.049], bronze);
  const bell = new THREE.Matrix4().makeRotationY(-0.776).multiply(new THREE.Matrix4().makeRotationX(1.13));
  round(s, 0.301, 1.09, -0.256, [[0.046, 0, bronze], [0.081, 0.241, gold], [0.143, 0.389, bronze],
    [0.352, 0.56, gold], [0.321, 0.568, gold], [0.126, 0.381, bronze], [0, 0.139, dark]], 14, bell);
}

function courtFlowers(s, round, pose) {
  round(s, 0, 0, 0, [[0.239, 0, dark], [0.304, 0.19, wood], [0.356, 0.415, oak],
    [0.39, 0.429, bronze], [0.39, 0.512, wood], [0, 0.513, dark]], 12);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.166, y = 1.182 - Math.abs(i) * 0.135, z = 0.15 * Math.sin(4 * i);
    s.beam([x / 2, (y + 0.427) / 2, z], [0.021, (y - 0.39) / 2, 0.019], green, tilt(-x));
    for (const d of sides) {
      s.beam([x * 0.701 + 0.058 * d, y - 0.191, z], [0.064, 0.166, 0.044], d === 1 ? green : leaf, tilt(-0.88 * d));
      s.beam([x + 0.051 * d, y, z], [0.072, 0.084, 0.082], pose === 182 ? gold : d > 0 ? red : crimson, tilt(-d * 0.57));
    }
  }
}

function palaceCandles(s, round, pose, style) {
  const lamp = style === 'brassLamp';
  round(s, 0, 0, 0, [[0.347, 0, bronze], [0.316, 0.096, gold], [0.091, 0.278, bronze],
    [0.064, 0.781, gold], [0.144, 0.948, bronze], [0.097, 1.04, gold]], 10);
  if (lamp) {
    round(s, 0, 1.029, 0, [[0.184, 0, bronze], [0.24, 0.142, flame], [0.202, 0.393, pale],
      [0.237, 0.407, bronze], [0.083, 0.513, gold], [0, 0.579, bronze]], 10);
    return;
  }
  for (let i = -2; i <= 2; i++) {
    const x = 0.254 * i, y = 1.579 - Math.abs(i) * 0.156;
    if (i) s.beam([x * 0.5, 1.059, 0], [Math.abs(x) * 0.5, 0.032, 0.046], gold);
    round(s, x, 1.014, 0, [[0.033, 0, bronze], [0.042, y - 1.104, gold], [0.122, y - 1.059, bronze],
      [0.124, y - 1.014, gold], [0.051, y - 1.014, pale], [0.061, y - 0.719, pale],
      [0.041, y - 0.682, flame], [0, y - 0.542, flame]], 9);
  }
}

export const queenModels = {
  queenEffigy, courtFlowers, palaceCandles, brassLamp: palaceCandles, phonograph, galleryBaluster,
  clubSofa: clubSeat, clubChair: clubSeat, foldingScreen, drapedBay: courtArch, latticeBay: courtArch, courtPortal: courtArch,
};

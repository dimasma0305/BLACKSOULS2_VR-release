import * as THREE from 'three';

const color = n => new THREE.Color(n);
const chalk = color(0xeeeade), lime = color(0xfffdf1), stone = color(0xb1bcbb), shadow = color(0x86989e);
const navy = color(0x183960), blue = color(0x3166a2), sky = color(0x609cc7), glass = color(0x20343e);
const gold = color(0xcda762), timber = color(0x73492d), oak = color(0x996634);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const lean = a => new THREE.Matrix4().makeRotationX(a);

// Profiles in the original paintings are foreshortened. Fit a closed
// oval to the blocked rows without occupying the street behind them.
function oval(s, round, rx, rz, rows, sides = 24) {
  const start = s.pos.length;
  round(s, 0, 0, 0, rows, sides);
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] *= rx;
    s.pos[i + 2] *= rz;
    const a = s.nor[i] / rx, b = s.nor[i + 1], c = s.nor[i + 2] / rz;
    const d = Math.hypot(a, b, c) || 1;
    s.nor[i] = a / d;
    s.nor[i + 1] = b / d;
    s.nor[i + 2] = c / d;
  }
}

function windowBay(s, x, y, z, side) {
  s.beam([x, y, z], [0.42, 0.584, 0.091], stone);
  s.beam([x, y, z + side * 0.073], [0.335, 0.486, 0.041], glass);
  s.beam([x, y, z + side * 0.119], [0.031, 0.512, 0.035], chalk);
  for (const v of [-0.16, 0.16]) s.beam([x, y + v, z + side * 0.12], [0.336, 0.027, 0.037], lime);
  s.beam([x, y - 0.547, z + side * 0.098], [0.506, 0.069, 0.137], lime);
}

function millTower(s, round, w, pose) {
  oval(s, round, w, 1.456, [[0, 0, shadow], [0.97, 0, stone], [1, 0.127, chalk],
    [1, 0.264, stone], [0.967, 0.302, chalk], [0.928, 2.72, chalk], [0.946, 2.74, lime],
    [0.946, 2.82, stone], [0.925, 2.84, chalk], [0.873, 5.49, lime], [0.913, 5.55, stone],
    [0.913, 5.68, chalk], [1, 5.73, navy], [1, 5.88, blue], [0.88, 6.19, blue],
    [0.43, 6.94, sky], [0.096, 7.33, blue], [0, 7.36, navy]]);
  for (const side of [-1, 1]) windowBay(s, 0, 3.78, side * 1.31, side);
  if (pose) {
    const x = pose * w * 0.48;
    s.beam([x, 1.14, 1.176], [0.586, 1.14, 0.205], stone);
    for (let i = -2; i <= 2; i++) {
      const h = 1.071 - i * i * 0.037;
      s.beam([x + i * 0.207, h, 1.396], [0.101, h, 0.048], i % 2 ? sky : blue);
    }
    for (const h of [0.265, 1.63]) s.beam([x, h, 1.456], [0.498, 0.044, 0.032], navy);
    s.beam([x + 0.32, 1, 1.503], [0.062, 0.062, 0.055], gold);
  }
  round(s, 0, 5.74, 1.14, [[0, 0, oak], [0.284, 0, timber], [0.226, 0.57, oak],
    [0, 0.57, timber]], 12, lean(Math.PI / 2));
  round(s, 0, 7.26, 0, [[0, 0, gold], [0.116, 0, gold], [0.047, 0.35, lime], [0, 0.48, gold]], 8);
}

// The event's four direction rows advance one eighth-turn in four
// steps. The pivot is the origin so a held frame also freezes the rig.
function millSails(s, round) {
  const blade = (a, x, y, z, w, h, d, tint, extra = 0) =>
    s.beam([x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a), z],
      [w, h, d], tint, tilt(a + extra));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    blade(a, 0, 1.77, 0, 0.06, 1.775, 0.064, timber);
    blade(a, 0.012, 1.772, 0.067, 0.023, 1.764, 0.009, oak);
    // Each stay runs from this spar's tip to the next, behind the sail.
    blade(a, 1.25, 3.018, -0.052, 1.36, 0.022, 0.016, oak, -Math.PI / 8);
    // A shallow billow with a hem against the stay. Draw both faces
    // so the cloth remains visible from the uphill side of the mill.
    const point = (x, y, z) => [x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a), z];
    const corners = [point(0.024, 1.74, 0), point(1.348, 2.98, -0.052), point(0.024, 3.53, 0)];
    const belly = point(0.44, 2.78, 0.153);
    for (let j = 0; j < 3; j++) {
      const from = corners[j], to = corners[(j + 1) % 3];
      s.tri(from, to, belly, j === 1 ? chalk : lime);
      s.tri(to, from, belly, chalk);
    }
  }
  round(s, 0, 0, -0.177, [[0, 0, timber], [0.361, 0, timber], [0.38, 0.254, oak],
    [0.302, 0.33, timber], [0.18, 0.35, gold], [0, 0.44, oak]], 16, lean(Math.PI / 2));
}

function portal(s, r, depth, y, tint) {
  // Overlap the voussoirs on their inside edges to keep the vault
  // closed when looking up through it from either direction.
  for (let i = 0; i < 17; i++) {
    const a = (i + 0.5) * Math.PI / 17;
    s.beam([Math.cos(a) * r, y + Math.sin(a) * r, 0], [0.24, 0.137, depth],
      i === 8 ? tint : i % 2 ? lime : chalk, tilt(a));
  }
}

function arcade(s, wide, d, h) {
  for (const side of [-1, 1]) {
    const x = side * (wide + 0.758) / 2, r = (wide - 0.758) / 2;
    s.beam([x, 1.329, 0], [r, 1.329, d], chalk);
    s.beam([x, -0.171, 0], [r, 0.186, d], stone);
    for (const y of [0.16, 2.473]) {
      s.beam([x, y, 0], [r + 0.021, 0.151, d + 0.054], stone);
      s.beam([x, y + 0.118, 0], [r + 0.031, 0.054, d + 0.073], lime);
    }
  }
  portal(s, 1.014, d + 0.044, 2.531, stone);
  for (let j = -12; j <= 12; j++) {
    const x = j * wide / 12.5;
    const low = 2.51 + Math.sqrt(Math.max(0, 1.01 - x * x));
    s.beam([x, (h + low) / 2, 0], [wide / 25, (h - low) / 2, d], chalk);
  }
  s.beam([0, h - 0.08, 0], [wide + 0.029, 0.081, d + 0.047], stone);
  s.beam([0, h, 0], [wide + 0.043, 0.054, d + 0.068], lime);
}

function dome(s, round, w, open) {
  const d = open ? 0.651 : 1.42, h = open ? 4.45 : 3.8;
  if (open) arcade(s, w, d, h);
  else {
    oval(s, round, w, d, [[0, 0, stone], [1, 0, stone], [1, 0.213, stone], [0.957, 0.234, chalk],
      [0.957, h, lime], [0, h, lime]], 12);
    for (const side of [-1, 1]) windowBay(s, 0, 1.948, side * d * 0.926, side);
  }
  oval(s, round, w, d, [[0, h - 0.04, stone], [1, h - 0.04, stone], [1, h + 0.14, lime],
    [0.965, h + 0.19, navy], [0.977, h + 0.312, blue], [0.94, h + 0.85, blue],
    [0.827, h + 1.435, blue], [0.66, h + 1.94, blue], [0.446, h + 2.298, blue],
    [0.226, h + 2.48, sky], [0, h + 2.54, blue]]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    s.beam([w * 0.949 * Math.cos(a), h + 0.357, d * 0.949 * Math.sin(a)], [0.101, 0.21, 0.107], navy);
  }
  s.beam([0, h + 2.913, 0], [0.055, 0.464, 0.053], gold);
  s.beam([0, h + 3.105, 0], [0.287, 0.048, 0.048], lime);
}

function bench(s) {
  for (const x of [-1.844, 1.844]) {
    for (const z of [-0.369, 0.364]) s.beam([x, 0.31, z], [0.072, 0.31, 0.084], navy);
    s.beam([x, 0.789, -0.442], [0.083, 0.623, 0.071], blue, lean(-0.109));
    s.beam([x, 0.52, 0], [0.093, 0.069, 0.481], navy);
  }
  for (let j = 0; j < 4; j++) {
    s.beam([0, 0.651, -0.31 + j * 0.234], [2.159, 0.051, 0.112], j % 2 ? sky : blue);
    s.beam([0, 0.893 + j * 0.155, -0.346 - j * 0.017], [2.159, 0.071, 0.047], j === 3 ? sky : blue, lean(-0.109));
  }
}

function hedge(s, round, flowers) {
  if (flowers === 2) {
    const green = color(0x41652a), bright = color(0x74943d), pink = color(0xb559ba);
    for (let i = 0; i < 12; i++) {
      const x = (i % 3 - 1) * 0.32, z = (Math.floor(i / 3) - 1.5) * 0.374;
      const h = 0.85 + 0.14 * Math.sin(i * 3.7) + (x ? 0 : 0.21);
      round(s, x, 0, z, [[0, 0, green], [0.18, 0.008, green], [0.264, h * 0.68, green],
        [0.224, h * 0.91, bright], [0, h, bright]], 6);
      const a = i * 1.9, dx = 0.113 * Math.cos(a), dz = 0.113 * Math.sin(a);
      for (let j = 0; j < 3; j++) {
        const t = a + j * 2.094;
        s.beam([x + dx + 0.052 * Math.cos(t), h - 0.01, z + dz + 0.052 * Math.sin(t)],
          [0.044, 0.052, 0.047], pink, tilt(t));
      }
      s.beam([x + dx, h + 0.022, z + dz], [0.029, 0.026, 0.029], gold);
    }
    return;
  }
  round(s, 0, 0, 0, [[0, 0, shadow], [0.41, 0, stone], [0.56, 0.374, chalk],
    [0.572, 0.412, blue], [0.573, 0.493, lime], [0, 0.493, timber]], 10);
  const leaf = color(0x43721d), tip = color(0x819f34), bud = color(0xd77bb0);
  for (let i = 0; i < 9; i++) {
    const r = i ? 0.423 : 0, x = r * Math.sin(i * 2.4), z = r * Math.cos(i * 2.4);
    const h = i ? 0.667 + (i % 3) * 0.043 : 0.932;
    round(s, x, h, z, [[0, -0.31, leaf], [0.252, -0.13, leaf], [0.267, 0.1, leaf],
      [0.168, 0.247, tip], [0, 0.317, tip]], 6);
    if (flowers && i % 2) s.beam([x, h + 0.246, z], [0.084, 0.07, 0.082], bud, tilt(i));
  }
}

// Three plan-view tiles form one 1.5 m bay. Build the reveal all the
// way through so a player behind the wall sees the same opening.
function plasterWall(s, round, w, pose) {
  const top = pose & 255, mid = (pose >> 8) & 255, foot = pose >> 16;
  const depth = 0.421;
  const slab = (x, lo, hi, half, z, paint) =>
    s.beam([x, (lo + hi) / 2, 0], [half, (hi - lo) / 2, z], paint);
  slab(0, 0, 0.163, 0.75, 0.497, stone);
  slab(0, 0.163, 0.218, 0.75, 0.481, lime);
  const arch = mid === 219 || mid === 220 || mid === 221;
  const slit = mid === 217 || mid === 174;
  if (arch || slit) {
    const base = slit ? 1.717 : mid === 220 ? 1.61 : 0.982;
    const spring = slit ? 2.555 : mid === 220 ? 2.98 : 2.35;
    slab(0, 0.218, base, 0.75, depth, chalk);
    slab(0, base - 0.104, base + 0.021, 0.562, 0.507, lime);
    for (const side of [-1, 1]) {
      slab(side * 0.597, base, spring, 0.153, depth, chalk);
      slab(side * 0.467, base, spring, 0.052, 0.461, stone);
    }
    if (slit) {
      slab(0, spring, 3.58, 0.75, depth, chalk);
      slab(0, spring, spring + 0.077, 0.529, 0.462, stone);
    } else {
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * 0.125;
        const y = spring + Math.sqrt(Math.max(0, 0.445 ** 2 - x * x));
        slab(x, y, 3.58, 0.0625, depth, chalk);
      }
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (i + 0.5) / 9;
        s.beam([0.465 * Math.cos(a), spring + 0.465 * Math.sin(a), 0],
          [0.071, 0.092, 0.464], i % 2 ? stone : lime, tilt(a));
      }
    }
  } else slab(0, 0.218, 3.58, 0.75, depth, chalk);
  if (foot === 182 || foot === 183) for (let i = -3; i <= 3; i++)
    slab(i * 0.213, 0.233, 0.378, 0.099, 0.435, i % 2 ? blue : sky);
  const profile = top >= 160 && top <= 167 ? top - 160 :
    top >= 211 && top <= 213 ? top - 208 : top >= 187 && top <= 189 ? top - 187 : -1;
  const crest = x => {
    if (profile < 0) return 4.13;
    const t = x + profile;
    return profile < 3 ? 3.929 + Math.sin(t * Math.PI) * 0.211 :
      3.929 + 0.384 * Math.sin((t - (profile < 6 ? 3 : 6)) * Math.PI / (profile < 6 ? 3 : 2));
  };
  const n = profile < 0 ? 1 : 6;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * 1.5 / n - 0.75, a = crest(i / n), b = crest((i + 1) / n);
    slab(x, 3.58, (a + b) / 2, 0.75 / n, depth, chalk);
    s.beam([x, (a + b) / 2, 0], [Math.hypot(1.5 / n, b - a) / 2, 0.119, 0.486],
      lime, tilt(Math.atan2(b - a, 1.5 / n)));
  }
}

function barrels(s, round, n) {
  for (let j = 0; j < n; j++) {
    round(s, 0, n === 2 ? j * 1.18 : 0, n === 2 ? 0 : (j - 1) * 1.5, [[0, 0, navy], [0.49, 0, navy],
      [0.52, 0.086, sky], [0.574, 0.57, blue], [0.588, 0.635, navy], [0.53, 1.07, blue],
      [0.53, 1.18, sky], [0.46, 1.18, sky], [0.41, 0.932, navy], [0, 0.932, glass]], 14);
  }
}

export const coastalModels = {
  plasterWall,
  cloisterSide(s, round, w, k) {
    const x = k === 27 ? -0.537 : 0.537;
    s.beam([x, 0.71, 0], [0.177, 0.71, 0.75], chalk);
    s.beam([x, 0.102, 0], [0.206, 0.102, 0.75], stone);
    s.beam([x, 1.38, 0], [0.192, 0.046, 0.75], sky);
    s.beam([x, 1.471, 0], [0.213, 0.058, 0.75], lime);
  },
  cloisterBell(s, round) {
    // Offset the bronze body from the north face on a braced arm.
    s.beam([0, 1.115, 0.285], [0.071, 0.063, 0.398], timber);
    s.beam([0, 0.811, 0.529], [0.124, 0.436, 0.045], oak);
    s.beam([0, 0.882, 0.312], [0.052, 0.32, 0.045], timber, lean(-0.763));
    s.beam([0, 0.992, 0], [0.33, 0.05, 0.063], timber);
    round(s, 0, 0, 0, [[0, 0.172, timber], [0.301, 0.107, timber], [0.358, 0.087, gold],
      [0.365, 0.142, gold], [0.267, 0.234, oak], [0.233, 0.426, gold],
      [0.212, 0.624, gold], [0.159, 0.721, oak], [0.083, 0.754, gold],
      [0.085, 0.941, oak], [0, 0.957, gold]], 16);
    round(s, 0, 0, 0, [[0, 0, glass], [0.067, 0.05, oak], [0.056, 0.177, timber], [0, 0.201, timber]], 8);
  },
  coastArch: (s, round, w) => arcade(s, w, 0.639, 4.414),
  azureDome: (s, round, w) => dome(s, round, w, false),
  azurePortico: (s, round, w) => dome(s, round, w, true),
  millTower, millSails, blueBench: bench,
  jettyRail(s, round, w, side) {
    const x = side * 0.158;
    for (const z of [-0.375, 0.375]) {
      s.beam([side * 0.392, 0, z], [0.357, 0.082, 0.37], oak);
      s.beam([side * 0.625, 0.084, z], [0.03, 0.012, 0.03], gold);
    }
    round(s, x, 0, 0, [[0, -0.472, timber], [0.133, -0.472, timber], [0.133, 0.866, oak],
      [0.149, 0.87, navy], [0.149, 0.943, navy], [0.137, 0.953, oak], [0.127, 1.09, oak], [0, 1.09, gold]], 8);
    for (const h of [0.442, 0.93]) s.beam([x, h, 0], [0.078, 0.064, 0.75], timber);
  },
  citrusHedge: (s, round, w, pose) => hedge(s, round, pose),
  barrelStack: (s, round, w, pose) => barrels(s, round, pose),
  plasterPier(s, round, w, pose) {
    const h = 0.75 * pose, d = pose === 3 ? 1.46 : 0.702;
    s.beam([0, h, 0], [w, h, d], chalk);
    s.beam([0, h * 2 - 0.234, 0], [w + 0.022, 0.061, d + 0.024], blue);
    s.beam([0, h * 2, 0], [w + 0.034, 0.086, d + 0.037], lime);
  },
};

import { Color, Matrix4 } from 'three';

const ink = new Color(0x261e21), iron = new Color(0x443d48), steel = new Color(0x716a71);
const brass = new Color(0xab7939), gold = new Color(0xe8ba64), oak = new Color(0x64402b), walnut = new Color(0x382522);
const chalk = new Color(0xede2c9), stone = new Color(0xb4a698), slate = new Color(0x786a66);
const green = new Color(0x41533b), moss = new Color(0x6c8050), rose = new Color(0x993e43);
const tilt = angle => new Matrix4().makeRotationZ(angle);
const axle = new Matrix4().makeRotationX(Math.PI / 2);

function bloom(s, round, x, y) {
  for (let j = -1; j <= 1; j++) {
    const h = j ? 0.17 : 0.26;
    round(s, x + 0.14 * j, y, j * 0.06, [[0, 0, green], [0.131, 0.067, green], [0.102, 0.105, moss],
      [0.078, h - 0.038, j ? chalk : rose], [0, h, j ? chalk : rose]], 7);
  }
}

function expressRail(s, round, pose) {
  const side = pose === 64 ? 1 : pose === 68 ? -1 : 0;
  for (const u of [-0.5, 0, 0.5])
    round(s, side * 0.63 || u, 0, side ? u : 0, [[0, 0, slate], [0.111, 0.1, stone], [0.088, 0.22, chalk],
      [0.068, 0.33, stone], [0.115, 0.47, stone], [0.06, 0.74, slate], [0.099, 0.83, chalk],
      [0, 0.89, stone]], 8);
  for (const [y, h, tint] of [[0.082, 0.082, slate], [0.866, 0.048, stone], [0.967, 0.053, chalk]])
    s.beam([side * 0.63, y, 0], [side ? 0.12 : 0.75, h, side ? 0.75 : 0.145], tint);
  if (pose === 57 || pose === 58) bloom(s, round, pose === 57 ? 0.47 : -0.47, 1.02);
}

function expressPlanter(s, round) {
  s.beam([0, 0.068, 0], [0.31, 0.068, 0.31], walnut);
  for (const x of [-0.235, 0.235]) for (const z of [-0.235, 0.235])
    s.beam([x, 0.416, z], [0.048, 0.31, 0.048], oak);
  s.beam([0, 0.759, 0], [0.361, 0.051, 0.361], brass);
  round(s, 0, 0.81, 0, [[0, 0, ink], [0.17, 0, brass], [0.272, 0.241, oak],
    [0.298, 0.367, gold], [0.293, 0.39, brass], [0, 0.39, green]], 10);
  bloom(s, round, 0, 1.2);
}

function expressLamp(s, round) {
  round(s, 0, 0, 0, [[0, 0, ink], [0.311, 0, brass], [0.294, 0.062, gold], [0.141, 0.146, brass],
    [0.076, 0.342, brass], [0.053, 1.23, brass], [0.106, 1.38, gold], [0.046, 1.49, brass],
    [0.06, 1.63, brass], [0, 1.684, gold]], 10);
  for (const i of [-1, 0, 1]) {
    const y = i ? 1.37 : 1.57;
    if (i) {
      s.beam([i * 0.154, 1.167, 0], [0.199, 0.034, 0.038], brass, tilt(i * 0.51));
      s.beam([i * 0.32, 1.33, 0], [0.036, 0.091, 0.036], gold);
    }
    round(s, i * 0.32, y, 0, [[0, 0, brass], [0.132, 0.063, gold], [0.066, 0.098, brass],
      [0.06, 0.132, chalk], [0.057, 0.395, chalk], [0, 0.397, ink], [0.033, 0.46, gold],
      [0, 0.57, chalk]], 9);
  }
}

function expressHearth(s, round) {
  round(s, 0, 0, 0, [[0, 0, ink], [0.318, 0, iron], [0.317, 0.107, ink], [0.21, 0.186, walnut],
    [0.136, 0.466, iron], [0.41, 0.701, ink], [0.46, 0.846, iron], [0.455, 0.889, brass],
    [0.396, 0.89, iron], [0, 0.73, ink]], 10);
  for (let j = -1; j <= 1; j++) round(s, j * 0.176, 0.78, j * 0.064,
    [[0, 0, ink], [0.148, 0.094, rose], [0.082, 0.171, brass], [0, j ? 0.23 : 0.39, gold]], 7);
}

function expressCellDoor(s, round) {
  s.beam([0, 1.15, -0.668], [0.732, 1.15, 0.077], ink);
  for (let i = -3; i <= 3; i++)
    s.beam([i * 0.184, 1.108, -0.576], [0.086, 1.108, 0.044], i % 2 ? iron : walnut);
  for (const x of [-0.679, 0.679]) s.beam([x, 1.17, -0.589], [0.067, 1.17, 0.146], iron);
  for (const y of [0.255, 1.756, 2.266]) {
    s.beam([0, y, -0.502], [0.65, 0.074, 0.038], steel);
    for (const x of [-0.487, 0.487]) s.beam([x, y, -0.454], [0.029, 0.031, 0.021], ink);
  }
  round(s, 0.425, 1.052, -0.534, [[0, 0, ink], [0.073, 0.049, brass], [0, 0.118, gold]], 8, axle);
}

function expressWardrobe(s, round) {
  for (const [y, h, tint] of [[0.105, 0.105, walnut], [2.702, 0.122, green], [2.867, 0.043, moss]])
    s.beam([0, y, 0], [1.456, h, 0.68], tint);
  s.beam([0, 1.39, -0.554], [1.28, 1.21, 0.045], walnut);
  for (const x of [-1.295, 0, 1.295]) {
    s.beam([x, 1.392, 0], [0.081, 1.191, 0.604], green);
    s.beam([x, 1.392, 0.626], [0.04, 1.191, 0.031], moss);
  }
  // Open the right compartment to the original pickup at the middle shelf.
  s.beam([0.645, 0.59, 0.014], [0.577, 0.39, 0.591], green);
  s.beam([0.645, 1.01, 0.049], [0.59, 0.04, 0.601], moss);
  for (const y of [0.413, 0.781]) {
    s.beam([0.645, y, 0.613], [0.541, 0.164, 0.016], moss);
    s.beam([0.645, y, 0.635], [0.499, 0.129, 0.021], green);
    for (const x of [0.359, 0.925])
      round(s, x, y, 0.654, [[0, 0, oak], [0.052, 0.046, brass], [0, 0.076, gold]], 8, axle);
  }
  s.beam([-0.663, 2.355, 0], [0.6, 0.039, 0.043], brass);
  for (const [i, tint] of [oak, slate, rose, chalk].entries()) {
    const x = -1.044 + 0.251 * i;
    s.beam([x, 1.64, 0], [0.119, 0.732, 0.249], tint);
    s.beam([x + 0.064, 1.614, 0.254], [0.037, 0.633, 0.022], tint.clone().multiplyScalar(0.68));
  }
  s.beam([-0.645, 0.414, 0], [0.569, 0.212, 0.546], moss);
  s.beam([-0.645, 0.448, 0.566], [0.128, 0.035, 0.046], brass);
}

function expressWindow(s, round, pose, wide) {
  // The projecting jambs sit on the face of the carriage wall.
  const glass = new Color(0x445e6c), sky = new Color(0x708686);
  for (const side of [-1, 1]) {
    const x = side * 0.75;
    s.beam([side * 2.25, 1.79, 0.803], [0.74, 1.79, 0.065], walnut);
    s.beam([side * 2.25, 1.73, 0.894], [0.601, 1.553, 0.05], oak);
    s.beam([side * 2.25, 1.73, 0.963], [0.533, 1.456, 0.031], walnut);
    s.beam([x, 0.705, 0.608], [0.75, 0.705, 0.141], oak);
    s.beam([x, 2.349, 0.61], [0.716, 0.946, 0.091], glass);
    s.beam([x, 2.901, 0.708], [0.633, 0.298, 0.031], sky);
    for (const z of [0.522, 0.762])
      s.beam([x, 2.556, z], [0.725, 0.046, 0.032], brass);
  }
  for (const x of [-1.443, 0, 1.443])
    s.beam([x, 1.781, 0.704], [0.072, 1.781, 0.135], oak);
  s.beam([0, 1.387, 0.71], [1.537, 0.087, 0.167], brass);
  s.beam([0, 3.43, 0.74], [wide, 0.15, 0.226], oak);
  s.beam([0, 3.398, 1.116], [wide, 0.036, 0.038], gold);
  for (const x of [-2.793, -1.432, 0, 1.432, 2.793])
    s.beam([x, 3.389, 1.008], [0.041, 0.063, 0.197], brass);
}

function expressSeat(s, round, pose, wide, deep) {
  const fabric = new Color(pose === 8 ? 0x48572b : 0x643d6d);
  const piping = new Color(pose === 8 ? 0xa39257 : 0xb47e6b);
  // Double benches run along the two narrow side aisles. Split each
  // cushion at its seat so the upholstery never stretches down the bay.
  s.beam([0, 0.19, 0], [wide - 0.117, 0.19, deep - 0.097], walnut);
  s.beam([0, 0.94, 0], [0.056, 0.564, deep - 0.069], oak);
  for (const side of [-1, 1]) for (let z = 0.75 - deep; z < deep; z += 1.5) {
    s.beam([side * 0.78, 0.492, z], [0.592, 0.118, 0.691], fabric);
    s.beam([side * 1.372, 0.516, z], [0.022, 0.018, 0.682], piping);
    s.beam([side * 0.161, 1.01, z], [0.13, 0.458, 0.691], fabric);
    for (const dz of [-0.313, 0.313])
      s.beam([side * 0.298, 1.11, z + dz], [0.018, 0.04, 0.039], brass);
  }
  for (const z of [-deep + 0.074, deep - 0.074]) {
    s.beam([0, 0.528, z], [1.383, 0.528, 0.058], oak);
    s.beam([0, 1.035, z], [1.399, 0.054, 0.071], brass);
  }
  s.beam([0, 1.477, 0], [0.292, 0.043, deep - 0.013], brass);
}

function expressCounter(s, round, pose, wide, deep) {
  const blue = pose <= 144;
  const front = blue ? new Color(0x394961) : oak;
  const frame = blue ? new Color(0x5f7286) : walnut;
  s.beam([0, 0.562, 0], [wide - 0.103, 0.562, deep - 0.103], frame);
  s.beam([0, 1.079, 0], [wide - 0.011, 0.101, deep - 0.011], front);
  s.beam([0, 0.972, 0], [wide - 0.034, 0.039, deep - 0.034], brass);
  for (const d of [-1, 1]) {
    for (let x = 0.75 - wide; x < wide; x += 1.5) {
      s.beam([x, 0.531, (deep - 0.088) * d], [0.62, 0.37, 0.035], brass);
      s.beam([x, 0.531, (deep - 0.051) * d], [0.579, 0.326, 0.025], front);
    }
    for (let z = 0.75 - deep; z < deep; z += 1.5) {
      s.beam([(wide - 0.088) * d, 0.531, z], [0.035, 0.37, 0.62], brass);
      s.beam([(wide - 0.051) * d, 0.531, z], [0.025, 0.326, 0.579], front);
    }
  }
}

function expressArch(s, round, pose, wide) {
  const brick = new Color(0x956039), lintel = new Color(0xb38551), sand = new Color(0xd2af7b);
  for (const side of [-1, 1]) {
    const x = side * (wide - 0.75);
    s.beam([x, 0.239, 0], [0.748, 0.239, 0.723], brick);
    s.beam([x, 0.508, 0], [0.727, 0.065, 0.697], sand);
    for (let j = 0; j < 10; j++) {
      const y = 0.764 + 0.39 * j;
      s.beam([x, y, 0], [0.663, 0.194, 0.604], j % 2 ? lintel : brick);
      for (const d of [-1, 1]) s.beam([x + 0.34 * (j % 2 ? 1 : -1), y, d * 0.605],
        [0.015, 0.192, 0.006], oak);
    }
    s.beam([x, 3.343, 0], [0.747, 0.094, 0.726], sand);
    // Stepped corbels spring from each pier, leaving the centre open.
    for (let i = 0; i < 4; i++) {
      const run = 0.29 * (1 + i);
      s.beam([side * (3.88 - run / 2), 3.558 + 0.242 * i, 0], [run / 2, 0.121, 0.588], i % 2 ? lintel : brick);
    }
    for (const d of [-1, 1]) s.beam([side * 3.314, 3.91, d * 0.601],
      [0.799, 0.093, 0.09], sand, tilt(-side * 0.712));
  }
  s.beam([0, 4.928, 0], [wide - 0.132, 0.554, 0.567], brick);
  for (let i = -3; i <= 3; i++) for (const d of [-1, 1]) {
    s.beam([i * 1.464, 4.956, d * 0.589], [0.712, 0.449, 0.066], lintel);
    s.beam([i * 1.464, 4.949, d * 0.658], [0.65, 0.327, 0.025], brick);
  }
  s.beam([0, 4.428, 0], [4.506, 0.108, 0.701], sand);
  s.beam([0, 4.833, 0], [0.378, 0.613, 0.738], lintel);
  s.beam([0, 5.53, 0], [wide, 0.095, 0.727], sand);
  s.beam([0, 5.744, 0], [wide - 0.048, 0.116, 0.655], slate);
}

function expressCar(s, round, pose, wide, deep) {
  const siding = new Color(0x322e37), rim = new Color(0x797882);
  s.beam([0, 0.899, 0], [wide - 0.082, 0.169, deep - 0.15], iron);
  for (const side of [-1, 1]) {
    s.beam([side * (wide - 0.154), 2.218, 0], [0.099, 1.157, deep - 0.156], siding);
    s.beam([side * (wide - 0.199), 0.79, 0], [0.199, 0.102, 0.309], ink);
    // Riveted roof panels follow the barrel curve across both doors.
    const z = deep - 0.172;
    s.beam([0, 3.559, side * 0.921], [wide - 0.033, 0.094, 0.629], steel,
      new Matrix4().makeRotationX(side * 0.477));
    s.beam([0, 3.824, side * 0.252], [wide - 0.033, 0.098, 0.297], rim,
      new Matrix4().makeRotationX(side * 0.16));
    s.beam([0, 3.261, side * (deep - 0.106)], [wide - 0.037, 0.089, 0.071], iron);
    s.beam([0, 0.955, side * z], [wide - 0.061, 0.112, 0.073], ink);
    for (const bay of [-2.2, 2.2]) {
      for (const dx of [-0.854, 0.854]) {
        const x = bay + dx;
        round(s, x, 0.429, side * 1.133 - 0.137, [[0, 0, ink], [0.389, 0, iron], [0.429, 0.044, steel],
          [0.429, 0.221, ink], [0.378, 0.264, steel], [0.277, 0.258, ink], [0, 0.26, walnut]], 16, axle);
        round(s, x, 0.429, side * 1.299 - 0.085, [[0, 0, ink], [0.136, 0, brass], [0.165, 0.146, oak],
          [0, 0.166, iron]], 10, axle);
      }
      s.beam([bay, 0.516, side * 1.302], [1.106, 0.104, 0.048], iron);
      for (const d of [-1, 1]) {
        const x = bay + d * 1.681;
        s.beam([x, 2.142, side * z], [0.543, 1.136, 0.049], siding);
        for (let i = 0; i < 4; i++)
          s.beam([x, 1.339 + 0.521 * i, side * (z + 0.045)], [0.509, 0.246, 0.02], iron);
        s.beam([x, 2.102, side * (z + 0.082)], [0.049, 1.106, 0.039], ink, tilt(d * 0.399));
        s.beam([bay + d * 1.137, 2.17, side * z], [0.081, 1.119, 0.121], iron);
        for (const y of [1.196, 2.931])
          s.beam([bay + d * 1.137, y, side * (z + 0.129)], [0.033, 0.031, 0.022], steel);
      }
      s.beam([bay, 3.135, side * z], [1.166, 0.079, 0.117], steel);
      s.beam([bay, 1.124, side * z], [1.098, 0.056, 0.154], oak);
    }
  }
  s.beam([0, 3.921, 0], [wide - 0.035, 0.059, 0.101], steel);
}

export const expressModels = {
  expressRail, expressPlanter, expressLamp, expressHearth, expressCellDoor, expressWardrobe,
  expressWindow, expressSeat, expressCounter, expressArch, expressCar,
};

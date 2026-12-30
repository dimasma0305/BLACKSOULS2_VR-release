import * as THREE from 'three';

const [ebony, walnut, oak, honey, gold, iron, ash, pale, blue, glaze, white, rose, crimson, plum, green, sage, straw] =
  [0x201c25, 0x41251f, 0x815032, 0xbf8a4b, 0xdcb065, 0x53505b, 0x88868e, 0xbdb9b2, 0x5d7c96,
    0xabbec9, 0xf0e9d7, 0xdeab9f, 0x982c35, 0x591d31, 0x37633f, 0x72944b, 0xc6a262].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const signs = [-1, 1];

// Small vessels have an inner rim and a recessed surface. Keep the handle
// continuous with the body on both sides of the join.
function handle(s, x, y, z, radius, paint) {
  for (let j = 0; j < 8; j++) {
    const a = Math.PI * ((j + 0.5) / 8 - 0.5);
    s.beam([x + radius * Math.cos(a), y + radius * Math.sin(a), z],
      [radius * 0.21, radius * 0.239, radius * 0.17], paint, tilt(a));
  }
}

function porcelain(s, round, k) {
  const pot = k === 220 || k === 227, cup = k === 220 || k === 228;
  if (pot) {
    const x = cup ? 0.168 : 0, z = cup ? -0.17 : 0;
    round(s, x, 0, z, [[0.139, 0, blue], [0.162, 0.04, glaze], [0.249, 0.104, white],
      [0.292, 0.236, white], [0.254, 0.329, glaze], [0.173, 0.385, blue],
      [0.184, 0.399, white], [0.065, 0.444, white], [0.042, 0.45, gold], [0.052, 0.494, gold], [0, 0.5, gold]]);
    handle(s, x + 0.248, 0.226, z, 0.143, white);
    round(s, x - 0.181, 0.159, z, [[0.098, 0, glaze], [0.063, 0.248, white], [0.076, 0.31, white],
      [0.048, 0.311, blue], [0, 0.302, ebony]], 8, tilt(0.78));
  }
  if (cup) {
    const x = pot ? -0.327 : 0, z = pot ? 0.263 : 0;
    round(s, x, 0, z, [[0.124, 0, blue], [0.257, 0.042, white], [0.255, 0.053, glaze], [0, 0.043, white]]);
    round(s, x, 0.041, z, [[0.082, 0, blue], [0.123, 0.046, glaze], [0.151, 0.169, white],
      [0.157, 0.198, gold], [0.134, 0.198, white], [0.132, 0.162, oak], [0, 0.161, walnut]]);
    handle(s, x + 0.13, 0.163, z, 0.07, white);
  }
  if (cup || pot) return;
  const r = k === 226 || k === 219 ? 0.315 : 0.47;
  for (let j = 0; j < (k >= 225 ? 5 : 1); j++)
    round(s, 0, j * 0.061, 0, [[r * 0.59, 0, blue], [r, 0.051, glaze], [r, 0.077, blue],
      [r * 0.86, 0.074, white], [r * 0.6, 0.046, white], [0, 0.046, white]], 14);
}

function wineService(s, round, pose) {
  const x = pose === 211 ? 0 : 0.195;
  round(s, x, 0, 0, [[0.117, 0, plum], [0.127, 0.038, plum], [0.127, 0.113, rose],
    [0.127, 0.259, crimson], [0.127, 0.349, plum], [0.053, 0.42, plum], [0.05, 0.57, gold],
    [0.059, 0.618, honey], [0, 0.634, gold]], 9);
  if (x) round(s, -0.199, 0, 0.142, [[0.11, 0, glaze], [0.11, 0.019, blue], [0.022, 0.047, glaze],
    [0.021, 0.196, glaze], [0.104, 0.25, blue], [0.114, 0.369, pale], [0.099, 0.368, blue],
    [0.095, 0.321, plum], [0, 0.321, crimson]], 10);
}

function legs(s, x, z, h, wood = oak) {
  for (const a of signs) for (const b of signs) {
    s.beam([a * x, h / 2, b * z], [0.068, h / 2, 0.068], wood);
    for (const y of [0.059, h - 0.072]) s.beam([a * x, y, b * z], [0.081, 0.051, 0.081], walnut);
  }
}

function oakBench(s, round, pose, w, d) {
  const along = pose === 107;
  const plank = (y, z, width, h, depth, paint) =>
    s.beam(along ? [z, y, 0] : [0, y, z], along ? [depth, h, width] : [width, h, depth], paint);
  const span = Math.max(w, d);
  legs(s, along ? 0.273 : span - 0.195, along ? span - 0.195 : 0.273, 0.39);
  plank(0.173, 0, span - 0.204, 0.055, 0.049, walnut);
  for (const side of signs) plank(0.346, side * 0.262, span - 0.154, 0.057, 0.044, oak);
  for (let j = -1; j <= 1; j++) plank(0.446, j * 0.282, span - 0.019, 0.063, 0.138, j ? oak : honey);
}

function velvetSeat(s, round, pose, w, d) {
  const rear = pose === 108 ? -1 : 1, n = Math.round(d / 0.375);
  legs(s, 0.39, d - 0.163, 0.345);
  s.beam([0, 0.301, 0], [0.505, 0.128, d - 0.056], walnut);
  s.beam([-rear * 0.5, 0.346, 0], [0.019, 0.021, d - 0.061], honey);
  s.beam([rear * 0.449, 0.711, 0], [0.112, 0.483, d - 0.04], plum);
  s.beam([rear * 0.449, 1.188, 0], [0.104, 0.036, d - 0.024], oak);
  for (let j = 0; j < n; j++) {
    const z = -d + (j + 0.5) * 0.75;
    s.beam([-rear * 0.088, 0.484, z], [0.437, 0.093, 0.369], crimson);
    s.beam([rear * 0.342, 0.874, z], [0.069, 0.278, 0.368], crimson);
    for (const side of signs) s.beam([rear * 0.271, 0.875, z + side * 0.184], [0.014, 0.021, 0.023], gold);
  }
  for (const side of signs) {
    s.beam([0, 0.594, side * (d - 0.12)], [0.495, 0.248, 0.108], plum);
    s.beam([0, 0.843, side * (d - 0.12)], [0.509, 0.046, 0.12], oak);
  }
}

function oakTable(s, round, pose, w, d) {
  legs(s, w - 0.152, d - 0.174, 0.71);
  for (const side of signs) {
    s.beam([side * (w - 0.154), 0.626, 0], [0.046, 0.091, d - 0.185], walnut);
    s.beam([0, 0.626, side * (d - 0.173)], [w - 0.184, 0.092, 0.049], oak);
  }
  for (let j = -2; j <= 2; j++) s.beam([j * 0.295, 0.778, 0], [0.145, 0.078, d - 0.017], j % 2 ? oak : walnut);
  for (const side of signs) s.beam([side * 0.7, 0.855, 0], [0.013, 0.006, d - 0.03], honey);
}

function kitchenUnit(s, round, pose) {
  const top = pose >> 4, doors = pose & 15;
  const stove = doors === 15;
  s.beam([0, 0.482, 0], [0.743, 0.482, 0.613], walnut);
  s.beam([0, 0.995, 0], [0.75, 0.057, 0.65], pale);
  s.beam([0, 1.022, -0.644], [0.75, 0.089, 0.043], ash);
  if (stove) {
    s.beam([0, 0.49, 0.612], [0.62, 0.408, 0.044], green);
    s.beam([0, 0.562, 0.663], [0.514, 0.262, 0.015], ebony);
    s.beam([0, 0.757, 0.694], [0.395, 0.028, 0.029], pale);
  } else {
    for (const side of signs) {
      s.beam([side * 0.355, 0.493, 0.627], [0.335, 0.401, 0.041], oak);
      s.beam([side * 0.355, 0.493, 0.672], [0.265, 0.329, 0.008], walnut);
      s.beam([side * 0.355, 0.493, 0.684], [0.235, 0.299, 0.013], oak);
      s.beam([side * 0.137, 0.62, 0.706], [0.026, 0.077, 0.024], gold);
    }
  }
  if (top === 5) {
    s.beam([0, 1.061, 0.076], [0.516, 0.014, 0.409], iron);
    for (const side of signs) {
      s.beam([side * 0.523, 1.08, 0.076], [0.043, 0.022, 0.424], ash);
      s.beam([0, 1.08, 0.076 + side * 0.391], [0.516, 0.022, 0.035], ash);
    }
    round(s, 0, 1.075, 0.076, [[0.081, 0, ebony], [0.081, 0.009, ebony], [0, 0.009, ebony]], 8);
  } else if (top === 7 || top === 23) {
    for (const a of signs) for (const b of signs)
      round(s, a * 0.32, 1.052, b * 0.265, [[0.208, 0, iron], [0.191, 0.033, ebony], [0, 0.035, ebony]], 10);
    if (top === 23) round(s, -0.32, 1.087, 0.265, [[0.178, 0, honey], [0.219, 0.163, gold],
      [0.157, 0.224, honey], [0.08, 0.257, ebony], [0.055, 0.325, walnut], [0, 0.336, walnut]], 10);
  } else {
    s.beam([0, 1.07, 0], [0.52, 0.018, 0.332], honey);
    if (top === 21) for (let j = -1; j <= 1; j++) {
      round(s, j * 0.249, 1.087, 0, [[0.065, 0, crimson], [0.12, 0.09, crimson], [0.073, 0.181, green], [0, 0.198, sage]], 7);
    } else for (let j = -1; j <= 1; j++)
      s.beam([j * 0.25, 1.14, 0], [0.103, 0.055, 0.193], straw);
  }
}

function housePlant(s, round) {
  round(s, 0, 0, 0, [[0.288, 0, ash], [0.386, 0.492, pale], [0.414, 0.501, white],
    [0.414, 0.598, glaze], [0.334, 0.61, white], [0.326, 0.554, walnut], [0, 0.553, walnut]]);
  s.beam([0, 1.337, 0], [0.044, 0.802, 0.044], oak);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, z = Math.sin(a), x = Math.cos(a), r = 0.54 - Math.abs(i - 8) * 0.024;
    const y = 0.68 + i * 0.081;
    round(s, 0, y, 0, [[0.019, 0, green], [0.158, r * 0.54, i % 2 ? sage : green], [0, r, green]],
      5, turn(-a).multiply(tilt(-1.164)).multiply(new THREE.Matrix4().makeScale(1, 1, 0.4)));
    s.beam([x * r * 0.193, y + 0.045, z * r * 0.193], [r * 0.23, 0.016, 0.014],
      sage, turn(-a).multiply(tilt(0.42)));
  }
}

function storeBin(s, round, k) {
  const full = k === 208 || k === 209 || k === 216;
  s.beam([0, 0.079, 0], [0.667, 0.079, 0.624], walnut);
  for (const sign of signs) {
    for (let i = 0; i < 5; i++) {
      const y = 0.12 + i * 0.217;
      s.beam([0, y, sign * 0.623], [0.657, 0.105, 0.041], i % 2 ? oak : honey);
      s.beam([sign * 0.654, y, 0], [0.042, 0.105, 0.621], oak);
    }
    for (const x of signs) s.beam([x * 0.602, 0.547, sign * 0.667], [0.061, 0.547, 0.037], iron);
  }
  if (full) {
    for (let i = -2; i <= 2; i++) s.beam([0.256 * i, 1.117, 0], [0.125, 0.042, 0.656], oak);
    for (const x of signs) s.beam([x * 0.583, 1.163, 0], [0.052, 0.024, 0.644], iron);
  } else if (k === 210 || k === 218) {
    for (let i = -2; i <= 2; i++)
      s.beam([0.166 * i, 0.642, 0.124 * i], [0.064, 0.551, 0.052], pale, tilt(0.156 * i));
  }
}

function stoneOven(s, round) {
  round(s, 0, 0, 0.082, [[1.299, 0, iron], [1.382, 0.23, ash], [1.259, 0.777, pale],
    [1.061, 1.164, ash], [0.531, 1.552, pale], [0, 1.623, ash]], 14, new THREE.Matrix4().makeScale(1, 1, 0.414));
  for (const side of signs) {
    s.beam([0, 0.329, side * 0.552 + 0.082], [0.507, 0.329, 0.066], ebony);
    for (let j = 0; j < 8; j++) {
      const a = Math.PI * (j + 0.5) / 8, z = side * 0.487 + 0.082;
      s.beam([0.266 * Math.cos(a), 0.593 + 0.26 * Math.sin(a), z], [0.265, 0.102, 0.108], ebony, tilt(a));
      s.beam([0.61 * Math.cos(a), 0.593 + 0.61 * Math.sin(a), z], [0.111, 0.122, 0.157], j % 2 ? ash : iron, tilt(a));
    }
    for (const x of signs) s.beam([x * 0.603, 0.298, side * 0.531 + 0.082], [0.109, 0.298, 0.131], iron);
  }
  round(s, 0, 1.42, 0, [[0.465, 0, iron], [0.457, 0.153, blue], [0.293, 0.26, iron],
    [0.286, 1.653, blue], [0.361, 1.686, glaze], [0.361, 1.847, blue], [0.27, 1.847, iron], [0.267, 1.564, ebony], [0, 1.56, ebony]]);
}

function chapelLight(s, round, k, w, d, altar = false) {
  if (altar) {
    legs(s, w - 0.223, 0.468, 0.881);
    s.beam([0, 0.878, 0], [w - 0.079, 0.109, 0.646], white);
    for (const z of signs) {
      s.beam([0, 0.583, z * 0.604], [w - 0.106, 0.325, 0.042], white);
      s.beam([0, 0.531, z * 0.65], [w * 0.61, 0.414, 0.019], crimson);
      s.beam([0, 0.159, z * 0.67], [w * 0.61, 0.031, 0.01], gold);
    }
    s.beam([0, 0.983, 0], [w * 0.61, 0.016, 0.65], crimson);
  } else {
    round(s, 0, 0, 0, [[0.49, 0, ash], [0.47, 0.137, iron], [0.294, 0.304, pale],
      [0.194, 0.439, walnut], [0.174, 1.998, oak], [0.252, 2.041, honey], [0.252, 2.216, oak], [0, 2.219, walnut]], 8);
  }
  const y = altar ? 0.983 : 2.213, metal = altar ? ash : gold;
  for (const x of altar ? [1.698, -1.698] : [0]) {
    round(s, x, y, 0, [[0.209, 0, iron], [0.183, 0.067, metal], [0.047, 0.109, metal], [0.039, 0.364, metal], [0, 0.386, iron]], 8);
    s.beam([x, y + 0.252, 0], [0.291, 0.031, 0.032], metal);
    for (let i = -1; i <= 1; i++) {
      const h = i ? 0.321 : 0.398, a = x + i * 0.273;
      round(s, a, y + 0.225, 0, [[0.045, 0, metal], [0.081, h - 0.232, metal], [0.05, h - 0.221, white],
        [0.05, h + (altar ? 0.056 : 0.322), white], [0, h + (altar ? 0.06 : 0.339), white]], 8);
    }
  }
}

function standingMirror(s) {
  legs(s, 0.525, 0.319, 0.731);
  s.beam([0, 0.743, 0], [0.719, 0.069, 0.482], oak);
  s.beam([0, 1.425, -0.307], [0.6, 0.659, 0.087], walnut);
  s.beam([0, 1.431, -0.213], [0.519, 0.577, 0.016], glaze);
  for (const x of signs) s.beam([x * 0.566, 1.424, -0.218], [0.042, 0.663, 0.049], gold);
  for (const a of [-0.207, -0.001])
    s.beam([a, 1.482, -0.19], [a ? 0.077 : 0.018, 0.491, 0.006], white, tilt(-0.57));
}

function bookPress(s, round, k) {
  const pantry = k === 171, h = pantry ? 2.18 : 1.343;
  s.beam([0, h / 2, -0.483], [0.662, h / 2, 0.048], walnut);
  for (const side of signs) s.beam([side * 0.646, h / 2, 0], [0.058, h / 2, 0.513], oak);
  for (let j = 0; j <= 3; j++) {
    const y = 0.064 + j * h * 0.322;
    s.beam([0, y, 0], [0.707, 0.057, 0.547], j === 3 ? honey : walnut);
    if (pantry && j < 3) {
      for (let i = -1; i <= 1; i++)
        round(s, 0.37 * i, y + 0.056, 0.19, [[0.118, 0, blue], [0.175, 0.098, white], [0.128, 0.296, glaze],
          [0.126, 0.341, honey], [0, 0.345, oak]], 8);
    } else if (!pantry && j < 3) {
      s.beam([0, y + 0.211, 0.414], [0.586, 0.149, 0.069], oak);
      s.beam([0, y + 0.211, 0.513], [0.123, 0.033, 0.035], gold);
    }
  }
  if (!pantry) for (let i = -3; i <= 3; i++) {
    const h = 0.194 + 0.028 * Math.cos(i * 3);
    s.beam([i * 0.139, 1.418 + h, -0.128], [0.067, h, 0.168], [plum, blue, white][(i + 3) % 3]);
  }
}

function stoneBust(s, round) {
  for (const y of [0.094, 0.704]) s.beam([0, y, 0], [0.463, 0.094, 0.412], y > 0.5 ? ash : iron);
  s.beam([0, 0.397, 0], [0.367, 0.333, 0.319], iron);
  round(s, 0, 0.799, 0, [[0.308, 0, ash], [0.438, 0.102, pale], [0.344, 0.26, ash],
    [0.128, 0.366, pale], [0.196, 0.401, pale], [0.244, 0.609, ash], [0.213, 0.731, pale], [0, 0.827, ash]], 10);
  s.beam([0, 1.335, 0.214], [0.041, 0.07, 0.054], pale);
  for (const x of signs) s.beam([x * 0.092, 1.414, 0.216], [0.054, 0.016, 0.029], iron, tilt(-x * 0.13));
}

export const interiorModels = {
  oakSign(s) {
    for (const x of signs) {
      s.beam([x * 0.492, 0.687, 0], [0.068, 0.687, 0.072], walnut);
      s.beam([x * 0.492, 0.098, 0], [0.102, 0.098, 0.149], iron);
    }
    for (let i = 0; i < 3; i++) s.beam([0, 0.642 + i * 0.28, 0.086], [0.669, 0.137, 0.053], i === 1 ? honey : oak);
    for (const x of signs) for (const y of [0.617, 1.21]) s.beam([x * 0.492, y, 0.146], [0.018, 0.018, 0.01], iron);
    s.beam([0, 1.374, 0], [0.721, 0.046, 0.19], walnut);
  },
  porcelain, wineService, housePlant, oakTable, oakBench, velvetSeat, kitchenUnit, stoneOven, storeBin,
  bookPress, larder: bookPress, standingMirror, stoneBust, chapelLight,
  chapelAltar: (...args) => chapelLight(...args, true),
  altarCross(s) {
    for (const y of [0.106, 0.28]) s.beam([0, y, 0], [0.691 - y, 0.097, 0.621 - y], iron);
    s.beam([0, 1.315, 0], [0.104, 1.06, 0.094], gold);
    s.beam([0, 1.734, 0], [0.621, 0.089, 0.081], gold);
  },
  archedDoor(s) {
    for (let j = -4; j <= 4; j++) {
      const h = 1.86 + 0.57 * Math.sqrt(1 - (j / 4.5) ** 2);
      s.beam([j * 0.15, h / 2, 0], [0.073, h / 2, 0.116], j % 2 ? oak : honey);
    }
    for (const a of signs) {
      for (const y of [0.28, 1.708]) s.beam([0, y, a * 0.127], [0.667, 0.066, 0.035], walnut);
      s.beam([0.436, 1.073, a * 0.154], [0.054, 0.059, 0.066], gold);
    }
  },
  goldStand(s) {
    for (const side of signs) s.beam([0, 0.56 + side * 0.479, 0], [0.545, 0.081, 0.493], gold);
    s.beam([0, 0.573, 0], [0.412, 0.466, 0.372], oak);
    for (const z of signs) s.beam([0, 0.573, z * 0.377], [0.493, 0.026, 0.02], gold, tilt(0.779));
  },
  washStand(s, round) {
    legs(s, 0.434, 0.334, 0.643);
    s.beam([0, 0.67, 0], [0.59, 0.068, 0.472], walnut);
    round(s, 0, 0.733, 0, [[0.238, 0, blue], [0.369, 0.192, white], [0.356, 0.211, glaze],
      [0.307, 0.19, blue], [0, 0.103, glaze]]);
  },
  wovenMat(s, round) {
    for (let i = 1; i < 7; i++) round(s, 0, 0, 0, [[i * 0.106, 0, oak], [i * 0.106, 0.024 + i * 0.003, i % 2 ? straw : honey],
      [(i - 1) * 0.106, 0.034, i % 2 ? honey : straw]], 16);
  },
  strawMat(s) {
    for (let i = -6; i <= 6; i++) s.beam([i * 0.102, 0.042, 0], [0.049, 0.041, 1.374], i % 2 ? straw : honey);
    for (const z of signs) s.beam([0, 0.118, 1.21 * z], [0.668, 0.069, 0.181], straw);
  },
  ironSteps(s) {
    for (const side of signs) s.beam([side * 0.431, 1.44, -0.462], [0.057, 1.44, 0.066], iron);
    for (let i = 0; i < 9; i++) s.beam([0, 0.171 + 0.313 * i, -0.453], [0.419, 0.037, 0.059], pale);
  },
  openHearth(s, round) {
    round(s, 0, 0, 0, [[0.427, 0, iron], [0.524, 0.283, ash], [0.337, 0.592, iron],
      [0.325, 0.731, ash], [0.282, 0.706, ebony], [0, 0.555, ebony]]);
    for (const x of signs) s.beam([x * 0.318, 0.614, 0], [0.036, 0.697, 0.042], oak, tilt(x * 0.461));
    s.beam([0, 1.194, 0], [0.531, 0.046, 0.044], iron);
  },
  linenPile(s, round, pose) {
    for (let i = 0; i < (pose === 193 ? 4 : 2); i++) {
      const y = 0.158 + i * 0.307, rot = turn(Math.sin(i * 3.83) * 0.125);
      s.beam([0, y, 0], [0.561, 0.15, 0.438], rose, rot);
      s.beam([0, y, 0], [0.608, 0.103, 0.487], rose, rot);
      s.beam([0, y, 0], [0.619, 0.017, 0.497], white, rot);
    }
  },
};

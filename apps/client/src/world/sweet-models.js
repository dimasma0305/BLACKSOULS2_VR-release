import * as THREE from 'three';

const [cocoa, syrup, maple, brass, rose, peach, milk, chalk, butter, red, plum, steel, glass, sea,
  navy, jade, ivy, pages] = [0x3b1916, 0x713e29, 0xa46442, 0xe8af60, 0xbc5369, 0xef9890, 0xffe8de, 0xfff9f3,
  0xffdb9b, 0xa2273b, 0x683754, 0x77778a, 0x9bb7c5, 0x3fadb8, 0x22416a, 0x538433, 0x315618, 0xe0c39f]
  .map(c => new THREE.Color(c));

const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
function orb(s, round, x, y, z, r, c) {
  round(s, x, y, z, [[0, -r, c], [0.78 * r, -r * 0.65, c], [r, 0, c], [0.78 * r, r * 0.65, c], [0, r, c]], 9);
}
function bow(s, x, y, z) {
  for (const side of [-1, 1]) {
    s.beam([x + side * 0.12, y, z], [0.11, 0.081, 0.055], rose, tilt(-side * 0.39));
    s.beam([x + side * 0.058, y - 0.12, z], [0.038, 0.112, 0.024], red, tilt(side * 0.3));
  }
  s.beam([x, y, z + 0.052], [0.054, 0.054, 0.042], peach);
}
function books(s, x, y, span, seed) {
  for (let j = 0; j < 10; j++) {
    const at = x + (j * 2 - 9) * span / 10, h = 0.128 + (j * 7 + seed) % 5 * 0.021;
    const c = [syrup, red, navy, ivy, plum, peach][(j + seed) % 6];
    s.beam([at, y + h, 0.11], [span * 0.096, h, 0.32], c);
    s.beam([at, y + h * 1.56, 0.431], [span * 0.094, 0.013, 0.011], brass);
  }
}

function canopy(s, round) {
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const x = side * 1.84, z = end * 1.85;
    round(s, x, 0, z, [[0, 0, rose], [0.14, 0, rose], [0.119, 0.51, brass], [0.09, 0.96, milk],
      [0.089, 2.93, milk], [0.14, 3.13, brass], [0.13, 3.36, brass], [0, 3.58, peach]], 9);
    round(s, x, 0, z - end * 0.089, [[0, 0.81, milk], [0.311, 0.81, peach], [0.28, 1.02, milk],
      [0.12, 1.87, chalk], [0.16, 1.96, rose], [0.34, 2.96, chalk], [0.36, 3.13, milk], [0, 3.13, milk]], 10);
    bow(s, x, 1.95, z - end * 0.089 + 0.14);
  }
  s.beam([0, 0.41, 0], [1.898, 0.171, 1.902], rose);
  s.beam([0, 0.683, 0], [1.868, 0.17, 1.891], milk);
  s.beam([0, 0.897, 0.47], [1.902, 0.133, 1.465], chalk);
  s.beam([0, 0.943, -0.917], [1.88, 0.096, 0.119], peach);
  s.beam([0, 1.013, -1.81], [1.84, 0.567, 0.111], peach);
  for (const side of [-1, 1]) {
    s.beam([side * 0.806, 1.059, -1.357], [0.69, 0.196, 0.324], milk, tilt(side * 0.071));
    bow(s, side * 0.806, 1.071, -1.01);
  }
  s.beam([0, 3.279, 0], [2.09, 0.121, 2.106], milk);
  for (let i = -4; i <= 4; i++) for (const j of [-1, 1]) {
    const x = i * 0.449;
    s.beam([x, 3.157, j * 2.014], [0.225, 0.135, 0.081], peach);
    s.beam([j * 2.014, 3.157, x], [0.081, 0.135, 0.225], peach);
    s.beam([x, 0.704, j * 1.927], [0.213, 0.124, 0.034], i % 2 ? rose : peach);
  }
}

function cabinet(s, round, k, w) {
  const narrow = k >= 4, c = k === 6 ? syrup : k === 4 ? peach : milk;
  const rim = k === 6 ? cocoa : k === 4 ? rose : peach;
  s.beam([0, 1.12, -0.095], [w - 0.089, 1.12, 0.487], c);
  for (const y of [0.082, 2.268]) s.beam([0, y, 0], [w - 0.046, 0.082, 0.59], rim);
  for (const side of [-1, 1]) {
    const x = side * (w - 0.135) * 0.5;
    s.beam([x, narrow ? 1.171 : 0.62, 0.418], [w * 0.5 - 0.093, narrow ? 0.966 : 0.392, 0.052], rim);
    s.beam([x, narrow ? 1.171 : 0.62, 0.474], [w * 0.5 - 0.134, narrow ? 0.928 : 0.35, 0.03], c);
    orb(s, round, side * 0.119, narrow ? 1.17 : 0.763, 0.548, 0.065, brass);
    if (!narrow) s.beam([side * (w - 0.131), 1.607, 0.46], [0.059, 0.566, 0.107], c);
  }
  if (narrow) return;
  s.beam([0, 1.604, 0.39], [1.3, 0.563, 0.014], plum);
  for (const y of [1.088, 1.608]) {
    s.beam([0, y, 0.473], [1.29, 0.04, 0.136], milk);
    for (let i = -1; i <= 1; i++) for (let a = 0; a < 3; a++) {
      const cloth = [milk, peach, chalk, butter, glass][(i + a + k + 1) % 5];
      s.beam([i * 0.811, y + 0.107 + a * 0.133, 0.51], [0.359, 0.061, 0.108], cloth);
    }
  }
}

function dresser(s, round, k) {
  s.beam([0, 0.494, -0.06], [0.63, 0.494, 0.487], milk);
  s.beam([0, 0.942, 0], [0.722, 0.058, 0.588], peach);
  for (let i = 0; i < 3; i++) {
    s.beam([0, 0.197 + i * 0.278, 0.441], [0.565, 0.122, 0.038], peach);
    s.beam([0, 0.197 + i * 0.278, 0.486], [0.118, 0.022, 0.031], brass);
  }
  if (k === 26) {
    round(s, 0, 1.54, -0.347, [[0, -0.09, brass], [0.5, -0.09, brass], [0.5, 0.029, brass],
      [0.428, 0.05, brass], [0.41, 0.04, glass], [0, 0.04, glass]], 16, face);
    s.beam([0, 1.073, -0.35], [0.221, 0.073, 0.108], milk);
  } else if (k === 25) {
    for (const x of [-0.278, 0.049, 0.3])
      round(s, x, 1, 0, [[0, 0, glass], [0.11, 0, glass], [0.106, 0.24, glass], [0.053, 0.29, brass],
        [0.053, 0.45, butter], [0, 0.45, brass]], 7);
  } else if (k === 27) {
    round(s, 0, 1, 0, [[0, 0, jade], [0.17, 0, ivy], [0.27, 0.264, jade], [0, 0.292, ivy]], 9);
    for (const x of [-0.229, 0, 0.229]) orb(s, round, x, 1.381, x * 0.5, 0.159, x ? rose : butter);
  } else {
    for (const x of [-0.254, 0.254]) {
      orb(s, round, x, 1.173, 0, 0.171, butter);
      orb(s, round, x, 1.404, 0, 0.139, milk);
      for (const sign of [-1, 1]) s.beam([x + sign * 0.067, 1.54, 0], [0.037, 0.093, 0.057], peach, tilt(-sign * 0.18));
    }
  }
}

function bookcase(s, round, k, w) {
  const grand = k === 224, c = grand ? navy : milk, h = grand ? 2.64 : 1.82;
  s.beam([0, h / 2, -0.383], [w - 0.136, h / 2, 0.079], grand ? cocoa : plum);
  for (const side of [-1, 1]) {
    const x = side * (w - 0.114);
    s.beam([x, h / 2, 0], [0.084, h / 2, 0.49], c);
    if (grand) orb(s, round, x, h + 0.063, 0, 0.124, brass);
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.094 + j * (h - 0.165) / 3;
    s.beam([0, y, 0], [w - 0.068, 0.071, 0.51], c);
    if (j < 3) books(s, 0, y + 0.071, w - 0.224, j * 2);
  }
  if (grand) for (const side of [-1, 1]) {
    s.beam([side * 0.68, 2.88, 0], [0.791, 0.092, 0.576], navy, tilt(-side * 0.369));
    s.beam([side * 0.68, 2.832, 0.538], [0.791, 0.046, 0.065], brass, tilt(-side * 0.369));
    s.beam([side * 0.678, 2.763, 0], [0.47, 0.14, 0.078], navy);
  }
}
function display(s, round) {
  s.beam([0, 1.178, -0.578], [2.132, 1.178, 0.076], cocoa);
  for (const x of [-2.097, -0.694, 0.694, 2.097]) {
    s.beam([x, 1.132, 0], [0.055, 1.13, 0.677], steel);
    s.beam([x, 1.132, 0.675], [0.039, 1.13, 0.026], glass);
  }
  for (const y of [0.14, 1.18, 2.207]) {
    s.beam([0, y, 0], [2.181, 0.14, 0.689], syrup);
    s.beam([0, y + 0.126, 0], [2.196, 0.047, 0.711], brass);
    if (y > 2) continue;
    for (let j = -4; j <= 4; j++) {
      const icing = [milk, peach, cocoa, butter][(j + (y > 1 ? 6 : 4)) % 4];
      round(s, j * 0.459, y + 0.171, 0.19, [[0, 0, syrup], [0.205, 0, syrup], [0.213, 0.271, cocoa],
        [0.217, 0.295, icing], [0.188, 0.377, icing], [0, 0.385, icing]], 8);
      orb(s, round, j * 0.459, y + 0.594, 0.19, 0.072, red);
    }
  }
}

export const sweetModels = {
  sweetCanopy: canopy, sweetLinen: cabinet, sweetWardrobe: cabinet, sweetDresser: dresser,
  sweetShelf: bookcase, sweetLibrary: bookcase, sweetDisplay: display,
  sweetBooks(s) {
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Matrix4().makeRotationY(i * 0.32);
      s.beam([0, i * 0.15 + 0.075, 0], [0.316, 0.075, 0.239], [red, navy, syrup, ivy, plum][i], r);
      s.beam([0, i * 0.15 + 0.075, 0], [0.319, 0.047, 0.244], pages, r);
    }
  },
  sweetPorcelain(s, round) {
    round(s, 0, 0, 0.127, [[0, 0, steel], [0.32, 0, steel], [0.23, 0.28, milk], [0.427, 0.48, chalk],
      [0.464, 0.592, milk], [0.447, 0.653, plum], [0.325, 0.653, plum], [0.278, 0.489, milk], [0, 0.452, glass]], 14);
    s.beam([0, 0.711, -0.431], [0.372, 0.711, 0.154], milk);
    s.beam([0, 1.45, -0.433], [0.398, 0.05, 0.178], chalk);
    s.beam([0.25, 1.243, -0.234], [0.086, 0.038, 0.054], brass);
  },
  sweetTree(s, round) {
    round(s, 0, 0, 0, [[0, 0, cocoa], [0.34, 0, cocoa], [0.475, 0.48, maple], [0.481, 0.584, syrup],
      [0.085, 0.584, cocoa], [0.106, 1.514, maple], [0, 1.514, maple]], 11);
    orb(s, round, 0, 1.53, 0, 0.59, ivy);
    for (const sign of [-1, 1]) orb(s, round, sign * 0.27, 1.743, 0.154, 0.364, jade);
  },
  sweetBath(s) {
    s.beam([0, 0.328, 0], [0.573, 0.328, 1.28], milk);
    s.beam([0, 0.676, 0], [0.574, 0.045, 1.269], sea);
    for (const sign of [-1, 1]) {
      s.beam([0, 0.473, sign * 1.321], [0.666, 0.357, 0.071], chalk);
      s.beam([sign * 0.612, 0.473, 0], [0.072, 0.357, 1.26], milk);
      s.beam([sign * 0.267, 0.924, -1.282], [0.072, 0.108, 0.082], brass);
    }
    s.beam([0, 1.024, -1.296], [0.051, 0.32, 0.054], brass);
    s.beam([0, 1.286, -1.135], [0.065, 0.064, 0.214], brass);
  },
  sweetBear(s, round) {
    orb(s, round, 0, 0.536, 0, 0.527, syrup);
    orb(s, round, 0, 1.264, 0, 0.478, maple);
    orb(s, round, 0, 1.197, 0.411, 0.207, butter);
    orb(s, round, 0, 1.261, 0.587, 0.072, cocoa);
    for (const side of [-1, 1]) {
      orb(s, round, side * 0.315, 0.249, 0.272, 0.249, maple);
      orb(s, round, side * 0.52, 0.779, 0.123, 0.189, maple);
      orb(s, round, side * 0.384, 1.657, 0, 0.183, syrup);
      orb(s, round, side * 0.189, 1.367, 0.411, 0.053, cocoa);
    }
    bow(s, 0, 0.945, 0.357);
  },
  sweetBonbon(s, round, k) {
    const white = k >= 214, c = white ? milk : syrup;
    round(s, 0, 0, 0, [[0, 0, c], [0.361, 0, c], [0.5, 0.336, c], [0.406, 0.631, white ? chalk : maple],
      [0.21, 0.686, c], [0, 0.69, c]], 10);
    if (!white) for (const sign of [-1, 1]) orb(s, round, sign * 0.146, 0.697, 0, 0.093, k === 173 ? red : butter);
  },
};

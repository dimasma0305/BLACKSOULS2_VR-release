import * as THREE from 'three';

const [walnut, oak, pine, grain, bronze, gold, black, iron, slate, stone, ivory, linen,
  bread, rind, leaf, vine, beef, claret, velvet, wine, green, cork, cream, print] =
  [0x49301f, 0x734326, 0x946338, 0xc38d58, 0xa8743f, 0xdbac5f, 0x211c19, 0x4d4942,
    0x766e5f, 0x988c77, 0xe1d2a7, 0xddbd8a, 0xbd7034, 0xdeb54c, 0x708437, 0x384d2a,
    0x943c2b, 0x571f1c, 0x912e27, 0x5b2427, 0x3c5936, 0x966237, 0xffe1a6, 0x63462e]
    .map(c => new THREE.Color(c));
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const sides = [-1, 1];

function legs(s, w, d, y) {
  for (const a of sides) {
    for (const b of sides) {
      s.beam([a * (w - 0.106), y / 2, b * (d - 0.106)], [0.069, y / 2, 0.069], walnut);
      s.beam([a * (w - 0.106), 0.11, b * (d - 0.106)], [0.081, 0.061, 0.081], pine);
    }
    s.beam([0, y - 0.119, a * (d - 0.12)], [w - 0.09, 0.085, 0.047], oak);
  }
  s.beam([0, y - 0.059, 0], [w, 0.059, d], pine);
}

function bottle(s, round, x, y, z, paint) {
  round(s, x, y, z, [[0, 0, black], [0.093, 0, paint], [0.096, 0.241, paint],
    [0.047, 0.291, paint], [0.044, 0.395, paint], [0.058, 0.401, bronze],
    [0.044, 0.459, cork], [0, 0.459, cork]], 8);
}

function plate(s, round, x, y, z, filled) {
  round(s, x, y, z, [[0, 0, slate], [0.154, 0, ivory], [0.237, 0.041, ivory],
    [0.218, 0.052, cream], [0.161, 0.032, ivory], [0, 0.032, ivory]], 10);
  if (filled) {
    s.beam([x, y + 0.083, z], [0.119, 0.048, 0.09], beef, yaw(x));
    s.beam([x + 0.078, y + 0.111, z - 0.082], [0.081, 0.041, 0.047], leaf, yaw(0.58));
  }
}

function flower(s, round, x, y, z, h) {
  round(s, x, y, z, [[0, 0, walnut], [0.097, 0, pine], [0.134, 0.214, bronze],
    [0.091, 0.256, gold], [0, 0.256, vine]], 9);
  for (let i = 0; i < 6; i++) {
    const a = Math.sin(i * 2.4) * 0.129, b = Math.cos(i * 2.4) * 0.129, height = h - 0.081 - (i % 2) * 0.09;
    s.beam([x + a * 0.5, y + 0.11 + height * 0.5, z + b * 0.57],
      [0.023, height * 0.5 - 0.091, 0.046], leaf, tilt(-a * 2.1));
    s.beam([x + a, y + height, z + b], [0.076, 0.081, 0.078], i % 3 ? velvet : ivory, yaw(i));
  }
}

function feast(s, round, k) {
  const small = k === 48, radius = small ? 0.948 : 1.175;
  round(s, 0, 0, 0, [[0, 0, walnut], [0.563, 0, walnut], [0.566, 0.091, oak], [0.218, 0.189, oak],
    [0.147, 0.524, walnut], [0.311, 0.753, pine], [radius - 0.119, 0.772, oak],
    [radius, 0.849, grain], [radius, 0.92, pine], [0, 0.92, pine]], 20);
  round(s, 0, 0.92, 0, [[0, 0, walnut], [0.338, 0, bronze], [0.361, 0.068, bronze],
    [0.268, 0.169, bread], [0.177, 0.27, k === 16 ? beef : rind], [0, 0.27, bread]], 10);
  const n = small ? 3 : k === 16 ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n, r = radius - 0.299;
    plate(s, round, r * Math.cos(a), 0.92, r * Math.sin(a), k !== 32 || i % 2);
  }
  if (!small) for (const d of sides) bottle(s, round, d * 0.418, 0.92, 0.332, d < 0 ? green : wine);
}

function dining(s, round, k) {
  if (k === 18) return legs(s, 0.663, 1.342, 0.86);
  legs(s, 1.156, 0.78, 0.92);
  for (const d of sides) {
    s.beam([d * 0.699, 0.924, 0], [0.289, 0.006, 0.61], linen);
    plate(s, round, d * 0.699, 0.93, 0.194, true);
    plate(s, round, d * 0.699, 0.93, -0.322, false);
    if (k === 21) {
      for (const a of sides) {
        for (const b of sides)
          s.beam([a * 0.28, 0.242, d * 1.039 + b * 0.218], [0.041, 0.242, 0.042], walnut);
        s.beam([a * 0.316, 0.81, d * 1.327], [0.044, 0.446, 0.043], oak);
      }
      s.beam([0, 0.502, d * 1.053], [0.365, 0.055, 0.291], pine);
      s.beam([0, 1.1, d * 1.327], [0.302, 0.116, 0.037], pine);
    }
  }
  if (k === 21) bottle(s, round, 0, 0.92, -0.192, green);
  else flower(s, round, 0, 0.92, 0, 0.7);
}

function pantry(s, round, k, wide, deep) {
  // Narrow left and right shelves use a side-facing frame. Keep a
  // continuous base under the plate stack, food and bottles.
  const side = k === 46 || k === 47;
  const w = (side ? deep : wide) - 0.067, d = 0.479;
  const first = s.pos.length;
  s.beam([0, 0.12, 0], [w - 0.022, 0.12, d], walnut);
  s.beam([0, 1.069, -d + 0.051], [w - 0.061, 0.904, 0.042], walnut);
  for (const a of sides)
    s.beam([a * (w - 0.071), 1.042, 0], [0.058, 0.943, d], oak);
  const top = k === 50 || k === 52 ? 2.34 : 2.06;
  s.beam([0, top - 0.074, 0], [w, 0.074, d + 0.028], pine);
  if (k === 50) {
    for (const a of sides) {
      const x = a * 0.5 * w;
      s.beam([x, 1.178, 0.402], [0.5 * w - 0.039, 0.967, 0.066], oak);
      for (const b of sides) {
        s.beam([x, 1.18 + b * 0.465, 0.471], [w * 0.406, 0.37, 0.031], pine);
        s.beam([a * (w - 0.161), 1.18 + b * 0.543, 0.499], [0.131, 0.04, 0.035], iron);
      }
      s.beam([a * 0.139, 1.181, 0.519], [0.058, 0.063, 0.063], gold);
    }
    return;
  }
  const count = w > 1 ? 5 : 2;
  for (let j = 0; j < 3; j++) {
    const y = 0.268 + j * (top - 0.416) / 3;
    s.beam([0, y - 0.039, 0], [w - 0.071, 0.039, d], pine);
    for (let i = 0; i < count; i++) {
      const x = ((i * 2 + 1) / count - 1) * (w - 0.124);
      if (k === 23 || k === 52 && !j) {
        bottle(s, round, x - 0.11, y, 0.213, wine);
        bottle(s, round, x + 0.11, y, 0.214, green);
      } else if (k === 6 || k === 7 || j === 1) {
        const food = (i + j + k) % 2 ? bread : rind;
        round(s, x, y, 0.139, [[0, 0, oak], [0.164, 0, food], [0.207, 0.136, food],
          [0.161, 0.254, food], [0.078, 0.281, grain], [0, 0.281, grain]], 8);
      } else {
        for (let n = 0; n < 3; n++) plate(s, round, x, y + 0.039 * n, 0.146);
      }
    }
  }
  if (side) {
    const v = new THREE.Vector3(), r = yaw(k === 46 ? Math.PI / 2 : -Math.PI / 2);
    for (const a of [s.pos, s.nor]) for (let i = first; i < a.length; i += 3)
      v.fromArray(a, i).applyMatrix4(r).toArray(a, i);
  }
}

function kitchen(s, round, k, wide, deep) {
  const w = wide - 0.032, d = deep - 0.061;
  const hood = k === 88, cook = k === 64;
  const front = hood ? slate : cook ? iron : oak;
  s.beam([0, 0.452, 0], [w - 0.049, 0.452, d - 0.064], front);
  s.beam([0, 0.89, 0], [w, 0.071, d], cook ? black : stone);
  s.beam([0, 0.095, 0], [w - 0.046, 0.095, d - 0.011], hood ? stone : walnut);
  for (const a of sides) {
    const x = a * w * 0.48;
    s.beam([x, 0.512, d - 0.057], [w * 0.429, 0.276, 0.036], hood || cook ? black : pine);
    s.beam([x, 0.684, d - 0.016], [w * 0.178, 0.028, 0.029], bronze);
  }
  if (hood) {
    s.beam([0, 1.448, -0.452], [w, 0.511, 0.187], black);
    for (const a of sides) {
      s.beam([a * (w - 0.172), 1.452, 0], [0.162, 0.574, 0.586], stone);
      for (const z of [-0.1, 0.241])
        s.beam([a * 0.551, 1.048, z], [0.416, 0.095, 0.083], walnut, yaw(a * 0.26));
    }
    s.beam([0, 2.089, 0], [w, 0.176, 0.641], slate);
    s.beam([0, 2.401, 0], [w - 0.274, 0.139, 0.542], stone);
    s.beam([0, 1.953, 0.612], [w, 0.066, 0.065], iron);
  } else if (cook) {
    for (const a of sides) {
      for (const b of sides)
        round(s, 0.681 * a, 0.958, b * 0.321, [[0, 0, black], [0.295, 0, iron],
          [0.299, 0.068, slate], [0.204, 0.074, iron], [0, 0.074, black]], 10);
      round(s, a * 0.674, 1.032, -0.321, [[0, 0, iron], [0.199, 0, iron],
        [0.236, 0.169, slate], [0.21, 0.188, stone], [0, 0.16, black]], 10);
    }
  } else if (k === 72) {
    for (const a of sides) {
      s.beam([0.659 * a, 0.963, 0], [0.61, 0.012, 0.471], iron);
      s.beam([0.659 * a, 0.974, 0], [0.552, 0.016, 0.396], slate);
      s.beam([0.651 * a, 1.171, -0.528], [0.039, 0.217, 0.046], bronze);
      s.beam([0.651 * a, 1.343, -0.329], [0.042, 0.047, 0.23], bronze);
    }
  } else {
    s.beam([0, 0.988, 0.121], [0.503, 0.034, 0.351], grain);
    if (k >= 90) {
      s.beam([0, 1.033, 0.121], [0.282, 0.013, 0.311], ivory);
      for (let i = 0; i < 5; i++)
        s.beam([-0.043, 1.05, i * 0.076 - 0.068], [0.14 + i % 2 * 0.057, 0.005, 0.011], print);
      s.beam([0.416, 1.114, -0.056], [0.059, 0.096, 0.057], black);
    } else {
      for (let i = -1; i <= 1; i++)
        s.beam([i * 0.264, 1.096, 0.135], [0.101, 0.083, 0.146], [leaf, beef, rind, bread][k - 80], yaw(i * 0.16));
      s.beam([0, 1.181, -0.151], [0.217, 0.029, 0.044], iron);
      s.beam([0.314, 1.18, -0.151], [0.113, 0.03, 0.037], walnut);
    }
  }
}

function settee(s, round, k) {
  const side = k === 142;
  function box(x, y, z, w, h, d, paint) {
    if (side) s.beam([-z, y, x], [d, h, w], paint);
    else s.beam([x, y, z], [w, h, d], paint);
  }
  box(0, 0.368, 0, 1.346, 0.17, 0.534, walnut);
  box(0, 0.933, -0.468, 1.294, 0.534, 0.116, claret);
  box(0, 1.453, -0.462, 1.303, 0.037, 0.126, bronze);
  for (const a of sides) {
    for (const b of sides) box(a * 1.21, 0.155, b * 0.414, 0.076, 0.155, 0.081, walnut);
    box(a * 1.241, 0.684, 0.067, 0.122, 0.29, 0.526, claret);
    box(a * 1.241, 0.991, 0.067, 0.13, 0.044, 0.538, velvet);
    box(a * 0.552, 0.547, 0.129, 0.539, 0.083, 0.47, velvet);
    box(a * 0.552, 1.031, -0.315, 0.544, 0.395, 0.081, velvet);
    for (const b of sides) box(a * 0.552 + b * 0.221, 1.061, -0.226, 0.034, 0.033, 0.019, gold);
  }
}

function bed(s, round, k, wide, deep) {
  legs(s, wide - 0.092, deep - 0.063, 0.461);
  s.beam([0, 0.564, 0], [1.392, 0.131, 0.627], ivory);
  s.beam([-1.389, 0.732, 0], [0.086, 0.558, 0.696], oak);
  s.beam([-1.031, 0.781, 0], [0.26, 0.114, 0.57], cream);
  s.beam([0.405, 0.695, 0], [0.999, 0.101, 0.681], linen);
  for (let i = -1; i <= 1; i++)
    s.beam([0.382, 0.799, i * 0.414], [0.953, 0.01, 0.117], ivory);
  for (const a of sides)
    s.beam([0.387 + a * 0.795, 0.811, 0], [0.047, 0.012, 0.671], bronze);
}

function stand(s, round, k) {
  const w = k === 174 ? 0.591 : 0.389;
  legs(s, w, 0.523, 0.89);
  if (k === 163) {
    round(s, 0, 0.89, 0, [[0, 0, walnut], [0.194, 0, bronze], [0.184, 0.048, gold],
      [0.048, 0.114, bronze], [0.041, 0.297, bronze], [0.131, 0.35, gold],
      [0.062, 0.388, ivory], [0.055, 0.649, cream], [0.039, 0.674, gold], [0, 0.78, cream]], 9);
  } else if (k === 164) flower(s, round, 0, 0.89, 0, 0.7);
}

function writing(s, round, k, wide, deep) {
  const w = wide - 0.103, d = deep - 0.093;
  legs(s, w, d, 0.987);
  s.beam([0, 1, 0], [w - 0.108, 0.019, d - 0.107], claret);
  for (const a of sides) {
    s.beam([a * 0.208, 1.042, 0], [0.208, 0.026, 0.32], ivory);
    for (let i = -2; i <= 2; i++)
      s.beam([a * 0.215, 1.07, i * 0.084], [i === 2 ? 0.064 : 0.147, 0.003, 0.012], print);
  }
  s.beam([w - 0.158, 1.112, d - 0.176], [0.078, 0.108, 0.082], black);
  if (k === 169)
    for (const a of sides) s.beam([a * 0.935, 0.519, 0], [0.305, 0.336, 0.536], walnut);
}

function lectern(s) {
  s.beam([0, 0.079, 0], [0.537, 0.079, 0.381], walnut);
  s.beam([0, 0.579, 0], [0.246, 0.521, 0.18], oak);
  s.beam([0, 1.129, 0], [0.591, 0.103, 0.453], walnut);
  for (const d of sides) {
    s.beam([d * 0.247, 1.277, 0], [0.249, 0.046, 0.376], linen, tilt(0.027 * d));
    for (let i = -3; i <= 3; i++)
      s.beam([d * 0.245, 1.326, 0.084 * i], [0.177, 0.003, 0.008], print);
  }
}

export const tavernModels = {
  tavernFeast: feast, tavernDining: dining, tavernBare: dining, tavernPantry: pantry,
  tavernCabinet: pantry, tavernHood: kitchen, tavernCooktop: kitchen, tavernSink: kitchen,
  tavernPrep: kitchen, tavernSettee: settee, tavernBed: bed, tavernStand: stand,
  tavernWriting: writing, tavernLectern: lectern,
};

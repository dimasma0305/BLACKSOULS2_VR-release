import * as THREE from 'three';

const [iron, steel, pewter, rust, copper, brass, coal, oak, pine, cloth, bone, blood, hide] =
  [0x302929, 0x605850, 0x998b74, 0x653b28, 0x996542, 0xc18c4d, 0x1b1819, 0x523423,
    0x90643d, 0x98836b, 0xd2bd98, 0x722121, 0x4c2422].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const front = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const signs = [-1, 1];

function foundryCage(s, round) {
  for (const y of [0.08, 2.13]) {
    s.beam([0, y, 0], [0.735, 0.08, 0.733], iron);
    s.beam([0, y, 0], [0.744, 0.022, 0.741], steel);
  }
  for (const d of signs) {
    for (let j = -3; j <= 3; j++) {
      const r = Math.abs(j) === 3 ? 0.052 : 0.023;
      s.beam([j * 0.225, 1.1, d * 0.675], [r, 1, r], steel);
      if (Math.abs(j) < 3) s.beam([d * 0.675, 1.1, j * 0.225], [r, 1, r], steel);
    }
    s.beam([0, 0.81, 0.703 * d], [0.73, 0.048, 0.026], rust);
    s.beam([0.703 * d, 0.81, 0], [0.026, 0.048, 0.73], rust);
    s.beam([0, 0.81, 0.73 * d], [0.075, 0.114, 0.019], pewter);
    for (const z of signs) {
      const h = 1.12 + (d + z) * 0.13;
      round(s, d * 0.245, 2.05, z * 0.28, [[0, -h, hide], [0.186, -h + 0.061, hide],
        [0.306, -h + 0.44, blood], [0.202, -0.36, hide], [0.073, -0.29, blood],
        [0.083, -0.21, cloth], [0.023, -0.2, iron], [0.023, 0, iron]], 7, tilt(d * 0.066));
    }
  }
}

function foundrySack(s, round, k) {
  const c = k === 40 ? steel : cloth;
  round(s, 0, 0, 0, [[0, 0, iron], [0.38, 0, c], [0.49, 0.21, c], [0.43, 0.4, c],
    [0.12, 0.54, c], [0.13, 0.59, oak], [0.21, 0.68, c], [0, 0.65, steel]], 9);
  s.beam([0, 0.235, 0], [0.024, 0.011, 0.49], pine);
}

function foundryCoal(s, round) {
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4, r = 0.145 * Math.sqrt(j);
    round(s, r * Math.cos(a), 0, r * Math.sin(a), [[0, 0, coal], [0.19, 0, coal],
      [0.21, 0.17, iron], [0.11, 0.48 - r * 0.49, j % 3 ? coal : steel], [0, 0.48 - r * 0.49, iron]], 5);
  }
}

function chest(s, x, y, z, w, h, d, cross = false) {
  s.beam([x, y + h / 2, z], [w, h / 2, d], oak);
  for (const a of signs) {
    for (const b of signs) {
      s.beam([x + a * (w - 0.045), y + h / 2, z + b * d], [0.05, h / 2, 0.046], pine);
      s.beam([x, y + h / 2 + a * (h / 2 - 0.046), z + b * d], [w, 0.046, 0.047], pine);
    }
    if (cross) {
      for (const b of signs) s.beam([x, y + h / 2, z + a * d],
        [Math.hypot(w - 0.11, h / 2 - 0.11), 0.045, 0.024], pine, tilt(b * Math.atan2(h / 2 - 0.11, w - 0.11)));
    } else s.beam([x, y + h * 0.72, z + a * d], [0.074, 0.1, 0.026], brass);
    s.beam([x + a * w * 0.64, y + h * 0.505, z], [0.034, h * 0.502, d + 0.012], iron);
  }
}

function foundryBoxes(s, round, k, wide, deep) {
  const pair = deep > 1;
  chest(s, 0, 0, 0, 0.665, k === 218 ? 0.9 : 0.85, pair ? 1.34 : 0.58);
  if (pair) chest(s, -0.086, 0.85, -0.38, 0.51, 0.77, 0.68);
}

function foundryCrate(s, round, k) {
  if (k === 8) {
    chest(s, 0, 0, 0, 0.695, 1.22, 0.647, true);
    chest(s, 0.068, 1.22, -0.078, 0.588, 1.03, 0.51, true);
  } else {
    s.beam([0, 0.6, 0], [0.68, 0.6, 0.64], steel);
    for (const y of [0.075, 1.155]) s.beam([0, y, 0], [0.735, 0.075, 0.71], iron);
    for (const d of signs) for (let i = 0; i < 5; i++)
      s.beam([0, 0.29 + i * 0.16, d * 0.649], [0.53, 0.044, 0.023], coal);
  }
}

function foundryCases(s, round) {
  chest(s, 0, 0, 0, 0.71, 0.79, 0.61);
  chest(s, -0.25, 0.79, 0.08, 0.394, 0.8, 0.42);
  round(s, 0.424, 0.79, 0, [[0.16, 0, pine], [0.28, 0.25, cloth], [0.077, 0.53, cloth],
    [0.089, 0.576, oak], [0, 0.609, cloth]], 7);
}

function foundryDrawers(s, round, k) {
  s.beam([0, 0.962, 0], [0.688, 0.962, 0.59], k === 181 ? oak : iron);
  for (let i = 0; i < 5; i++) {
    const y = 0.23 + i * 0.365;
    s.beam([0, y, 0.597], [0.626, 0.159, 0.045], k === 181 ? pine : steel);
    for (const d of signs) s.beam([0.32 * d, y, 0.662], [0.093, 0.023, 0.036], brass);
  }
  s.beam([0, 1.914, 0], [0.722, 0.05, 0.674], pewter);
  for (let j = 0; j < 4; j++)
    s.beam([j * 0.033 - 0.21, 2 + j * 0.079, 0.132], [0.38, 0.039, 0.24], [rust, cloth, oak, hide][j]);
}

// Hollow stacks with a dark throat, bolted base courses and raised collars.
function stack(s, round, r, neck, h, shoulder) {
  const rows = [[0, 0, iron], [r, 0, iron], [r, 0.23, steel], [r - 0.13, 0.28, rust],
    [r - 0.13, shoulder - 0.83, copper], [r, shoulder - 0.8, iron], [r, shoulder - 0.62, steel],
    [neck, shoulder, rust], [neck, h - 0.42, copper], [neck + 0.088, h - 0.35, steel],
    [neck + 0.088, h, iron], [neck - 0.17, h, steel], [neck - 0.17, h - 1.7, coal], [0, h - 1.7, coal]];
  round(s, 0, 0, 0, rows, 24);
  for (let i = 0; i < 4; i++) {
    const y = shoulder + (h - shoulder) * i / 4;
    round(s, 0, y, 0, [[neck, 0, iron], [neck + 0.055, 0, steel], [neck + 0.055, 0.14, iron],
      [neck, 0.14, steel]], 24);
  }
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8, x = Math.sin(a), z = Math.cos(a);
    s.beam([x * (r - 0.124), (shoulder - 0.64) / 2, z * (r - 0.124)],
      [0.06, (shoulder - 0.65) / 2, 0.06], rust);
    s.beam([x * r, shoulder - 0.71, z * r], [0.059, 0.056, 0.059], pewter);
  }
}

function foundryFlue(s, round) {
  stack(s, round, 1.43, 1.1, 10.26, 2.64);
}

function foundryFurnace(s, round, k) {
  const slim = k === 156;
  stack(s, round, slim ? 2.1 : 3.42, slim ? 1.19 : 1.72, slim ? 15.81 : 14.06, 5.1);
  const z = slim ? 1.93 : 3.25;
  s.beam([0, 1.36, z - 0.2], [1.1, 1.36, 0.31], steel);
  s.beam([0, 1.37, z + 0.11], [0.9, 1.14, 0.025], coal);
  for (let i = -4; i <= 4; i++) s.beam([i * 0.197, 1.37, z + 0.152], [0.038, 1.15, 0.04], iron);
}

function foundryBoiler(s, round) {
  round(s, 0, 0, 0, [[0, 0, iron], [1.49, 0, iron], [1.49, 0.26, steel], [1.37, 0.31, rust],
    [1.37, 4.59, copper], [1.31, 5.04, rust], [1.09, 5.46, copper], [0.72, 5.74, copper],
    [0.34, 5.81, rust], [0.34, 5.93, steel], [0, 5.93, iron]], 20);
  for (const y of [0.68, 2.6, 4.48])
    round(s, 0, y, 0, [[1.36, 0, iron], [1.46, 0, steel], [1.46, 0.15, iron], [1.36, 0.16, pewter]], 20);
  for (const d of signs) {
    round(s, d * 1.78, 0, 0, [[0.232, 0, rust], [0.232, 3.99, copper], [0.196, 4.23, brass],
      [0, 4.35, copper]], 10);
    s.beam([d * 1.5, 4.02, 0], [0.3, 0.18, 0.17], rust);
  }
}

function foundryPump(s, round) {
  s.beam([0, 1.156, 0], [2.11, 1.156, 1.96], rust);
  for (const y of [0.14, 2.24]) s.beam([0, y, 0], [2.21, 0.14, 2.09], steel);
  for (const x of [-1.35, 0, 1.35]) {
    round(s, x, 2.35, -0.56, [[0.531, 0, iron], [0.531, 0.24, steel], [0.417, 0.24, copper],
      [0.417, 0.98, rust], [0.479, 1, iron], [0.479, 1.17, steel], [0, 1.17, iron]]);
    s.beam([x, 1.19, 1.96], [0.585, 0.77, 0.037], iron);
    for (let i = -3; i <= 3; i++) s.beam([x + 0.15 * i, 1.19, 2], [0.029, 0.77, 0.024], steel);
    round(s, x, 1.18, 2.141, [[0.37, 0, blood], [0.431, 0, hide], [0.431, 0.07, blood],
      [0.37, 0.07, blood], [0.37, 0, hide]], 14, front);
    for (let i = 0; i < 3; i++) s.beam([x, 1.18, 2.17], [0.392, 0.028, 0.026], blood, tilt(i * Math.PI / 3));
    round(s, x, 1.18, 2, [[0.093, 0, iron], [0.093, 0.22, brass], [0, 0.22, brass]], 8, front);
  }
}

function foundryRail(s) {
  for (let i = -2; i <= 2; i++) {
    s.beam([0.3 * i, 0.664, 0], [0.039, 0.664, 0.047], rust);
    s.beam([0.3 * i, 1.328, 0], [0.047, 0.041, 0.054], brass);
  }
  for (const y of [0.24, 1.16]) s.beam([0, y, 0], [0.75, 0.063, 0.065], copper);
}

function foundryBrace(s) {
  s.beam([0, 0.104, 0], [0.31, 0.104, 0.31], iron);
  s.beam([0, 1.48, 0], [0.037, 1.42, 0.18], steel);
  for (const d of signs) {
    s.beam([0, 1.48, 0.154 * d], [0.15, 1.42, 0.032], iron);
    s.beam([0.32 * d, 2.644, 0], [0.386, 0.046, 0.108], steel, tilt(d * 0.71));
  }
  s.beam([0, 2.98, 0], [0.75, 0.12, 0.224], steel);
}

function foundryBones(s, round) {
  for (const d of signs) {
    s.beam([0, 0.08, 0], [0.59, 0.063, 0.07], bone, new THREE.Matrix4().makeRotationY(d * 0.63));
    for (const b of signs) s.beam([d * 0.48, 0.08, b * 0.35], [0.092, 0.08, 0.112], cloth);
    round(s, d * 0.213, 0.12, d * 0.04, [[0.14, 0, cloth], [0.218, 0.27, bone],
      [0.172, 0.436, bone], [0, 0.51, bone]], 8);
    for (const b of signs) s.beam([0.213 * d + b * 0.081, 0.36, 0.04 * d + 0.18], [0.049, 0.062, 0.022], iron);
  }
}

function foundryMarker(s, round) {
  s.beam([0, 0.08, 0], [0.46, 0.08, 0.28], iron);
  s.beam([0, 0.368, 0], [0.325, 0.25, 0.126], steel);
  round(s, 0, 0.566, -0.125, [[0, 0, steel], [0.324, 0, steel], [0.324, 0.25, steel], [0, 0.25, steel]], 16, front);
  for (let j = 0; j < 3; j++) s.beam([0, 0.33 + j * 0.078, 0.127], [0.12 + j * 0.023, 0.013, 0.007], iron);
}

function foundryWire(s, round) {
  const axis = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  for (let j = -1; j <= 1; j++) {
    const x = j * 0.5;
    round(s, x, 0.581, 0, [[0.55, 0, steel], [0.583, 0, iron], [0.583, 0.041, steel],
      [0.55, 0.041, iron], [0.55, 0, steel]], 12, axis);
    for (const d of signs) s.beam([x, 1.129, 0], [0.017, 0.099, 0.017], pewter, tilt(0.79 * d));
  }
  for (const z of [-0.564, 0.564]) s.beam([0, 0.58, z], [0.75, 0.018, 0.022], steel);
}

// The inlet is hollow to the original wall. Keep the slats nearly
// flush with the walkable surface, including the rows in front of it.
function foundryConveyor(s) {
  for (const d of signs) {
    s.beam([1.482 * d, 2.915, 0], [0.719, 2.915, 0.677], rust);
    s.beam([1.482 * d, 1.2, 0.757], [0.603, 1.163, 0.083], iron);
    for (let i = 0; i < 7; i++)
      s.beam([1.482 * d, 0.352 + i * 0.266, 0.853], [0.54, 0.056, 0.055], steel);
    for (const x of [0.807, 2.156])
      s.beam([x * d, 2.95, 0.67], [0.063, 2.95, 0.069], copper);
    s.beam([0.69 * d, 0.076, 1.5], [0.046, 0.076, 2.21], steel);
  }
  s.beam([0, 4.094, 0], [0.787, 1.724, 0.682], rust);
  s.beam([0, 0.016, 1.5], [0.647, 0.016, 2.191], coal);
  for (let j = 0; j < 20; j++)
    s.beam([0, 0.044, -0.575 + 0.218 * j], [0.644, 0.016, 0.091], j % 3 ? oak : pine);
  for (const y of [2.51, 3.08, 5.75]) {
    s.beam([0, y, 0], [2.231, 0.132, 0.741], iron);
    for (let i = -4; i <= 4; i++) s.beam([0.483 * i, y, 0.75], [0.044, 0.046, 0.026], brass);
  }
}

function foundryRetort(s, round) {
  // Horizontal pressure vessel on a braced frame, with a raised
  // inspection hatch, inlet pipes and hand valves.
  for (const d of signs) {
    const x = 1.969 * d;
    for (const z of signs) {
      s.beam([x, 3.04, z * 1.948], [0.16, 3.04, 0.16], copper);
      s.beam([0, 5.911, 1.948 * z], [2.159, 0.169, 0.179], copper);
      s.beam([0, 3.674, 1.948 * z], [2.176, 0.161, 0.179], copper);
      for (const h of [0.15, 3.674, 5.918])
        s.beam([x, h, 1.948 * z], [0.212, 0.149, 0.202], iron);
    }
    s.beam([x, 3.674, 0], [0.139, 0.157, 1.945], rust);
    s.beam([0, 0.37, d * 1.26], [1.878, 0.37, 0.178], iron);
    round(s, 0, 1.96, d * 1.223, [[1.644, -0.124, steel], [1.718, -0.124, iron],
      [1.718, 0.124, steel], [1.644, 0.124, iron]], 24, front);
  }
  round(s, 0, 1.96, 0, [[0, -1.91, rust], [1.34, -1.91, rust], [1.674, -1.592, copper],
    [1.674, 1.689, rust], [1.591, 1.853, iron], [1.51, 1.899, copper], [0, 1.899, rust]], 24, front);
  round(s, 0, 1.96, 1.89, [[0.72, 0, iron], [0.72, 0.13, steel], [0.57, 0.13, iron],
    [0.51, 0.081, rust], [0, 0.081, coal]], 16, front);
  for (let i = 0; i < 18; i++) {
    const angle = i * Math.PI / 9;
    s.beam([1.386 * Math.cos(angle), 1.96 + 1.386 * Math.sin(angle), 1.913], [0.052, 0.053, 0.037], steel);
  }
  round(s, 0, 3.39, 0.09, [[1.241, 0, rust], [1.241, 0.64, copper], [1.382, 0.66, iron],
    [1.382, 0.83, steel], [1.256, 0.84, rust], [1.18, 1.246, copper], [0.84, 1.54, rust], [0, 1.6, rust]], 18);
  for (const x of [-0.69, 0, 0.69]) {
    round(s, x, 4.66, 0.527, [[0.134, 0, copper], [0.134, 0.598, brass], [0, 0.598, copper]], 8);
    round(s, x, 5.129, 0.53, [[0.099, 0, rust], [0.099, 0.28, steel], [0, 0.28, steel]], 8, front);
    round(s, x, 5.129, 0.79, [[0.222, 0, blood], [0.29, 0, hide], [0.29, 0.076, blood],
      [0.222, 0.076, blood], [0.222, 0, hide]], 12, front);
    for (let j = 0; j < 2; j++)
      s.beam([x, 5.129, 0.83], [0.253, 0.029, 0.03], blood, tilt(j * Math.PI / 2));
  }
}

function foundryVat(s, round) {
  round(s, 0, 0, 0, [[0, 0, iron], [1.391, 0, steel], [1.391, 0.14, iron], [1.361, 0.14, rust],
    [1.361, 2.52, steel], [1.414, 2.52, iron], [1.414, 2.66, pewter], [1.263, 2.66, steel],
    [1.263, 2.26, rust], [0, 2.26, coal]], 20);
  for (const y of [0.39, 2.22]) round(s, 0, y, 0, [[1.35, 0, iron], [1.38, 0.014, steel],
    [1.38, 0.093, rust], [1.35, 0.093, iron]], 20);
}

function foundryLocker(s, round, k, wide, deep) {
  const double = k === 161 || k === 162, short = double || k === 8 || k === 119;
  const h = short ? 2.37 : 2.8, d = Math.min(deep - 0.09, 1.36);
  const c = double ? iron : k === 119 ? copper : rust;
  s.beam([0, h / 2, 0], [0.723, h / 2, d], c);
  s.beam([0, h / 2, d], [0.654, h / 2 - 0.133, 0.021], double ? steel : copper);
  for (const y of [0.077, h - 0.077]) s.beam([0, y, 0], [0.741, 0.077, d + 0.044], iron);
  if (k === 8 || k === 119 || k === 152) {
    for (let j = 0; j < 5; j++)
      s.beam([0, h - 0.372 - j * 0.22, d + 0.033], [0.483, 0.052, 0.025], iron);
  } else if (!double) {
    for (const x of k === 29 ? [0] : [-0.275, 0.275]) {
      s.beam([x, 2.096, d + 0.046], [k === 29 ? 0.394 : 0.166, 0.205, 0.043], iron);
      s.beam([x, 2.096, d + 0.097], [0.107, 0.115, 0.012], steel);
      s.beam([x, 2.106, d + 0.119], [0.013, 0.093, 0.009], brass, tilt(k % 2 ? 0.31 : -0.59));
    }
  }
  const x = k === 161 ? 0.483 : -0.483;
  s.beam([x, 1.134, d + 0.073], [0.029, 0.19, 0.042], brass);
}

function foundryDrums(s, round, k) {
  const n = k === 149 ? 1 : 2;
  for (let j = 0; j < n; j++) for (let i = 0; i < (k >= 200 ? 2 : 1); i++) {
    const x = n === 1 ? 0 : (j - 0.5) * 0.731, r = n === 1 ? 0.48 : 0.343;
    const h = 1.26 * i;
    round(s, x, h, 0, [[0, 0, coal], [r, 0, iron], [r, 0.093, steel], [r - 0.02, 0.093, hide],
      [r - 0.02, 0.57, blood], [r, 0.572, iron], [r, 0.64, steel], [r - 0.02, 0.64, blood],
      [r - 0.02, 1.157, hide], [r, 1.16, steel], [r, 1.26, iron], [r - 0.044, 1.26, pewter],
      [r - 0.044, 1.22, steel], [0, 1.22, steel]], 12);
    round(s, x + 0.135, h + 1.217, 0.133, [[0.071, 0, iron], [0.071, 0.039, iron], [0, 0.039, coal]], 8);
  }
}

function foundryRations(s, round) {
  for (const z of [-0.72, 0.72]) {
    chest(s, 0, 0, z, 0.64, 0.92, 0.597);
    chest(s, 0, 0.92, z - 0.076, 0.554, 0.79, 0.516);
    for (let i = -1; i <= 1; i++) round(s, i * 0.281, 1.71, z, [[0.116, 0, steel],
      [0.116, 0.214, cloth], [0, 0.22, pewter]], 8);
  }
}

function foundrySupplies(s, round, k) {
  if (k === 23) {
    for (const x of [-0.26, 0.03, 0.312])
      round(s, x, 0, x === 0.03 ? 0.19 : -0.053, [[0, 0, iron], [0.122, 0, olive], [0.122, 0.126, olive],
        [0.124, 0.133, cloth], [0.124, 0.317, bone], [0.122, 0.321, olive], [0.065, 0.449, olive],
        [0.061, 0.591, olive], [0.066, 0.63, brass], [0, 0.63, oak]], 9);
  } else if (k === 31) {
    chest(s, 0, 0, 0, 0.483, 0.42, 0.299);
    for (let i = -1; i <= 1; i++) round(s, i * 0.244, 0.42, 0, [[0.109, 0, steel],
      [0.109, 0.12, cloth], [0, 0.13, pewter]], 9);
  } else {
    const pistol = k === 223, turn = new THREE.Matrix4().makeRotationY(pistol ? 0.33 : -0.17);
    s.beam([0, 0.068, 0], [pistol ? 0.37 : 0.56, 0.061, 0.079], steel, turn);
    s.beam([-0.275, 0.062, 0.196], [0.084, 0.062, 0.181], pistol ? oak : iron, turn);
    if (!pistol) s.beam([0.067, 0.054, 0.174], [0.084, 0.05, 0.146], iron, turn);
  }
}

const olive = new THREE.Color(0x455831);

export const foundryModels = { foundryCage, foundrySack, foundryCoal, foundryCases, foundryDrawers,
  foundryConveyor, foundryRetort, foundryVat, foundryLocker, foundryDrums, foundryRations, foundrySupplies,
  foundryFlue, foundryFurnace, foundryBoiler, foundryPump, foundryRail, foundryBrace, foundryCrate,
  foundryBones, foundryMarker, foundryWire, foundryBoxes };

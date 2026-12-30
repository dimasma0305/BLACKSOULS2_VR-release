import * as THREE from 'three';

const [mortar, block, algae, rim, soot, stone, light, iron, steel, gold, brass, bark, board, end, blue, red, linen] =
  [0x263531, 0x45635d, 0x4f623b, 0x91a9a1, 0x272332, 0x77717a, 0xbbb6ae, 0x454450, 0x989eac,
    0xeac065, 0x966331, 0x40261f, 0x785133, 0xb48a58, 0x547f98, 0x934759, 0xd9c99c].map(h => new THREE.Color(h));
const tilt = v => new THREE.Matrix4().makeRotationZ(v);
const turn = v => new THREE.Matrix4().makeRotationY(v);
const pitch = v => new THREE.Matrix4().makeRotationX(v);

// Build the ribs in stone courses on both faces, with a closed soffit.
// The same curve fits a two-cell door and the much wider sea arcade.
function vault(s, x, z, radius, depth, spring, rise, start = 0, end = Math.PI) {
  const n = Math.ceil((end - start) * 4.9);
  const point = (a, outer, sign) => [x + Math.cos(a) * radius,
    spring + (outer ? rise + 0.24 : Math.sin(a) * rise), z + sign * depth];
  for (const [a, sign] of [[start, 1], [end, -1]]) {
    const u = point(a, false, sign), v = point(a, false, -sign);
    const j = point(a, true, sign), k = point(a, true, -sign);
    s.tri(u, v, k, block); s.tri(u, k, j, block);
  }
  for (let i = 0; i < n; i++) {
    const a = start + (end - start) * i / n, b = start + (end - start) * (i + 1) / n;
    const u = point(a, false, 1), v = point(b, false, 1);
    const m = point(a, false, -1), l = point(b, false, -1);
    s.tri(u, v, l, mortar); s.tri(u, l, m, mortar);
    const length = Math.hypot(u[0] - v[0], u[1] - v[1]);
    for (const sign of [-1, 1]) {
      const j = point(a, false, sign), k = point(b, false, sign);
      const g = point(a, true, sign), h = point(b, true, sign);
      const paint = i % 2 ? block : mortar;
      if (sign > 0) { s.tri(j, g, h, paint); s.tri(j, h, k, paint); }
      else { s.tri(j, h, g, paint); s.tri(j, k, h, paint); }
      s.beam([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 + 0.048, z + sign * depth],
        [length * 0.513, 0.091, 0.068], i % 3 ? rim : block, tilt(Math.atan2(u[1] - v[1], u[0] - v[0])));
    }
  }
}

function cryptArc(s, round, pose, w, d) {
  const n = Math.round(2 * w / 1.5), posts = [];
  for (let i = 0; i < n; i++) {
    const x = 0.75 - w + 1.5 * i;
    if (pose & (1 << i)) {
      posts.push(x);
      for (let j = 0; j < 10; j++)
        s.beam([x, 0.198 + 0.396 * j, 0], [0.642, 0.197, d - 0.163], j < 4 ? algae : j % 3 ? block : mortar);
      for (const y of [0.123, 2.36, 3.876])
        s.beam([x, y, 0], [0.729, 0.124, d - 0.078], y === 0.123 ? mortar : block);
      for (const sign of [-1, 1]) {
        const z = sign * (d - 0.142);
        s.beam([x, 1.403, z], [0.194, 1.16, 0.093], mortar);
        s.beam([x, 1.349, z], [0.107, 1.092, 0.108], block);
        for (const side of [-1, 1]) {
          s.beam([x + side * 0.174, 2.738, z], [0.066, 0.296, 0.092], rim, tilt(side * 0.673));
          s.beam([x + side * 0.504, 1.297, z], [0.061, 1.048, 0.05], block);
        }
        s.beam([x, 2.504, z], [0.36, 0.073, 0.106], rim);
      }
    }
    s.beam([x, 4.193, 0], [0.749, 0.226, 0.548], i % 2 ? block : mortar);
    s.beam([x, 4.435, 0], [0.75, 0.081, 0.62], rim);
    s.beam([x, 3.999, 0], [0.75, 0.071, 0.61], algae);
  }
  if (posts.length === 1 && n > 1) {
    if (posts[0] >= 0) vault(s, -w, 0, 1.672, 0.41, 2.61, 1.143, 0, Math.PI / 2);
    if (posts[0] <= 0) vault(s, w, 0, 1.672, 0.41, 2.61, 1.143, Math.PI / 2, Math.PI);
  }
  for (let j = 1; j < posts.length; j++) {
    const x = (posts[j - 1] + posts[j]) / 2;
    vault(s, x, 0, posts[j] - x - 0.607, 0.419, 2.61, 1.143);
    s.beam([x, 3.861, 0], [0.162, 0.198, 0.528], rim);
  }
}

function gateCrown(s) {
  vault(s, 0, 0, 0.755, 0.471, 2.53, 0.757);
  s.beam([0, 3.592, 0], [0.75, 0.138, 0.585], rim);
}

function cryptRail(s, round, pose) {
  const post = pose !== 131, off = pose === 130 ? 0.252 : pose === 132 ? -0.252 : 0;
  for (const y of [0.194, 1.014]) {
    s.beam([off, y, 0], [0.75 - Math.abs(off), 0.137, 0.191], mortar);
    s.beam([off, y + 0.124, 0], [0.75 - Math.abs(off), 0.041, 0.224], rim);
  }
  if (post) {
    s.beam([0, 0.724, 0], [0.348, 0.701, 0.36], block);
    for (const y of [0.13, 1.427]) s.beam([0, y, 0], [0.45, 0.121, 0.46], mortar);
    for (const side of [-1, 1]) s.beam([0, 0.72, side * 0.361], [0.112, 0.416, 0.022], rim);
  } else {
    for (const side of [-1, 1]) s.beam([side * 0.45, 0.61, 0], [0.078, 0.61, 0.078], iron);
  }
}

function memorialSlab(s) {
  for (let j = 0; j < 3; j++) s.beam([0, 0.111 + j * 0.211, 0],
    [2.223 - j * 0.23, 0.111, 0.74 - j * 0.117], j % 2 ? light : stone);
  s.beam([0, 1.331, 0], [1.263, 0.75, 0.306], stone);
  for (let j = 0; j < 10; j++) {
    const r = (j + 0.5) / 10;
    s.beam([0, 2.115 + j * 0.081, 0], [1.263 * Math.sqrt(1 - r * r), 0.043, 0.306], stone);
  }
  for (const sign of [-1, 1]) {
    const z = sign * 0.32;
    for (const side of [-1, 1]) s.beam([side * 1.114, 1.333, z], [0.063, 0.716, 0.043], light);
    for (let i = 0; i < 17; i++) {
      const a = Math.PI * (i + 0.5) / 17;
      s.beam([1.113 * Math.cos(a), 2.04 + 0.689 * Math.sin(a), z],
        [0.113, 0.061, 0.04], light, tilt(Math.atan2(-0.689 * Math.cos(a), 1.113 * Math.sin(a))));
    }
    for (let i = 0; i < 3; i++) for (let j = -3; j <= 3; j++) {
      s.beam([j * 0.237, 1.12 + 0.263 * i, z], [0.052 + 0.036 * Math.sin(i * 4 + j), 0.036, 0.021], soot, tilt(0.23 * Math.sin(j + i)));
    }
    s.beam([0, 2.202, z], [0.163, 0.163, 0.052], light, tilt(0.785));
    for (const side of [-1, 1]) s.beam([side * 0.303, 2.12, z], [0.172, 0.053, 0.038], light, tilt(-side * 0.46));
  }
}

function splinterColumn(s, round) {
  round(s, 0, 0, 0, [[0.719, 0, soot], [0.714, 0.234, stone], [0.614, 0.336, light],
    [0.511, 0.386, stone], [0.511, 1.31, stone], [0, 1.32, soot]], 10);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283, h = 1.397 + 1.038 * Math.pow(Math.cos(a - 0.62), 4);
    s.beam([Math.sin(a) * 0.435, h / 2 + 0.117, Math.cos(a) * 0.435],
      [0.13, h / 2 - 0.117, 0.094], i % 2 ? stone : light, turn(a));
    s.beam([Math.sin(a) * 0.405, h, Math.cos(a) * 0.405],
      [0.127, 0.041, 0.116], light, turn(a).multiply(pitch(0.32)));
  }
}

function stoneChip(s, round, x, y, z, r, height, paint, angle) {
  round(s, x, y, z, [[0.77 * r, 0, soot], [r, height * 0.32, paint], [0.73 * r, height * 0.89, paint],
    [0, height, stone]], 5, turn(angle));
}

function mossCapital(s, round, pose) {
  const moss = pose === 203;
  round(s, 0, 0, 0, [[0.664, 0, soot], [0.616, 0.22, stone], [0.46, 0.243, light],
    [0.449, 0.578, stone], [0, 0.571, soot]], 9);
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4, r = j ? 0.326 : 0;
    stoneChip(s, round, r * Math.sin(a), 0.413, r * Math.cos(a), j ? 0.205 : 0.319,
      moss ? 0.517 + Math.sin(a) * 0.146 : 0.296 + Math.sin(a) * 0.099, moss ? algae : light, a);
  }
}

function slateChips(s, round, pose) {
  const h = pose === 174 ? 0.16 : 0.67;
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4, r = j ? 0.474 : 0;
    stoneChip(s, round, r * Math.sin(a), 0, r * Math.cos(a), j ? 0.205 : 0.331,
      j ? h * (0.5 + 0.314 * Math.sin(a)) : h, j % 3 ? block : rim, a);
  }
}

function caveShale(s, round, pose) {
  const h = pose === 16 ? 0.32 : pose === 24 ? 0.63 : pose === 20 ? 1.17 : 2.62;
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4, r = j ? 0.389 : 0, height = j ? h * (0.476 + 0.236 * Math.sin(a)) : h;
    round(s, r * Math.sin(a), 0, r * Math.cos(a), [[0.227, -0.045, soot], [j ? 0.31 : 0.376, height * 0.247, bark],
      [0.212, height * 0.693, j % 2 ? stone : board], [0, height, j % 2 ? iron : end]], 6, turn(a));
  }
}

function caveCaps(s, round, pose) {
  const h = pose === 13 ? 0.93 : 0.31;
  for (const [x, z, size] of [[-0.26, -0.14, 1], [0.213, 0.218, 0.667], [0.31, -0.18, 0.496]]) {
    const y = h * size, r = 0.366 * size * (h + 0.13);
    round(s, x, 0, z, [[r * 0.431, 0, end], [r * 0.233, y * 0.619, linen], [r, y * 0.597, bark],
      [r * 0.817, y * 0.859, pose === 13 ? red : board], [r * 0.339, y, pose === 13 ? red : end],
      [0, y * 0.924, bark]], 9);
    if (pose === 13)
      for (let j = 0; j < 5; j++) s.beam([x + r * 0.813 * Math.sin(j * 1.257), y * 0.84,
        z + r * 0.813 * Math.cos(j * 1.257)], [0.028, 0.032, 0.03], linen);
  }
}

function woodBox(s, width, h, d, closed = false) {
  const x = width - 0.057, z = d - 0.057;
  s.beam([0, h * 0.46, 0], [x, h * 0.46, z], bark);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const y = h * (j + 0.5) / 3;
      s.beam([0, y, side * z], [x, h * 0.156, 0.048], board);
      s.beam([side * x, y, 0], [0.048, h * 0.156, z], board);
    }
    for (const a of [-x, x]) s.beam([a, h / 2, side * z], [0.057, h / 2, 0.057], end);
  }
  if (closed) for (let i = 0; i < 5; i++) s.beam([0, h, d * ((2 * i + 1) / 5 - 1)], [width, 0.044, 0.19 * d], i % 2 ? board : end);
}

function seaChest(s, round, pose) {
  const h = pose === 238 ? 1.123 : 0.978;
  woodBox(s, 0.714, h, 0.594, true);
  for (const side of [-1, 1]) {
    for (const y of [0.129, h - 0.167]) s.beam([0, y, side * 0.596], [0.716, 0.038, 0.026], iron);
    if (pose === 240) s.beam([0, h * 0.5, side * 0.611], [0.521, 0.055, 0.03], light);
    else s.beam([0, h * 0.5, side * 0.611], [0.593, 0.055, 0.026], end, tilt(0.397 * side));
  }
}

function oreTray(s, round, pose) {
  woodBox(s, 0.733, 0.556, 0.707);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (pose === 105)
      round(s, i * 0.398, 0.494, j * 0.374, [[0.151, 0, brass], [0.151, 0.159 + (i + j + 2) * 0.042, gold],
        [0, 0.162 + (i + j + 2) * 0.042, gold]], 8);
    else stoneChip(s, round, i * 0.394, 0.485, j * 0.37, 0.221, 0.255 + 0.078 * Math.cos(i + 3 * j), j % 2 ? board : end, i + j);
  }
}

function treasureMound(s, round) {
  for (let l = 0; l < 3; l++) {
    const r = 2.168 - l * 0.423, y = l * 0.593;
    round(s, 0, y, 0, [[r, 0, bark], [r, 0.267, brass], [r * 0.77, 0.697, board], [0, 1.46, gold]], 14);
    for (let j = 0; j < 19; j++) {
      const a = j * 2.4 + l, q = r - 0.228;
      stoneChip(s, round, q * Math.sin(a), y, q * Math.cos(a), 0.315, 0.779 + 0.124 * Math.cos(4 * a), j % 3 ? brass : end, a);
    }
  }
  for (let i = 0; i < 42; i++) {
    const a = i * 2.399, r = 0.289 * Math.sqrt(i);
    round(s, r * Math.sin(a), 2.586 - r * 0.956, r * Math.cos(a),
      [[0.172, -0.216, board], [0.181, 0.079, brass], [0.171, 0.141, gold], [0, 0.144, gold]], 8, turn(a).multiply(pitch(0.44)));
  }
}

function bullion(s) {
  for (let j = 0; j < 3; j++) for (let i = j - 2; i <= 2 - j; i += 2) {
    s.beam([i * 0.209, j * 0.223 + 0.087, 0], [0.196, 0.087, 0.497], brass);
    s.beam([i * 0.209, j * 0.223 + 0.194, 0], [0.174, 0.034, 0.478], gold);
  }
}

function beamPile(s) {
  for (let i = 0; i < 6; i++) {
    s.beam([0, i * 0.151 + 0.073, 0], [0.71, 0.073, 0.499], i % 2 ? board : end, turn(0.026 * Math.sin(i)));
  }
  for (const x of [-0.377, 0.377]) {
    for (const z of [-0.511, 0.511]) s.beam([x, 0.457, z], [0.041, 0.451, 0.021], bark);
    s.beam([x, 0.903, 0], [0.041, 0.021, 0.522], bark);
  }
}

function crossBeams(s) {
  for (const sign of [-1, 1]) {
    const angle = turn(sign * 0.743);
    s.beam([0, 0.21 + 0.132 * sign, 0], [0.843, 0.131, 0.123], sign > 0 ? board : end, angle);
  }
  s.beam([0, 0.482, 0], [0.067, 0.034, 0.067], iron);
}

// A completely blocked remnant in the Deep Sea has no bridge lane.
// Recess the snapped boards. Walkable bridges still use bridgeSides.
function wreckDeck(s, round, pose, w, d) {
  const across = pose === 99, width = across ? d : w, depth = across ? w : d;
  const plank = (x, y, z, dx, dy, dz, c) => s.beam(across ? [z, y, x] : [x, y, z],
    across ? [dz, dy, dx] : [dx, dy, dz], c);
  for (const side of [-1, 1]) {
    plank(side * (width - 0.59), 0.094, 0, 0.145, 0.099, depth, bark);
    for (const sign of [-1, 1]) plank(side * (width - 0.203), 0.697, sign * (depth - 0.18),
      0.117, 0.702, 0.126, board);
    for (const y of [0.651, 1.239]) plank(side * (width - 0.203), y, 0, 0.089, 0.093, depth, end);
    for (let j = 0; j < 9; j++) {
      const reach = width - 0.121 - (j < 4 ? 0 : 0.235 + 0.836 * Math.abs(Math.cos(j * 11 + side)));
      plank(side * (width - 0.095 - reach / 2), 0.261, depth * ((2 * j + 1) / 9 - 1), reach / 2, 0.073, depth / 9 - 0.01, j % 3 ? board : end);
    }
  }
}

function decayedShelf(s) {
  s.beam([0, 1.282, -0.369], [0.693, 1.282, 0.049], bark);
  for (const side of [-1, 1]) s.beam([side * 0.636, 1.29, 0], [0.068, 1.29, 0.379], board);
  for (const y of [0.169, 0.747, 1.953, 2.584]) s.beam([0, y, 0], [0.691, 0.053, 0.434], board);
  for (const sign of [-1, 1]) {
    s.beam([0, 1.357 + sign * 0.213, 0], [0.598, 0.046, 0.32], end, tilt(sign * 0.342));
    s.beam([0.362 * sign, 0.473, 0], [0.155, 0.239, 0.16], iron, tilt(-sign * 0.26));
  }
}

function ruinCasement(s) {
  for (const side of [-1, 1]) {
    const x = side * 0.623;
    s.beam([x, 1.393, 0], [0.097, 1.393, 0.188], bark);
    s.beam([x, 0.168, 0], [0.127, 0.169, 1.42], stone);
    for (const sign of [-1, 1]) s.beam([x, 0.716, sign * 0.588], [0.069, 0.82, 0.081], board, pitch(-sign * 0.762));
    for (let j = 0; j < 4; j++) {
      const length = 1.697 + 0.483 * Math.cos(j * 2.491);
      s.beam([side * (0.664 - j * 0.081), 2.657 - length / 2, 0.261 + Math.cos(j * 3.15) * 0.028],
        [0.043, length / 2, 0.036], j % 2 ? blue : steel);
    }
  }
  for (const y of [0.84, 2.744]) s.beam([0, y, 0], [0.749, 0.087, 0.277], board);
  s.beam([0, 1.731, 0], [0.04, 0.945, 0.039], end);
  s.beam([0, 1.802, 0], [0.59, 0.046, 0.039], end);
}

function clothCounter(s, round) {
  woodBox(s, 1.496, 0.974, 1.446, true);
  for (const x of [-1.363, 1.363]) s.beam([x, 1.86, -1.34], [0.096, 0.946, 0.096], bark);
  s.beam([0, 2.724, -1.333], [1.48, 0.071, 0.079], brass);
  for (let i = 0; i < 5; i++) {
    const paint = [red, linen, algae, blue, end][i], x = (i - 2) * 0.514;
    round(s, x, 1.263, 0.455, [[0, -0.85, end], [0.232, -0.849, paint], [0.232, 0.85, paint],
      [0.116, 0.852, linen], [0, 0.855, bark]], 9, pitch(Math.PI / 2));
    s.beam([x, 2.252, -1.268], [0.218, 0.444, 0.052], paint, tilt(0.041 * Math.sin(i)));
    s.beam([x, 2.546, -1.268], [0.252, 0.112, 0.058], paint);
  }
}

function harness(s, round, standing) {
  const y = standing ? 1.513 : 0.315;
  if (standing) for (const sign of [-1, 1]) {
    round(s, 0.227 * sign, 0, 0, [[0.176, 0, iron], [0.121, 0.652, steel],
      [0.167, 0.723, iron], [0.171, 1.283, soot]], 7);
    s.beam([0.23 * sign, 0.109, 0.146], [0.16, 0.11, 0.299], iron);
  }
  round(s, 0, y, 0, [[0.437, -0.315, iron], [0.322, -0.104, steel], [0.497, 0.192, iron],
    [0.331, 0.384, steel], [0, 0.402, soot]], 9);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) round(s, side * 0.46, y + j * 0.091, 0,
      [[0.235 - j * 0.016, 0, iron], [0.186, 0.099, steel], [0, 0.156, iron]], 7);
    if (standing) s.beam([side * 0.521, y - 0.301, 0], [0.102, 0.372, 0.129], iron);
  }
  const x = standing ? 0 : 0.187, z = standing ? 0 : 0.254;
  round(s, x, y + 0.35, z, [[0.272, 0, soot], [0.297, 0.184, iron], [0.233, 0.401, steel],
    [0, standing ? 0.629 : 0.431, iron]], 9);
  s.beam([x, y + 0.555, z + 0.243], [0.212, 0.036, 0.042], soot);
  s.beam([x, y + 0.494, z + 0.265], [0.027, 0.108, 0.019], steel);
}

function mineTrack(s, round, pose) {
  const across = pose === 142, bend = pose === 157 || pose === 158;
  const side = pose === 157 ? 1 : -1;
  for (const p of [-0.5, 0, 0.5]) {
    s.beam(across ? [p, 0.028, 0] : [0, 0.028, p],
      across ? [0.097, 0.028, 0.574] : [0.574, 0.028, 0.097], board);
  }
  for (const d of [-0.398, 0.398]) {
    if (bend) {
      const len = (0.75 + d) / 2;
      s.beam([-d * side, 0.082, len - 0.75], [0.051, 0.028, len], steel);
      s.beam([side * (0.75 - len), 0.082, d], [len, 0.028, 0.051], steel);
      s.beam([-d * side, 0.084, d], [0.066, 0.034, 0.066], iron);
    } else {
      s.beam(across ? [0, 0.082, d] : [d, 0.082, 0],
        across ? [0.75, 0.028, 0.051] : [0.051, 0.028, 0.75], steel);
    }
  }
}

function looseNotes(s) {
  for (let i = 0; i < 5; i++) {
    const x = 0.307 * Math.sin(i * 2.4), y = 0.013 + 0.005 * i, z = 0.313 * Math.cos(i * 2.4);
    const rot = turn(i * 2.213);
    s.beam([x, y, z], [0.206, 0.013, 0.267], linen, rot);
    for (let j = -1; j <= 1; j++) {
      const dist = 0.114 * j;
      s.beam([x + Math.sin(i * 2.213) * dist, y + 0.014, z + Math.cos(i * 2.213) * dist],
        [0.144, 0.002, 0.013], end, rot);
    }
  }
}

export const cryptModels = {
  cryptArc, gateCrown, mineTrack, cryptRail, memorialSlab, splinterColumn, mossCapital, slateChips, caveShale,
  caveCaps, seaChest, oreTray, bullion, beamPile, crossBeams, treasureMound, wreckDeck, decayedShelf, ruinCasement,
  clothCounter, displayHarness: (s, r) => harness(s, r, true), lostHarness: (s, r) => harness(s, r, false), looseNotes,
};

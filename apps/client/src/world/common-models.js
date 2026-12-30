import * as THREE from 'three';

const color = h => new THREE.Color(h);
const [oak, cut, bark, pine, iron, brass, chalk, shade, stone, sand, grass, moss, leaf, straw] =
  [0x875532, 0xd9af69, 0x452c23, 0xb98047, 0x403e43, 0xb09459, 0xe0d2b3, 0x383536, 0x96908a,
    0xb78a57, 0x43632a, 0x263c24, 0x7c9939, 0xc59c48].map(color);
const cloth = [0xe0cf9d, 0x934949, 0x43635f, 0x886283, 0xd58a53, 0x607799].map(color);
const fruit = [0xbc4432, 0x577930, 0xcc9032, 0x813e4d, 0x98a553].map(color);
const lean = a => new THREE.Matrix4().makeRotationZ(a);
const yaw = a => new THREE.Matrix4().makeRotationY(a);
function fruitlet(s, round, x, y, z, r, paint) {
  round(s, x, y, z, [[0, -r, paint], [r, -r * 0.39, paint], [r * 0.89, r * 0.57, paint], [0, r, paint]], 6);
}

function produceBox(s, round, pose) {
  const tint = pose === 156 ? grass : pose === 154 ? cut : fruit[0];
  for (let j = 0; j < 4; j++) {
    const y = 0.099 + j * 0.185, wood = j === 3 ? pine : oak;
    for (const sign of [-1, 1]) {
      s.beam([sign * 0.629, y, 0], [0.054, 0.086, 0.636], wood);
      s.beam([0, y, sign * 0.683], [0.68, 0.086, 0.047], wood);
    }
  }
  for (const x of [-0.549, 0.549]) for (const z of [-0.633, 0.633])
    s.beam([x, 0.375, z], [0.051, 0.374, 0.113], bark);
  s.beam([0, 0.599, 0], [0.611, 0.054, 0.642], shade);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const h = 0.766 + 0.052 * Math.sin(i * 2.4 + j);
    fruitlet(s, round, i * 0.348, h, j * 0.36, 0.189, tint);
    if (pose !== 154) s.beam([i * 0.348, h + 0.171, j * 0.36], [0.079, 0.018, 0.058], leaf, lean(j - i + 0.42));
  }
}

// A gathered fold has two visible sides. Keep the original hem clear
// of the lane even at the lowest point on the line.
function fabric(s, x, y, z, width, drop, paint) {
  const at = (i, j) => [x + width * (i / 10 - 0.5) * (1 + 0.052 * j),
    y - j * (drop + 0.044 * Math.cos(i * 0.69)), z + (0.037 + j * 0.073) * Math.cos(i * 1.82)];
  for (let i = 0; i < 10; i++) {
    const a = at(i, 0), b = at(i, 1), c = at(i + 1, 1), d = at(i + 1, 0);
    s.tri(a, b, c, paint); s.tri(a, c, d, paint);
    s.tri(c, b, a, paint); s.tri(d, c, a, paint);
  }
}

function linenLine(s, round, pose, w) {
  for (const sign of [-1, 1]) {
    const x = sign * (w - 0.088);
    s.beam([x, 1.625, 0], [0.079, 1.625, 0.079], oak);
    s.beam([x, 0.194, 0], [0.109, 0.194, 0.116], iron);
    for (const y of [3.04, 3.15]) s.beam([x, y, 0], [0.09, 0.046, 0.092], cut);
  }
  s.beam([0, 3.077, 0], [w - 0.05, 0.019, 0.021], sand);
  if (pose < 0) return;
  for (let x = w - 0.75; x > -w; x -= 1.5) {
    const k = pose % 3;
    pose = Math.floor(pose / 3);
    fabric(s, x, 3.082, 0, 1.058, k === 1 ? 0.677 : 0.927, k === 2 ? cloth[4] : cloth[k]);
    for (const side of [-1, 1]) s.beam([x + side * 0.39, 3.07, 0.066], [0.031, 0.094, 0.033], pine);
  }
}

function shop(s, round, textiles, w, d) {
  const X = w - 0.18, Z = d - 0.181, front = Z - 0.42;
  for (const x of [-X, X]) {
    for (const z of [-Z, Z]) {
      s.beam([x, 1.45, z], [0.114, 1.45, 0.114], bark);
      for (const y of [0.249, 2.534]) s.beam([x, y, z], [0.137, 0.078, 0.137], brass);
      s.beam([x - Math.sign(x) * 0.32, 2.423, z], [0.497, 0.062, 0.083], oak, lean(-Math.sign(x) * 0.771));
    }
    s.beam([x, 2.79, 0], [0.134, 0.119, d], oak);
  }
  const half = Math.hypot(w, 1.14) / 2;
  for (const side of [-1, 1]) {
    const tilt = lean(-side * Math.atan2(1.14, w));
    for (let j = 0; j < 6; j++) {
      const z = (j - 2.5) * d / 3;
      s.beam([side * w / 2, 3.434, z], [half, 0.049, d / 6 + 0.002], j % 2 ? chalk : cloth[0], tilt);
      s.beam([side * w / 2, 3.484, z - d / 6], [half, 0.025, 0.023], sand, tilt);
    }
    s.beam([0, 2.794, Z * side], [w, 0.089, 0.104], pine);
    s.beam([side * w / 2, 3.409, d], [half, 0.076, 0.082], bark, tilt);
    s.beam([side * 0.549, 3.328, Z], [0.762, 0.06, 0.071], oak, lean(-side * 0.77));
  }
  s.beam([0, 4.007, 0], [0.063, 0.074, d + 0.087], pine);
  // Twin shelves sit in the closed side columns. Keep the middle
  // two columns at and behind the counter clear for active events.
  for (const side of [-1, 1]) {
    const x = side * (X - 0.541);
    for (const z of [-Z, front - 0.61]) for (const dx of [-0.508, 0.508])
      s.beam([x + dx, 1.211, z], [0.059, 1.211, 0.061], oak);
    for (let i = 0; i < 4; i++) {
      const y = 0.224 + 0.632 * i;
      s.beam([x, y, -0.527], [0.555, 0.049, Z - 0.484], pine);
      for (let j = 0; j < 3; j++) {
        const z = front - 1.014 - 0.844 * j;
        if (textiles) {
          for (let k = 0; k < 3; k++) s.beam([x, y + 0.126 + k * 0.142, z], [0.414, 0.067, 0.33],
            cloth[(k + j * 2 + i) % 6], yaw(Math.sin(k + i) * 0.067));
        } else {
          s.beam([x, y + 0.153, z], [0.437, 0.123, 0.368], oak);
          for (const a of [-1, 0, 1]) fruitlet(s, round, x + a * 0.264, y + 0.346, z + 0.193,
            0.148, fruit[(i + j + 1 + side) % 5]);
        }
      }
    }
  }
  for (let i = 0; i < 4; i++) s.beam([0, 0.126 + 0.226 * i, front], [X, 0.109, 0.448], i % 2 ? oak : bark);
  for (const x of [-X, 0, X]) s.beam([x, 0.462, front + 0.4], [0.091, 0.462, 0.087], pine);
  s.beam([0, 0.97, front], [w, 0.071, 0.596], pine);
  for (const sign of [-1, 1]) {
    const x = sign * (X - 0.56);
    if (textiles) {
      for (let k = -1; k <= 1; k++) {
        round(s, x + k * 0.379, 1.237, front, [[0, -0.41, cut], [0.19, -0.41, cloth[k + 2]],
          [0.19, 0.41, cloth[k + 2]], [0.091, 0.414, chalk], [0, 0.416, oak]], 9,
        new THREE.Matrix4().makeRotationX(Math.PI / 2));
        fabric(s, x + k * 0.351, 2.764, front, 0.323, 0.761 + 0.079 * k, cloth[3 + k]);
      }
    } else {
      round(s, x, 1.04, front, [[0, 0, bark], [0.387, 0, oak], [0.498, 0.32, pine], [0, 0.32, bark]], 10);
      for (let k = 0; k < 8; k++) fruitlet(s, round, x + 0.313 * Math.sin(k * Math.PI / 4),
        1.414, front + 0.313 * Math.cos(k * Math.PI / 4), 0.142, fruit[1 + sign]);
      for (let k = 0; k < 3; k++) {
        const a = x - sign * 0.424 + k * 0.265;
        s.beam([a, 2.566, front], [0.013, 0.24, 0.014], cut);
        for (const dx of [-0.056, 0.056]) fruitlet(s, round, a + dx, 2.391 + dx * 2, front, 0.108, fruit[k]);
      }
    }
  }
}


function pondCurb(s, round, pose) {
  // Two staggered courses run along the edge of the pool. Turn only
  // the upright run. The inside corner stops at the joint.
  function course(vertical, start) {
    const turn = yaw(vertical ? Math.PI / 2 : 0);
    const count = start > 0 ? 2 : 3;
    for (let j = 0; j < count; j++) {
      const w = (0.75 - start) / count, a = start + (j + 0.5) * w;
      const h = 0.432 + 0.062 * Math.sin(j * 5 + pose);
      const block = (u, v, y, dx, dy, dz, tint) =>
        s.beam(vertical ? [v, y, u] : [u, y, v], [dx, dy, dz], tint, turn);
      block(a, 0.17, h / 2 - 0.025, w / 2, h / 2 + 0.026, 0.417, j % 2 ? oak : sand);
      block(a, 0.17, h + 0.04, w / 2 - 0.008, 0.054, 0.352, j % 2 ? sand : cut);
      for (const sign of [-1, 1]) block(a, 0.17 + sign * 0.422, h * 0.38, w * 0.312, h * 0.286, 0.056, bark);
    }
  }
  if (pose === 255) {
    s.beam([0.17, 0.26, 0.17], [0.408, 0.28, 0.408], sand);
    course(true, 0.578); course(false, 0.578);
  } else course(pose === 245, -0.75);
}

function turfLanding(s) {
  s.beam([0, 0.049, 0], [2.25, 0.058, 0.724], shade);
  s.beam([0, 0.128, 0], [2.08, 0.042, 0.576], grass);
  for (const side of [-1, 1]) {
    for (let j = -7; j <= 7; j++) {
      const y = 0.113 + 0.009 * Math.sin(j * 2);
      s.beam([j * 0.3, y, side * 0.636], [0.145, 0.053, 0.095], j % 3 ? stone : chalk, yaw(j * 0.009));
    }
    for (let j = -1; j <= 1; j++)
      s.beam([side * 2.149, 0.116, j * 0.36], [0.098, 0.054, 0.176], j ? stone : chalk);
  }
}

function poolStatue(s, round) {
  round(s, 0, 0, 0, [[0, -0.11, shade], [0.721, -0.11, shade], [0.721, 0.238, stone],
    [0.614, 0.269, shade], [0.584, 0.49, stone], [0.639, 0.514, shade], [0.621, 0.623, stone],
    [0.488, 0.659, stone], [0.354, 1.612, stone], [0.474, 1.839, shade], [0.284, 2.04, stone]], 12);
  round(s, 0, 1.9, 0, [[0.359, 0, shade], [0.357, 0.254, stone], [0.223, 0.517, stone], [0, 0.66, stone]], 9);
  round(s, 0, 2.124, 0.303, [[0, 0, shade], [0.213, 0, shade], [0.208, 0.079, shade], [0, 0.09, shade]], 9,
    new THREE.Matrix4().makeRotationX(Math.PI / 2));
  for (const side of [-1, 1]) {
    s.beam([side * 0.342, 1.619, 0.23], [0.106, 0.365, 0.135], stone, lean(-side * 0.31));
    s.beam([side * 0.174, 1.367, 0.389], [0.138, 0.073, 0.099], stone, lean(-side * 0.36));
  }
  round(s, 0, 1.321, 0.475, [[0, 0, shade], [0.261, 0, stone], [0.31, 0.124, stone],
    [0.231, 0.124, shade], [0, 0.081, shade]], 8);
  for (let j = 0; j < 10; j++) {
    const a = j * Math.PI / 5;
    s.beam([Math.sin(a) * 0.42, 1.025, Math.cos(a) * 0.42], [0.046, 0.389, 0.045], stone, yaw(a));
  }
}

function parkBench(s, round, pose, w, d) {
  for (const z of [0.262 - d, d - 0.262]) {
    for (const x of [-0.365, 0.365]) s.beam([x, 0.297, z], [0.077, 0.297, 0.073], bark);
    s.beam([0, 0.469, z], [0.493, 0.073, 0.071], iron);
    s.beam([0.405, 0.785, z], [0.068, 0.411, 0.07], bark, lean(-0.12));
  }
  for (let j = 0; j < 4; j++) s.beam([-0.366 + 0.24 * j, 0.607, 0], [0.113, 0.057, d - 0.053], j % 2 ? oak : pine);
  for (let j = 0; j < 3; j++) s.beam([0.364 + j * 0.021, 0.797 + 0.17 * j, 0],
    [0.042, 0.078, d - 0.046], j === 2 ? pine : oak, lean(-0.121));
}

function forkHay(s, round) {
  round(s, 0, 0, 0, [[0, 0, oak], [1.096, 0, oak], [1.177, 0.513, straw],
    [0.992, 1.01, straw], [0.425, 1.514, cut], [0, 1.634, straw]], 12);
  for (let j = 0; j < 36; j++) {
    const a = j * 2.399, r = 1.112 - (j % 3) * 0.238;
    s.beam([Math.sin(a) * r, 0.531 + j % 3 * 0.374, Math.cos(a) * r],
      [0.065, 0.343, 0.056], j % 2 ? cut : straw, yaw(a).multiply(new THREE.Matrix4().makeRotationX(-0.44)));
  }
  const turn = lean(0.763);
  const handle = (u, h, a, b, tint) => s.beam([-0.44 + u * 0.723 - h * 0.691, 1.514 + h * 0.723 + u * 0.691, 0.502],
    [a, b, 0.031], tint, turn);
  handle(0, 0.391, 0.036, 0.435, bark);
  handle(0, 0, 0.205, 0.031, iron);
  for (let i = -1; i <= 1; i++) handle(i * 0.163, -0.206, 0.019, 0.213, iron);
}

function parkLogs(s, round, pose, w, d) {
  for (let j = 0; j < (d > 1 ? 4 : 2); j++) {
    const r = 0.176, n = (d > 1 ? 4 : 3) - j;
    for (let i = 0; i < n; i++) {
      const u = (2 * i + 1 - n) * r, a = (d > 1 ? d : w) - (i % 2 ? 0.1 : 0.024);
      round(s, d > 1 ? u : 0, r + j * r * 1.76, d > 1 ? 0 : u,
        [[0, -a, cut], [0.139, -a, pine], [r, -a, bark], [r, a, oak], [0.139, a, cut], [0, a, cut]], 9,
        d > 1 ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : lean(Math.PI / 2));
    }
  }
}

function axeBlock(s, round) {
  round(s, 0, 0, 0, [[0, 0, bark], [0.623, 0, bark], [0.445, 0.223, oak], [0.424, 0.717, bark],
    [0.365, 0.718, sand], [0.292, 0.72, cut], [0.219, 0.721, sand], [0, 0.723, cut]], 11);
  s.beam([0.123, 1.096, 0], [0.046, 0.465, 0.04], oak, lean(-0.72));
  s.beam([-0.161, 0.883, 0], [0.253, 0.114, 0.051], iron, lean(-0.72));
}

function parkSign(s, round, pose) {
  const hanging = pose < 16, y = hanging ? 1.719 : 1.129;
  const post = hanging ? -0.553 : 0;
  const half = hanging ? 1.16 : (y + 0.51) / 2;
  s.beam([post, half, -0.148], [0.074, half, 0.077], bark);
  if (hanging) {
    s.beam([0, 2.32, -0.146], [0.73, 0.059, 0.064], iron);
    for (const x of [-0.231, 0.31]) s.beam([x, 2.164, -0.08], [0.029, 0.15, 0.093], brass);
  }
  for (let j = -1; j <= 1; j++) s.beam([0, y + j * 0.184, 0], [0.634, 0.089, 0.072], j ? oak : pine);
  if (pose === 40) {
    for (const side of [-1, 1]) s.beam([0.112, y + side * 0.094, 0.089], [0.335, 0.054, 0.029], chalk, lean(side * 0.34));
  } else if (pose === 49) {
    for (const side of [-1, 1]) s.beam([0.25 * side, y, 0.084], [0.168, 0.219, 0.019], chalk, lean(side * 0.094));
  } else if (pose === 9 || pose === 12) {
    for (const sign of [-1, 1]) {
      s.beam([sign * 0.147, y, 0.096], [0.164, 0.023, 0.036], brass, lean(sign * 0.5));
      fruitlet(s, round, sign * 0.32, y + 0.084, 0.119, 0.07, moss);
    }
  } else if (hanging) {
    s.beam([0, y, 0.115], [0.139, 0.17, 0.051], brass);
    s.beam([0, y + 0.143, 0.124], [0.158, 0.047, 0.055], chalk);
    s.beam([0.204, y, 0.1], [0.069, 0.089, 0.024], chalk);
  }
  for (const sign of [-1, 1]) s.beam([sign * 0.524, y, 0.074], [0.036, 0.043, 0.033], iron);
}


const blossoms = [0xb45475, 0xec91a6, 0xffddbf, 0xf5f1db].map(color);
function shrub(s, round, pose, base) {
  const h = pose === 117 ? 0.68 : pose >= 126 ? 0.49 : 1.06;
  const r = Math.min(h * 0.68, 0.56);
  round(s, 0, base, 0, [[0, 0, moss], [r, 0, moss], [r, 0.54 * h, grass],
    [r * 0.68, h * 0.93, grass], [0, h, leaf]], 8);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + pose, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = base + h * (0.33 + i * 0.079);
    fruitlet(s, round, x * 0.89, y, z * 0.89, r * 0.41, i % 2 ? grass : leaf);
    if (pose === 51 || pose === 52) {
      for (const j of [-1, 1]) fruitlet(s, round, x * 1.14 + j * 0.055, y + 0.136, z * 1.14, 0.083,
        blossoms[(pose - 51) * 2 + Number(j > 0)]);
    }
  }
}

function parkCypress(s, round, pose, w, d) {
  const h = pose === 59 ? 5.44 : pose === 60 ? 4.14 : 3.12;
  const conifer = pose === 50 || pose === 59;
  round(s, 0, 0, 0, [[0.285, -0.12, bark], [0.166, 0.37, oak], [0.087, h * 0.78, bark]], 8);
  // Extended crowns also have solid lower tiles. Fill those roots with
  // low growth so the player sees the actual blocked footprint.
  for (const z of [-1, 1]) for (let a = 0.55; a < d - 0.22; a += 0.53)
    fruitlet(s, round, 0, 0.34, z * a, 0.51, a < 1 ? moss : grass);
  for (let i = 0; i < 5; i++) {
    const y = 0.74 + (h - 0.74) * i / 6, dy = (h - 0.74) / 6;
    const r = conifer ? 0.82 - i * 0.097 : 0.48 + 0.13 * Math.sin(i);
    const light = conifer ? grass : leaf;
    round(s, 0, y, 0, [[0, 0, moss], [r, 0, moss], [r * (conifer ? 0.61 : 0.93), dy, i % 2 ? grass : light],
      [0, 2 * dy, light]], 9);
    for (let j = 0; j < 7; j++) {
      const a = j * 0.898 + i, reach = r * (0.86 + 0.097 * Math.sin(3 * a));
      const tint = j % 2 ? light : grass;
      round(s, Math.sin(a) * reach, y - 0.044 + 0.091 * Math.cos(a * 3), Math.cos(a) * reach,
        [[0, 0, moss], [r * 0.32, 0.085, moss], [r * 0.24, dy * 0.67, tint], [0, dy * 1.34, light]],
        5, yaw(a).multiply(new THREE.Matrix4().makeRotationX(-0.41)));
    }
  }
}

function parkCactus(s, round, pose) {
  function pad(x, y, r, h, angle) {
    round(s, x, y, 0, [[0.42 * r, 0, moss], [r, 0.38 * h, grass], [r * 0.85, h * 0.82, grass],
      [0.56 * r, h * 0.967, leaf], [0, h, grass]], 9, lean(angle));
  }
  if (pose === 109) pad(0, 0, 0.567, 1.14, 0);
  else {
    pad(0, 0, 0.231, pose === 110 ? 0.953 : 1.467, 0);
    for (const side of [-1, 1]) {
      pad(0.07 * side, 0.296 + 0.093 * side, 0.143, 0.475, -side);
      pad(0.446 * side, 0.49 + 0.093 * side, 0.142, 0.671, -side * 0.093);
    }
    if (pose === 110) pad(0, 0.864, 0.156, 0.423, -0.25);
  }
  fruitlet(s, round, 0.074, pose === 109 ? 1.14 : pose === 110 ? 1.26 : 1.43, 0, 0.087, blossoms[0]);
}

function parkFern(s, round, pose) {
  const h = pose === 34 ? 0.59 : 0.49;
  for (let i = 0; i < 11; i++) {
    const a = pose + 2.4 * i;
    round(s, 0, 0, 0, [[0.037, 0, moss], [0.108, h * 0.56, grass], [0, h, leaf]], 4,
      yaw(a).multiply(lean(0.089 + i * 0.101)));
  }
}

function parkRock(s, round, pose) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4, r = (pose === 76 ? 0.557 : 0.164) / (1 + i * 0.68);
    const spread = i ? 0.456 : 0;
    round(s, Math.sin(a) * spread, 0, Math.cos(a) * spread, [[r, -0.054, shade], [r, r * 0.682, stone],
      [r * 0.64, r * 1.237, stone], [0, r * 1.46, stone]], 6, lean(Math.sin(a) * 0.43));
  }
}

function gardenUrn(s, round, pose) {
  round(s, 0, 0, 0, [[0.476, 0, stone], [0.467, 0.15, chalk], [0.213, 0.216, stone],
    [0.194, 0.484, stone], [0.36, 0.592, chalk], [0.552, 0.973, stone], [0.606, 1, chalk],
    [0.606, 1.144, chalk], [0.531, 1.144, stone], [0.51, 1.084, bark], [0, 1.084, bark]], 12);
  if (pose === 226) {
    round(s, 0, 1.08, 0, [[0.091, 0, oak], [0.079, 0.65, bark]], 7);
    fruitlet(s, round, 0, 1.808, 0, 0.494, grass);
  } else if (pose === 234) shrub(s, round, 51, 1.086);
}

function parkTrough(s, round, pose) {
  for (const side of [-1, 1]) {
    s.beam([side * 0.622, 0.34, 0], [0.062, 0.341, 0.347], oak, lean(-side * 0.113));
    for (let j = 0; j < 3; j++) s.beam([0, 0.119 + j * 0.224, side * 0.34],
      [0.656 + j * 0.025, 0.107, 0.058], j === 2 ? pine : oak);
  }
  s.beam([0, pose === 93 ? 0.093 : 0.51, 0], [0.561, 0.082, 0.324], bark);
  if (pose === 93) return;
  for (let i = -2; i <= 2; i++) for (const z of [-0.132, 0.132]) {
    fruitlet(s, round, i * 0.231, 0.658, z, 0.183, i % 2 ? grass : leaf);
    fruitlet(s, round, i * 0.236, 0.848 + 0.034 * Math.sin(i), z, 0.092, pose === 94 ? blossoms[3] : straw);
  }
}

export const commonModels = {
  grocerStall: (s, r, p, w, d) => shop(s, r, false, w, d),
  draperStall: (s, r, p, w, d) => shop(s, r, true, w, d),
  produceBox, linenLine, pondCurb, turfLanding, poolStatue, parkBench, forkHay, parkLogs, axeBlock, parkSign,
  parkShrub: (s, r, pose) => shrub(s, r, pose, 0),
  parkCypress, parkCactus, parkFern, parkRock, gardenUrn, parkTrough,
};

import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const turn = a => new THREE.Matrix4().makeRotationZ(a);
const [ink, frame, oak, gold, light, stone, plaster, slate, bronze, plum, crimson, moss] =
  [0x18191f, 0x392520, 0x835333, 0xd6a85d, 0xffdfa1, 0x858a91, 0xd8c49f, 0x344359,
    0x755033, 0x614062, 0x933238, 0x406450].map(rgb);
const roofs = [slate, bronze, plum, crimson];

// A pitched roof with closed gable ends, eaves and a projecting ridge.
function gable(s, x, y, w, d, h, roof) {
  const angle = Math.atan2(h, w), length = Math.hypot(w, h);
  for (const side of [-1, 1]) {
    s.tri([x - w * side, y, side * d], [x + w * side, y, side * d], [x, y + h, side * d], plaster);
    s.beam([x + side * w / 2, y + h / 2, 0], [length / 2 + 0.043, 0.046, d + 0.057], roof, turn(-side * angle));
    s.beam([x, y + 0.132, side * (d + 0.005)], [0.072, 0.09, 0.014], frame);
    s.beam([x, y + 0.139, side * (d + 0.014)], [0.044, 0.054, 0.009], light);
  }
  s.beam([x, y + h, 0], [0.055, 0.057, d + 0.079], frame);
}

function cottage(s, round, k) {
  const chapel = k >= 84, row = k >= 76 && k <= 79;
  const roof = chapel ? [crimson, slate, moss, plum][k - 84] : k >= 81 ? [crimson, bronze, slate][k - 81] : roofs[k % 4];
  const wall = k < 72 || chapel ? plaster : rgb(0xa97b56);
  const h = chapel ? 1.36 : row ? 1.22 : k < 72 ? 0.89 : 1.004;
  s.beam([0, 0.076, 0], [0.643, 0.076, 0.577], stone);
  s.beam([0, (h + 0.142) / 2, 0], [0.565, (h - 0.142) / 2, 0.519], wall);
  for (const a of [-1, 1]) {
    s.beam([0, h - 0.04, a * 0.526], [0.593, 0.046, 0.034], frame);
    for (const b of [-1, 1]) {
      s.beam([b * 0.54, h / 2, a * 0.5], [0.044, h / 2, 0.042], frame);
      s.beam([0.564 * b, 0.58, 0.226 * a], [0.026, 0.154, 0.103], frame);
      s.beam([0.584 * b, 0.58, 0.226 * a], [0.012, 0.115, 0.067], light);
      s.beam([0.345 * b, 0.553, 0.526 * a], [0.086, 0.129, 0.025], ink);
      s.beam([0.345 * b, 0.562, 0.548 * a], [0.055, 0.088, 0.01], light);
    }
  }
  s.beam([0, 0.421, 0.536], [0.168, 0.298, 0.041], frame);
  s.beam([0, 0.396, 0.573], [0.13, 0.254, 0.015], oak);
  s.beam([0.087, 0.382, 0.592], [0.019, 0.019, 0.018], gold);
  s.beam([0, 0.064, 0.622], [0.236, 0.064, 0.102], stone);
  if (row) {
    for (const a of [-1, 1]) gable(s, a * 0.309, h, 0.304, 0.532, 0.428, roof);
  } else gable(s, 0, h, 0.591, 0.532, chapel ? 0.836 : 0.577, roof);
  if (chapel) {
    s.beam([0, 1.97, 0.082], [0.159, 0.413, 0.16], stone);
    s.beam([0, 2.191, 0.245], [0.078, 0.116, 0.01], ink);
    round(s, 0, 2.352, 0.082, [[0, 0, ink], [0.277, 0, roof], [0, 0.528, roof]], 8);
    s.beam([0, 2.897, 0.082], [0.024, 0.184, 0.022], gold);
    s.beam([0, 2.972, 0.082], [0.097, 0.023, 0.022], gold);
  } else s.beam([0.401, h + 0.31, -0.29], [0.081, 0.35, 0.094], bronze);
}

function keep(s, round, k) {
  const [body, cap] = k === 184 ? [rgb(0x9edcfc), rgb(0x437abd)] :
    k === 186 ? [slate, ink] : k === 173 ? [gold, bronze] : [rgb(0xc5c3b9), k === 80 ? crimson : slate];
  const a = k === 80 ? 0.483 : 1, r = a * 0.347;
  s.beam([0, 0.827 * a, 0], [a, 0.827 * a, a], body);
  for (let i = -2; i <= 2; i++) for (const side of [-1, 1]) {
    s.beam([i * 0.304 * a, 1.705 * a, side * a], [0.086 * a, 0.142 * a, 0.102 * a], body);
    s.beam([side * a, 1.705 * a, i * 0.304 * a], [0.102 * a, 0.142 * a, 0.086 * a], body);
  }
  s.beam([0, 0.52 * a, 1.011 * a], [r, 0.52 * a, 0.044], frame);
  s.beam([0, 1.98 * a, 0], [0.443 * a, 0.37 * a, 0.443 * a], body);
  round(s, 0, 2.303 * a, 0, [[0, 0, ink], [0.684 * a, 0, cap], [0, 0.987 * a, cap]], 8);
  for (const x of [-a, a]) for (const z of [-a, a]) {
    round(s, x, 0, z, [[0, 0, stone], [r, 0, stone], [r, 0.26 * a, stone],
      [0.82 * r, 0.32 * a, body], [0.82 * r, 2 * a, body], [r, 2.03 * a, stone],
      [r, 2.14 * a, stone], [1.14 * r, 2.165 * a, cap], [0, 2.889 * a, cap]], 8);
    s.beam([x, a * 1.49, z * 1.282], [a * 0.055, a * 0.214, 0.012], ink);
  }
}

function grove(s, round, k) {
  const leaf = rgb(0x21482c), mid = rgb(0x346136), tip = rgb(0x679449);
  round(s, 0, 0, 0, [[0, 0, frame], [0.63, 0, frame], [0.719, 0.145, leaf],
    [0.657, 0.24, mid], [0, 0.24, k === 66 ? slate : mid]], 10);
  if (k === 66) round(s, 0, 0.242, 0, [[0.548, 0, rgb(0x386d84)], [0, 0.012, rgb(0x6299a2)]], 10);
  for (let i = 0; i < 6; i++) {
    const x = Math.cos(i * 2.4) * 0.386, z = Math.sin(i * 2.4) * 0.386;
    if (k === 66 && z > 0) continue;
    const h = 0.216 + (i % 3) * 0.105;
    round(s, x, 0.12, z, [[0, 0, oak], [0.091, 0, oak], [0.086, h, oak],
      [0.316, h - 0.092, leaf], [0.354, h + 0.179, mid], [0.234, h + 0.401, tip], [0, h + 0.486, tip]], 7);
  }
}

function mill(s, round) {
  round(s, 0, 0, 0, [[0, 0, frame], [0.594, 0, stone], [0.552, 0.179, plaster],
    [0.348, 1.449, plaster], [0.437, 1.484, crimson], [0, 1.966, crimson]], 10);
  s.beam([0, 0.33, 0.511], [0.154, 0.33, 0.045], oak);
  s.beam([0, 1.36, 0.46], [0.093, 0.093, 0.203], gold);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.532;
    s.beam([0.328 * Math.cos(a), 1.36 + 0.328 * Math.sin(a), 0.554], [0.359, 0.03, 0.039], frame, turn(a));
    s.beam([0.455 * Math.cos(a), 1.36 + 0.455 * Math.sin(a), 0.599], [0.23, 0.087, 0.017], plaster, turn(a));
  }
}

function fence(s) {
  for (let i = -2; i <= 2; i++) {
    const h = 1.286 - Math.abs(i) * 0.167;
    s.beam([i * 0.266, h / 2, 0], [0.111, h / 2, 0.094], oak);
  }
  for (const y of [0.266, 0.743]) s.beam([0, y, 0.104], [0.686, 0.062, 0.053], frame);
}

function inlay(s) {
  const edge = rgb(0x689d91), dark = rgb(0x183336), jade = rgb(0x27625c);
  s.beam([0, 0.014, 0], [0.608, 0.014, 1.371], dark);
  for (const side of [-1, 1]) {
    s.beam([side * 0.58, 0.034, 0], [0.026, 0.016, 1.357], edge);
    const slant = new THREE.Matrix4().makeRotationY(-side * 0.52);
    for (let i = 0; i < 8; i++) {
      s.beam([side * 0.276, 0.037, (i - 3.5) * 0.305], [0.242, 0.017, 0.122], i % 2 ? jade : moss, slant);
    }
  }
  s.beam([0, 0.039, 0], [0.043, 0.023, 1.354], edge);
  for (const z of [-1.326, 1.326]) s.beam([0, 0.038, z], [0.563, 0.015, 0.023], edge);
}

function pier(s) {
  const cap = rgb(0x698886), deep = rgb(0x233d38);
  // Three blocked cells form a stepped plinth with a short buttress
  // at either end. Courses narrow towards the overhanging capital.
  s.beam([0, 0.122, 0], [0.717, 0.122, 2.205], deep);
  s.beam([0, 0.314, 0], [0.693, 0.07, 2.149], cap);
  for (const side of [-1, 1]) {
    s.beam([0, 0.625, side * 1.321], [0.422, 0.251, 0.708], moss);
    s.beam([0, 0.958, side * 1.321], [0.493, 0.089, 0.735], cap);
    s.beam([0, 1.325, side * 1.05], [0.347, 0.62, 0.224], moss, new THREE.Matrix4().makeRotationX(-side * 0.63));
  }
  s.beam([0, 2.165, 0], [0.517, 1.784, 0.582], deep);
  for (let i = 0; i < 11; i++) {
    const y = 0.548 + i * 0.319, tint = i < 3 ? rgb(0x6b7439) : i < 8 ? moss : cap;
    const seam = i % 2 ? 0.139 : -0.139;
    for (const side of [-1, 1]) {
      s.beam([0.269 * side + seam / 2, y, 0], [0.264 - side * seam / 2, 0.152, 0.607], tint);
    }
  }
  for (const [y, h, w, tint] of [[3.972, 0.09, 0.6, deep], [4.153, 0.094, 0.66, moss],
    [4.33, 0.092, 0.72, cap]]) s.beam([0, y, 0], [w, h, w], tint);
}

function pick(s) {
  s.beam([0.146, 0.916, 0], [0.056, 0.84, 0.058], oak, turn(-0.184));
  s.beam([0, 0.174, 0], [0.178, 0.091, 0.112], ink);
  for (const side of [-1, 1]) {
    s.beam([side * 0.283, 0.202, 0], [0.158, 0.076, 0.081], slate, turn(side * 0.232));
    s.beam([side * 0.522, 0.132, 0], [0.151, 0.039, 0.056], stone, turn(-side * 0.75));
  }
}

// A full-height belfry in the hedge maze, a shorter one on the roofs.
// Both share the timber frame, suspended bell and courses of green slate.
function parishBell(s, round, k) {
  const base = k === 2 ? 1.1 : 0, jade = rgb(0x236162), copper = rgb(0x975721);
  if (base) {
    s.beam([0, 0.54, 0], [2.103, 0.54, 2.151], slate);
    for (let i = 0; i < 3; i++) s.beam([0, 0.18 + 0.36 * i, 0], [2.148, 0.023, 2.185], stone);
  }
  s.beam([0, base + 0.105, 0], [2.131, 0.105, 2.107], frame);
  for (const a of [-1, 1]) {
    s.beam([0, base + 2.381, a * 1.746], [2.048, 0.141, 0.133], oak);
    s.beam([a * 1.746, base + 2.381, 0], [0.133, 0.141, 2.048], oak);
    for (const b of [-1, 1]) {
      const x = a * 1.746, z = b * 1.746;
      s.beam([x, base + 1.245, z], [0.141, 1.245, 0.141], frame);
      for (const y of [0.312, 2.043]) s.beam([x, base + y, z], [0.176, 0.074, 0.176], bronze);
      s.beam([a * 1.395, base + 1.972, z], [0.54, 0.077, 0.081], oak, turn(-a * 0.775));
    }
  }
  s.beam([0, base + 2.344, 0], [1.753, 0.104, 0.158], frame);
  round(s, 0, base, 0, [[0.109, 2.34, bronze], [0.109, 2.07, gold], [0.41, 1.956, copper],
    [0.59, 1.678, gold], [0.66, 1.183, bronze], [0.876, 0.87, copper], [0.955, 0.794, gold],
    [0.955, 0.728, bronze], [0.856, 0.717, copper], [0.487, 1.353, frame], [0, 1.353, ink]].reverse(), 18);
  round(s, 0, base, 0, [[0.046, 1.367, frame], [0.052, 0.796, frame],
    [0.146, 0.643, bronze], [0.112, 0.528, gold], [0, 0.45, bronze]].reverse(), 10);
  // A square hipped roof, built in overlapping bevelled layers.
  for (let i = 0; i < 7; i++) {
    const w = 2.211 - i * 0.284;
    round(s, 0, base + 2.473 + i * 0.256, 0, [[0, 0, frame], [w * Math.SQRT2, 0, slate],
      [w * Math.SQRT2, 0.053, jade], [(w - 0.319) * Math.SQRT2, 0.327, i % 2 ? moss : jade],
      [0, 0.327, slate]], 4, new THREE.Matrix4().makeRotationY(Math.PI / 4));
  }
  s.beam([0, base + 4.365, 0], [0.24, 0.115, 0.24], stone);
  s.beam([0, base + 4.782, 0], [0.069, 0.398, 0.069], stone);
  s.beam([0, base + 4.922, 0], [0.27, 0.062, 0.077], stone);
}

function parishChimney(s) {
  s.beam([0, 1.52, 0], [0.474, 1.52, 0.49], plaster);
  for (const y of [0.13, 0.44, 2.904]) s.beam([0, y, 0], [0.598, 0.113, 0.61], stone);
  s.beam([0, 3.047, 0], [0.414, 0.028, 0.412], ink);
  for (const d of [-1, 1]) {
    s.beam([d * 0.456, 3.151, 0], [0.093, 0.149, 0.538], plaster);
    s.beam([0, 3.151, d * 0.456], [0.364, 0.149, 0.082], plaster);
  }
}

function parishSlate(s) {
  s.beam([0, 0.014, 0], [0.742, 0.014, 0.75], ink);
  for (const d of [-1, 1]) for (let i = 0; i < 5; i++) s.beam(
    [d * 0.357, 0.049, (i - 2) * 0.257], [0.341, 0.022, 0.118], i % 2 ? moss : slate,
    new THREE.Matrix4().makeRotationY(d * 0.36));
}

function parishTimber(s) {
  for (const d of [-1, 1]) {
    s.beam([0.375, 1.195, d * 1.364], [0.119, 1.195, 0.136], oak);
    for (const y of [0.16, 2.189]) s.beam([0.375, y, d * 1.326], [0.142, 0.064, 0.145], bronze);
    s.beam([0.375, 1.2, 0], [0.062, 0.092, 1.515], frame, new THREE.Matrix4().makeRotationX(d * 0.467));
  }
  for (const y of [0.52, 1.946]) s.beam([0.375, y, 0], [0.109, 0.116, 1.49], oak);
}


function parishShutter(s) {
  s.beam([0, 0.821, 0], [0.614, 0.821, 0.168], frame);
  for (const x of [-0.268, 0.268]) {
    s.beam([x, 0.818, 0.174], [0.24, 0.736, 0.031], ink);
    for (let i = 0; i < 6; i++) s.beam([x, 0.223 + 0.247 * i, 0.232],
      [0.225, 0.08, 0.055], oak, new THREE.Matrix4().makeRotationX(-0.35));
  }
}

function parishAwning(s) {
  for (let j = 0; j < 10; j++) {
    const z = 0.292 * (j - 4.5);
    s.beam([0, 0.46 - 0.262 * z, z], [0.832, 0.062, 0.166],
      j % 2 ? crimson : plum, new THREE.Matrix4().makeRotationX(0.225));
  }
  for (const d of [-1, 1]) s.beam([d * 0.718, 0.376, 0], [0.059, 0.054, 1.491],
    frame, new THREE.Matrix4().makeRotationX(0.256));
}

function parishPlinth(s) {
  s.beam([0, 0.615, 0], [0.334, 0.615, 0.335], stone);
  for (const y of [0.084, 1.14]) s.beam([0, y, 0], [0.463, 0.084, 0.468], plaster);
}

export const dioramaModels = { parishBell, parishChimney, parishSlate, parishTimber,
  parishShutter, parishAwning, parishPlinth, arcadePier: pier, slateInlay: inlay, toyFence: fence, toyGrove: grove, toyPond: grove, toyMill: mill,
  toyHouse: cottage, toyTerrace: cottage, toyKeep: keep, toyChapel: cottage, reefPick: pick };

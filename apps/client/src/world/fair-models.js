import * as THREE from 'three';

const rgb = value => new THREE.Color(value);
const [wine, crimson, pink, brass, gold, cream, white, leaf, teal, blue, lilac, brown, oak, ink] =
  [0x611728, 0xca3643, 0xec86bd, 0xa87537, 0xf6c65b, 0xf6dfc4, 0xe3e1ee, 0x4f824a,
    0x55c1cb, 0x3c6bbe, 0x9a5ba8, 0x583621, 0xa06944, 0x211d2a].map(rgb);
const bright = [crimson, gold, teal, lilac, pink, blue];
const tau = 2 * Math.PI;
const spin = a => new THREE.Matrix4().makeRotationZ(a);
const turn = a => new THREE.Matrix4().makeRotationY(-a);

function orb(s, round, x, y, z, r, h, tint, sides = 8) {
  round(s, x, y, z, [[0, -h, tint], [0.79 * r, -0.63 * h, tint], [r, 0, tint],
    [0.86 * r, 0.65 * h, tint], [0, h, tint]], sides);
}

function rod(s, a, b, radius, tint) {
  const d = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a));
  const half = d.length() / 2;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  s.beam(a.map((v, i) => (v + b[i]) / 2), [radius, half, radius], tint, new THREE.Matrix4().makeRotationFromQuaternion(q));
}

// Closed fabric panels and a scalloped hem, including the underside
// visible from the path. The pavilion has a deeper skirt than a parasol.
function canopy(s, r, h, rise, hem, tint, count, alternate = cream) {
  const point = (i, y, size) => [r * size * Math.cos(i * tau / count), y, r * size * Math.sin(i * tau / count)];
  for (let j = 0; j < count; j++) {
    const shade = j % 2 ? alternate : tint;
    for (const i of [j, j + 0.5]) {
      const a = point(i, h, 1), b = point(i + 0.5, h, 1);
      const c = point(i, h - hem * (i === j ? 0.45 : 1), 1);
      const d = point(i + 0.5, h - hem * (i === j ? 1 : 0.45), 1);
      s.tri(a, [0, h + rise, 0], b, shade);
      s.tri(a, b, [0, h - 0.07, 0], shade);
      s.tri(c, a, b, shade);
      s.tri(b, d, c, shade);
      s.tri(a, c, b, shade);
      s.tri(d, b, c, shade);
    }
  }
}

function balloon(s, round, style) {
  const bunch = style === 'balloonBunch';
  round(s, 0, 0, 0, [[0, 0, brown], [0.12, 0, brass], [0.09, 0.14, gold], [0, 0.15, brass]], 6);
  const tones = bunch ? [pink, blue, teal, gold, crimson, gold, blue] :
    style === 'blueBalloon' ? [blue, pink] : style === 'scarletBalloon' ? [crimson] : [gold, crimson];
  tones.forEach((tint, i) => {
    const a = i * 2.4, r = bunch ? 0.73 * Math.sqrt(i / 6) : 0.21;
    const x = Math.cos(a) * r, y = 2.31 - r * 0.48 - (i % 2 ? 0.48 : 0), z = Math.sin(a) * r * 0.68;
    rod(s, [0, 0.13, 0], [x, y - 0.42, z], 0.012, cream);
    round(s, x, y, z, [[0, -0.49, tint], [0.059, -0.49, tint], [0.024, -0.42, tint],
      [0.249, -0.221, tint], [0.322, 0.058, tint], [0.25, 0.292, tint], [0.131, 0.36, tint], [0, 0.371, tint]], 10);
    orb(s, round, x - 0.131, y + 0.18, z + 0.245, 0.039, 0.077, white, 6);
  });
}

function arch(s, round, style, pose, X) {
  const rose = style === 'roseBower', half = X - 0.69;
  const stem = (x, y, j) => {
    orb(s, round, x, y, 0, 0.39, 0.42, rose ? leaf : bright[j % 6]);
    for (const side of [-1, 1])
      orb(s, round, x + Math.sin(j * 2) * 0.12, y + 0.085, 0.284 * side,
        rose ? 0.137 : 0.235, rose ? 0.14 : 0.245, rose ? (j % 3 ? crimson : pink) : bright[(j + 2) % 6], 6);
  };
  for (const side of [-1, 1]) {
    const x = side * half;
    s.beam([x, 0.11, 0], [0.376, 0.11, 0.353], brass);
    for (let i = 0; i < 6; i++) stem(x, 0.51 + 0.481 * i, i + side + 2);
    if (!rose && pose === 4) for (let i = -1; i <= 1; i++)
      orb(s, round, x + 0.33 * i, 3.78 - 0.24 * Math.abs(i), i * 0.18, 0.313, 0.46, bright[i + 1]);
  }
  const count = Math.ceil(half * 4);
  for (let i = 0; i <= count; i++) {
    const u = 2 * i / count - 1;
    stem(half * u, 3.28 + (rose ? 0.99 : 0.51) * (1 - u * u), i);
  }
}

function turret(s, round, style, n) {
  const red = style === 'redTurret', rock = red ? oak : rgb(0xc6c7cb), shadow = red ? brown : rgb(0x80828a);
  const roof = red ? wine : rgb(0x29425a), height = 3.42 + (n - 5) * 0.87;
  const r = red ? 0.84 : 0.72;
  round(s, 0, 0, 0, [[0, 0, shadow], [r, 0, shadow], [r, 0.21, rock], [r - 0.075, 0.253, rock],
    [r - 0.075, height, rock], [r, height + 0.05, rock], [r, height + 0.165, shadow], [0, height + 0.17, shadow]], 8);
  for (let j = 1; j < height / 0.42; j++) {
    const y = j * 0.42;
    round(s, 0, y, 0, [[r - 0.076, -0.021, shadow], [r - 0.062, 0, shadow], [r - 0.076, 0.025, rock]], 8);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * tau / 8;
    const at = h => [(r - 0.056) * 0.93 * Math.cos(a), height - h, (r - 0.056) * 0.93 * Math.sin(a)];
    s.beam(at(0.412), [0.021, 0.343, 0.148], ink, turn(a));
    s.beam(at(0.744), [0.069, 0.052, 0.193], rock, turn(a));
  }
  for (let j = 0; j < 6; j++) {
    const w = (r + 0.19) * (1 - j / 6);
    round(s, 0, height + 0.158 + j * 0.245, 0, [[0, 0, roof], [w, 0, roof], [w, 0.05, roof],
      [Math.max(0, w - 0.16), 0.31, roof], [0, 0.312, roof]], 12);
  }
  orb(s, round, 0, height + 1.67, 0, 0.069, 0.121, brass);
}

function porcelain(s, round, style) {
  const pot = style === 'giantTeapot';
  const glaze = pot ? white : style === 'mintCup' ? rgb(0x85c283) : style === 'roseCup' ? pink : crimson;
  const rim = pot ? teal : brass;
  round(s, 0, 0, 0, pot ? [[0, 0, blue], [0.74, 0, blue], [0.71, 0.16, white], [0.96, 1.38, white],
    [0.82, 2.21, white], [0.86, 2.3, blue], [0.73, 2.38, white], [0.39, 2.53, white], [0, 2.55, blue]] :
    [[0, 0, glaze], [1.05, 0, glaze], [1.44, 0.18, white], [1.44, 0.27, glaze], [0.76, 0.23, glaze],
      [0.79, 0.37, rim], [1.13, 0.72, glaze], [1.26, 1.48, glaze], [1.24, 1.54, white],
      [1.15, 1.54, cream], [1.03, 0.83, white], [0.83, 0.59, white], [0, 0.59, glaze]], 24);
  let prev;
  for (let i = 0; i <= 10; i++) {
    const a = (i - 5) * Math.PI / 10;
    const p = [(pot ? 0.77 : 1.027) + 0.67 * Math.cos(a), (pot ? 1.42 : 1.02) + Math.sin(a) * (pot ? 0.69 : 0.373), 0];
    if (prev) rod(s, prev, p, 0.109, glaze);
    prev = p;
  }
  if (pot) {
    orb(s, round, 0, 2.63, 0, 0.154, 0.15, blue);
    rod(s, [-0.72, 1.01, 0], [-1.38, 1.72, 0], 0.21, white);
    round(s, -1.36, 1.59, 0, [[0.235, 0, white], [0.121, 0.69, white], [0.192, 1, teal], [0.137, 1, blue],
      [0, 0.9, ink]], 12, spin(0.32));
    for (let i = 0; i < 18; i++) orb(s, round, 0.939 * Math.cos(i * tau / 18), 1.62 + i % 2 * 0.187,
      0.939 * Math.sin(i * tau / 18), 0.058, 0.136, i % 2 ? teal : blue, 6);
  } else round(s, 0, 0.54, 0, [[0.07, 0, ink], [0.057, 0.67, ink], [0.33, 0.69, brass],
    [0.33, 0.75, cream], [0, 0.75, brass]]);
}

function flowers(s, round, x, y, z, pose) {
  const tint = [crimson, gold, teal, pink, lilac, white, pink, cream][pose % 8];
  orb(s, round, x, y, z, 0.53, 0.28, leaf);
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4, r = Math.sqrt(j / 10) * 0.49;
    const u = x + r * Math.cos(a), v = z + r * Math.sin(a), h = y + 0.31 - r * r * 0.8;
    orb(s, round, u, h, v, 0.125, 0.091, j % 4 ? tint : white, 6);
    orb(s, round, u, h + 0.073, v, 0.048, 0.042, gold, 5);
  }
}

function garden(s, round, style, pose, X) {
  if (style === 'fairBowl') {
    round(s, 0, 0, 0, [[0, 0, brown], [0.405, 0, brown], [0.535, 0.37, oak], [0.596, 0.39, brass],
      [0.596, 0.471, brass], [0.524, 0.492, brown], [0, 0.44, brown]]);
    flowers(s, round, 0, 0.531, 0, pose);
  } else if (style === 'fairBench') {
    for (const x of [0.213 - X, X - 0.213]) {
      for (const z of [-0.367, 0.367]) s.beam([x, 0.317, z], [0.064, 0.317, 0.064], ink);
      s.beam([x, 0.581, 0], [0.081, 0.052, 0.45], ink);
      s.beam([x, 0.985, -0.388], [0.06, 0.437, 0.061], ink);
      orb(s, round, x, 1.446, -0.388, 0.077, 0.109, gold);
    }
    for (const i of [-1, 0, 1]) {
      s.beam([0, 0.691, i * 0.291], [X, 0.053, 0.137], oak);
      s.beam([0, 1.108 + i * 0.202, -0.269], [X, 0.088, 0.057], oak);
    }
  } else if (style === 'pinkParasol') {
    round(s, 0, 0, 0, [[0, 0, brown], [0.646, 0, brown], [0.632, 0.127, oak], [0.18, 0.318, oak],
      [0.147, 0.871, brown], [1.558, 0.893, brown], [1.558, 1.009, oak], [0.048, 1.024, oak],
      [0.042, 3.586, brass], [0, 3.62, gold]], 20);
    canopy(s, 2.085, 2.688, 0.846, 0.198, pink, 10);
    for (let i = 0; i < 10; i++) rod(s, [0, 2.22, 0], [1.5 * Math.cos(i * tau / 10), 2.675, 1.5 * Math.sin(i * tau / 10)], 0.028, brass);
  }
}

function cart(s, round, style, pose, X, Z) {
  const barrow = style === 'flowerBarrow', corn = style === 'cornCart';
  const candy = style === 'candyCart', pastry = style === 'pastryCart', soda = style === 'sodaCart';
  const w = X - (barrow ? 0.458 : 0.169), d = Math.min(0.811, Z - 0.173);
  s.beam([0, 0.871, 0], [w, 0.313, d], corn ? wine : brown);
  for (const y of [0.609, 1.184]) s.beam([0, y, 0], [w + 0.045, 0.061, d + 0.038], brass);
  for (const side of [-1, 1]) for (const sign of [-1, 1]) {
    const x = side * w * 0.71, z = sign * (d + 0.085);
    round(s, x, 0.525, z, [[0.44, -0.081, brown], [0.525, -0.08, brass], [0.525, 0.08, oak],
      [0.44, 0.08, brass], [0.44, -0.081, brown]], 16, new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (let i = 0; i < 5; i++) s.beam([x, 0.526, z], [0.457, 0.033, 0.034], oak, spin(i * Math.PI / 5));
    orb(s, round, x, 0.526, z, 0.109, 0.109, gold);
    if (!barrow && !soda) s.beam([side * (w - 0.085), 1.871, sign * (d - 0.094)], [0.052, 0.679, 0.054], brown);
  }
  if (barrow) {
    for (const z of [-0.38, 0.38]) s.beam([0.98, 0.93, z], [0.463, 0.057, 0.053], oak);
  } else if (!soda) for (let i = 0; i < 11; i++) {
    const x = X * ((2 * i + 1) / 11 - 1), c = i % 2 ? cream : corn || candy ? crimson : pastry ? oak : blue;
    s.beam([x, 2.532, 0], [X / 11, 0.076, d + 0.14], c);
    for (const z of [d + 0.09, -d - 0.09]) s.beam([x, 2.36, z], [X / 11, 0.174, 0.044], c);
  }
  if (candy || soda || pastry) {
    s.beam([0, 1.225, 0], [w, 0.051, d], oak);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.413, tint = bright[i];
      if (pastry) {
        for (let k = -1; k <= 1; k++) orb(s, round, x, 1.396, k * 0.29, 0.164, 0.137, i % 2 ? brass : cream);
      } else {
        round(s, x, 1.276, 0, [[0, 0, ink], [0.17, 0, tint], [0.17, 0.119, tint], [0.171, 0.12, cream],
          [0.171, 0.286, cream], [0.17, 0.287, tint], [0.168, 0.368, tint], [0.071, 0.431, tint],
          [0.074, 0.518, gold], [0, 0.518, gold]], 9);
      }
    }
    if (pose === 18) for (let k = -1; k <= 1; k++) {
      const a = [w + k * 0.205, 2.974 - Math.abs(k) * 0.219, -0.32];
      rod(s, [w - 0.08, 1.33, -0.32], a, 0.014, brass);
      orb(s, round, ...a, 0.189, 0.232, [blue, crimson, leaf][k + 1]);
    }
  } else if (corn) {
    for (const side of [-1, 1]) {
      for (const h of [0.709, 1.062]) s.beam([0, h, side * (d + 0.021)], [0.925, 0.016, 0.02], gold);
      for (const x of [-0.67, 0, 0.67])
        s.beam([x, 0.885, side * (d + 0.023)], [0.087, 0.087, 0.021], gold, spin(Math.PI / 4));
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.672;
      round(s, x, 1.19, 0, [[0.178, 0, crimson], [0.214, 0.24, white], [0.239, 0.31, crimson], [0.259, 0.47, crimson]], 8);
      for (let j = 0; j < 9; j++) orb(s, round, x + Math.sin(j * 2.4) * 0.167, 1.693 + 0.084 * Math.cos(j),
        Math.cos(j * 2.4) * 0.15, 0.097, 0.113, j % 3 ? cream : gold, 5);
    }
  } else for (const i of [-1, 0, 1]) flowers(s, round, w * 0.66 * i, 1.26, 0, 5 + i);
}

function pavilion(s, round, style, pose, X, Z) {
  // Fit the ellipse to the solid rows. The two transparent back rows
  // are perspective art and the player can stand in those cells.
  const start = s.pos.length;
  for (let i = 0; i < 24; i++) {
    const tint = Math.floor(i / 2) % 2 ? cream : crimson, a = (i + 0.5) * tau / 24;
    s.beam([0.934 * X * Math.cos(a), 1.646, 0.934 * X * Math.sin(a)], [0.066, 1.646, 0.124 * X], tint, turn(a));
    const p = (t, y) => [0.979 * X * Math.cos(t), y, 0.979 * X * Math.sin(t)];
    s.tri(p(a - 0.13, 3.05), p(a + 0.13, 3.05), p(a, 2.632), tint === cream ? wine : cream);
  }
  canopy(s, X, 3.246, 1.974, 0.28, crimson, 12);
  const n = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i + 2] *= Z / X;
    n.fromArray(s.nor, i);
    n.z *= X / Z;
    n.normalize().toArray(s.nor, i);
  }
  orb(s, round, 0, 5.211, 0, 0.146, 0.228, gold);
}

// A carved horse and its pole turn together on the static ride.
function horse(s, a, r, y, saddle) {
  const point = (x, h, z) => [Math.cos(a) * (r + z) - Math.sin(a) * x, h + y, Math.sin(a) * (r + z) + Math.cos(a) * x];
  const bar = (p, q, radius, c) => rod(s, point(...p), point(...q), radius, c);
  bar([-0.51, 0, 0], [0.44, 0.055, 0], 0.227, cream);
  bar([0.356, 0.09, 0], [0.637, 0.664, 0], 0.174, cream);
  bar([0.512, 0.68, 0], [0.969, 0.508, 0], 0.126, cream);
  bar([0.22, 0.261, 0], [0.514, 0.786, 0], 0.085, brass);
  bar([-0.424, 0.142, 0], [-0.931, -0.344, 0], 0.089, brass);
  bar([-0.955, -0.292, 0], [-1.121, -0.331, 0], 0.066, brass);
  for (const sign of [-1, 1]) {
    bar([0.559, 0.691, sign * 0.084], [0.578, 0.91, sign * 0.091], 0.046, cream);
    s.beam(point(0.718, 0.67, sign * 0.134), [0.032, 0.029, 0.033], ink);
    for (const side of [-1, 1]) {
      const z = sign * 0.149, knee = [side * 0.503 + sign * 0.088, -0.382 + 0.143 * side, z];
      const hoof = [side * (0.674 + sign * 0.132), -0.693 + side * 0.095, z];
      bar([side * 0.333, 0, z], knee, 0.086, cream);
      bar(knee, hoof, 0.057, cream);
      s.beam(point(...hoof), [0.088, 0.071, 0.077], brown);
    }
  }
  s.beam(point(-0.091, 0.191, 0), [0.289, 0.105, 0.274], saddle, turn(a + Math.PI / 2));
}

function roundabout(s, round, style, pose, X, Z) {
  const r = Math.min(X, Z);
  round(s, 0, 0, 0, [[0, 0, brown], [r, 0, oak], [r, 0.154, gold], [r - 0.07, 0.372, wine],
    [r, 0.445, gold], [0.92, 0.45, oak], [0.81, 0.612, brass], [0.751, 0.72, crimson],
    [0.751, 3.75, wine], [0.892, 3.91, gold], [0.91, 4.23, brass]], 32);
  for (let i = 0; i < 32; i++) {
    const a = tau * i / 32, x = Math.cos(a), z = Math.sin(a);
    s.beam([x * (r - 0.089), 0.838, z * (r - 0.089)], [0.041, 0.401, 0.041], brass);
    s.beam([x * (r - 0.102), 1.238, z * (r - 0.102)], [0.055, 0.047, r * 0.103], gold, turn(a));
    orb(s, round, x * (r - 0.025), 3.927, z * (r - 0.025), 0.119, 0.124, i % 2 ? gold : teal, 6);
    if (i % 4) continue;
    s.beam([x * (r - 0.956), 2.21, z * (r - 0.956)], [0.041, 1.784, 0.041], gold);
    horse(s, a, r - 0.956, i % 8 ? 1.856 : 2.25, i % 8 ? blue : crimson);
  }
  round(s, 0, 3.712, 0, [[r, 0, brass], [r, 0.099, gold], [r - 0.05, 0.416, wine],
    [r + 0.04, 0.454, gold], [r + 0.04, 0.527, brass]], 32);
  canopy(s, r + 0.05, 4.243, 1.94, 0.173, crimson, 16);
  orb(s, round, 0, 6.214, 0, 0.183, 0.293, gold);
}

function willow(s, round) {
  round(s, 0, 0, 0, [[0, 0, brown], [1.354, 0, ink], [1.362, 0.21, oak],
    [1.319, 0.28, cream], [1.171, 0.28, brass], [1.162, 0.209, leaf], [0, 0.209, leaf]], 18);
  round(s, 0, 0.18, 0, [[0.46, 0, brown], [0.244, 0.54, oak], [0.2, 2.214, brown],
    [0.123, 3.87, oak], [0, 4.1, brown]], 9);
  for (let i = 0; i < 9; i++) {
    const a = 2.4 * i, dx = Math.cos(a), dz = Math.sin(a);
    const y = 3.73 + 0.43 * (i % 3), out = i < 5 ? 1.9 : 1.17;
    rod(s, [0, 1.73 + i * 0.14, 0], [out * dx, y, out * dz], 0.09, oak);
    for (let j = 0; j < 5; j++) {
      const t = j * 0.25, r = out * (0.62 + t * 0.55);
      orb(s, round, dx * r, y + 0.51 - 1.802 * t * t, dz * r, 0.751 - t * 0.432, 0.672,
        j % 2 ? leaf : rgb(0x417443), 7);
    }
  }
  orb(s, round, 0, 4.27, 0, 1.22, 0.93, leaf);
}

function knight(s, round, style) {
  const facing = style === 'leftKnight' ? 1 : -1;
  const slate = rgb(0x75717a), grey = rgb(0xada8a9), deep = rgb(0x46414c);
  for (const [h, w, c] of [[0.09, 1.29, deep], [0.232, 1.16, slate], [0.389, 1.21, grey]])
    s.beam([0, h, 0], [w, 0.091, w * 0.516], c);
  for (const side of [-1, 1]) {
    const x = side * 0.37;
    s.beam([x, 0.575, 0.084], [0.178, 0.11, 0.257], deep);
    rod(s, [x, 0.59, 0], [x, 1.182, 0.075], 0.129, slate);
    rod(s, [x, 1.15, 0.057], [x / 2, 1.7, 0], 0.171, grey);
    orb(s, round, x, 1.18, 0.091, 0.191, 0.197, grey);
    orb(s, round, x * 1.11, 2.49, 0, 0.262, 0.225, grey);
    const hand = [x * 0.87, 2.167 + facing * side * 0.36, 0.422];
    rod(s, [x, 2.44, 0], [x * 1.56, 2.01, 0.184], 0.105, slate);
    rod(s, [x * 1.56, 2.01, 0.184], hand, 0.121, grey);
    orb(s, round, ...hand, 0.132, 0.146, deep);
  }
  round(s, 0, 1.452, 0, [[0.491, 0, deep], [0.338, 0.366, slate], [0.426, 0.78, grey],
    [0.389, 1.093, slate], [0.149, 1.22, grey]], 8);
  round(s, 0, 2.6, 0, [[0.225, 0, deep], [0.287, 0.244, slate], [0.289, 0.307, ink],
    [0.314, 0.339, grey], [0.241, 0.498, slate], [0, 0.613, grey]], 10);
  rod(s, [-1.126 * facing, 0.926, 0.462], [0.984 * facing, 3.269, 0.462], 0.037, deep);
  rod(s, [0.857 * facing, 3.123, 0.462], [1.277 * facing, 3.574, 0.462], 0.083, grey);
}

function ride(s, round, style) {
  const swing = style === 'swingRide', color = swing ? lilac : crimson, r = 5.86;
  const column = (x, z, scale) => {
    round(s, x, 0, z, [[0, 0, ink], [1.07 * scale, 0, ink], [1.07 * scale, 0.17, brass],
      [0.967 * scale, 0.33, brown], [0.85 * scale, 0.51, gold], [0.775 * scale, 1.26, color],
      [0.592 * scale, 2.48, color], [0.786 * scale, 4.19, color], [0.704 * scale, 5.77, color],
      [0.822 * scale, 5.899, brass], [0, 6, gold]], 16);
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      const pt = (d, h) => [Math.cos(a) * d * scale + x, h, Math.sin(a) * d * scale + z];
      const line = [pt(0.85, 0.51), pt(0.775, 1.26), pt(0.592, 2.48), pt(0.786, 4.19), pt(0.704, 5.77)];
      for (let j = 1; j < line.length; j++) rod(s, line[j - 1], line[j], 0.089, swing ? gold : leaf);
    }
  };
  column(0, 0, swing ? 1.42 : 0.95);
  if (!swing) {
    for (const a of [-3.81, 3.81]) column(a, 0.78, 0.98);
    column(0, 5.25, 0.94);
    s.beam([0, 5.968, 2.907], [0.16, 0.113, 2.944], brass);
    s.beam([0, 5.968, 0.78], [4.05, 0.108, 0.154], brass);
  }
  canopy(s, r, 6.11, 2.622, 0.333, color, 24, swing ? gold : cream);
  for (let i = 0; i < 32; i++) {
    const a = tau * i / 32, x = Math.cos(a), z = Math.sin(a);
    s.beam([x * 5.79, 5.909, z * 5.79], [0.098, 0.122, 0.577], brass, turn(a));
    orb(s, round, x * r, 5.901, z * r, 0.143, 0.151, i % 2 ? teal : gold);
    if (!swing || i % 4) continue;
    const px = 3.615 * x, pz = 3.615 * z, tint = i % 8 ? pink : brass;
    for (const side of [-0.469, 0.469])
      rod(s, [px - side * z, 2.02, pz + side * x], [px - side * z, 7.15, pz + side * x], 0.027, ink);
    s.beam([px, 1.976, pz], [0.431, 0.096, 0.51], tint, turn(a));
    s.beam([px - 0.351 * x, 2.407, pz - 0.351 * z], [0.072, 0.414, 0.511], tint, turn(a));
  }
  orb(s, round, 0, 8.724, 0, 0.211, 0.298, gold);
}

function terrace(s, round, style, pose) {
  if (style === 'beachParasol' && pose !== 147) {
    for (const d of [-1, 1]) {
      const x = d * 1.574;
      for (const a of [-0.334, 0.334]) for (const z of [-0.341, 0.341])
        s.beam([x + a, 0.305, z], [0.049, 0.305, 0.048], brown);
      s.beam([x, 0.592, 0], [0.449, 0.063, 0.442], oak);
      s.beam([x, 0.711, 0], [0.436, 0.071, 0.424], pose === 151 && d > 0 ? blue : cream);
      for (let j = -2; j <= 2; j++)
        s.beam([x + d * 0.415, 1.034, j * 0.16], [0.056, 0.419, 0.062], oak, spin(-d * 0.146));
      s.beam([x + d * 0.473, 1.415, 0], [0.073, 0.063, 0.456], brass);
    }
  }
  if (style === 'cafeChair') {
    const tint = [241, 242, 249].includes(pose) ? pink : pose === 244 ? teal : white;
    const side = [242, 244, 250].includes(pose) ? -1 : 1;
    for (const x of [-0.345, 0.345]) for (const z of [-0.338, 0.338])
      s.beam([x, 0.287, z], [0.047, 0.287, 0.044], ink);
    s.beam([0, 0.585, 0], [0.454, 0.097, 0.427], tint);
    for (let i = -2; i <= 2; i++)
      s.beam([side * 0.432, 0.982, i * 0.163], [0.073, 0.471 - i * i * 0.015, 0.079], tint, spin(-side * 0.134));
    return;
  }
  if (style === 'roseTrellis') {
    for (let i = 0; i < 5; i++) s.beam([0, 0.108 + i * 0.219, 0], [0.691, 0.105, 1.192], i % 2 ? wine : brown);
    for (const side of [-1, 1]) {
      s.beam([side * 0.643, 1.858, 0], [0.057, 0.83, 0.054], oak);
      s.beam([0, 1.87, side * 0.052], [0.034, 0.971, 0.037], brass, spin(0.623 * side));
    }
    s.beam([0, 2.665, 0], [0.7, 0.055, 0.062], oak);
    for (let i = -1; i <= 1; i++) flowers(s, round, i * 0.114, 1.342, i * 0.591, pose + i);
    for (let i = 0; i < 9; i++) {
      const x = 0.42 * Math.sin(i * 2.41), y = 1.43 + i * 0.134;
      orb(s, round, x, y, 0, 0.198, 0.222, leaf);
      orb(s, round, x, y, 0.145, 0.132, 0.11, bright[i % 4]);
    }
    return;
  }
  if (style === 'ochreTent') {
    const tint = rgb(0x94512c);
    for (let i = 0; i < 32; i++) {
      if (i === 7 || i === 8) continue;
      const a = (i + 0.5) * tau / 32;
      s.beam([3.46 * Math.cos(a), 1.551, 2.68 * Math.sin(a)], [0.109, 1.551, 0.358],
        (i >> 1) % 2 ? cream : tint, turn(a));
    }
    for (const x of [-0.872, 0.872]) s.beam([x, 1.591, 2.711], [0.15, 1.591, 0.195], oak);
    s.beam([0, 2.836, 2.782], [1.036, 0.284, 0.146], tint);
    canopy(s, 3.715, 3.128, 2.029, 0.314, tint, 16);
    s.beam([0, 5.391, 0], [0.037, 0.405, 0.039], brass);
    s.beam([0.338, 5.622, 0], [0.337, 0.144, 0.026], tint);
    return;
  }
  const tint = style === 'beachParasol' ? white : [leaf, crimson, blue, gold][(pose - 133) / 32];
  round(s, 0, 0, 0, [[0, 0, ink], [0.414, 0, ink], [0.423, 0.154, brass], [0.137, 0.237, ink],
    [0.133, 0.895, ink], [1.081, 0.903, brown], [1.102, 1.026, brass], [0.065, 1.03, white],
    [0.06, 3.525, ink], [0, 3.537, brass]], 16);
  canopy(s, 2.104, 2.611, 0.889, 0.256, tint, 12);
  for (let i = 0; i < 12; i++) rod(s, [0, 2.22, 0], [2.089 * Math.cos(tau * i / 12), 2.611, 2.089 * Math.sin(tau * i / 12)], 0.025, brass);
}

function rack(s, round, style, pose, X) {
  if (style === 'waysideCross') {
    s.beam([0, 1.68, 0], [0.133, 1.68, 0.12], oak);
    s.beam([0, 2.05, 0], [1.16, 0.129, 0.133], oak);
    for (const y of [0.23, 2.05, 3.24]) s.beam([0, y, 0], [0.152, 0.068, 0.152], brass);
    return;
  }
  if (style === 'pastureRail') {
    for (const h of [0.31, 0.87]) s.beam([0, h, 0], [0.75, 0.063, 0.047], oak);
    for (const d of [-1, 1]) s.beam([d * 0.677, 0.545, 0], [0.07, 0.545, 0.088], brown);
    return;
  }
  const straw = style === 'strawRack';
  for (const z of [-1.63, 0, 1.63]) {
    for (const d of [-1, 1]) {
      s.beam([d * (X - 0.087), 1.105, z], [0.054, 1.105, 0.056], brown);
      s.beam([0, 1.28 + d * 0.788, z], [X, 0.062, 0.083], oak);
    }
    if (straw) {
      for (let j = -3; j <= 3; j++)
        s.beam([j * 0.156, 1.282, z + 0.121], [0.086, 0.806, 0.168],
          j % 2 ? gold : rgb(0xbb8534), spin(-0.023 * j));
      for (const h of [0.841, 1.741]) s.beam([0, h, z + 0.173], [0.594, 0.029, 0.138], brown);
    } else {
      for (let j = -1; j <= 1; j++) {
        const x = j * X * 0.591;
        rod(s, [x, 2.09, z], [x, 0.514, z], 0.032, leaf);
        for (let n = 0; n < 5; n++) {
          const y = 1.889 - n * 0.287, side = n % 2 ? 1 : -1;
          s.beam([x + side * 0.087, y, z], [0.146, 0.064, 0.112], leaf, spin(side * 0.659));
          if ((n + j + pose) % 2) orb(s, round, x, y - 0.061, z + 0.087, 0.102, 0.123,
            pose >= 82 ? crimson : rgb(0x8fa444), 6);
        }
      }
    }
  }
  for (const side of [-1, 1]) s.beam([side * (X - 0.087), 2.151, 0], [0.05, 0.046, 1.699], oak);
}

function confectionery(s, round, style, pose) {
  if (style === 'fairCounter') {
    // One cabinet per segment, with a continuous worktop across the run.
    s.beam([0, 0.416, 0], [0.737, 0.416, 0.553], brown);
    s.beam([0, 0.86, 0], [0.75, 0.058, 0.62], brass);
    s.beam([0, 0.943, 0], [0.75, 0.038, 0.625], cream);
    for (const side of [-1, 1]) {
      for (const y of [0.271, 0.626]) {
        s.beam([0, y, side * 0.556], [0.648, 0.153, 0.031], oak);
        s.beam([0, y, side * 0.605], [0.152, 0.034, 0.042], brass);
      }
      s.beam([side * 0.689, 0.425, 0], [0.04, 0.396, 0.59], brass);
    }
    if (pose === 39 || pose === 40) {
      s.beam([0, 1.118, 0], [0.292, 0.138, 0.245], brown);
      s.beam([0, 1.278, 0], [0.318, 0.046, 0.264], brass);
      s.beam([0, 1.119, 0.253], [0.113, 0.025, 0.029], gold);
    }
    return;
  }
  // A vendor can stand on this cell. Keep the tray below their feet.
  round(s, 0, 0, 0, [[0, 0, brown], [0.471, 0, oak], [0.54, 0.092, brass],
    [0.459, 0.102, gold], [0, 0.068, cream]], 16);
  for (let j = 0; j < 3; j++) {
    const a = tau * j / 3, x = Math.cos(a) * 0.228, z = Math.sin(a) * 0.228;
    if (pose === 219) {
      round(s, x, 0.116, z, [[0.062, -0.048, brown], [0.151, -0.048, oak], [0.183, 0, oak],
        [0.153, 0.064, crimson], [0.076, 0.071, pink], [0.062, -0.048, brown]], 10);
    } else {
      orb(s, round, x, 0.119, z, 0.189, 0.064, gold);
      for (const d of [-1, 1]) orb(s, round, x + d * 0.061, 0.175, z, 0.029, 0.015, brown, 5);
    }
  }
}

function fixtures(s, round, style) {
  if (style === 'fairWell') {
    round(s, 0, 0, 0, [[0, 0, ink], [0.65, 0, brown], [0.62, 0.775, oak],
      [0.663, 0.807, brass], [0.664, 0.928, brass], [0.524, 0.929, oak], [0.51, 0.337, ink], [0, 0.33, ink]], 16);
    for (const side of [-1, 1]) {
      s.beam([0.562 * side, 1.061, 0], [0.063, 1.061, 0.065], brown);
      s.beam([side * 0.345, 2.143, 0], [0.441, 0.073, 0.645], wine, spin(-side * 0.493));
    }
    s.beam([0, 1.713, 0], [0.692, 0.047, 0.047], brass);
    s.beam([0, 1.062, 0], [0.016, 0.674, 0.016], cream);
  } else if (style === 'puppetStage') {
    s.beam([0, 0.394, 0], [0.692, 0.394, 0.639], brown);
    s.beam([0, 1.463, -0.556], [0.677, 0.782, 0.073], ink);
    for (const side of [-1, 1]) {
      s.beam([0.634 * side, 1.468, 0.51], [0.058, 0.824, 0.068], brass);
      for (let j = 0; j < 3; j++)
        s.beam([side * (0.52 - j * 0.081), 1.436, 0.419 + (j % 2) * 0.053], [0.052, 0.658, 0.093], j % 2 ? wine : crimson);
    }
    s.beam([0, 2.19, 0], [0.702, 0.191, 0.653], wine);
    s.beam([0, 2.015, 0.655], [0.706, 0.028, 0.037], gold);
    orb(s, round, 0, 2.243, 0.651, 0.127, 0.118, gold);
  } else {
    const rock = rgb(0x858080), dark = rgb(0x4c484a);
    for (const [y, h, r] of [[0.1, 0.1, 0.674], [1.012, 0.825, 0.54], [1.93, 0.107, 0.685]])
      s.beam([0, y, 0], [r, h, r], rock);
    orb(s, round, 0, 2.414, 0, 0.429, 0.449, dark);
    orb(s, round, 0, 2.828, 0.144, 0.322, 0.321, rock);
    orb(s, round, 0, 2.758, 0.409, 0.214, 0.128, dark);
    for (const side of [-1, 1]) {
      s.beam([0.49 * side, 2.603, -0.16], [0.17, 0.547, 0.264], rock, spin(-side * 0.327));
      orb(s, round, 0.289 * side, 2.232, 0.39, 0.178, 0.29, rock);
      orb(s, round, 0.131 * side, 2.891, 0.441, 0.043, 0.059, ink);
      s.beam([0.184 * side, 3.085, 0.083], [0.056, 0.169, 0.077], dark, spin(-side * 0.347));
    }
  }
}

export const fairModels = {
  beachParasol: terrace, strawRack: rack, vineRack: rack, waysideCross: rack, pastureRail: rack,
  fairCounter: confectionery, biscuitTray: confectionery,
  fairWell: fixtures, puppetStage: fixtures, stoneBeast: fixtures,
  crownRide: ride, swingRide: ride, cafeParasol: terrace, cafeChair: terrace, ochreTent: terrace, roseTrellis: terrace,
  candyCart: cart, pastryCart: cart, sodaCart: cart,
  blueBalloon: balloon, goldBalloon: balloon, scarletBalloon: balloon, balloonBunch: balloon,
  balloonGate: arch, roseBower: arch, whiteTurret: turret, redTurret: turret,
  roseCup: porcelain, scarletCup: porcelain, mintCup: porcelain, giantTeapot: porcelain,
  fairBowl: garden, pinkParasol: garden, fairBench: garden, redPavilion: pavilion,
  cornCart: cart, flowerCart: cart, flowerBarrow: cart, roundabout,
  fairWillow: willow, leftKnight: knight, rightKnight: knight,
};

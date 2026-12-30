import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const iron = rgb(0x343236), black = rgb(0x1a1b1c), grey = rgb(0x636366);
const ochre = rgb(0xb6a67c), chalk = rgb(0xe2d6b3), sand = rgb(0x97876a);
const snow = rgb(0xe1efff), frost = rgb(0x89a6cb), timber = rgb(0x705537);
const oak = [0x97724d, 0xae8960, 0x846747, 0xc49f72].map(rgb);
const old = [0x4c473a, 0x3e392e, 0x635747, 0x504737].map(rgb);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const spin = a => new THREE.Matrix4().makeRotationZ(a);

function snowParapet(s, side, x = 0, base = 0, z = 0) {
  for (const u of [-0.663, 0.663]) {
    s.beam([x + u, base + 0.49, z], [0.085, 0.49, 0.091], timber);
    s.beam([x + u, base + 0.2, z], [0.087, 0.046, 0.104], iron);
  }
  for (const h of [0.32, 0.91]) {
    s.beam([x, base + h, z], [0.749, 0.074, 0.112], oak[1]);
    s.beam([x, base + h + 0.097, z], [0.749, 0.036, 0.119], snow);
  }
  for (let j = -2; j <= 2; j++)
    s.beam([x + j * 0.243, base + 0.613, z - side * 0.031], [0.037, 0.24, 0.034], timber);
}

function snowAwning(s) {
  for (const x of [-1.24, 1.24]) {
    s.beam([x, 1.276, 0.46], [0.099, 1.276, 0.103], timber);
    s.beam([x, 0.158, 0.46], [0.205, 0.158, 0.208], oak[2]);
    for (const y of [0.31, 2.29]) s.beam([x, y, 0.46], [0.139, 0.071, 0.14], iron);
    s.beam([x, 2.61, -0.087], [0.094, 0.095, 0.755], oak[0], tilt(0.32));
    s.beam([x, 2.14, 0.07], [0.081, 0.567, 0.079], timber, tilt(-0.72));
  }
  s.beam([0, 2.374, 0.483], [1.424, 0.078, 0.109], oak[1]);
  s.beam([0, 2.793, -0.682], [1.432, 0.091, 0.083], oak[2]);
  // The cloth sags slightly between the two rafters. Close both
  // surfaces so the underside also reads from the street.
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.321, h = 2.683 + 0.008 * i * i;
    const cloth = Math.abs(i) === 4 ? frost : i % 2 ? snow : rgb(0xc5d7eb);
    s.beam([x, h, -0.028], [0.161, 0.043, 0.775], cloth, tilt(0.32));
    s.beam([x, h - 0.357, 0.691], [0.161, 0.143, 0.043], cloth);
    s.beam([x, h - 0.483, 0.698], [0.161, 0.022, 0.045], frost);
  }
}

function snowBaluster(s, k) {
  for (let i = -2; i <= 2; i++) {
    const end = (k === 201 && i === -2) || (k === 203 && i === 2);
    const r = end ? 0.092 : 0.051;
    s.beam([i * 0.307, 0.457, 0], [r, 0.457, r], i % 2 ? timber : oak[2]);
    if (end) s.beam([i * 0.307, 0.166, 0], [0.107, 0.044, 0.107], iron);
  }
  s.beam([0, 0.896, 0], [0.749, 0.071, 0.104], timber);
  s.beam([0, 0.995, 0], [0.749, 0.048, 0.132], snow);
  for (let i = -2; i <= 2; i++)
    s.beam([i * 0.248, 0.932, 0.118], [0.038, 0.071 + (i & 1) * 0.044, 0.021], frost);
}

function snowFence(s, k) {
  const side = k === 80 || k === 82, corner = k === 88 || k === 90;
  const dir = k === 90 ? -1 : 1;
  for (const u of [-0.636, 0.636]) {
    if (corner && u > 0) continue;
    const x = side || corner ? 0 : u, z = side || corner ? u : 0;
    s.beam([x, 0.535, z], [0.078, 0.535, 0.078], timber);
    s.beam([x, 1.08, z], [0.097, 0.056, 0.097], snow);
  }
  if (corner) s.beam([0, 0.535, 0], [0.081, 0.535, 0.081], oak[1]);
  const half = corner ? 0.375 : 0.75;
  for (const y of [0.274, 0.845]) {
    for (const cap of [false, true]) {
      const h = y + (cap ? 0.094 : 0), t = cap ? 0.032 : 0.069, mat = cap ? snow : oak[2];
      if (!side) s.beam([corner ? dir * half : 0, h, 0], [half, t, 0.092], mat);
      if (side || corner) s.beam([0, h, corner ? -half : 0], [0.092, t, half], mat);
    }
  }
}

function snowOverpass(s) {
  for (const side of [-1, 1]) {
    s.beam([0, 0.108, side * 0.803], [2.261, 0.108, 0.113], timber);
    for (let i = -1; i <= 1; i++) snowParapet(s, side, i * 1.5, 0.34, side * 0.855);
  }
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.375;
    s.beam([x, 0.276, 0], [0.186, 0.065, 1.028], oak[i % 4]);
    for (const side of [-1, 1])
      s.beam([x, 0.354, side * 0.899], [0.186, 0.035, 0.16], frost);
  }
}

function frostRail(s, pose) {
  const side = Math.sign(pose);
  // The first and last posts sit at the ends of the walk. Repeated
  // lengths share a cap line, with a small joint for independent cuts.
  const post = z => {
    s.beam([0, 0.49, z], [0.094, 0.49, 0.087], timber);
    s.beam([0, 0.17, z], [0.104, 0.055, 0.094], iron);
    s.beam([0, 0.996, z], [0.102, 0.051, 0.097], snow);
  };
  post(-0.654);
  if (Math.abs(pose) === 20) post(0.654);
  for (const y of [0.35, 0.815]) {
    s.beam([0, y, 0], [0.071, 0.052, 0.749], timber);
    s.beam([0, y + 0.078, 0], [0.078, 0.034, 0.748], frost);
  }
  s.beam([0, 0.958, 0], [0.085, 0.039, 0.748], snow);
  s.beam([-side * 0.048, 0.043, 0], [0.178, 0.044, 0.749], snow);
}

function yardPier(s, frame) {
  s.beam([0, 0.95, 0], [0.277, 0.95, 0.277], ochre);
  for (const [height, radius, half, tint] of [[0.084, 0.37, 0.084, sand], [0.194, 0.324, 0.046, ochre],
    [0.47, 0.29, 0.037, chalk], [1.46, 0.29, 0.037, chalk], [1.787, 0.318, 0.066, sand],
    [1.912, 0.371, 0.067, chalk], [2.037, 0.31, 0.063, ochre]])
    s.beam([0, height, 0], [radius, half, radius], tint);
  for (const side of [-1, 1]) for (const h of [0.32, 0.48, 1.44, 1.6]) {
    if (frame === 65 || frame === 64 && side > 0 || frame === 66 && side < 0)
      s.beam([side * 0.51, h, 0], [0.24, 0.033, 0.033], iron);
    if (frame === 72 || frame < 67 && frame !== 65 && side > 0 || frame >= 88 && side < 0)
      s.beam([0, h, side * 0.51], [0.033, 0.033, 0.24], iron);
  }
}

function yardScroll(s) {
  for (const h of [0.32, 0.48, 1.44, 1.6]) s.beam([0, h, 0], [0.75, 0.032, 0.034], iron);
  for (const side of [-1, 1]) {
    s.beam([side * 0.722, 0.958, 0], [0.026, 0.666, 0.026], black);
    for (const up of [-1, 1]) {
      s.beam([side * 0.229, 0.96 + up * 0.231, 0], [0.323, 0.024, 0.026], iron, spin(side * up * 0.8));
      for (let j = 0; j < 6; j++) {
        const angle = (j - 1) * Math.PI / 4;
        s.beam([side * (0.52 + 0.131 * Math.sin(angle)), 0.96 + up * (0.363 + 0.131 * Math.cos(angle)), 0],
          [0.057, 0.02, 0.024], iron, spin(-side * up * angle));
      }
    }
  }
  s.beam([0, 0.96, 0], [0.085, 0.085, 0.042], grey, spin(Math.PI / 4));
}

function pallet(s, pose, round, style) {
  const n = style === 'pallet' ? 1 : style === 'doublePallet' ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const y = i * 0.24, a = i === 2 ? 0.137 : 0, rot = turn(a);
    const board = (x, h, z, w, d, l, tint) => s.beam([x * Math.cos(a) + z * Math.sin(a), h + y,
      z * Math.cos(a) - x * Math.sin(a)], [w, d, l], tint, rot);
    for (const p of [-0.547, 0, 0.547]) {
      board(0, 0.025, p, 0.644, 0.025, 0.074, oak[2]);
      board(p, 0.115, 0, 0.062, 0.065, 0.623, oak[0]);
    }
    for (let k = 0; k < 7; k++) board(0, 0.21, (k - 3) * 0.182, 0.644, 0.03, 0.079, oak[(k + i) % 4]);
  }
}

function openCarton(s) {
  s.beam([0, 0.03, 0], [0.485, 0.03, 0.39], old[1]);
  for (const side of [-1, 1]) {
    s.beam([side * 0.47, 0.348, 0], [0.016, 0.348, 0.39], oak[1]);
    s.beam([0, 0.348, side * 0.38], [0.47, 0.348, 0.018], oak[0]);
    s.beam([side * 0.576, 0.803, 0], [0.013, 0.162, 0.38], oak[1], spin(-side * 0.79));
    s.beam([0, 0.829, side * 0.52], [0.461, 0.013, 0.201], oak[3], tilt(-side * 0.76));
  }
}

function foldingChair(s, pose, round, style) {
  const side = style === 'foldLeft' ? 1 : -1, green = rgb(0x474e37);
  for (const z of [-0.305, 0.305]) {
    s.beam([0, 0.305, z], [0.024, 0.414, 0.024], iron, spin(0.739));
    s.beam([0, 0.305, z], [0.024, 0.414, 0.024], grey, spin(-0.739));
    s.beam([-side * 0.272, 0.82, z], [0.024, 0.292, 0.023], iron, spin(side * 0.155));
  }
  s.beam([0, 0.61, 0], [0.312, 0.043, 0.32], green);
  s.beam([-side * 0.31, 1.023, 0], [0.033, 0.103, 0.315], green, spin(side * 0.155));
}

function planks(s, pose, round, style) {
  for (const y of [0.46, 1.43]) s.beam([0, y, -0.062], [0.75, 0.069, 0.064], old[1]);
  for (let i = 0; i < 7; i++) {
    const cut = style === 'splitScreen' && i > 1 && i < 5;
    const h = cut ? 0.34 + 0.04 * i : 1.018 + 0.047 * Math.sin(i * 4);
    s.beam([(i - 3) * 0.214, h, 0.022], [0.099, h, 0.041], old[i % 4], spin(cut ? 0.085 : 0));
  }
}

function partition(s, pose, round, style) {
  const wing = style === 'wingScreen', w = wing ? 0.686 : 1.448;
  const rot = wing ? turn(Math.PI / 2) : undefined;
  s.beam([0, 0.99, 0], [w, 0.99, 0.086], iron, rot);
  for (const y of [0.117, 1.085, 1.951]) s.beam([0, y, 0], [w + 0.013, 0.047, 0.109], black, rot);
  for (const a of [-w, 0, w]) s.beam(wing ? [0, 0.995, a] : [a, 0.995, 0], [0.034, 0.995, 0.113], black, rot);
}

function column(s, pose, round, style) {
  if (style === 'marbleColumn') {
    const ivory = rgb(0xefe9dd), seam = rgb(0xb4afa8), white = rgb(0xd6cfc5);
    for (const y of [0.106, 3.86]) s.beam([0, y, 0], [0.61, 0.106, 0.61], white);
    round(s, 0, 0, 0, [[0, 0.21, seam], [0.602, 0.21, white], [0.6, 0.319, ivory],
      [0.482, 0.397, seam], [0.501, 0.468, ivory], [0.416, 0.519, ivory],
      [0.387, 3.38, white], [0.458, 3.409, ivory], [0.456, 3.491, seam],
      [0.595, 3.676, white], [0.594, 3.76, ivory], [0, 3.76, white]], 16);
    return;
  }
  const h = style === 'gravePedestal' ? 1.62 : 3.96;
  for (const y of [0.1, h - 0.1]) s.beam([0, y, 0], [0.535, 0.1, 0.535], sand);
  round(s, 0, 0, 0, [[0, 0.183, grey], [0.511, 0.183, sand], [0.477, 0.357, ochre],
    [0.35, 0.42, grey], [0.328, h - 0.46, sand], [0.481, h - 0.294, ochre], [0.5, h - 0.183, sand],
    [0, h - 0.183, grey]], 12);
}

export const yardModels = { frostRail, snowAwning, snowFence, snowBaluster, snowOverpass, snowParapet: (s, pose) => snowParapet(s, pose),
  yardPier, yardScroll, pallet, doublePallet: pallet, loosePallet: pallet,
  openCarton, foldLeft: foldingChair, foldRight: foldingChair, plankScreen: planks, splitScreen: planks,
  partition, wingScreen: partition, marbleColumn: column, wardColumn: column, gravePedestal: column };

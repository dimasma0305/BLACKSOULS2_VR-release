import * as THREE from 'three';
import { vaultModels } from './vault-models.js';
import { memorialModels } from './memorial-models.js';

const [coal, soot, grey, steel, brass, gilt, brown, oak, wood, tan, wheat, white, cream, red,
  wine, rose, blue, green, leaf, moss, peat, clay, mauve, skin, teal] =
  [0x211d20, 0x383336, 0x615e61, 0xa4b0b2, 0x9b7045, 0xc99345, 0x462c20, 0x80502b,
    0xba8554, 0xc49365, 0xdfbf90, 0xf0eee7, 0xe3d9b7, 0xaa352e, 0x65202a, 0xcc858d,
    0x4473a7, 0x387b43, 0x728537, 0x455424, 0x683129, 0x744247, 0x935c62,
    0xb37874, 0x276858].map(c => new THREE.Color(c));
const sides = [-1, 1];
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const roll = a => new THREE.Matrix4().makeRotationX(a);

function coffin(s, round, k) {
  const start = s.col.length;
  const angle = k === 1 || k === 5 ? -Math.PI / 2 : k > 20 ? Math.PI / 2 : k % 2 ? 0 : Math.PI;
  const first = s.pos.length;
  vaultModels.cryptCoffin(s, round, 86);
  // Black lacquer, broad iron handles and a worn cross. Reuse the
  // tapered vault coffin to keep its lid, interior and cut faces aligned.
  for (let i = start; i < s.col.length; i += 3) {
    if (s.pos[i + 1] > 0.811) continue;
    const paint = s.pos[i + 1] > 0.617 ? soot : coal;
    paint.toArray(s.col, i);
  }
  if ([5, 13, 14, 29].includes(k)) {
    for (let i = 0; i < 11; i++) {
      const z = i * 0.189 - 0.929, x = Math.sin(i * 0.61) * 0.247;
      s.beam([x, 0.834, z], [0.029, 0.024, 0.137], moss, yaw(Math.cos(i * 0.61) * 0.639));
      s.beam([x + (i % 2 ? 0.068 : -0.069), 0.89, z], [0.102, 0.051, 0.058], i % 2 ? leaf : green, yaw(i));
    }
  }
  const rotation = yaw(angle), v = new THREE.Vector3();
  for (const a of [s.pos, s.nor]) for (let i = first; i < a.length; i += 3)
    v.fromArray(a, i).applyMatrix4(rotation).toArray(a, i);
}

function plush(s, round, k) {
  const scale = k === 9 ? 0.3 : 1, dark = k === 227, patched = k === 132;
  const fur = dark ? soot : tan, pad = dark ? grey : wheat, edge = dark ? coal : wood;
  const bulge = (x, y, z, r, h, paint) => round(s, scale * x, scale * y, scale * z,
    [[0, 0], [0.684, 0.119], [0.944, 0.314], [1, 0.514], [0.897, 0.746],
      [0.649, 0.916], [0.327, 0.98], [0, 1]].map(([a, b]) => [a * r * scale, b * h * scale, paint]), 12);
  bulge(0, 0.106, -0.131, 1.122, 1.926, fur);
  bulge(0, 0.416, 0.42, 0.67, 1.221, pad);
  for (const a of sides) {
    bulge(a * 1.109, 0.572, 0.053, 0.439, 1.281, fur);
    bulge(a * 0.819, 0, 0.678, 0.524, 1.089, fur);
    bulge(a * 0.819, 0.121, 0.953, 0.348, 0.761, pad);
    bulge(a * 1.025, 2.887, -0.089, 0.512, 0.923, patched && a < 0 ? rose : fur);
    bulge(a * 1.015, 3.008, 0.134, 0.339, 0.608, edge);
  }
  const head = s.pos.length;
  bulge(0, 1.582, -0.107, 1.325, 2.096, fur);
  if (patched) {
    for (let i = head; i < s.pos.length; i += 3) if (s.pos[i] < 0) rose.toArray(s.col, i);
    for (let i = -2; i <= 2; i++) {
      const y = 2.771 + 0.151 * i;
      s.beam([0, y, 1.236 - 0.691 * (y - 2.633) ** 2], [0.079, 0.017, 0.043], cream, tilt(-0.367));
      s.beam([0.063 * Math.sin(i), 0.875 + i * 0.121, 1.063], [0.188 - i * 0.034, 0.09, 0.072], wine, tilt(i));
    }
  }
  bulge(0, 1.82, 0.798, 0.571, 0.851, pad);
  bulge(0, 2.242, 1.274, 0.172, 0.194, coal);
  for (const a of sides) {
    bulge(a * 0.597, 2.498, 1.052, 0.147, 0.271, coal);
    bulge(a * 0.594, 2.632, 1.179, 0.042, 0.079, cream);
  }
}

function heap(s, round, k, wide, deep) {
  const h = k === 174 ? 0.639 : k === 102 ? 0.97 : 1.38;
  const count = Math.round(wide * 2.4);
  for (let j = 0; j < 2; j++) for (let i = 0; i < count; i++) {
    const z = (j ? 1 : -1) * (deep * 0.394);
    const x = (i * 2 + 1 - count) * (wide - 0.196) / count;
    const rise = !i && !j ? h : (0.598 + 0.312 * Math.sin(i * 1.637 + j)) * h;
    const w = Math.min(deep * 0.597, 0.612);
    round(s, x, 0, z, [[0, 0, wine], [w * 0.873, 0, clay], [w, 0.214 * rise, mauve],
      [w * 0.841, 0.51 * rise, i % 2 ? skin : mauve], [0.448 * w, 0.906 * rise, mauve],
      [0.157 * w, rise, skin], [0, rise, mauve]], 8);
    if (i % 2) s.beam([x, rise * 0.659, z], [0.082, 0.176, 0.169], cream, tilt(i));
  }
}

function skulls(s, round, k, wide) {
  if (k === 218) {
    for (let i = -1; i <= 1; i++) {
      const first = s.pos.length;
      memorialModels.skullHeap(s, round, 217);
      for (let j = first; j < s.pos.length; j += 3) {
        s.pos[j] = s.pos[j] * 0.3 + i * 1.411;
        s.pos[j + 1] *= 0.3;
        s.pos[j + 2] = s.pos[j + 2] * 0.3 + 0.231 * i;
      }
    }
    return;
  }
  const n = k === 240 ? 5 : 4;
  for (let i = 0; i < n * 2 - 1; i++) {
    const first = s.pos.length;
    memorialModels.skullHeap(s, round, 217);
    for (let j = first; j < s.pos.length; j += 3) {
      s.pos[j] += (i + 1 - n) * (wide - 0.538) / (n - 1);
      if (i % 2) s.pos[j + 1] += 0.687;
    }
  }
}

function base(s, w, d, h, c = wood) {
  for (const a of sides) for (const b of sides)
    s.beam([a * (w - 0.102), h / 2, b * (d - 0.106)], [0.069, h / 2, 0.071], oak);
  s.beam([0, h - 0.07, 0], [w, 0.07, d], c);
}

function couch(s, round, k, wide) {
  const worn = k === 239, fabric = worn ? wine : rose;
  const w = wide - 0.11;
  base(s, w, 0.572, 0.462, brown);
  s.beam([0, 1.004, -0.44], [w - 0.074, 0.531, 0.137], fabric);
  s.beam([0, 1.514, -0.44], [w - 0.049, 0.049, 0.171], worn ? clay : tan);
  for (const a of sides) {
    s.beam([a * (w - 0.151), 0.713, 0], [0.146, 0.308, 0.599], fabric);
    s.beam([a * (w - 0.151), 1.074, 0], [0.16, 0.071, 0.599], worn ? wine : tan);
    s.beam([a * (w - 0.32) * 0.5, 0.539, 0.156], [(w - 0.326) * 0.5, 0.104, 0.487], fabric);
  }
  if (worn) {
    for (const a of sides) s.beam([a * 0.936, 0.647, 0.134], [0.206, 0.017, 0.047], wheat, yaw(a));
  } else {
    for (let i = -2; i <= 2; i++) s.beam([i * 0.362, 1.14, -0.296], [0.041, 0.04, 0.026], gilt);
  }
}

function cot(s) {
  base(s, 0.651, 1.151, 0.469);
  s.beam([0, 0.541, 0], [0.567, 0.141, 1.091], white);
  s.beam([0, 0.675, 0.263], [0.629, 0.085, 0.823], rose);
  s.beam([0, 0.744, -0.792], [0.447, 0.113, 0.218], cream);
  for (const a of sides) {
    s.beam([a * 0.548, 0.721, -1.045], [0.065, 0.273, 0.061], steel);
    s.beam([a * 0.457, 0.766, 0.254], [0.044, 0.009, 0.816], red);
  }
  s.beam([0, 0.894, -1.045], [0.579, 0.031, 0.042], steel);
}

function shelf(s) {
  s.beam([0, 1.039, -0.427], [0.714, 1.039, 0.054], brown);
  for (const a of sides) s.beam([0.666 * a, 1.068, 0], [0.055, 1.068, 0.468], oak);
  s.beam([0, 2.144, 0], [0.738, 0.066, 0.498], wood);
  for (let i = 0; i < 3; i++) {
    s.beam([0, 0.071 + i * 0.667, 0], [0.663, 0.064, 0.461], wood);
    for (let j = 0; j < 8; j++) {
      const h = 0.187 + 0.052 * Math.sin(2.25 * j + i);
      const x = (j - 3.5) * 0.149, y = 0.137 + i * 0.667;
      s.beam([x, y + h, 0.129], [0.068, h, 0.298], [wine, leaf, blue, red][(i + j) % 4]);
      s.beam([x, y + h, 0.435], [0.053, 0.029, 0.013], cream);
    }
  }
}

function blocks(s, round, k) {
  const basket = k === 3 || k === 11;
  if (basket) {
    s.beam([0, 0.272, 0], [0.634, 0.272, 0.423], oak);
    for (let i = 0; i < 3; i++) s.beam([0, 0.111 + i * 0.179, 0], [0.659, 0.077, 0.445], wood);
  }
  for (let i = -1; i <= 1; i++) {
    const h = basket ? 0.545 : 0;
    s.beam([i * 0.341, h + 0.147, 0.014], [0.152, 0.147, 0.209], [blue, rose, leaf][i + 1], yaw(i * 0.119));
    if (basket) s.beam([i * 0.321, h + 0.364, -0.045], [0.122, 0.075, 0.079], i ? gilt : blue);
    else {
      s.beam([i * 0.33, 0.427, 0], [0.126, 0.134, 0.132], i ? teal : gilt);
      if (!i) s.beam([0, 0.718, 0], [0.11, 0.11, 0.149], k === 18 ? red : blue, tilt(Math.PI / 4));
    }
  }
}

function car(s, round) {
  s.beam([0, 0.257, 0], [0.522, 0.108, 0.283], red);
  s.beam([-0.029, 0.448, 0], [0.276, 0.112, 0.247], red);
  for (const a of sides) {
    s.beam([a * 0.123 - 0.031, 0.442, 0], [0.097, 0.063, 0.256], steel);
    for (const b of sides) round(s, 0.337 * a, 0.162, b * 0.271,
      [[0, -0.069, coal], [0.162, -0.069, coal], [0.162, 0.069, coal],
        [0.104, 0.071, steel], [0, 0.079, steel]], 12, roll(b * Math.PI / 2));
  }
}

function book(s, round, k) {
  const cover = k === 229 ? green : k === 16 ? red : blue;
  s.beam([0, 0.047, 0], [0.611, 0.047, 0.419], cover);
  for (const a of sides) {
    s.beam([a * 0.282, 0.153, 0], [0.271, 0.078, 0.378], white, tilt(a * 0.05));
    for (let i = -2; i <= 2; i++)
      s.beam([a * 0.294, 0.237, 0.107 * i], [0.153, 0.007, 0.022], i % 2 ? cover : grey, tilt(a * 0.044));
  }
}

function piano(s, round, k, wide) {
  base(s, wide - 0.103, 0.549, 0.961, soot);
  s.beam([0, 1.446, -0.266], [wide - 0.119, 0.529, 0.307], brown);
  s.beam([0, 2.001, -0.239], [wide - 0.083, 0.067, 0.381], oak);
  for (let j = 0; j < 28; j++) {
    const x = (j - 13.5) * 0.136;
    s.beam([x, 1.013, 0.31], [0.065, 0.051, 0.246], cream);
    if (j % 7 !== 2 && j % 7 !== 6) s.beam([x + 0.067, 1.089, 0.239], [0.039, 0.029, 0.162], coal);
  }
  for (const a of sides) s.beam([a * 0.123, 0.155, -0.18], [0.071, 0.056, 0.207], brass);
  s.beam([0, 1.462, 0.069], [0.689, 0.328, 0.039], wheat);
}

function counter(s, round, k, wide) {
  const w = wide - 0.081;
  s.beam([0, 0.633, -0.489], [w, 0.633, 0.061], brown);
  for (const i of [-1, 0, 1]) {
    s.beam([i * (w - 0.056), 0.637, 0], [0.053, 0.637, 0.54], oak);
    s.beam([0, 0.065 + (i + 1) * 0.613, 0], [wide - 0.017, 0.065, 0.603], wood);
  }
  for (const a of sides) {
    s.beam([a * 0.681, 0.969, 0.483], [0.602, 0.217, 0.052], oak);
    s.beam([a * 0.681, 0.969, 0.569], [0.134, 0.032, 0.046], gilt);
  }
  if (k === 32) for (let i = 0; i < 9; i++) {
    const x = -1.117 + 0.131 * Math.cos(i * 0.667);
    s.beam([x, 1.211 - i * 0.118, 0.599], [0.031, 0.087, 0.03], moss, tilt(0.623 * Math.sin(i * 0.667)));
    s.beam([x + (i % 2 ? 0.081 : -0.081), 1.211 - i * 0.118, 0.627],
      [0.112, 0.047, 0.021], i % 2 ? green : leaf, tilt(i % 2 ? 0.43 : -0.43));
  }
}

function mirror(s, round) {
  base(s, 0.641, 0.441, 0.915);
  s.beam([0, 0.734, 0.339], [0.569, 0.113, 0.073], brown);
  s.beam([0, 0.748, 0.417], [0.103, 0.031, 0.029], brass);
  for (const a of sides) s.beam([a * 0.54, 1.174, -0.314], [0.063, 0.317, 0.049], oak);
  round(s, 0, 1.41, -0.306, [[0, -0.063, brown], [0.537, -0.063, oak], [0.537, 0.021, brass],
    [0.484, 0.058, gilt], [0.437, 0.046, steel], [0, 0.039, steel]], 24, roll(Math.PI / 2));
}

function keg(s, round, k) {
  if (k === 230) return round(s, 0, 0, 0, [[0, 0, oak], [0.247, 0, oak], [0.45, 0.234, wood],
    [0.481, 0.561, wood], [0.241, 0.852, oak], [0.247, 0.941, oak], [0.296, 0.942, tan],
    [0.296, 1.01, tan], [0.214, 1.01, brown], [0.198, 0.842, coal], [0, 0.842, coal]]);
  round(s, 0, 0, 0, [[0, 0, oak], [0.416, 0, oak], [0.509, 0.68, wood],
    [0.416, 1.37, oak], [0.343, 1.37, wood], [0.343, 1.323, oak], [0, 1.323, oak]]);
  for (const y of [0.196, 1.172])
    round(s, 0, y, 0, [[0.432, -0.057, coal], [0.471, -0.057, soot], [0.471, 0.057, grey], [0.432, 0.057, coal]]);
}

function stool(s, round) {
  for (const a of sides) for (const b of sides)
    s.beam([a * 0.221, 0.264, b * 0.22], [0.039, 0.264, 0.041], oak);
  round(s, 0, 0, 0, [[0, 0.453, oak], [0.434, 0.453, wood], [0.448, 0.527, wine],
    [0.433, 0.602, rose], [0.369, 0.643, rose], [0, 0.643, rose]], 16);
}

function dish(s, round) {
  round(s, 0, 0, 0, [[0, 0, grey], [0.302, 0, cream], [0.49, 0.138, white], [0.489, 0.167, cream],
    [0.441, 0.166, white], [0.314, 0.046, white], [0, 0.046, white]], 16);
  for (let i = -1; i <= 1; i++) s.beam([i * 0.187, 0.181, i * 0.062],
    [0.121, i ? 0.097 : 0.128, 0.174], [oak, red, leaf][i + 1], yaw(i * 0.321));
}

function bottle(s, round, k) {
  for (let i = 0; i < k - 218; i++) {
    const a = 2 * Math.PI * i / (k - 218), r = k === 219 ? 0 : 0.244, glass = i % 2 ? green : teal;
    round(s, r * Math.cos(a), 0, r * Math.sin(a), [[0, 0, coal], [0.143, 0, glass], [0.143, 0.412, glass],
      [0.068, 0.531, glass], [0.068, 0.67, glass], [0.089, 0.692, glass], [0.089, 0.721, glass],
      [0.052, 0.721, oak], [0.052, 0.759, tan], [0, 0.759, tan]], 10);
  }
}

function desk(s) {
  base(s, 0.692, 0.527, 1.071, wheat);
  s.beam([0, 1.158, -0.467], [0.687, 0.148, 0.057], tan);
  s.beam([0, 0.861, 0.411], [0.589, 0.102, 0.056], oak);
  for (const a of sides) {
    s.beam([a * 0.347, 0.859, 0.498], [0.057, 0.038, 0.029], brass);
    s.beam([a * 0.218, 1.094 + a * 0.011, 0.049], [0.263, 0.013, 0.32], a < 0 ? cream : white, yaw(0.144 * a));
  }
}

export const nurseryModels = {
  nurseryHeap: heap, nurseryCouch: couch, nurserySkull: skulls, nurseryPlush: plush, nurseryCoffin: coffin,
  nurseryShelf: shelf, nurseryCot: cot, nurseryCar: car, nurseryBlocks: blocks, nurseryBasket: blocks,
  nurseryBook: book, nurseryPiano: piano, nurseryCounter: counter, nurseryMirror: mirror, nurseryStool: stool,
  nurseryBottle: bottle, nurseryDesk: desk, nurseryKeg: keg, nurseryDish: dish,
};

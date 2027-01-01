import * as THREE from 'three';

const color = n => new THREE.Color(n);
const beam = color(0x764925), edge = color(0xa16b3b), stain = color(0x402719);
const iron = color(0x423d38), rope = color(0xc1965a), slate = color(0x514a43);
const trim = color(0xada291), bricks = [0x706960, 0x80796d, 0x675d53, 0x948b79].map(color);
const spin = a => new THREE.Matrix4().makeRotationZ(a);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const circle = Math.PI * 2;

function gallows(s) {
  for (const x of [-1.23, 1.23]) {
    for (const z of [-1.13, 0.55]) {
      s.beam([x, 0.42, z], [0.108, 0.42, 0.108], beam);
      s.beam([x, 0.105, z], [0.119, 0.061, 0.119], iron);
    }
    s.beam([x, 0.757, -0.29], [0.108, 0.115, 1.04], stain);
  }
  for (let i = 0; i < 10; i++)
    s.beam([0, 0.899, -1.235 + i * 0.22], [1.446, 0.056, 0.108], i % 3 ? beam : edge);
  for (let j = 0; j < 4; j++) {
    s.beam([-0.805, 0.202 + j * 0.218, 1.373 - j * 0.195], [0.514, 0.042, 0.111], edge);
  }
  for (const x of [-1.31, -0.3]) s.beam([x, 0.456, 1.092], [0.054, 0.078, 0.63], stain, tilt(0.843));
  s.beam([-0.87, 2.526, -0.51], [0.126, 1.599, 0.127], beam);
  s.beam([0.097, 4.148, -0.51], [1.236, 0.133, 0.137], beam);
  s.beam([-0.366, 3.512, -0.51], [0.716, 0.088, 0.092], edge, spin(Math.PI / 4));
  for (const h of [1.029, 1.25, 3.034, 4.14]) s.beam([-0.87, h, -0.51], [0.142, 0.054, 0.151], iron);
  for (const x of [0.503, 0.56, 0.617]) s.beam([x, 4.15, -0.51], [0.025, 0.164, 0.158], rope);
  s.beam([0.56, 3.426, -0.51], [0.032, 0.634, 0.031], rope);
  for (let i = 0; i < 5; i++) s.beam([0.56, 2.78 + i * 0.05, -0.51], [0.063, 0.023, 0.067], i % 2 ? beam : rope);
  for (let j = 0; j < 16; j++) {
    const angle = j * circle / 16, x = Math.cos(angle), y = Math.sin(angle);
    s.beam([0.56 + 0.187 * x, 2.484 + 0.306 * y, -0.51], [0.03, Math.hypot(0.063 * x, 0.04 * y), 0.031],
      j % 3 ? rope : edge, spin(Math.atan2(0.187 * y, 0.306 * x)));
  }
}

function pillory(s) {
  s.beam([0, 0.069, 0], [0.19, 0.069, 0.45], stain);
  s.beam([0, 0.566, 0], [0.085, 0.528, 0.075], beam);
  for (const side of [-1, 1]) {
    s.beam([side * 0.212, 0.89, 0], [0.287, 0.053, 0.059], edge, spin(side * 0.79));
    s.beam([side * 0.65, 1.295, 0], [0.041, 0.217, 0.103], iron);
    s.beam([0, 1.295 + side * 0.161, 0], [0.714, 0.056, 0.091], beam);
  }
  for (const [x, width] of [[-0.568, 0.15], [-0.207, 0.089], [0.207, 0.089], [0.568, 0.15]])
    s.beam([x, 1.295, 0], [width, 0.107, 0.091], beam);
}

function planterHedge(s) {
  for (const z of [-0.327, 0.327]) for (let i = 0; i < 2; i++)
    s.beam([0, 0.09 + i * 0.174, z], [2.25, 0.086, 0.048], i ? beam : stain);
  s.beam([0, 0.211, 0], [2.24, 0.128, 0.295], stain);
  for (const x of [-2.192, -0.75, 0.75, 2.192]) s.beam([x, 0.204, 0], [0.043, 0.204, 0.405], iron);
  const leaves = [0x31551b, 0x446523, 0x637d25, 0x526c1a, 0x809339].map(color);
  s.beam([0, 0.605, 0], [2.19, 0.286, 0.285], leaves[0]);
  // Overlapping, irregular tufts. Vary the silhouette deterministically
  // so rebuilding a broken planter restores the same foliage.
  for (let i = 0; i < 14; i++) for (const side of [-1, 1]) {
    const a = Math.sin(23 * i + side), x = i * 0.31 - 2.015, z = side * 0.167;
    const crown = [x + a * 0.052, 1.113 + 0.065 * a, z];
    const ring = (h, r) => Array.from({ length: 7 }, (_, j) => {
      const angle = j * circle / 7 + a;
      return [x + r * Math.cos(angle), h + 0.047 * Math.sin(7 * j + i), z + r * Math.sin(angle)];
    });
    const lower = ring(0.339, 0.2), middle = ring(0.704, 0.278), upper = ring(0.972 + a * 0.044, 0.24);
    for (let j = 0; j < 7; j++) {
      const k = (j + 1) % 7, tone = (j * 5 + i) % 3;
      s.tri(lower[j], middle[j], middle[k], leaves[tone]);
      s.tri(lower[j], middle[k], lower[k], leaves[0]);
      s.tri(middle[j], upper[j], upper[k], leaves[1 + tone]);
      s.tri(middle[j], upper[k], middle[k], leaves[tone]);
      s.tri(upper[j], crown, upper[k], leaves[2 + tone]);
    }
  }
}

function townArch(s) {
  for (const side of [-1, 1]) {
    const x = side * 1.61;
    s.beam([x, 0.15, 0], [0.625, 0.15, 1.475], trim);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++)
      s.beam([x, 0.467 + j * 0.334, i * 0.945 - 0.945], [0.531, 0.166, 0.471], bricks[(i + j) % 4]);
    s.beam([x, 1.975, 0], [0.596, 0.098, 1.463], trim);
    s.beam([side * 1.793, 2.712, 0], [0.38, 0.649, 1.4], slate);
  }
  for (let j = 0; j < 15; j++) {
    const a = (j + 0.5) * Math.PI / 15, x = Math.cos(a), y = Math.sin(a);
    s.beam([1.49 * x, 2 + 1.49 * y, 0], [0.448, 0.215, 1.403], slate, spin(a));
    for (const z of [-1.423, 1.423])
      s.beam([1.297 * x, 2 + 1.297 * y, z], [0.296, 0.154, 0.069], j === 7 ? trim : bricks[j % 4], spin(a));
  }
  s.beam([0, 3.552, 0], [2.199, 0.231, 1.403], slate);
  for (const side of [-1, 1]) {
    s.beam([0, 3.409, side * 1.422], [2.236, 0.085, 0.061], trim);
    for (let j = 0; j < 5; j++)
      s.beam([0, 4.262 - 0.149 * j, side * (0.16 + j * 0.296)], [2.245, 0.098, 0.191],
        j % 2 ? color(0x713d24) : color(0x8e542c), tilt(side * 0.466));
    s.beam([side * 2.124, 3.882, 0], [0.067, 0.208, 0.849], stain);
  }
  s.beam([0, 4.341, 0], [2.25, 0.083, 0.096], edge);
}

// A raised portcullis, with a closed soffit and mouldings on both
// approaches. The masonry on either side has its own damage ranges.
function castleGrate(s) {
  s.beam([0, 1.691, 0], [0.75, 0.288, 1.498], slate);
  for (const side of [-1, 1]) {
    const z = side * 1.501;
    s.beam([0, 1.901, z], [0.777, 0.061, 0.097], trim);
    for (let j = 0; j < 11; j++) {
      const a = (j + 0.5) * Math.PI / 11, x = Math.cos(a), y = Math.sin(a);
      s.beam([0.772 * x, 0.512 + 0.772 * y, z],
        [0.168, 0.132, 0.089], j === 5 ? trim : bricks[j % 4], spin(a));
    }
    s.beam([side * 0.71, 0.267, 0], [0.047, 0.261, 1.5], bricks[2]);
    s.beam([side * 0.682, 0.509, 0], [0.098, 0.074, 1.613], trim);
  }
  for (let j = 0; j < 11; j++) {
    const a = (j + 0.5) * Math.PI / 11;
    s.beam([0.907 * Math.cos(a), 0.512 + 0.907 * Math.sin(a), 0],
      [0.292, 0.163, 1.493], bricks[j % 4], spin(a));
  }
  for (const y of [0.469, 0.758]) s.beam([0, y, 1.11], [0.731, 0.038, 0.049], iron);
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.184;
    s.beam([x, 0.736, 1.12], [0.031, 0.593, 0.044], iron);
    s.beam([x, 0.134, 1.12], [0.059, 0.093, 0.045], slate, spin(Math.PI / 4));
    s.beam([x, 0.469, 1.178], [0.023, 0.023, 0.025], trim);
  }
}

function cityPorch(s) {
  const tiles = [0x854228, 0x733a21, 0x904c28].map(color);
  for (const x of [-1.18, 1.18]) {
    s.beam([x, 0.81, -1.45], [0.09, 0.81, 0.105], stain);
    s.beam([x, 0.69, -0.61], [0.083, 0.089, 1.04], edge, tilt(-0.59));
    s.beam([x, 1.16, 0], [0.087, 0.104, 1.57], beam, tilt(0.28));
    for (const h of [0.13, 1.42]) s.beam([x, h, -1.44], [0.1, 0.046, 0.119], iron);
  }
  for (let j = 0; j < 7; j++) {
    const z = j * 0.43 - 1.29;
    s.beam([0, 1.285 - z * 0.288, z], [1.49, 0.056, 0.24], beam, tilt(0.28));
    for (let i = 0; i < 8; i++)
      s.beam([(i - 3.5) * 0.375, 1.379 - z * 0.288, z], [0.184, 0.059, 0.24], tiles[(j + 2 * i) % 3], tilt(0.18));
  }
  s.beam([0, 0.79, 1.428], [1.5, 0.082, 0.066], stain);
  s.beam([0, 0.73, 0.96], [0.024, 0.29, 0.024], iron);
  s.beam([0, 0.33, 0.96], [0.121, 0.163, 0.121], color(0xf2bc67));
  for (const h of [0.15, 0.51]) s.beam([0, h, 0.96], [0.157, 0.029, 0.157], iron);
  for (const x of [-0.115, 0.115]) for (const z of [0.845, 1.075])
    s.beam([x, 0.33, z], [0.018, 0.176, 0.018], iron);
}

function tiledAwning(s) {
  for (let i = 0; i < 4; i++) {
    const z = i * 1.5 - 2.25;
    s.beam([-1.439, 0.967, z], [0.097, 0.967, 0.104], stain);
    s.beam([-0.661, 0.768, z], [1.082, 0.092, 0.096], beam, spin(0.713));
    s.beam([0, 1.506, z], [1.612, 0.079, 0.098], edge, spin(-0.378));
  }
  for (let j = 0; j < 8; j++) {
    const x = 1.3125 - 0.375 * j, y = 1.724 - x * 0.397;
    for (let i = 0; i < 8; i++) {
      const z = 0.75 * i - 2.625;
      s.beam([x, y, z], [0.232, 0.069, 0.373], (i + j) % 3 ? beam : edge, spin(-0.304));
    }
  }
  for (const x of [-1.462, 1.462]) s.beam([x, 1.563 - x * 0.397, 0], [0.06, 0.122, 3], stain);
}

function townGallery(s) {
  const plaster = color(0xb9aa90), glass = color(0x453c2c), tile = color(0x894626);
  for (let i = 0; i < 12; i++)
    s.beam([0, 1.1, (i - 5.5) * 0.25], [4.5, 0.09, 0.122], i % 3 ? beam : edge);
  s.beam([0, 2.25, 0], [4.5, 1.07, 1.18], plaster);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      s.beam([end * 3.95, 0.525, side * 1.29], [0.71, 0.106, 0.112], beam, spin(-end * 0.69));
      s.beam([end * 4.403, 0.52, side * 1.29], [0.097, 0.52, 0.127], stain);
    }
    for (const y of [0.942, 1.18, 1.896, 3.24])
      s.beam([0, y, side * 1.309], [4.5, 0.085, 0.132], y < 1 ? stain : beam);
    for (let i = -3; i <= 3; i++)
      s.beam([i * 1.47, 2.23, side * 1.26], [0.081, 1.074, 0.105], beam);
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 1.47;
      s.beam([x, 2.58, side * 1.19], [0.418, 0.528, 0.043], glass);
      for (const u of [-0.424, 0, 0.424]) s.beam([x + u, 2.58, side * 1.235], [0.031, 0.566, 0.047], edge);
      for (const y of [2.046, 2.69, 3.112]) s.beam([x, y, side * 1.238], [0.444, 0.034, 0.048], edge);
      for (const dir of [-1, 1]) s.beam([x, 1.53, side * 1.329], [0.701, 0.05, 0.044], beam, spin(dir * 0.47));
    }
    for (let j = 0; j < 6; j++)
      s.beam([0, 3.914 - 0.118 * j, side * (0.138 + j * 0.274)], [4.5, 0.087, 0.17], j % 2 ? beam : tile, tilt(side * 0.407));
  }
  s.beam([0, 4.008, 0], [4.5, 0.068, 0.094], stain);
}

function coveredWalk(s, wide) {
  const tiles = [0x86452a, 0x723820, 0x9b5533].map(color);
  const bays = Math.round(wide / 0.75);
  for (let j = 0; j < 9; j++)
    s.beam([0, 1.03, (j - 4) * 0.31], [wide, 0.081, 0.152], j % 2 ? beam : stain);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      s.beam([end * (wide - 0.102), 0.55, side * 1.21], [0.106, 0.55, 0.119], stain);
      s.beam([end * (wide - 0.576), 0.52, side * 1.21], [0.658, 0.088, 0.09], beam, spin(-end * 0.7));
    }
    for (const h of [0.941, 1.593, 2.151])
      s.beam([0, h, side * 1.272], [wide, 0.081, 0.119], h === 1.593 ? edge : beam);
    for (let j = 0; j < bays; j++) {
      const x = (j + 0.5) * 1.5 - wide;
      s.beam([x, 1.312, side * 1.234], [0.743, 0.228, 0.063], stain);
      for (const u of [-0.49, 0, 0.49])
        s.beam([x + u, 1.318, side * 1.309], [0.04, 0.225, 0.035], beam);
      if (j % 2 === 0) s.beam([x, 1.591, side * 1.284], [0.072, 0.616, 0.087], stain);
    }
    for (let j = 0; j < 6; j++)
      s.beam([0, 2.991 - j * 0.158, side * (0.12 + j * 0.25)],
        [wide, 0.078, 0.179], tiles[j % 3], tilt(side * 0.55));
  }
  s.beam([0, 3.066, 0], [wide, 0.074, 0.12], stain);
}

function tackleStand(s) {
  const steel = color(0x969794), binding = color(0xb49157);
  for (const side of [-1, 1]) {
    const x = side * 0.942;
    s.beam([x, 0.086, 0], [0.14, 0.086, 0.599], stain);
    s.beam([x, 0.969, 0], [0.091, 0.956, 0.089], beam);
    for (const d of [-1, 1]) s.beam([x, 0.375, d * 0.245], [0.051, 0.341, 0.055], edge, tilt(-d * 0.76));
    for (const h of [0.617, 1.13, 1.653])
      s.beam([x, h - 0.083, 0.168], [0.041, 0.044, 0.158], iron);
  }
  for (const h of [0.617, 1.13, 1.653]) {
    s.beam([-0.075, h, 0.2], [1.261, 0.046, 0.045], beam);
    s.beam([-1.041, h, 0.2], [0.279, 0.066, 0.06], stain);
    for (const x of [-1.31, -0.79]) s.beam([x, h, 0.2], [0.022, 0.069, 0.066], binding);
    s.beam([1.238, h, 0.2], [0.16, 0.035, 0.033], steel);
    for (const d of [-1, 1]) {
      s.beam([1.245, h + d * 0.069, 0.2], [0.114, 0.021, 0.032], steel, spin(d * 0.63));
      if (h === 1.13) s.beam([1.169, h + d * 0.139, 0.2], [0.159, 0.025, 0.029], steel);
    }
  }
}

export const squareModels = { gallows, pillory, planterHedge, townArch, townGallery, castleGrate, cityPorch, tiledAwning, coveredWalk, tackleStand };

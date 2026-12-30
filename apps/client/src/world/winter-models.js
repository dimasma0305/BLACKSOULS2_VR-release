import * as THREE from 'three';

const color = value => new THREE.Color(value);
const blue = color(0x758bbd), ice = color(0xb4c9f0), white = color(0xe6efff), dark = color(0x384267);
const ruby = color(0xc62f40), gold = color(0xffcd52), fir = color(0x194034), needles = color(0x345d48);
const pine = color(0x493226);

// Taper each segment along the line between two joints. The ends extend
// into their neighbours so cuts through an ankle or a branch stay solid.
export function sculpt(s, round) {
  const axis = new THREE.Vector3(0, 1, 0);
  function limb(a, b, r, end, c = ice, tint = blue, sides = 8) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const h = dir.length(), rotation = new THREE.Quaternion().setFromUnitVectors(axis, dir.normalize());
    round(s, ...a, [[0, -r * 0.42, tint], [r, 0, tint], [r * 0.51 + end * 0.54, h * 0.48, c],
      [end, h, c], [0, h + end * 0.4, c]], sides, new THREE.Matrix4().makeRotationFromQuaternion(rotation));
  }
  function oval(x, y, z, w, h, d, c = ice, tint = blue) {
    const start = s.pos.length;
    round(s, 0, y, 0, [[0, -h, tint], [0.71, -0.71 * h, tint], [1, 0, c],
      [0.77, 0.65 * h, c], [0.41, 0.91 * h, c], [0, h, c]], 10);
    const n = new THREE.Vector3();
    for (let i = start; i < s.pos.length; i += 3) {
      s.pos[i] = x + w * s.pos[i];
      s.pos[i + 2] = z + d * s.pos[i + 2];
      n.set(s.nor[i] / w, s.nor[i + 1], s.nor[i + 2] / d).normalize().toArray(s.nor, i);
    }
  }
  return { limb, oval };
}

const stone = color(0x566386), face = color(0x7788ad), core = color(0x2156ac);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function basalt(s, round, k, style) {
  const rock = (x, y, z, r, h, sides = 7) => round(s, x, y, z,
    [[0, 0, dark], [r * 0.86, 0, dark], [r, h * 0.38, stone], [r * 0.81, h * 0.87, face],
      [r * 0.62, h, face], [0, h, stone]], sides, turn(x + y + k));
  if (style === 'basaltColumn') {
    s.lathe([[0, 0, dark], [1.01, 0, stone], [1.04, 0.22, face], [0.81, 0.42, stone],
      [0.698, 0.69, dark], [0.59, 3.88, stone], [0.7, 4.29, face], [0.88, 4.49, stone],
      [0.85, 4.79, face], [0.54, 4.81, dark], [0.53, 4.52, dark], [0, 4.51, dark]],
    { sides: 14, lobes: a => 1 + 0.047 * Math.sin(7 * a) });
  } else if (style === 'basaltArch') {
    for (const side of [-1, 1]) {
      rock(side * 0.97, 0, 0, 0.47, 0.73);
      rock(side * 0.92, 0.57, 0, 0.415, 0.92);
    }
    s.beam([0, 1.55, 0], [1.26, 0.21, 0.451], stone, tilt(-0.046));
    for (let j = -1; j <= 1; j++) rock(j * 0.69, 1.68 - j * 0.042, 0, 0.45, j ? 0.202 : 0.313);
  } else if (style === 'basaltChips') {
    rock(0.07, 0, -0.11, 0.36, 0.23);
    rock(-0.31, 0, 0.12, 0.209, 0.14);
    rock(0.19, 0, 0.31, 0.126, 0.105);
  } else if (style === 'basaltTeeth') {
    for (let j = -1; j <= 1; j++) {
      const h = j === 0 ? 1.36 : 0.62 + 0.23 * j;
      round(s, j * 0.351, 0, 0.13 * j, [[0, 0, dark], [0.216, 0, stone], [0.193, 0.16, dark],
        [0.077, h * 0.76, stone], [0, h, face]], 6);
    }
  } else {
    const count = style === 'basaltStack' ? 3 : style === 'basaltStump' ? 2 : 1;
    for (let i = 0; i < count; i++) rock(0.042 * i, i * 0.42, 0, 0.673 - i * 0.04, 0.492);
  }
}

function glacier(s, round, k, style) {
  if (style === 'iceShelf') {
    s.lathe([[0, 0, core], [1.28, 0, core], [1.38, 0.37, blue], [1.291, 0.795, ice],
      [1.21, 0.891, white], [0, 0.926, ice]], { sides: 14, lobes: a => 1 + 0.045 * Math.cos(a * 5) });
    return;
  }
  const lean = style === 'iceLean', side = k === 238 ? 1 : -1;
  for (const i of [0, 1, -1]) {
    const h = (i ? i > 0 ? 0.67 : 0.41 : 1) * (lean ? 2.58 : k === 252 ? 1.15 : 2.21);
    const r = (i ? 0.197 : 0.33) * (lean ? 1.4 : 1);
    const angle = lean ? 0.64 * side + 0.11 * i : -0.24 * i;
    round(s, lean ? side * 0.76 : i * 0.38, Math.abs(Math.sin(angle)) * r, lean ? i * 0.57 : 0.113 * i,
      [[0, 0, core], [r, 0, core], [r, h * 0.37, blue], [r * 0.68, h * 0.77, ice],
        [0, h, white]], 6, tilt(angle));
  }
}

function icePost(s, round, k) {
  const h = k === 70 ? 2.31 : 1.08, r = k === 70 ? 0.52 : 0.32;
  round(s, 0, 0, 0, [[0, 0, dark], [r, 0, dark], [r * 0.81, h * 0.41, stone],
    [r * 0.88, h - 0.31, dark], [r * 1.16, h - 0.23, blue], [r * 1.2, h - 0.14, ice],
    [r, h - 0.04, white], [0, h, white]], 11);
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI * 2 / 11, tip = h - (i % 4 + 3) * r * 0.27;
    round(s, r * Math.cos(a), tip, r * Math.sin(a),
      [[0, 0, blue], [0.09, h - tip - 0.21, ice], [0.073, h - tip - 0.13, white], [0, h - tip - 0.12, white]], 5);
  }
}

function glacialKelp(s, round, k) {
  const { limb } = sculpt(s, round);
  const blade = color(0x17636a), base = color(0x062631);
  const spread = k === 62 ? 1.18 : k === 53 ? 0.53 : 0.42;
  round(s, 0, 0, 0, [[0, 0, base], [0.216, 0, base], [0.181, 0.08, base], [0, 0.13, blade]], 8);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, x = Math.cos(a) * spread, z = Math.sin(a) * 0.45;
    const h = (k === 53 ? 0.38 : 0.94) * (1 - i * 0.061);
    const mid = [x * 0.52, h * 0.74, z * 0.53];
    limb([x * 0.09, 0.06, z * 0.08], mid, 0.073, 0.128, i % 2 ? blade : fir, base, 5);
    limb(mid, [x, h, z], 0.124, 0.01, blade, base, 5);
  }
}

export const mountainModels = { icePost, glacialKelp, basaltColumn: basalt, basaltArch: basalt, basaltTeeth: basalt, basaltRock: basalt,
  basaltStack: basalt, basaltStump: basalt, basaltChips: basalt, iceShelf: glacier, iceSpike: glacier, iceLean: glacier };

export function winterYard(s, style, shaft, round, [wood, oak, trim]) {
  const { limb, oval } = sculpt(s, round);
  const iron = color(0x494b58), clay = color(0x966644), glaze = color(0x426188);
  const pot = (x, y, z, r, h, open) => {
    round(s, x, y, z, [[0, 0, wood], [r * 0.62, 0, wood], [r, h * 0.54, clay],
      [r * 0.94, h * 0.76, glaze], [r * 0.78, h * 0.87, glaze], [r * 0.88, h * 0.94, ice],
      [r * 0.76, h, white], [r * 0.58, h * 0.94, white], [r * 0.52, h * 0.62, clay],
      [0, h * 0.6, wood]]);
    if (!open) oval(x, y + h * 0.99, z, r * 0.76, 0.11, r * 0.76, white);
  };
  if (style === 'frostCrate' || style === 'brokenCrate') {
    const r = shaft === 42 ? 1.16 : 0.589, h = shaft === 42 ? 1.46 : 1.083;
    const broken = style === 'brokenCrate';
    s.beam([0, 0.079, 0], [r, 0.079, 0.526], wood);
    for (const d of [-1, 1]) {
      s.beam([d * (r - 0.059), h / 2, 0], [0.059, h / 2, 0.52], oak);
      for (let i = 0; i < 6; i++) {
        const high = broken && d === 1 ? h * (0.34 + 0.11 * ((i * 3) % 5)) : h;
        s.beam([(i - 2.5) * r / 3, high / 2, d * 0.552], [r * 0.164, high / 2, 0.057], i % 2 ? trim : oak);
      }
      for (const y of [0.172, h - 0.109]) {
        if (broken && d === 1 && y > 0.4) continue;
        s.beam([0, y, d * 0.643], [r + 0.02, 0.077, 0.054], wood);
      }
      if (!broken) s.beam([0, h / 2, d * 0.636], [Math.hypot(r * 0.83, h * 0.36), 0.072, 0.052], wood,
        tilt(Math.atan2(h * 0.36, r * 0.83)));
    }
    if (!broken) s.beam([0, h + 0.026, 0], [r + 0.062, 0.084, 0.651], white);
    else oval(0, 0.292, 0, r * 0.93, 0.246, 0.499, white);
  } else if (style === 'brokenCask') {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, h = 0.51 + 0.097 * (i * 7 % 6);
      s.beam([0.43 * Math.sin(a), h / 2, 0.43 * Math.cos(a)], [0.112, h / 2, 0.063], i % 2 ? oak : trim, turn(a));
    }
    round(s, 0, 0, 0, [[0, 0, wood], [0.49, 0, wood], [0.49, 0.154, iron],
      [0.51, 0.162, iron], [0.51, 0.259, iron], [0.49, 0.27, iron], [0, 0.27, wood]]);
    oval(0, 0.391, 0, 0.389, 0.189, 0.389, white);
  } else if (style === 'snowCage') {
    for (const h of [0.11, 1.85]) s.beam([0, h, 0], [1.24, 0.11, 0.61], wood);
    for (const x of [-1.12, 1.12]) s.beam([x, 0.97, 0], [0.107, 0.94, 0.593], oak);
    for (const z of [-0.53, 0.53]) for (let i = -4; i <= 4; i++)
      s.beam([i * 0.23, 0.969, z], [0.032, 0.802, 0.031], iron);
    s.beam([0, 2.016, 0], [1.278, 0.09, 0.646], white);
  } else if (style === 'winterNotice') {
    for (const x of [-0.94, 0.94]) s.beam([x, 1.09, 0], [0.083, 1.09, 0.081], oak);
    s.beam([0, 1.524, 0], [1.133, 0.561, 0.106], wood);
    s.beam([0, 2.116, 0], [1.275, 0.147, 0.298], white);
    for (const x of [-0.534, 0.421]) {
      s.beam([x, 1.468, 0.133], [0.324, 0.377, 0.019], trim);
      for (const h of [1.34, 1.49, 1.64]) s.beam([x, h, 0.161], [0.207, 0.014, 0.012], wood);
    }
  } else if (style === 'frostStump') {
    round(s, 0, 0, 0, [[0, 0, wood], [0.449, 0, wood], [0.336, 0.68, trim],
      [0.389, 0.69, ice], [0.372, 0.82, white], [0, 0.844, white]], 9);
  } else if (style === 'frostRack') {
    // The narrow drawing occupies three blocked cells in a row.
    for (const z of [-1.49, 0, 1.49]) {
      s.beam([0, 1.19, z], [0.078, 1.19, 0.078], wood);
      for (const sign of [-1, 1]) {
        limb([0, 0.61, z], [sign * 0.49, 0.04, z], 0.068, 0.055, oak, wood);
        for (let i = 0; i < 3; i++) {
          const h = 0.87 + i * 0.61, x = sign * (i === 2 ? 0.49 : 0.37);
          limb([0, h, z], [x, h + 0.42, z], 0.065, 0.042, oak, wood);
          oval(x, h + 0.46, z, 0.14, 0.087, 0.119, white);
        }
      }
      oval(0, 0.071, z, 0.64, 0.1, 0.35, white);
    }
    for (const h of [0.81, 1.46]) s.beam([0, h, 0], [0.044, 0.064, 1.64], oak);
  } else if (style === 'potteryCart' || style === 'snowCart') {
    const wheel = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    for (const x of [-1.25, 1.25]) {
      s.beam([x, 0.58, 0], [0.073, 0.073, 1.09], iron);
      for (const z of [-1, 1]) {
        round(s, x, 0.58, z, [[0.49, -0.071, oak], [0.58, -0.071, iron], [0.58, 0.071, iron],
          [0.49, 0.071, trim], [0.49, -0.071, wood]], 16, wheel);
        for (let k = 0; k < 4; k++) s.beam([x, 0.58, z], [0.507, 0.035, 0.045], oak,
          new THREE.Matrix4().makeRotationZ(k * Math.PI / 4));
        s.beam([x, 0.58, z], [0.121, 0.121, 0.134], wood);
      }
    }
    if (shaft) for (const z of [0.45, 0.68])
      limb([1.68 * shaft, 0.79, z], [3.48 * shaft, 0.05, z], 0.078, 0.053, oak, wood);
    s.beam([0, 0.75, 0], [1.87, 0.1, 0.84], wood);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        s.beam([0, 0.93 + 0.16 * i, sign * 0.81], [1.87, 0.077, 0.051], i === 1 ? oak : wood);
        s.beam([sign * 1.82, 0.93 + 0.16 * i, 0], [0.052, 0.077, 0.76], oak);
      }
      s.beam([0, 1.37, sign * 0.81], [1.87, 0.046, 0.072], white);
      for (const x of [-1.76, 0, 1.76]) s.beam([x, 1.09, sign * 0.871], [0.047, 0.298, 0.039], iron);
    }
    for (const x of [-1.15, 0, 1.15]) {
      if (style === 'potteryCart') {
        pot(x, 0.85, -0.36, 0.39, x ? 0.93 : 1.22, !x);
        pot(x + 0.16, 0.85, 0.39, 0.36, x ? 0.78 : 0.99, !!x);
      } else {
        s.beam([x, 1.38, 0], [0.55, 0.53, 0.74], trim);
        s.beam([x, 1.95, 0], [0.56, 0.094, 0.77], white);
        for (const u of [-0.37, 0.37]) s.beam([x + u, 1.38, 0], [0.039, 0.56, 0.75], wood);
      }
    }
  } else if (['goldBloom', 'boxLeaf', 'snowBloom', 'snowShrub'].includes(style)) {
    const snow = style.startsWith('snow'), flowers = style.endsWith('Bloom');
    const leaf = color(0x779349), rim = color(0x938276);
    round(s, 0, 0, 0, [[0, 0, wood], [0.43, 0, wood], [0.55, 0.165, rim],
      [0.58, 0.31, trim], [0.61, 0.336, oak], [0.61, 0.406, rim], [0, 0.406, pine]], 12);
    oval(0, 0.615, 0, 0.55, flowers ? 0.264 : 0.44, 0.55, needles, fir);
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4, r = 0.49 * Math.sqrt(i / 10);
      const x = r * Math.cos(a), z = r * Math.sin(a), y = 0.87 - r * r * 1.18 + (flowers ? 0 : 0.125);
      oval(x, y - 0.119, z, 0.163, 0.182, 0.161, i % 2 ? leaf : needles, fir);
      if (flowers) oval(x, y, z, 0.119, 0.107, 0.117, i % 3 ? gold : white, leaf);
      if (snow) oval(x, y + (flowers ? 0.077 : 0.02), z, 0.177, 0.104, 0.166, white, ice);
    }
  } else if (style === 'frostPlanter') {
    pot(0, 0, 0, 0.56, 0.69, true);
    for (let i = 0; i < 7; i++) {
      const x = 0.38 * Math.cos(i * 2.4), z = 0.38 * Math.sin(i * 2.4);
      oval(x, 0.82, z, 0.236, 0.237, 0.238, needles, fir);
      oval(x, 0.978, z, 0.219, 0.117, 0.212, white);
    }
  } else if (style === 'snowCabinet') {
    s.beam([0, 1.09, 0], [0.61, 1.09, 0.49], oak);
    for (const y of [0.21, 1.13, 2.04]) s.beam([0, y, 0], [0.65, 0.061, 0.52], wood);
    s.beam([0, 2.22, 0], [0.69, 0.083, 0.57], white);
    for (const y of [0.67, 1.57]) s.beam([0, y, 0.504], [0.129, 0.039, 0.04], iron);
  } else if (style === 'snowSack') {
    oval(0, 0.34, 0, 0.427, 0.34, 0.395, trim, oak);
    oval(0, 0.63, 0, 0.25, 0.077, 0.22, white);
  } else if (style === 'snowCask') {
    round(s, 0, 0, 0, [[0, 0, wood], [0.448, 0, wood], [0.526, 0.496, oak],
      [0.451, 1.01, trim], [0, 1.01, wood]]);
    for (const y of [0.16, 0.84]) round(s, 0, y, 0, [[0.47, -0.047, iron], [0.5, -0.04, iron],
      [0.5, 0.04, iron], [0.47, 0.047, iron]]);
    oval(0, 1.025, 0, 0.477, 0.109, 0.479, white);
  } else pot(0, 0, 0, style === 'snowJar' ? 0.39 : 0.63, style === 'snowJar' ? 0.91 : 0.65, true);
}

export function sculpture(s, style, round) {
  const { oval, limb } = sculpt(s, round);
  if (style === 'iceBear') {
    oval(-0.51, 1.55, 0, 1.81, 0.91, 0.83);
    oval(-1.37, 1.65, 0, 1.03, 1.02, 0.91, white, ice);
    oval(0.59, 1.76, 0, 0.97, 0.95, 0.84, white, ice);
    limb([0.76, 2, 0], [1.867, 1.86, 0], 0.688, 0.448, white, ice);
    oval(1.835, 1.955, 0, 0.574, 0.49, 0.543);
    limb([2.048, 1.91, 0], [2.569, 1.71, 0], 0.346, 0.187);
    oval(2.596, 1.777, 0, 0.133, 0.097, 0.168, dark);
    for (const sign of [-1, 1]) {
      oval(1.656, 2.288, sign * 0.337, 0.178, 0.206, 0.119, white, ice);
      oval(2.092, 2.018, sign * 0.457, 0.052, 0.051, 0.046, dark);
      for (const hip of [-1.47, 0.738]) {
        const z = sign * 0.485, toe = hip + (hip > 0 ? sign : -sign) * 0.219;
        limb([hip, 1.59, z], [toe, 0.262, z], 0.482, 0.244);
        oval(toe + 0.125, 0.182, z, 0.41, 0.182, 0.293);
      }
    }
  } else if (style === 'iceStag') {
    oval(0.33, 1.79, -0.15, 0.74, 0.745, 1.456);
    limb([0.259, 1.89, 0.67], [-0.46, 2.979, 1.033], 0.566, 0.339, white);
    oval(-0.536, 3.105, 1.044, 0.436, 0.459, 0.491);
    limb([-0.63, 3.121, 1.206], [-1.024, 2.792, 1.583], 0.329, 0.169);
    oval(-1.034, 2.833, 1.619, 0.161, 0.101, 0.137, dark);
    for (const sign of [-1, 1]) {
      oval(-0.613 + sign * 0.341, 3.17, 1.292, 0.064, 0.055, 0.066, dark);
      limb([-0.548 + sign * 0.23, 3.345, 1.053], [-0.548 + sign * 0.743, 3.626, 1.073], 0.127, 0.027);
      const start = [-0.483 + sign * 0.247, 3.382, 0.94], fork = [-0.444 + sign * 0.647, 3.882, 0.727];
      limb(start, fork, 0.13, 0.096);
      limb(fork, [-0.44 + sign * 1.32, 4.359, 0.49], 0.108, 0.01, white);
      for (let i = 0; i < 3; i++) {
        const x = fork[0] + sign * 0.197 * i, y = fork[1] + i * 0.14, z = fork[2] - i * 0.07;
        limb([x, y, z], [x - sign * 0.121, y + 0.48 - i * 0.049, z + 0.126], 0.072, 0.006, white, ice, 6);
      }
      for (const z of [-1, 0.622]) {
        const x = 0.28 + sign * 0.411, knee = [x, 0.73, z + (z < 0 ? -0.222 : 0.146)];
        limb([x, 1.781, z], knee, z < 0 ? 0.341 : 0.271, 0.144);
        limb(knee, [x, 0.147, z], 0.136, 0.099);
        oval(x, 0.128, z + 0.011, 0.142, 0.128, 0.224, blue);
      }
    }
  } else {
    oval(0, 1, 0, 0.927, 0.926, 0.711);
    oval(0, 1.761, 0.169, 0.701, 0.672, 0.697);
    round(s, 0, 2.066, 0.12, [[0.779, 0, blue], [0.836, 0.132, white],
      [0.671, 0.237, ice], [0.337, 0.641, ice], [0, 0.788, white]], 10);
    oval(0.361, 2.672, 0.169, 0.244, 0.247, 0.22, white);
    oval(0, 1.605, 0.89, 0.196, 0.149, 0.212, white);
    for (const sign of [-1, 1]) {
      oval(sign * 0.272, 1.807, 0.815, 0.086, 0.082, 0.059, dark);
      oval(sign * 0.416, 0.286, 0.396, 0.446, 0.286, 0.568);
      oval(sign * 0.823, 1.05, 0.273, 0.305, 0.525, 0.343);
    }
  }
}

export function winterTent(s, round) {
  const canvas = color(0xb5b3c9), hem = color(0x34305d);
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, hem], [1, 0, hem], [0.984, 0.184, hem], [0.736, 2.051, canvas],
    [0.724, 2.146, white], [0.091, 3.046, ice], [0, 3.14, white]], 4, new THREE.Matrix4().makeRotationY(Math.PI / 4));
  const v = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] *= 3.956; s.pos[i + 2] *= 1.976;
    v.set(s.nor[i] / 3.956, s.nor[i + 1], s.nor[i + 2] / 1.976).normalize().toArray(s.nor, i);
  }
  const { limb } = sculpt(s, round);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const corner = [x * 2.041, 2.093, z * 1.019];
    limb([x * 2.795, 0.035, z * 1.397], corner, 0.048, 0.055, hem, hem, 5);
    limb(corner, [0, 3.13, 0], 0.065, 0.038, ruby, ruby, 5);
  }
  s.beam([0, 3.384, 0], [0.034, 0.305, 0.034], pine);
  s.beam([0.317, 3.546, 0], [0.32, 0.131, 0.038], ruby);
}

export function festiveFir(s, round) {
  round(s, 0, 0, 0, [[0.495, 0, pine], [0.361, 1.922, pine], [0, 7.25, pine]], 10);
  for (let j = 0; j < 6; j++) {
    const r = 3.267 - 0.49 * j;
    round(s, 0, 1.25 + 1.055 * j, 0, [[0, 0.22, fir], [r, 0, fir], [r * 0.87, 0.299, needles],
      [r * 0.853, 0.322, white], [r * 0.738, 0.551, ice], [r * 0.691, 0.592, needles],
      [j === 5 ? 0 : r * 0.238, 1.829, fir]], 14, new THREE.Matrix4().makeRotationY(j * 0.3));
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5 + 0.389 * j;
      const tone = [ruby, gold, blue][(j + k) % 3];
      round(s, Math.cos(a) * r * 0.927, 1.344 + j * 1.055, Math.sin(a) * r * 0.927,
        [[0, -0.143, tone], [0.146, 0, tone], [0, 0.164, white]], 6);
    }
  }
  const { limb } = sculpt(s, round);
  for (let j = 0; j < 5; j++) {
    const a = Math.PI * j * 0.4;
    limb([0, 8.416, 0], [0.616 * Math.sin(a), 8.416 + 0.616 * Math.cos(a), 0], 0.244, 0.004, gold, gold, 5);
    const x = 1.63 * Math.cos(a), z = 1.63 * Math.sin(a);
    s.beam([x, 0.354, z], [0.433, 0.354, 0.372], j % 2 ? ruby : dark);
    s.beam([x, 0.36, z], [0.066, 0.36, 0.38], gold);
    s.beam([x, 0.36, z], [0.441, 0.36, 0.063], gold);
  }
}

import * as THREE from 'three';

// Wall faces sit 5 cm behind the event origin. Let backing plates meet
// that face, with handles and shelves projecting out along local +Z.
const color = n => new THREE.Color(n);
const iron = color(0x443d39), brass = color(0xca984b), soot = color(0x211e22);
const pale = color(0xe4dabc), tin = color(0x898780), ink = color(0x44321e);
const bottles = [0x77817d, 0x3f425f, 0x9e5723, 0xa78b62, 0x66312a].map(color);
const tilt = a => new THREE.Matrix4().makeRotationX(a);
const roll = a => new THREE.Matrix4().makeRotationZ(a);

function supplyShelf(s, pose, round, [dark, wood, trim]) {
  s.beam([0, 0.26, 0.2], [0.741, 0.051, 0.262], wood);
  s.beam([0, 0.278, 0.461], [0.737, 0.026, 0.009], trim);
  s.beam([0, 0.364, -0.02], [0.728, 0.11, 0.041], dark);
  for (const side of [-0.54, 0.54]) {
    s.beam([side, 0.132, -0.006], [0.054, 0.132, 0.054], iron);
    s.beam([side, 0.12, 0.168], [0.042, 0.033, 0.211], iron, tilt(-0.5));
  }
  for (let k = 0; k < 4; k++) {
    const x = k * 0.343 - 0.515, h = 0.294 + (pose + k * 2) % 3 * 0.058;
    const c = bottles[k < 2 ? 0 : pose];
    const neck = pose === 2 ? 0.097 : 0.05;
    round(s, x, 0.31, 0.211, [[0.111, 0, iron], [0.145, 0.042, c], [0.145, 0.087, c],
      [0.146, 0.089, pale], [0.146, 0.194, pale], [0.145, 0.197, c], [0.145, h - 0.061, c],
      [neck, h, c], [neck, h + 0.085, c], [neck + 0.013, h + 0.089, trim],
      [neck + 0.013, h + 0.127, wood], [0, h + 0.127, trim]], 8);
    s.beam([x, 0.14 + 0.31, 0.356], [0.034, 0.026, 0.006], c);
  }
}

function toggle(s, pose) {
  s.beam([0, 0.3, 0], [0.186, 0.3, 0.062], iron);
  s.beam([0, 0.3, 0.062], [0.13, 0.245, 0.023], soot);
  for (const y of [0.03, 0.57]) s.beam([0, y, 0.064], [0.022, 0.021, 0.01], tin);
  s.beam([0, 0.3, 0.1], [0.117, 0.045, 0.041], tin);
  const sign = pose ? 1 : -1;
  s.beam([0, 0.3 + sign * 0.077, 0.17], [0.036, 0.036, 0.129], brass, tilt(-sign * 0.82));
  s.beam([0, 0.3 + sign * 0.166, 0.25], [0.081, 0.042, 0.049], pale);
}

function washstand(s, pose, round) {
  s.beam([0, 0.955, -0.01], [0.442, 0.955, 0.054], iron);
  s.beam([0, 1.459, 0.046], [0.394, 0.4, 0.023], color(0x969c99));
  s.beam([0, 0.39, 0.362], [0.076, 0.39, 0.069], tin);
  round(s, 0, 0.51, 0.368, [[0, 0, iron], [0.214, 0, iron], [0.41, 0.237, tin],
    [0.41, 0.293, pale], [0.35, 0.293, pale], [0.171, 0.078, tin], [0, 0.078, soot]]);
  s.beam([0, 0.978, 0.209], [0.039, 0.045, 0.209], brass);
  s.beam([0, 0.917, 0.39], [0.039, 0.09, 0.038], brass);
  for (const x of [-0.203, 0.203]) s.beam([x, 0.927, 0.087], [0.063, 0.055, 0.064], tin);
}

function vent(s, pose) {
  const n = pose === 8 ? 2 : 1;
  s.beam([0, 0.49, -0.01], [0.55, 0.49, 0.054], iron);
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : i ? 0.261 : -0.261;
    s.beam([x, 0.49, 0.042], [0.454 / n, 0.403, 0.024], soot);
    for (let j = -1; j <= 1; j++) s.beam([x + j * 0.24 / n, 0.49, 0.075], [0.021, 0.413, 0.023], tin);
  }
}

function notice(s, pose, round, [dark, wood, trim]) {
  const double = pose === 6, arrow = pose === 4;
  for (const x of double ? [-0.521, 0.521] : [0]) {
    s.beam([x, 0.777, 0], [0.083, 0.777, 0.082], dark);
    s.beam([x, 0.082, 0], [0.097, 0.082, 0.096], iron);
  }
  for (let i = 0; i < 3; i++) s.beam([0, 0.769 + i * 0.274, 0.108], [0.664, 0.133, 0.06], wood);
  s.beam([0, 1.497, 0.116], [0.71, 0.066, 0.14], trim);
  for (const face of [-1, 1]) {
    const z = 0.108 + face * 0.069;
    if (arrow) {
      s.beam([0, 1.04, z], [0.47, 0.044, 0.011], ink);
      for (const d of [-1, 1]) s.beam([-0.36, 1.04 + d * 0.102, z], [0.165, 0.04, 0.012], ink, roll(d * 0.73));
    } else {
      s.beam([0, 1.04, z], [0.414, 0.326, 0.012], pale);
      for (let i = 0; i < 4; i++) s.beam([0, 1.22 - i * 0.115, z + face * 0.015],
        [i === 3 ? 0.198 : 0.318, 0.019, 0.006], ink);
    }
  }
}

function tripod(s, photo, round, [dark, wood]) {
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    s.beam([0.241 * Math.cos(a), 0.543, -0.241 * Math.sin(a)], [0.047, 0.573, 0.045],
      wood, new THREE.Matrix4().makeRotationY(a).multiply(roll(0.406)));
  }
  s.beam([0, 1.11, 0], [0.167, 0.077, 0.154], dark);
  if (photo) {
    s.beam([0, 1.434, 0], [0.331, 0.257, 0.226], wood);
    s.beam([0, 1.434, 0.213], [0.302, 0.236, 0.033], soot);
    round(s, 0, 1.42, 0.23, [[0.153, 0, iron], [0.153, 0.155, brass], [0.121, 0.155, brass],
      [0.108, 0.136, soot], [0, 0.136, iron]], 12, tilt(Math.PI / 2));
  } else round(s, 0, 1.302, 0, [[0, -0.63, soot], [0.059, -0.63, iron], [0.059, -0.431, brass],
    [0.106, -0.43, iron], [0.106, 0.11, brass], [0.14, 0.11, iron], [0.14, 0.59, brass],
    [0.177, 0.59, iron], [0.177, 0.68, brass], [0.141, 0.68, brass], [0, 0.66, soot]], 12, tilt(1.09));
}

function candelabrum(s, pose, round) {
  round(s, 0, 0, 0, [[0.24, 0, brass], [0.207, 0.083, brass], [0.042, 0.145, ink],
    [0.042, 0.66, brass], [0.086, 0.706, brass], [0, 0.706, brass]]);
  s.beam([0, 0.53, 0], [0.296, 0.028, 0.027], brass);
  for (const x of [-0.269, 0, 0.269])
    round(s, x, x ? 0.52 : 0.673, 0, [[0.027, 0, brass], [0.027, 0.118, brass],
      [0.096, 0.148, brass], [0.051, 0.161, pale], [0.051, 0.434, pale], [0.012, 0.434, soot],
      [0.012, 0.461, soot], [0.04, 0.503, color(0xff992f)], [0, 0.621, pale]], 8);
}

function boundCross(s, pose, round, [dark, wood, trim]) {
  s.beam([0, 1.29, 0], [0.121, 1.29, 0.125], dark);
  s.beam([0, 1.872, 0], [0.84, 0.109, 0.103], wood);
  if (pose === 2) return;
  for (const y of [1.23, 1.36, 1.99]) round(s, 0, y, 0, [[0.166, 0, dark],
    [0.202, 0.015, trim], [0.201, 0.074, wood], [0.166, 0.089, dark]], 8);
  for (const sign of [-1, 1])
    s.beam([0.333 * sign, 1.562, 0.137], [0.024, 0.431, 0.021], trim, roll(-sign * 0.794));
}

const stain = color(0x822229);
function ironBath(s, filled, round, colors, length = 1.34) {
  for (const x of [-0.30 * length, 0.30 * length]) for (const z of [-0.28, 0.28])
    s.beam([x, 0.114, z], [0.046, 0.12, 0.044], brass, roll(-x * 0.42));
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0.168, iron], [0.41, 0.168, iron], [0.51, 0.45, tin],
    [0.546, 0.484, iron], [0.546, 0.541, pale], [0.473, 0.541, tin],
    [0.365, 0.23, iron], [0, 0.23, soot]], 18);
  if (filled === 1) round(s, 0, 0, 0, [[0.46, 0.473, stain], [0, 0.473, stain]], 18);
  if (filled === 2) {
    round(s, 0, 0, 0, [[0.321, 0.232, stain], [0, 0.232, stain]], 14);
    for (const x of [-0.19, -0.14, 0.09]) {
      const z = Math.sqrt(0.51 ** 2 - x * x);
      s.beam([x, 0.525, z], [0.016, 0.02, 0.045], stain);
      s.beam([x, 0.463, z + 0.026], [0.012, 0.067, 0.016], stain, tilt(0.42));
    }
  }
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] *= length;
    s.nor[i] /= length;
    const norm = Math.hypot(s.nor[i], s.nor[i + 1], s.nor[i + 2]) || 1;
    for (let j = i; j < i + 3; j++) s.nor[j] /= norm;
  }
  if (length > 2) {
    s.beam([1.26, 0.539, 0], [0.037, 0.216, 0.037], brass);
    s.beam([1.125, 0.73, 0], [0.163, 0.034, 0.037], brass);
    s.beam([0.98, 0.692, 0], [0.039, 0.071, 0.037], brass);
  }
}

function redPail(s, pose, round, [dark, wood, trim]) {
  round(s, 0, 0, 0, [[0, 0, dark], [0.306, 0, wood], [0.321, 0.09, iron], [0.324, 0.14, iron],
    [0.335, 0.145, wood], [0.38, 0.48, wood], [0.393, 0.49, iron], [0.397, 0.55, iron],
    [0.395, 0.589, trim], [0.34, 0.589, trim], [0.337, 0.533, dark], [0, 0.533, stain]], 12);
}

function cellarLedge(s, pose, round, [dark, wood, trim]) {
  s.beam([0, 0.145, 0.38], [0.619, 0.049, 0.438], wood);
  s.beam([0, 0.161, 0.822], [0.617, 0.019, 0.008], trim);
  for (const x of [-0.46, 0.46]) {
    s.beam([x, 0.049, 0.237], [0.043, 0.049, 0.294], dark);
    s.beam([x, 0.291, -0.012], [0.043, 0.109, 0.05], iron);
  }
}

function linenRail(s, pose) {
  s.beam([0, 0.978, 0.088], [0.745, 0.031, 0.03], iron);
  for (const x of [-0.364, 0.364]) {
    s.beam([x, 0.975, 0.028], [0.045, 0.046, 0.1], brass);
    s.beam([x, 0.516, 0.118], [0.332, 0.467, 0.028], pale);
    for (const dx of [-0.206, 0, 0.206])
      s.beam([x + dx, 0.5, 0.157], [0.018, 0.467, 0.017], tin);
    if (pose === 5) s.beam([x, 0.259, 0.181], [0.103, 0.151, 0.01], stain, roll(x));
  }
}

function hangingTools(s, pose, round, [dark, wood]) {
  s.beam([0, 1.061, -0.012], [0.694, 0.105, 0.054], dark);
  for (const side of [-1, 1]) {
    const x = side * 0.406;
    s.beam([x, 1.061, 0.116], [0.04, 0.036, 0.097], brass);
    s.beam([x, 0.82, 0.149], [0.058, 0.251, 0.043], wood);
    s.beam([x, 0.316, 0.149], [0.129, 0.264, 0.032], tin);
    s.beam([x, 0.145, 0.155], [0.13, 0.091, 0.031], stain);
  }
}

export const fixture = { supplyShelf, toggle, washstand, vent, notice, candelabrum, boundCross,
  ironBath, redPail, linenRail, hangingTools, cellarLedge,
  longBath: (s, pose, round, colors) => ironBath(s, 0, round, colors, 2.57),
  stainedBath: (s, pose, round, colors) => ironBath(s, 2, round, colors, 2.57),
  camera: (s, pose, round, colors) => tripod(s, true, round, colors),
  telescope: (s, pose, round, colors) => tripod(s, false, round, colors) };

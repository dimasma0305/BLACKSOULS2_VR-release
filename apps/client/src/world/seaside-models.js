import * as THREE from 'three';

const color = n => new THREE.Color(n);
const lime = color(0xfffdf1), plaster = color(0xdee4df), stone = color(0xabb9b9), shade = color(0x809297);
const iron = color(0x183960), azure = color(0x3166a2), sky = color(0x609cc7), gold = color(0xcda762);
const inset = color(0x24383f), amber = color(0xd5b870);
const turn = angle => new THREE.Matrix4().makeRotationZ(angle);

function azureRail(s, w, d, k) {
  const single = k <= 131, z = d - 0.132;
  const standard = x => {
    s.beam([x, 0.486, z], [0.043, 0.486, 0.043], iron);
    s.beam([x, 0.071, z], [0.085, 0.071, 0.085], azure);
    s.beam([x, 0.944, z], [0.059, 0.047, 0.059], azure);
    s.beam([x, 1.034, z], [0.06, 0.06, 0.059], sky, turn(Math.PI / 4));
  };
  if (single) return standard((k & 1 ? 1 : -1) * (w - 0.132));
  for (const h of [0.2, 0.889]) s.beam([0, h, z], [w, 0.035, 0.034], azure);
  for (const i of [-2, -1, 0, 1, 2]) s.beam([i * 0.25, 0.542, z], [0.023, 0.339, 0.024], iron);
  for (const sign of [-1, 1]) standard(sign * (w - 0.082));
}

function plasterRim(s, w, d, k) {
  if (k >= 225) {
    const sign = k === 225 ? 1 : -1;
    s.beam([sign * 0.5, 0.74, 0], [0.25, 0.74, 0.344], plaster);
    s.beam([sign * 0.47, 0.097, 0], [0.28, 0.097, 0.403], stone);
    for (let i = 0; i < 3; i++) s.beam([sign * (0.555 - i * 0.146), 1.207 + 0.09 * i, 0],
      [0.192, 0.094, 0.357], lime);
    return;
  }
  const side = k === 24 || k === 26;
  const band = (x, y, width, h, thickness, material, rotation) => {
    if (side) s.beam([k === 24 ? -0.618 : 0.618, y, x], [thickness, h, width], material);
    else s.beam([x, y, d - 0.132], [width, h, thickness], material, rotation);
  };
  band(0, 0.07, w, 0.07, 0.128, stone);
  if (k < 160) {
    band(0, 0.223, w, 0.085, 0.093, plaster);
    band(0, 0.342, w, 0.037, 0.126, lime);
    return;
  }
  // Each crest meets the adjacent bay at the same height. Recesses
  // and peaks follow the alternating curves on the source sheet.
  const rise = k === 161 || k === 167 ? -0.195 : 0.193;
  const crown = i => 0.485 + rise * Math.sin(Math.PI * i / 6);
  for (let i = 0; i < 6; i++) {
    const a = crown(i), b = crown(i + 1), x = (i - 2.5) * 0.25;
    band(x, (a + b) / 4 + 0.07, 0.125, (a + b) / 4 - 0.07, 0.101, plaster);
    band(x, (a + b) / 2, Math.hypot(0.125, (b - a) / 2) + 0.006, 0.053, 0.131, lime,
      turn(Math.atan2(b - a, 0.25)));
  }
}

function azureArch(s, w, d, k) {
  const wide = k === 64, h = wide ? 4.32 : k === 162 ? 4.47 : 3.04;
  const gap = wide ? 0.868 : 0.554, pier = (w - gap) * 0.5, z = k === 244 ? 0.51 : 0;
  const r = wide ? 0.705 : 0.481, depth = wide ? 0.514 : 0.211;
  const base = 2.29;
  for (const side of [-1, 1]) {
    const x = side * (gap + pier);
    s.beam([x, h / 2, z], [pier, h / 2, depth], plaster);
    s.beam([x, 0.088, z], [pier + 0.044, 0.088, depth + 0.055], stone);
    s.beam([x, base - 0.078, z], [pier + 0.028, 0.076, depth + 0.04], lime);
    if (wide) for (let i = -1; i <= 1; i++)
      s.beam([x + 0.356 * i, 0.079, z + depth + 0.064], [0.147, 0.063, 0.024], gold);
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * (i + 0.5) / 12, x = gap * Math.cos(a), y = base + r * Math.sin(a);
    const half = Math.hypot(gap * Math.sin(a), r * Math.cos(a)) * 0.14;
    s.beam([x, y, z], [half, 0.082, depth + 0.041], i % 2 ? lime : stone,
      turn(Math.atan2(-r * Math.cos(a), gap * Math.sin(a))));
    const dx = gap * (Math.cos(i * Math.PI / 12) - Math.cos((i + 1) * Math.PI / 12)) / 2;
    const center = x * Math.cos(Math.PI / 24);
    s.beam([center, (y + h) / 2, z], [dx, (h - y) / 2, depth], plaster);
  }
  s.beam([0, h - 0.056, z], [w + 0.016, 0.056, depth + 0.055], lime);
}

function seaNiche(s, w, d, k) {
  // A recessed panel under the sill ties the relief to the street
  // and leaves the lower moulding when a cut severs the window.
  s.beam([0, 0.598, d], [0.455, 0.598, 0.033], stone);
  s.beam([0, 0.114, d + 0.035], [0.535, 0.114, 0.091], plaster);
  for (const side of [-1, 1])
    s.beam([side * 0.412, 0.681, d + 0.049], [0.057, 0.476, 0.052], lime);
  if (k === 174) {
    s.beam([0, 1.95, d], [0.521, 0.786, 0.043], stone);
    s.beam([0, 1.95, d + 0.048], [0.469, 0.736, 0.034], shade);
    s.beam([0, 2.259, d + 0.106], [0.294, 0.167, 0.052], lime);
    for (const side of [-1, 1]) {
      s.beam([side * 0.223, 2.428, d + 0.106], [0.076, 0.117, 0.051], lime, turn(-side * 0.48));
      s.beam([side * 0.132, 2.269, d + 0.16], [0.034, 0.018, 0.014], shade);
    }
    for (const x of [-0.26, -0.09, 0.09, 0.26])
      s.beam([x, 1.955 - Math.abs(x) * 0.52, d + 0.102], [0.062, 0.084, 0.05], lime, turn(-x * 1.62));
    for (const side of [-1, 1]) s.beam([0.079 * side, 1.629, d + 0.104],
      [0.107, 0.13, 0.051], lime, turn(0.62 * side));
    return;
  }
  s.beam([0, 1.95, d], [0.444, 0.757, 0.044], k === 116 ? inset : amber);
  for (const sign of [-1, 1]) {
    s.beam([sign * 0.468, 1.95, d + 0.032], [0.049, 0.792, 0.091], plaster);
    s.beam([0, 1.95 + sign * 0.748, d + 0.056], [0.554, 0.064, 0.141], sign > 0 ? lime : stone);
  }
  s.beam([0, 2.244, d + 0.068], [0.433, 0.028, 0.03], shade);
}

function limeSteps(s, w, d, k) {
  const landing = k >= 234;
  const side = k === 68 || k === 126 || k === 236 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const h = (4 - i) * (landing ? 0.051 : 0.071);
    const z = -d + (i + 0.5) * 0.375;
    s.beam([0, h / 2, z], [w, h / 2, 0.187], !landing && i > 1 ? shade : stone);
    s.beam([0, h, z + 0.134], [w, 0.019, 0.052], landing ? lime : plaster);
    if (k !== 235) s.beam([side * (w - 0.103), h / 2 + 0.044, z], [0.101, h / 2 + 0.044, 0.187], lime);
  }
}

export const seasideModels = { azureArch, azureRail, limeSteps, plasterRim, seaNiche };

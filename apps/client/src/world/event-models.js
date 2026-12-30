import * as THREE from 'three';

const rgb = hex => new THREE.Color(hex);
const ivory = rgb(0xf6ebda), cream = rgb(0xcab89f), gill = rgb(0x9e806c), snow = rgb(0xe5f4fc);
const iron = rgb(0x393542), black = rgb(0x1b1925), brass = rgb(0xd9a451), blue = rgb(0x254b90);
const around = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const tau = Math.PI * 2;

// Cap radius, spring height and rise in metres. Keep a narrow stem on
// the event cell so the player can still walk under the giant canopies.
const caps = {
  redButton: [0xb42120, 0.61, 0.63, 0.68], purpleButton: [0x7323aa, 0.61, 0.63, 0.68],
  scarletCap: [0xc63636, 2.62, 2.8, 2.82], violetCap: [0x6a3b9c, 2.62, 2.8, 2.82],
  blueCap: [0x3365a1, 2.55, 3.75, 1.62], rubyCap: [0xc02331, 2.55, 3.75, 1.62],
  blueBud: [0x67c6e9, 0.62, 3.19, 1.59], whiteCap: [0xe8dbc6, 2.05, 2.44, 1.28],
  yellowCap: [0xe4b52f, 2.16, 4.01, 1.66], orangeCap: [0xcc5324, 2.16, 4.01, 1.66],
  greenCap: [0x47853d, 2.21, 4.61, 1.27], umberCap: [0x965836, 2.21, 4.61, 1.27],
  brownCap: [0x96452b, 2.07, 3.68, 1.91],
};

export function mushroom(s, style, pose, round) {
  const [hex, r, y, h] = caps[style], tone = rgb(hex), deep = tone.clone().multiplyScalar(0.53);
  const bulb = style === 'scarletCap' || style === 'violetCap';
  const pointed = style === 'greenCap' || style === 'umberCap';
  const small = style.endsWith('Button');
  const w = small ? 0.21 : bulb ? 0.69 : style === 'blueBud' ? 0.25 : 0.45;
  round(s, 0, 0, 0, [[0, 0, gill], [w * 0.86, 0, cream], [w, y * 0.14, ivory],
    [w * (bulb ? 0.98 : 0.72), y * 0.36, cream], [w * 0.62, y * 0.73, ivory],
    [w, y, gill], [0, y + h * 0.25, cream]], 14);
  if (!bulb && !small) round(s, 0, y * 0.64, 0, [[w * 0.6, 0, gill], [w * 1.42, 0, cream],
    [w * 1.53, 0.06, ivory], [w * 0.74, y * 0.14, cream]], 12);
  const profile = [[0, y - h * 0.24, gill], [r * 0.65, y - h * 0.21, cream], [r * 0.96, y - h * 0.1, gill], [r, y, deep]];
  if (pointed) profile.push([r * 0.93, y + h * 0.16, tone], [r * 0.31, y + h * 0.58, deep], [0, y + h, tone]);
  else for (let i = 1; i <= 8; i++) {
    const a = i * Math.PI / 16;
    profile.push([r * Math.cos(a), y + h * Math.sin(a), tone]);
  }
  round(s, 0, 0, 0, profile, small ? 16 : 28);
  // Shallow ribs under the lip, visible from the path below.
  if (!small && style !== 'blueBud') for (let i = 0; i < 24; i++) {
    const a = tau * i / 24;
    const rib = (u, v, b = a) => [u * r * Math.cos(b), y - v * h, u * r * Math.sin(b)];
    for (const sign of [-1, 1]) {
      const edge = rib(0.65, 0.19, a + 0.048 * sign), tip = rib(0.64, 0.296);
      s.tri(rib(0.15, 0.22), tip, edge, sign > 0 ? cream : gill);
      s.tri(rib(0.97, 0.08), edge, tip, sign > 0 ? cream : gill);
    }
  }
  if (bulb || small || ['brownCap', 'rubyCap', 'blueCap'].includes(style)) {
    // Follow the surface normal of the ellipsoid. A flat decal would
    // disappear at the rim, particularly from underneath a large cap.
    for (let j = 0; j < (small ? 2 : 3); j++) {
      const b = (bulb ? 0.198 : 0.13) + j * 0.49, n = (bulb || small ? 8 : 17) - j * 2;
      for (let i = 0; i < n; i++) {
        const a = tau * (i + j * 0.39) / n, rad = r * Math.cos(b);
        const dot = r * (bulb ? 0.221 : small ? 0.135 : 0.067) * (0.82 + 0.23 * Math.sin(i * 7 + j));
        const turn = around(a).multiply(tilt(-Math.atan2(h * Math.cos(b), r * Math.sin(b))));
        round(s, rad * Math.cos(a), y + h * Math.sin(b), -rad * Math.sin(a),
          [[dot, -0.038 * r, cream], [dot, 0, ivory], [dot * 0.71, dot * 0.18, ivory], [0, dot * 0.22, ivory]], 7, turn);
      }
    }
  }
  if (pose) for (let k = 0; k < s.pos.length; k++) s.pos[k] *= 1.24;
}

export function lemonTree(s, round, [dark, bark]) {
  round(s, 0, 0, 0, [[0.59, 0, dark], [0.31, 0.35, bark], [0.23, 1.04, dark],
    [0.3, 1.69, bark], [0.12, 2.81, dark]], 9);
  for (let i = 0; i < 9; i++) {
    const a = tau * i / 9, x = Math.cos(a), z = -Math.sin(a), y = 2.09 + (i % 3) * 0.32;
    s.beam([0.52 * x, y - 0.58, 0.52 * z], [0.86, 0.095, 0.12], bark, around(a).multiply(tilt(0.78)));
    s.beam([0.39 * x, 0.153, 0.39 * z], [0.37, 0.066, 0.08], dark, around(a).multiply(tilt(-0.24)));
    const green = rgb([0x48762a, 0x567f29, 0x799432][i % 3]);
    for (const [u, v, b] of [[1.06, y, 0.92], [0.59, y + 0.78, 0.96], [1.68, y - 0.07, 0.45]]) {
      round(s, u * x, v, u * z, [[0, -0.65 * b, rgb(0x284321)], [0.81 * b, -0.43 * b, rgb(0x365a1d)],
        [b, 0.03, green], [0.61 * b, 0.53 * b, green], [0, 0.74 * b, rgb(0x93ae48)]], 7, around(a));
      // Small folded leaf clusters break up the crown from the side and below.
      for (let j = 0; j < 14; j++) {
        const angle = a + j * 2.4, dy = j / 14 - 0.48, length = b * (1 - Math.abs(dy));
        const leaf = (size, lift, turn) => [u * x + length * size * Math.cos(angle + turn),
          v + b * (dy + lift), u * z - length * size * Math.sin(angle + turn)];
        const base = leaf(0.66, 0, 0), tip = leaf(1.31, -0.136, 0);
        s.tri(base, leaf(1.07, 0.037, 0.21), tip, green);
        s.tri(base, tip, leaf(1.07, 0.083, -0.21), rgb(j % 3 ? 0x89a937 : 0x3f6424));
      }
    }
    for (const [u, v] of [[1.84, y - 0.33], [1.49, y + 0.69]]) {
      round(s, u * x, v, u * z, [[0, -0.22, rgb(0xaa6b16)], [0.14, -0.11, rgb(0xe4a41c)],
        [0.155, 0.052, rgb(0xffda29)], [0.07, 0.18, rgb(0xffed78)], [0, 0.21, green]], 8);
    }
  }
}

export function teaSet(s, white, round) {
  const glaze = white ? ivory : rgb(0x202239), shade = white ? cream : black, gold = rgb(0xefc26b);
  round(s, 0, 0, 0, [[0, 0, shade], [1.46, 0, shade], [2.47, 0.27, glaze], [2.51, 0.35, gold],
    [2.45, 0.4, gold], [2.26, 0.34, blue], [2.19, 0.3, gold], [1.6, 0.16, glaze], [0, 0.15, glaze]], 32);
  round(s, 0, 0, 0, [[0.87, 0.15, gold], [0.87, 0.24, gold], [0.61, 0.3, shade],
    [0.82, 0.47, glaze], [1.23, 0.81, glaze], [1.49, 1.43, glaze], [1.53, 1.46, gold],
    [1.58, 1.64, blue], [1.61, 1.69, gold], [1.52, 1.7, gold], [1.43, 1.43, shade],
    [1.43, 1.42, rgb(0x99351b)], [0, 1.42, rgb(0x58140d)]], 32);
  for (let i = 0; i < 20; i++) {
    const a = tau * i / 20;
    s.beam([1.553 * Math.cos(a), 1.55, -1.553 * Math.sin(a)], [0.032, 0.055, 0.055], gold,
      around(a).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 4)));
  }
  for (let i = 0; i < 14; i++) {
    const a = -2.38 + i * 0.336;
    round(s, 1.58 + 0.52 * Math.cos(a), 1.04 + 0.51 * Math.sin(a), 0,
      [[0.093, -0.097, gold], [0.098, 0, glaze], [0.093, 0.097, gold]], 8, tilt(a));
  }
}

export function ruinedWell(s, round) {
  round(s, 0, 0, 0, [[0, 0.02, black], [0.79, 0.02, black], [0.79, 0.66, iron],
    [0.67, 0.66, iron], [0.67, 0.058, black], [0, 0.058, black]], 16);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 14; i++) {
    const broken = i >= 9 && i <= 12;
    const a = tau * (i + row * 0.5) / 14;
    if (row >= 2 && broken) continue;
    const face = rgb([0x4a5254, 0x687070, 0x525c61, 0x778080][(i + row) % 4]);
    s.beam([0.83 * Math.cos(a), row * 0.245 + 0.122, -0.83 * Math.sin(a)],
      [row === 3 ? 0.227 : 0.19, 0.12, 0.181], face, around(a));
    if (row === 1 && broken) s.beam([1.28 * Math.cos(a), 0.128, -1.28 * Math.sin(a)],
      [0.19, 0.128, 0.172], face, around(a * 3));
  }
}

export function signalPost(s, style, round, wood) {
  if (style === 'snowLantern') {
    s.beam([0.42, 1.36, 0], [0.093, 1.36, 0.106], wood);
    s.beam([0, 2.58, 0], [0.67, 0.094, 0.11], wood);
    s.beam([0, 2.74, 0], [0.68, 0.077, 0.13], snow);
    s.beam([0.228, 2.29, 0], [0.066, 0.32, 0.061], wood, tilt(0.78));
    round(s, -0.39, 1.35, 0, [[0, 0, iron], [0.22, 0.1, iron], [0.2, 0.18, brass],
      [0.25, 0.5, ivory], [0.29, 0.57, iron], [0.17, 0.69, snow], [0.04, 0.73, snow], [0.028, 1.15, iron]], 6);
  } else if (style === 'blueBrazier') {
    round(s, 0, 0, 0, [[0.35, 0, black], [0.31, 0.28, blue], [0.084, 0.49, iron],
      [0.064, 1.37, iron], [0.33, 1.53, blue], [0.36, 1.61, iron], [0, 1.61, blue]], 8);
    for (const x of [-0.14, 0, 0.14]) round(s, x, 1.59, 0, [[0.126, 0, blue],
      [0.14, 0.14, rgb(0x349ef9)], [0, x ? 0.43 : 0.62, snow]], 6, tilt(-x));
  } else {
    round(s, 0, 0, 0, [[0.28, 0, iron], [0.26, 0.33, iron], [0.112, 0.4, black],
      [0.102, 4.63, iron], [0.17, 4.7, black], [0, 4.86, iron]], 10);
    const red = rgb(0xbc332b);
    s.beam([-0.61, 4.15, 0], [0.71, 0.133, 0.069], red);
    s.beam([-1.05, 4.15, 0], [0.069, 0.135, 0.073], ivory);
    for (const side of [-1, 1]) for (const [y, tone] of [[4.15, red], [3.73, blue]]) {
      round(s, 0, y, 0, [[0.236, 0, black], [0.23, 0.19, iron], [0.167, 0.21, brass],
        [0.15, 0.223, tone], [0, 0.27, tone]], 12, new THREE.Matrix4().makeRotationX(side * Math.PI / 2));
    }
  }
}

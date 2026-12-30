import * as THREE from 'three';

const rgb = hex => new THREE.Color(hex);
const deep = rgb(0x3a3436), bronze = rgb(0x726354), edge = rgb(0xd0bc8d);
const pale = rgb(0xc3b697), stone = rgb(0x94866e), shade = rgb(0x655b53), red = rgb(0xa33723);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const forward = new THREE.Matrix4().makeRotationX(Math.PI / 2);

// Components are authored in metres about the centre of the base. Turn
// each tapered segment before adding it to the same sliceable solid.
function tools(s, round) {
  const rod = (a, b, r, top, color, sides = 8) => {
    const delta = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), h = delta.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    round(s, ...a, [[0, 0, color], [r, 0, color], [top, h, color], [0, h, color]], sides,
      new THREE.Matrix4().makeRotationFromQuaternion(rotation));
  };
  const bead = (x, y, z, r, height, color) => round(s, x, y, z,
    [[0, -height, color], [0.8 * r, -0.59 * height, color], [r, 0, color],
      [0.78 * r, 0.62 * height, color], [0, height, color]], 10);
  return { rod, bead };
}

function pedestal(s, round, { rod, bead }) {
  const slab = (y, w, h, d, c) => s.beam([0, y, 0], [w, h, d], c);
  slab(0.12, 1.97, 0.12, 1.45, shade);
  slab(0.28, 1.85, 0.047, 1.37, edge);
  slab(1.07, 1.71, 0.76, 1.21, bronze);
  slab(1.81, 1.87, 0.09, 1.34, deep);
  slab(1.94, 1.94, 0.058, 1.39, edge);
  slab(2.08, 1.78, 0.088, 1.26, stone);
  for (const side of [-1, 1]) {
    s.beam([0, 1.05, side * 1.221], [0.95, 0.69, 0.02], deep);
    s.beam([0, 0.73, side * 1.25], [0.58, 0.405, 0.022], shade);
    for (const hand of [-1, 1]) {
      const x = hand * 1.54, z = side * 1.12;
      round(s, x, 0.31, z, [[0.28, 0, deep], [0.3, 0.14, edge], [0.19, 0.2, stone],
        [0.16, 1.11, shade], [0.29, 1.25, pale], [0.26, 1.51, shade]], 8);
      rod([hand * 0.66, 0.31, side * 1.286], [hand * 0.66, 1.09, side * 1.286], 0.07, 0.07, pale);
      rod([hand * 0.68, 1.05, side * 1.286], [0, 1.61, side * 1.286], 0.075, 0.061, pale);
      bead(x, 1.97, z, 0.31, 0.31, shade);
      bead(x, 1.98, z + side * 0.18, 0.2, 0.24, pale);
      for (const eye of [-1, 1]) bead(x + eye * 0.094, 2, z + side * 0.34, 0.053, 0.04, deep);
    }
    s.beam([0, 1.61, side * 1.32], [0.087, 0.087, 0.034], edge, tilt(Math.PI / 4));
    for (const hand of [-1, 1]) {
      const z = side * 1.264;
      rod([hand * 0.862, 0.324, z], [hand * 0.862, 1.61, z], 0.049, 0.041, stone, 6);
      rod([hand * 0.44, 0.332, z], [hand * 0.44, 0.935, z], 0.032, 0.038, stone, 6);
      rod([hand * 0.44, 0.935, z], [0, 1.307, z], 0.038, 0.038, stone, 6);
      for (const y of [0.45, 1.46]) bead(hand * 0.861, y, z, 0.081, 0.097, edge);
    }
    for (let j = -2; j <= 2; j++)
      s.beam([side * 1.731, 1.01, 0.32 * j], [0.046, 0.59, 0.043], stone);
  }
  round(s, 0, 2.16, 0, [[1.17, 0, deep], [1.02, 0.17, stone], [0.89, 0.2, edge], [0, 0.2, shade]], 16);
}

function wings(s, { rod }, origin, spread, rise, feathered) {
  const [x, y, z] = origin;
  for (const side of [-1, 1]) {
    const at = (u, v, d) => [x + spread * u * side, y + v * rise, z + d];
    const base = at(0.1, 0, 0), elbow = at(0.51, 0.78, -0.26), tip = at(1, 1, -0.74);
    rod(base, elbow, 0.17, 0.114, pale);
    rod(elbow, tip, 0.114, 0.012, edge);
    if (feathered) {
      for (let i = 0; i < 10; i++) {
        const f = i / 10;
        rod(at(0.15 + 0.4 * f, 0.49 * f, -0.18), at(0.29 + f * 0.73, 0.23 + f * 0.8, -0.78),
          0.185, 0.022, i % 2 ? stone : pale);
        rod(at(0.21 + f * 0.32, 0.34 + f * 0.37, -0.33), at(0.33 + 0.55 * f, -0.72 + 1.05 * f, -0.033),
          0.164, 0.012, i % 2 ? pale : edge);
      }
    } else {
      const points = [base, at(0.37, -0.06, 0.16), at(0.56, 0.18, 0.054),
        at(0.73, 0.34, -0.12), at(0.86, 0.62, -0.42), tip];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const fold = a.map((v, k) => (v + b[k]) / 2 + [0, 0.114, -0.054][k]);
        // Two folded skins meet along the scalloped trailing edge.
        for (const face of [-1, 1]) {
          const root = [elbow[0], elbow[1], elbow[2] + 0.055 * face];
          s.tri(root, face * side > 0 ? a : b, fold, shade);
          s.tri(root, fold, face * side > 0 ? b : a, bronze);
        }
        rod(elbow, b, 0.062, 0.014, stone, 5);
      }
    }
  }
}

export function monument(s, style, round) {
  const parts = tools(s, round), { bead, rod } = parts;
  pedestal(s, round, parts);
  if (style === 'angelStatue') {
    wings(s, parts, [0, 4.28, -0.12], 1.67, 1.58, true);
    s.lathe([[0.91, 2.33, shade], [0.78, 2.58, stone], [0.43, 3.76, pale],
      [0.528, 4.16, shade], [0.53, 4.49, stone], [0.17, 4.69, pale]], { staves: 13,
      lobes: a => 1 + Math.sin(13 * a) * 0.084 });
    bead(0, 4.93, 0, 0.35, 0.47, shade);
    bead(0, 4.89, 0.142, 0.235, 0.308, pale);
    for (const side of [-1, 1]) {
      rod([side * 0.43, 4.34, 0.061], [side * 0.58, 3.96, 0.34], 0.22, 0.172, stone);
      rod([side * 0.58, 3.96, 0.34], [side * 0.081, 4, 0.67], 0.18, 0.099, pale);
      bead(side * 0.079, 4.95, 0.365, 0.045, 0.021, deep);
    }
    rod([0, 2.34, 0.72], [0, 4.23, 0.72], 0.016, 0.097, edge, 4);
    s.beam([0, 3.88, 0.72], [0.34, 0.045, 0.051], bronze);
    bead(0, 4.24, 0.72, 0.087, 0.095, edge);
  } else if (style === 'batStatue') {
    wings(s, parts, [0, 3.03, 0], 2.08, 1.39, false);
    bead(0, 2.87, 0, 0.47, 0.62, shade);
    bead(0, 3.32, 0.22, 0.42, 0.36, stone);
    bead(0, 3.19, 0.58, 0.202, 0.126, deep);
    for (const side of [-1, 1]) {
      rod([0.24 * side, 3.42, 0.21], [0.39 * side, 3.87, 0.15], 0.158, 0.02, bronze);
      bead(side * 0.155, 3.377, 0.594, 0.073, 0.042, red);
      rod([0.24 * side, 2.72, 0.11], [0.5 * side, 2.31, 0.39], 0.102, 0.076, stone);
    }
  } else if (style === 'birdStatue') {
    wings(s, parts, [0, 3.65, 0], 2.07, 1.41, true);
    bead(0, 3.56, 0, 0.64, 0.908, stone);
    bead(0, 4.53, 0.23, 0.426, 0.49, pale);
    rod([0, 4.58, 0.52], [0, 4.42, 1.09], 0.192, 0.052, bronze);
    for (const side of [-1, 1]) {
      bead(0.244 * side, 4.65, 0.545, 0.068, 0.06, deep);
      rod([0.21 * side, 3, 0.05], [0.331 * side, 2.37, 0.3], 0.135, 0.087, bronze);
      for (let i = -1; i <= 1; i++) rod([0.331 * side, 2.41, 0.3], [0.33 * side + 0.146 * i, 2.35, 0.7], 0.051, 0.018, pale);
    }
  } else {
    const dragon = style === 'dragonStatue';
    if (dragon) {
      bead(-0.24, 2.813, 0.037, 0.725, 0.535, bronze);
      for (const side of [-1, 1]) {
        rod([-0.31, 2.91, side * 0.34], [0.23, 2.455, side * 0.58], 0.193, 0.143, stone);
        for (let i = 0; i < 3; i++) rod([0.223, 2.47, side * 0.58],
          [0.604, 2.357, side * (0.421 + i * 0.119)], 0.052, 0.019, edge, 5);
      }
    }
    const path = dragon ? [[0, 2.56, 0], [0.65, 2.73, 0], [1.04, 3.06, 0.13], [0.54, 3.33, 0.76],
      [-0.35, 3.36, 0.52], [-0.71, 3.87, 0], [-0.45, 4.17, -0.12], [0.28, 4.32, 0.18]] :
      Array.from({ length: 27 }, (_, i) => {
        const t = i / 26, a = 11 * t;
        return [Math.cos(a) * (1.05 - t * 0.54), 2.37 + t * (0.85 + t * 2.1), Math.sin(a) * (0.77 - t * 0.45)];
      });
    for (let i = 1; i < path.length; i++) {
      const w = Math.min(0.302, 0.092 + i * 0.043);
      rod(path[i - 1], path[i], w, w, stone);
      bead(...path[i], w * 1.037, w * 1.09, i % 2 ? pale : stone);
    }
    const [x, y, z] = path.at(-1);
    if (dragon) wings(s, parts, [-0.21, 3.72, -0.18], 1.76, 2.02, false);
    bead(x, y, z, 0.476, 0.371, stone);
    rod([x, y, z + 0.16], [x, y - 0.122, z + 0.78], 0.31, 0.223, bronze);
    for (const side of [-1, 1]) {
      bead(x + 0.25 * side, y + 0.13, z + 0.353, 0.086, 0.047, deep);
      rod([x + side * 0.177, y - 0.14, z + 0.647], [x + side * 0.137, y - 0.436, z + 0.66], 0.078, 0, pale, 6);
      if (dragon) rod([x + 0.23 * side, y + 0.19, z], [x + 0.47 * side, y + 0.63, z - 0.34], 0.111, 0, edge);
    }
  }
}

export function standingMirror(s, haunted, round) {
  const frame = (r, d, visible, color) => {
    const start = s.pos.length;
    round(s, 0, 0, 0, [[0, -d, bronze], [r, -d, deep], [r, 0, edge], [visible, d, bronze],
      [visible * 0.97, d, color], [0, d, color]], 24, forward);
    for (let k = start; k < s.pos.length; k += 3) {
      s.pos[k + 1] = 1.41 + 1.47 * s.pos[k + 1];
      const normal = new THREE.Vector3(s.nor[k], s.nor[k + 1] / 1.47, s.nor[k + 2]).normalize();
      normal.toArray(s.nor, k);
    }
  };
  frame(0.68, 0.126, 0.56, haunted ? rgb(0x50535c) : rgb(0x888d98));
  for (const y of [0.443, 2.37]) s.beam([0, y, 0], [0.074, 0.094, 0.137], edge, tilt(Math.PI / 4));
  for (const side of [-1, 1]) {
    s.beam([side * 0.644, 0.75, 0], [0.054, 0.75, 0.062], bronze);
    s.beam([side * 0.644, 0.061, 0], [0.101, 0.061, 0.421], shade);
    if (haunted) s.beam([side * 0.16, 1.68, 0.136], [0.09, 0.049, 0.012], red, tilt(0.35 * side));
  }
  s.beam([0, 0.277, 0], [0.64, 0.049, 0.057], edge);
}

export function chapel(s, round, [dark, wood, trim]) {
  const slate = rgb(0x493831), ash = rgb(0x665045);
  s.beam([0, 2.21, 0], [4.23, 2.21, 4.19], dark);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const y = 0.17 + i * 0.34, color = i % 3 ? wood : bronze;
      round(s, sign * 4.18, y, -4.39, [[0, 0, trim], [0.184, 0, color], [0.184, 8.78, color], [0, 8.78, trim]], 8, forward);
      round(s, 4.36, y, sign * 4.16, [[0, 0, trim], [0.187, 0, color], [0.187, 8.72, color], [0, 8.72, trim]], 8, tilt(Math.PI / 2));
    }
    for (let i = 0; i < 12; i++) {
      const u = i / 12;
      s.beam([sign * (0.18 + 4.31 * u), 7.53 - 3.11 * u, 0], [0.265, 0.127, 4.49], i % 2 ? slate : ash, tilt(-sign * 0.624));
      s.beam([0, 4.42 + u * 3.11, sign * 4.18], [4.33 - u * 4.32, 0.138, 0.112], wood);
    }
    for (const face of [-1, 1]) {
      const x = sign * 2.87, z = face * 4.36;
      s.beam([x, 2.51, z], [0.632, 1.41, 0.042], dark);
      s.beam([x, 2.5, face * 4.419], [0.5, 1.22, 0.025], rgb(0x211d20));
      for (let i = -2; i <= 2; i++) {
        s.beam([x + i * 0.203, 2.5, face * 4.452], [0.019, 1.22, 0.017], edge);
        s.beam([x, 2.5 + i * 0.444, face * 4.457], [0.5, 0.018, 0.013], trim);
      }
    }
    s.beam([sign * 0.664, 1.47, 4.34], [0.65, 1.47, 0.065], dark);
    for (let i = 0; i < 5; i++) s.beam([sign * (0.144 + i * 0.247), 1.43, 4.42], [0.117, 1.411, 0.032], wood);
    for (const y of [0.41, 2.45]) s.beam([sign * 0.661, y, 4.468], [0.637, 0.047, 0.02], deep);
    s.beam([sign * 0.183, 1.36, 4.487], [0.046, 0.146, 0.036], edge);
    s.beam([sign * 1.33, 5.55, 3.38], [0.168, 2.85, 0.936], dark);
  }
  s.beam([0, 4.64, 3.45], [1.33, 1.68, 0.93], wood);
  s.beam([0, 7.35, 2.62], [1.32, 0.97, 0.14], deep);
  s.beam([0, 8.46, 3.43], [1.676, 0.161, 1.076], slate);
  for (let i = 0; i < 10; i++) s.beam([0, 3.093 + i * 0.327, 4.398], [1.21, 0.149, 0.067], i % 2 ? wood : bronze);
  for (const sign of [-1, 1]) {
    s.beam([sign * 1.292, 5.601, 4.431], [0.101, 2.727, 0.064], dark);
    s.beam([sign * 0.39, 4.73, 4.491], [0.052, 1.029, 0.072], trim);
  }
  s.beam([0, 4.73, 4.469], [0.34, 1.019, 0.051], deep);
  for (const x of [-0.144, 0.144]) s.beam([x, 4.73, 4.536], [0.025, 1.019, 0.02], trim);
  for (const y of [3.737, 4.73, 5.73]) s.beam([0, y, 4.546], [0.386, 0.038, 0.021], trim);
  round(s, 0, 6.51, 3.47, [[0, 0, deep], [0.748, 0, bronze], [0.744, 0.11, edge],
    [0.511, 0.29, bronze], [0.382, 1.03, bronze], [0.12, 1.24, edge], [0.086, 1.91, deep]], 12);
}

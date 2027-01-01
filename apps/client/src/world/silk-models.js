import * as THREE from 'three';

const [oak, bark, wood, brass, steel, iron, bone, linen, knot, rust, wine, moss, leaf, silver] =
  [0x61412d, 0x352218, 0xa57549, 0xb68953, 0x615e64, 0x292631, 0xe2d6bb, 0xa68b71, 0x694930,
    0x852a28, 0x561b22, 0x275234, 0x588449, 0xb0b5bc].map(c => new THREE.Color(c));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tau = Math.PI * 2;

function rod(s, p, q, r, c) {
  const v = new THREE.Vector3(...q).sub(new THREE.Vector3(...p));
  const length = v.length();
  const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  s.beam(p.map((n, i) => (n + q[i]) / 2), [r, length / 2, r], c, new THREE.Matrix4().makeRotationFromQuaternion(rotation));
}

// Alternate corner layouts have opposite winding on the original sheet.
// Sag the radial threads into the centre, with each tip resting on the floor.
function web(s, round, pose, wide) {
  const count = wide > 2 ? 14 : 10, rings = wide > 2 ? 6 : 4;
  const hand = pose === 152 || pose === 198 ? 1 : -1;
  const centre = [hand * wide * 0.16, 0.042, -wide * 0.11];
  const radial = (i, t) => {
    const a = tau * i / count + 0.11;
    const r = (wide - 0.05) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return [centre[0] * (1 - t) + t * r * Math.cos(a),
      0.041 + 0.119 * Math.sin(t * Math.PI) * (0.78 + 0.21 * Math.sin(a * 3)),
      centre[2] * (1 - t) + t * r * Math.sin(a)];
  };
  for (let i = 0; i < count; i++) {
    let prev = centre;
    for (let j = 1; j <= rings; j++) {
      const t = j / rings, p = radial(i, t);
      rod(s, prev, p, 0.017, silver);
      if (j < rings) rod(s, p, radial(i + 1, t), 0.012, j % 2 ? bone : silver);
      prev = p;
    }
  }
}

function sack(s, round, pose, wide, deep) {
  const rear = 0.58 - deep, top = 2.78;
  for (const x of [-0.64, 0.64]) {
    s.beam([x, 1.36, rear], [0.074, 1.36, 0.079], oak);
    s.beam([x, 0.085, 0], [0.085, 0.085, deep - 0.078], bark);
    rod(s, [x, 2.19, rear], [x, 2.74, rear + 0.476], 0.052, wood);
    s.beam([x, top, 0], [0.076, 0.075, Math.max(0.289, -rear + 0.085)], oak);
    for (const y of [0.31, 2.13]) s.beam([x, y, rear], [0.081, 0.044, 0.087], steel);
  }
  s.beam([0, top, 0], [wide - 0.015, 0.085, 0.091], bark);
  const first = s.pos.length;
  round(s, 0, 0, 0, [[0, 0.176, knot], [0.29, 0.237, knot], [0.447, 0.516, linen],
    [0.504, 1.086, linen], [0.493, 1.318, linen], [0.486, 1.431, linen], [0.476, 1.557, linen],
    [0.469, 1.663, linen], [0.439, 1.784, linen], [0.412, 1.858, linen],
    [0.37, 1.968, bone], [0.307, 2.066, bone], [0.129, 2.257, knot], [0.182, 2.412, linen],
    [0, 2.429, knot]], 20);
  // Tint the actual weave so the mark follows the cloth from every angle.
  const dye = new THREE.Color();
  if (pose !== 216) for (let i = first; i < s.pos.length; i += 3) {
    const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2];
    const fade = Math.hypot(x * 3.4, (y - 1.686) * 2.8) + Math.sin(15 * x + pose + y * 21 + z) * 0.19;
    const weight = Math.min(1, 2.3 - 1.9 * fade);
    if (weight > 0) dye.fromArray(s.col, i).lerp(fade < 0.65 ? wine : rust, weight).toArray(s.col, i);
  }
  for (let i = 0; i < 3; i++) round(s, 0, 2.207 + i * 0.047, 0,
    [[0.171, 0, bark], [0.183, 0.017, wood], [0.168, 0.046, knot]], 10);
  for (const d of [-1, 1]) {
    rod(s, [0, 2.292, 0.134 * d], [0, 2.838, 0.093 * d], 0.036, steel);
    for (let j = 0; j < 7; j++)
      s.beam([0.01, 0.625 + j * 0.169, d * (0.484 - Math.abs(3 - j) * 0.016)], [0.087, 0.016, 0.017], knot, tilt(0.36));
  }
  if (pose === 218 || pose === 219) {
    const d = pose === 218 ? 1 : -1;
    for (let i = 0; i < 4; i++) rod(s, [0.18 * d, 1.68, 0.331],
      [d * (0.286 + i * 0.09), 2.31 - i * 0.096, 0.356 - i * 0.061], 0.038, iron);
  }
}

function lamp(s, round) {
  const purple = new THREE.Color(0x774f98), violet = new THREE.Color(0xc999e9);
  round(s, 0, 0, 0, [[0, 0, iron], [0.492, 0, steel], [0.489, 0.169, silver],
    [0.351, 0.289, steel], [0.325, 0.461, steel], [0.188, 0.514, purple], [0.172, 0.96, purple],
    [0.102, 1.08, brass], [0.091, 2.469, purple], [0, 2.47, steel]], 8);
  for (const d of [-1, 0, 1]) {
    const x = d * 0.321, y = d ? 2.218 : 2.531;
    if (d) rod(s, [0, 2.04, 0], [x, y, 0], 0.055, purple);
    round(s, x, y, 0, [[0.072, 0, brass], [0.177, 0.164, purple], [0.135, 0.534, violet],
      [0, 0.766, bone]], 5, tilt(-0.143 * d));
  }
}

function cask(s, round, pose) {
  for (const z of pose === 7 ? [-1.5, 0, 1.5] : [0]) {
    round(s, 0, 0, z, [[0, 0, bark], [0.47, 0, oak], [0.57, 0.469, wood], [0.47, 1.033, oak],
      [0.408, 1.03, wood], [0.396, 0.816, bark], [0, 0.81, bark]], 12);
    for (const [r, y] of [[0.509, 0.112], [0.574, 0.478], [0.504, 0.904]])
      round(s, 0, y, z, [[r, 0, iron], [r + 0.013, 0.068, steel], [r - 0.018, 0.084, silver]], 12);
  }
}

function log(s, round) {
  const rot = turn(0.58).multiply(tilt(Math.PI / 2));
  round(s, 0, 0.279, 0, [[0, -0.621, wood], [0.253, -0.621, knot], [0.284, -0.589, oak],
    [0.27, 0.586, bark], [0.214, 0.596, wood], [0, 0.596, knot]], 9, rot);
  for (let j = -1; j <= 1; j++)
    round(s, j * 0.257, j ? 0.421 : 0.583, -j * 0.141, [[0.053, 0, bone], [0.061, 0.25, bone],
      [0.183, 0.263, knot], [0.153, 0.367, wood], [0.043, 0.439, brass], [0, 0.448, brass]], 8, tilt(-j * 0.36));
}

function blossom(s, round, x, y, z, paint) {
  for (let j = 0; j < 7; j++) {
    const a = tau * j / 7;
    s.beam([x + 0.085 * Math.cos(a), y, z + 0.085 * Math.sin(a)], [0.121, 0.031, 0.053], paint,
      turn(-a).multiply(tilt(0.513)));
  }
  round(s, x, y, z, [[0.069, 0, brass], [0.063, 0.063, brass], [0, 0.082, bone]], 6);
}

function hydrangea(s, round) {
  const blue = new THREE.Color(0x9aa9dc);
  for (let i = 0; i < 6; i++) {
    const a = 2.4 * i, x = 0.37 * Math.cos(a), z = 0.37 * Math.sin(a), y = 0.46 + 0.108 * Math.sin(2 * a);
    rod(s, [0, 0, 0], [x, y, z], 0.029, moss);
    s.beam([x, 0.223, z], [0.264, 0.058, 0.149], i % 2 ? moss : leaf, turn(-a).multiply(tilt(0.65)));
    blossom(s, round, x, y, z, blue);
  }
}

function lily(s, round, pose) {
  if (pose >= 200) {
    round(s, 0, 0, 0, [[0, -0.044, moss], [0.61, 0.017, leaf], [0.583, 0.087, leaf], [0, 0.058, moss]], 12);
    blossom(s, round, 0.244, 0.18, -0.24, bone);
    blossom(s, round, -0.237, 0.172, 0.254, bone);
  } else {
    for (let j = 0; j <= pose - 192; j++) {
      const x = j ? 0.346 * Math.cos(j * 2.4) : 0, z = j ? 0.346 * Math.sin(j * 2.4) : 0;
      round(s, x, 0, z, [[0, -0.038, moss], [0.202, 0.015, leaf], [0, 0.068, leaf]], 8);
      blossom(s, round, x, 0.11, z, bone);
    }
  }
}

// The floor fragments have different width and depth. Keep each
// taper tied to the four edges, including the thin, frayed end.
function patch(s, round, pose, wide, deep) {
  if (pose === 230) {
    for (let i = -2; i <= 2; i++) {
      const tip = [0.246 * i, 0.016, 0.492 - Math.abs(i) * 0.275];
      const turn = [-0.134 + 0.21 * i, 0.16, -0.294];
      rod(s, [0.224 * i, 0.016, -deep + 0.015], turn, 0.013, bone);
      rod(s, turn, tip, 0.014, silver);
    }
    return;
  }
  const hand = pose === 158 || pose === 199 ? -1 : 1;
  const hub = [hand * wide * 0.53, 0.018, -deep * 0.12];
  const tips = [[-1, -1], [-0.35, -1], [0.46, -1], [1, -1], [1, -0.37], [1, 0.28],
    [1, 1], [0.29, 1], [-0.49, 1], [-1, 1], [-1, 0.38], [-1, -0.28]];
  const node = (i, t) => {
    const [x, z] = tips[i % tips.length];
    return [hub[0] * (1 - t) + t * (wide - 0.04) * x, 0.018 + 0.146 * Math.sin(Math.PI * t),
      hub[2] * (1 - t) + t * (deep - 0.04) * z];
  };
  for (let i = 0; i < tips.length; i++) for (let j = 1; j <= 4; j++) {
    const p = node(i, j / 4);
    rod(s, node(i, (j - 1) / 4), p, 0.016, silver);
    if (j < 4) rod(s, p, node(i + 1, j / 4), 0.012, j % 2 ? silver : bone);
  }
}

// The world height varies even between neighbours of the same
// drawing. Terminate the weave on each cap at shared seam points.
function course(s, round, pose, wide) {
  const phase = pose * 1.17;
  const hub = [0.251 * Math.cos(phase), 0.163, 0.246 * Math.sin(phase)];
  const point = (i, t) => {
    const a = i * Math.PI / 4;
    const r = (wide - 0.014) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return [hub[0] * (1 - t) + r * t * Math.cos(a), 0.016 + (1 - t) * 0.147,
      hub[2] * (1 - t) + r * t * Math.sin(a)];
  };
  for (let i = 0; i < 8; i++) {
    rod(s, hub, point(i, 1), 0.014, silver);
    for (const r of [0.44, 0.73]) rod(s, point(i, r), point(i + 1, r), 0.011, bone);
  }
}

function line(s, round, pose, wide) {
  const wall = pose === 191, end = wide - 0.162, crown = wall ? 0.782 : 2.882;
  for (const d of [-1, 1]) {
    if (wall) {
      rod(s, [d * end, crown, -0.14], [d * end, crown, 0.048], 0.025, bone);
      continue;
    }
    const x = d * end;
    round(s, x, 0, 0, [[0, 0, iron], [0.147, 0, iron], [0.094, 0.2, steel],
      [0.036, 0.673, silver], [0.021, crown, silver], [0, crown, bone]], 7);
    for (const dir of [-1, 1])
      rod(s, [x, 2.748, 0], [x - d * 0.21, 0.015, dir * 0.218], 0.014, bone);
  }
  // The long thread is concave; finer branches cross its shorter twin.
  const sag = (i, j) => {
    const t = i / 12;
    return [end * (2 * t - 1), crown - (j ? 0.747 : 0.337) * Math.sin(Math.PI * t),
      0.043 * Math.sin(8 * t + j)];
  };
  for (let i = 0; i < 12; i++) {
    rod(s, sag(i, 0), sag(i + 1, 0), 0.022, bone);
    rod(s, sag(i, 1), sag(i + 1, 1), 0.018, silver);
    if (i) rod(s, sag(i, 0), sag(i + 1, 1), 0.013, silver);
  }
}

function drape(s, round, pose, wide, deep) {
  const side = pose === 188 ? 1 : -1;
  const point = (i, t) => {
    const f = i / 7;
    const x = side * (wide - 0.045) * (1 - 2 * f);
    const z = -deep + 0.036 + (2 * deep - 0.079) * (1 - f * 0.62);
    return [(1 - t) * side * 0.75 + t * x,
      0.019 + 2.898 * (1 - t) ** 2,
      -deep + 0.005 + t * (z + deep) - 0.23 * Math.sin(t * Math.PI)];
  };
  for (let i = 0; i < 8; i++) for (let j = 1; j <= 6; j++) {
    const t = j / 6, tip = point(i, t);
    rod(s, point(i, t - 1 / 6), tip, i % 3 ? 0.013 : 0.02, silver);
    if (i && j < 6) rod(s, tip, point(i - 1, t), 0.013, bone);
  }
}

function shale(s, round, pose) {
  const coal = new THREE.Color(0x201f26), grey = new THREE.Color(0x454248), slate = new THREE.Color(0x625c63);
  const h = 0.67 + 0.148 * (pose % 4);
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i + pose, r = i ? 0.263 : 0.38, y = i ? h * (0.52 + 0.23 * Math.sin(a)) : h;
    const x = i ? 0.456 * Math.sin(a) : 0, z = i ? 0.452 * Math.cos(a) : 0;
    round(s, x, 0, z, [[0, 0, coal], [r, 0, coal], [r * 0.93, y * 0.56, grey],
      [r * 0.61, y * 0.81, i % 2 ? coal : grey], [0, y, slate]], i % 2 ? 5 : 6, turn(a));
  }
}

export const silkModels = {
  silkPatch: patch, silkCourse: course, silkLine: line, silkDrape: drape, silkShale: shale,
  floorWeb: web, hangingSack: sack, amethystLamp: lamp, fungusLog: log, gardenCask: cask,
  hydrangea, pondBloom: lily,
};

import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { giantPiers } from './giant.js';

const ink = new Color(0x201d22), iron = new Color(0x49434c), steel = new Color(0x827b81);
const oak = new Color(0x764b38), walnut = new Color(0x392125), teak = new Color(0xa26f51);
const brass = new Color(0xab7636), gold = new Color(0xe9bd61), gilt = new Color(0xfce49e);
const wine = new Color(0x631c26), velvet = new Color(0xa42f37), red = new Color(0xc84948);
const marble = new Color(0xf3efeb), ivory = new Color(0xd4c9cc), granite = new Color(0x9f949b);
const pine = new Color(0x253d21), leaf = new Color(0x44652c), sun = new Color(0x729642);
const axis = new Vector3(1, 0, 0);
const turn = a => new Matrix4().makeRotationY(a);

// Square-section struts and scrolls. Build a single indexed prop instead
// of retaining separate scene nodes for every spindle, rib and button.
function rail(s, a, b, r, color) {
  const delta = new Vector3().subVectors(b, a), half = delta.length() / 2;
  const rotation = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(axis, delta.normalize()));
  s.beam(a.clone().lerp(b, 0.5).toArray(), [half, r, r], color, rotation);
}

function giantTable(s, round, pose, wide, deep) {
  for (const i of [-1, 1]) {
    const z = i * (deep - 1.11);
    for (const side of [-1, 1]) {
      const x = side * (wide - 1.01);
      round(s, x, 0, z, [[0, 0, walnut], [0.74, 0, oak], [0.752, 0.19, brass], [0.69, 0.321, gold],
        [0.47, 0.46, oak], [0.301, 0.976, brass], [0.301, 1.368, oak], [0.56, 1.637, brass],
        [0.584, 1.86, gold], [0.37, 2.222, oak], [0.364, 3.23, teak], [0.651, 3.507, brass],
        [0.764, 3.944, gold], [0.772, 4.137, walnut], [0, 4.15, walnut]], 12);
      s.beam([x, 4.052, z], [0.781, 0.231, 0.777], brass);
      rail(s, new Vector3(x, 3.34, z), new Vector3(side * 2.622, 4.097, z), 0.151, gold);
    }
    s.beam([0, 0.968, z], [wide - 1.01, 0.226, 0.244], oak);
    s.beam([0, 1.08, z], [wide - 1.01, 0.056, 0.267], gold);
  }
  s.beam([0, 4.429, 0], [wide - 0.192, 0.389, deep - 0.179], walnut);
  s.beam([0, 4.743, 0], [wide - 0.101, 0.069, deep - 0.102], brass);
  s.beam([0, 4.942, 0], [wide - 0.02, 0.14, deep - 0.02], gold);
  s.beam([0, 5.093, 0], [wide - 0.402, 0.031, deep - 0.402], brass);
  s.beam([0, 5.121, 0], [wide - 0.501, 0.019, deep - 0.501], teak);
  for (const d of [-1, 1]) {
    s.beam([d * 0.834, 5.141, 0], [0.386, 0.019, 5.992], gold, turn(-0.46));
    s.beam([d * 0.281, 5.141, 0], [0.09, 0.018, 5.995], gilt, turn(-0.46));
    s.beam([0, 4.26, d * (deep - 0.169)], [wide - 0.311, 0.055, 0.062], brass);
    s.beam([d * (wide - 0.163), 4.26, 0], [0.055, 0.055, deep - 0.241], brass);
  }
}

function giantSettee(s, round, pose, wide, deep) {
  const d = pose === 4 ? -1 : 1, back = -d * (wide - 0.609);
  for (const x of [-wide + 0.601, wide - 0.601]) for (const z of [-deep + 0.666, 0, deep - 0.666]) {
    round(s, x, 0, z, [[0, 0, oak], [0.315, 0, brass], [0.383, 0.121, gold],
      [0.258, 0.524, walnut], [0.416, 0.68, oak], [0, 0.79, brass]], 9);
  }
  s.beam([0, 1.441, 0], [wide - 0.243, 0.819, deep - 0.137], walnut);
  s.beam([0, 2.096, 0], [wide - 0.116, 0.114, deep - 0.078], brass);
  s.beam([back, 4.188, 0], [0.551, 2.132, deep - 0.103], wine);
  s.beam([back, 6.153, 0], [0.588, 0.123, deep - 0.086], brass);
  for (const side of [-1, 1]) {
    s.beam([0, 3.112, side * (deep - 0.543)], [wide - 0.182, 1.068, 0.481], wine);
    s.beam([0, 3.953, side * (deep - 0.541)], [wide - 0.133, 0.091, 0.494], gold);
  }
  const pitch = (2 * deep - 2.122) / 8;
  for (let i = 0; i < 8; i++) {
    const z = pitch * (i - 3.5), tint = i % 2 ? velvet : red;
    s.beam([d * 0.47, 2.574, z], [2.381, 0.366, pitch / 2 - 0.014], tint);
    s.beam([d * 2.858, 2.591, z], [0.022, 0.028, pitch / 2 - 0.025], brass);
    for (const y of [3.311, 4.405, 5.499]) {
      s.beam([back + d * 0.574, y, z], [0.179, 0.536, pitch / 2 - 0.019], tint);
      s.beam([back + d * 0.753, y, z], [0.057, 0.079, 0.084], gold);
    }
  }
}

function giantCabinet(s, round, pose, wide) {
  const blue = new Color(0x486278), glass = new Color(0x90a6ac);
  s.beam([0, 4.511, -0.68], [wide - 0.234, 4.169, 0.054], walnut);
  for (const x of [-wide + 0.313, 0, wide - 0.313]) {
    s.beam([x, 4.305, 0], [0.236, 4.267, 0.632], oak);
    s.beam([x, 4.29, 0.649], [0.077, 4.251, 0.036], brass);
    s.beam([x, 0.181, 0], [0.295, 0.181, 0.684], walnut);
  }
  s.beam([0, 8.591, 0], [wide - 0.098, 0.203, 0.661], teak);
  s.beam([0, 8.815, 0], [wide - 0.024, 0.095, 0.716], gold);
  s.beam([0, 0.414, 0], [wide - 0.12, 0.131, 0.678], oak);
  for (let i = 0; i < 4; i++) {
    const x = wide / 2 - 0.146, y = 0.542 + 1.963 * i;
    s.beam([x, y + 0.956, 0], [2.99, 0.942, 0.554], oak);
    s.beam([x, y + 0.963, 0.563], [2.808, 0.776, 0.052], teak);
    s.beam([x, y + 0.957, 0.616], [2.746, 0.697, 0.026], oak);
    s.beam([x, y + 1.374, 0.654], [0.521, 0.071, 0.084], brass);
    s.beam([-x, y, 0], [3.04, 0.112, 0.632], teak);
    if (i === 1) {
      s.beam([-3.527, y + 0.591, 0], [1.902, 0.491, 0.491], brass);
      s.beam([-3.527, y + 1.056, 0], [1.962, 0.064, 0.556], gold);
      s.beam([-3.527, y + 0.609, 0.51], [0.18, 0.527, 0.023], wine);
    } else for (let j = 0; j < 5; j++) {
      const x0 = -5.548 + 1.142 * j;
      if (j === 0 && i === 3) {
        for (let a = 0; a < 3; a++) s.beam([x0, y + 0.249 + 0.289 * a, 0], [0.568, 0.132, 0.461], ivory);
      } else {
        const tint = i === 3 ? teak : blue;
        round(s, x0, y + 0.108, 0, [[0, 0, iron], [0.423, 0.013, tint], [0.47, 0.141, tint],
          [0.456, 0.735, tint], [0.379, 0.844, glass], [0.189, 0.963, tint], [0.223, 1.136, tint],
          [0.184, 1.182, oak], [0, 1.246, teak]], 9);
      }
    }
  }
}

function giantChair(s, round) {
  round(s, 0, 0.43, 0, [[0, 0, ink], [0.517, 0, iron], [0.531, 0.079, steel], [0.49, 0.11, ink], [0, 0.11, ink]], 14);
  for (const u of [-1, 1]) {
    for (const v of [-1, 1]) {
      const a = new Vector3(0.36 * u, 0.018, v * 0.386), b = new Vector3(0.263 * u, 0.458, v * 0.289);
      rail(s, a, b, 0.036, ink);
      s.beam([a.x, 0.028, a.z], [0.058, 0.028, 0.061], iron);
    }
    s.beam([u * 0.42, 0.818, -0.329], [0.037, 0.387, 0.036], iron);
    for (let j = 0; j < 8; j++) {
      const at = angle => new Vector3(u * (0.193 + 0.153 * Math.cos(angle)),
        0.916 + 0.157 * Math.sin(angle), -0.332);
      rail(s, at(j * Math.PI / 4), at((j + 1) * Math.PI / 4), 0.022, steel);
    }
  }
  for (const y of [0.77, 1.077])
    s.beam([0, y, -0.333], [0.429, 0.026, 0.026], iron);
  for (let j = 0; j < 12; j++) {
    const at = i => new Vector3(0.421 * Math.cos(i * Math.PI / 12), 1.195 + 0.315 * Math.sin(i * Math.PI / 12), -0.331);
    rail(s, at(j), at(j + 1), 0.03, ink);
    if (j === 3 || j === 6 || j === 9) rail(s, new Vector3(0, 1.07, -0.331), at(j), 0.025, iron);
  }
}

function giantHedge(s, round, pose) {
  function shrub(x, y, z, r, h) {
    round(s, x, y, z, [[0, 0, pine], [r * 0.64, h * 0.104, pine], [r * 0.92, h * 0.27, pine],
      [r, h * 0.52, leaf], [r * 0.882, h * 0.739, leaf], [r * 0.57, h * 0.918, sun], [0, h, sun]], 11);
  }
  if (pose === 118) {
    // The glint is on the front tier, clear of the taller rear coil.
    shrub(0, 0, 0.72, 0.662, 0.67);
    shrub(0, 0, -0.553, 0.699, 1.11);
    shrub(0, 0.928, -0.511, 0.412, 0.662);
  } else if (pose === 238) {
    shrub(-0.915, 0, 0, 0.96, 1.19);
    shrub(0.11, 0, 0, 1.031, 1.28);
    shrub(1.211, 0, 0, 0.905, 1.233);
    shrub(1.195, 0.846, 0, 0.773, 1.796);
    shrub(0.68, 2.214, 0, 0.61, 1.326);
  } else if (pose === 240) {
    shrub(0, 0, 0, 1.081, 1.27);
    for (const d of [-1, 1]) shrub(d * 0.964, 0.153, 0, 1.058, 2.107);
  } else if (pose === 155) {
    // Two lobes meet a tapered point at the root of the heart.
    round(s, 0, 0, 0, [[0, 0, pine], [0.354, 0.05, pine], [0.439, 0.19, leaf], [0.209, 0.396, pine],
      [0.491, 1.086, leaf], [1.174, 1.939, leaf], [1.282, 2.395, leaf], [0, 3.149, sun]], 13);
    for (const d of [-1, 1]) shrub(d * 0.794, 1.473, 0, 1.05, 2.287);
  } else {
    round(s, 0, 0, 0, [[0, 0, pine], [0.778, 0, pine], [0.702, 0.206, leaf],
      [0.399, 0.541, pine], [0.228, 1.403, leaf], [0, 1.759, leaf]], 11);
    for (const d of [-1, 1]) shrub(d * 0.994, 0.537, 0, 1.082, 2.124);
    if (pose === 227) shrub(0, 1.784, 0, 1.087, 2.206);
    else round(s, 0, 0.879, 0, [[0, 0, pine], [1.046, 0.387, leaf], [1.427, 1.13, leaf],
      [1.062, 1.765, sun], [0.45, 2.274, leaf], [0, 3.031, sun]], 13);
  }
}

function pier(s, round, x, z, end) {
  const top = end ? 4.68 : 5.28;
  s.beam([x, 0.112, z], [0.694, 0.112, 1.43], granite);
  s.beam([x, 0.373, z], [0.608, 0.157, 1.323], ivory);
  s.beam([x, 0.594, z], [0.679, 0.068, 1.39], marble);
  for (const side of [-1, 1]) {
    s.beam([x, 0.376, z + side * 1.33], [0.489, 0.129, 0.023], marble);
    s.beam([x, 0.376, z + side * 1.35], [0.447, 0.088, 0.021], ivory);
  }
  round(s, x, 0, z, [[0, 0.622, ivory], [0.583, 0.661, marble], [0.531, 0.839, ivory], [0.399, 0.951, granite],
    [0.354, top - 0.725, ivory], [0.466, top - 0.649, marble], [0.452, top - 0.532, granite],
    [0.572, top - 0.327, marble], [0, top - 0.312, marble]], 10);
  // Two helical marble flutes, carved to the same taper as the shaft.
  for (const side of [-1, 1]) {
    const at = j => {
      const a = j * Math.PI / 5, r = side * (0.387 - j * 0.0022);
      return new Vector3(x + r * Math.cos(a), 0.941 + (top - 1.634) * j / 16, z + r * Math.sin(a));
    };
    for (let j = 0; j < 16; j++) rail(s, at(j), at(j + 1), 0.053, marble);
  }
  s.beam([x, top - 0.161, z], [0.613, 0.161, 0.619], ivory);
  if (z > 0) {
    // Roses trained around the two front columns in the original drawing.
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, u = Math.sin(a), v = Math.cos(a), h = 0.932 + 0.151 * Math.cos(3 * a);
      s.beam([x + u * 0.482, h, z + v * 0.482], [0.189, 0.127, 0.138], i % 2 ? leaf : pine, turn(a));
      if (i % 2 === 0) round(s, x + u * 0.608, h - 0.023, z + v * 0.608, [
        [0, 0, wine], [0.138, 0.067, wine], [0.131, 0.173, velvet],
        [0.069, 0.221, red], [0, 0.214, wine],
      ], 7);
    }
  }
}

function giantGazebo(s, round) {
  const outer = giantPiers.map(([x, z]) => new Vector3(x * 1.5, 5.135, z * 1.5));
  const apex = new Vector3(0, 7.096, 0);
  for (const [i, a] of outer.entries()) {
    const b = outer[(i + 1) % outer.length];
    pier(s, round, a.x, a.z, false);
    rail(s, a, b, 0.121, marble);
    const drop = new Vector3(0, -0.554, 0);
    rail(s, a.clone().add(drop), b.clone().add(drop), 0.065, iron);
    for (let j = 0; j < 6; j++) {
      const lo = a.clone().lerp(b, j / 6).add(drop);
      const mid = a.clone().lerp(b, (j + 0.5) / 6);
      const hi = a.clone().lerp(b, (j + 1) / 6).add(drop);
      rail(s, lo, mid, 0.032, steel);
      rail(s, mid, hi, 0.032, ink);
    }
    // An open hexagonal roof. Ribs converge at a crowned centre boss.
    const rib = (u, v) => {
      const p = a.clone().lerp(b, u).lerp(apex, v);
      p.y += 0.38 * Math.sin(v * Math.PI);
      return p;
    };
    for (const v of [0.333, 0.667]) rail(s, rib(0, v), rib(1, v), 0.054, iron);
    for (const u of [0, 0.5]) for (let j = 0; j < 3; j++)
      rail(s, rib(u, j / 3), rib(u, (j + 1) / 3), u ? 0.036 : 0.082, u ? steel : ink);
    for (const sign of [-1, 1]) {
      const at = t => rib(0.5 + sign * (0.231 + 0.144 * Math.cos(t * Math.PI / 4)), 0.331 + 0.135 * Math.sin(t * Math.PI / 4));
      for (let j = 0; j < 8; j++) rail(s, at(j), at(j + 1), 0.032, ink);
    }
  }
  round(s, 0, 7.011, 0, [[0, 0, steel], [0.496, 0, ink], [0.439, 0.135, iron],
    [0.303, 0.249, brass], [0.212, 0.475, gold], [0, 0.739, gilt]], 10);
  pier(s, round, 6, -6, true);
  rail(s, outer[2], new Vector3(6, 4.55, -6), 0.113, marble);
}

export const giantModels = { giantTable, giantSettee, giantCabinet, giantChair, giantHedge, giantGazebo };

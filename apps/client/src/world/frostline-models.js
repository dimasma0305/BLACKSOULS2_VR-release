import { Color, Matrix4 } from 'three';

const [snow, blue, ice, frost, darkIce, wall, plank, beam, brown, cookie, gold, flame,
  crimson, brick, tile, red, berry, wool, pine, glass, steel, iron, soot, brass, velvet] = [
  0xf4f7ff, 0xafc6e5, 0x57c1e8, 0xa9edfe, 0x225194, 0x916043, 0x714021, 0x402720, 0x462518,
  0xae6d42, 0xe29429, 0xffdd66, 0x7d2524, 0x562b23, 0x8c3126, 0xb91529, 0x830d24,
  0xfbf0cd, 0x1c5435, 0x407ab2, 0x788395, 0x343340, 0x201b29, 0xb18b52, 0x702334,
].map(c => new Color(c));
const signs = [-1, 1];
const roll = a => new Matrix4().makeRotationZ(a);
const pitch = a => new Matrix4().makeRotationX(a);
const axle = pitch(Math.PI / 2);
function orb(s, round, x, y, z, r, h, c, light = c, n = 10) {
  round(s, x, y, z, [[0, -h, c], [0.73 * r, -0.718 * h, c], [r, 0, c],
    [0.765 * r, h * 0.688, light], [0, h, light]], n);
}
function disc(s, round, x, y, z, r, c, l = c) {
  round(s, x, y, z, [[0, -0.055, c], [r, -0.052, c], [r, 0.042, c], [0.885 * r, 0.065, l], [0, 0.066, l]], 12, axle);
}

function lamp(s, round, k) {
  round(s, 0, 0, 0, [[0.35, 0, iron], [0.325, 0.119, steel], [0.198, 0.189, iron], [0.166, 0.603, iron],
    [0.098, 0.692, steel], [0.085, 2.852, iron], [0.138, 2.901, brass], [0.074, 3.48, iron],
    [0.112, 3.57, brass], [0, 3.67, gold]], 9);
  const twin = k === 208;
  for (const d of twin ? signs : [0]) {
    const x = d * 0.771;
    if (d) {
      s.beam([x / 2, 3.45, 0], [0.407, 0.044, 0.057], iron);
      s.beam([d * 0.307, 3.208, 0], [0.381, 0.036, 0.036], brass, roll(0.665 * d));
    }
    round(s, x, 2.767, 0, [[0, 0, iron], [0.249, 0.076, brass], [0.234, 0.141, gold],
      [0.292, 0.499, flame], [0.345, 0.542, iron], [0.081, 0.72, blue], [0, 0.743, snow]], 6);
    for (const side of signs) s.beam([x + 0.218 * side, 3.057, 0.089], [0.021, 0.21, 0.026], iron);
  }
}

function crystal(s, round, k) {
  const h = k === 34 ? 3.57 : k === 51 ? 1.02 : 1.89;
  round(s, 0, 0, 0, [[0.426, 0, darkIce], [0.396, h * 0.132, glass],
    [k === 34 ? 0.284 : 0.44, h * 0.641, ice], [0.303, h * 0.76, frost], [0, h, blue]], 6);
  if (k === 34) round(s, 0, h - 0.119, 0, [[0.272, -0.584, ice],
    [0.481, -0.148, frost], [0.47, -0.05, blue], [0.38, 0.11, snow], [0, 0.119, snow]], 7);
  else for (const d of signs) {
    const b = h * (0.253 + d * 0.06);
    round(s, d * 0.346, 0, 0.16, [[0.156, 0, darkIce], [0.198, b, glass], [0, b * 2, frost]], 5);
  }
}

function link(s, round, k) {
  // Each diagonal black iron link passes through its neighbour. Keep
  // the top of the chain just above the rail, off the centre lane.
  const turn = pitch(k % 2 ? 0.563 : -0.563);
  const place = (x, h, w, d, c, rot) => {
    const axis = rot == null ? turn : turn.clone().multiply(roll(rot));
    s.beam([x, 0.644 + h * turn.elements[5], h * turn.elements[6]], [w, d, 0.113], c, axis);
  };
  for (const d of signs) {
    place(0, 0.429 * d, 0.591, 0.106, iron);
    place(0.919 * d, 0, 0.104, 0.151, soot);
    for (const e of signs) place(0.732 * d, e * 0.254, 0.253, 0.102, iron, -e * d * 0.715);
  }
  s.beam([0, 0.085, 0], [0.749, 0.085, 0.295], soot);
  if (k === 40 || k === 47) s.beam([0, 0.542, 0], [0.148, 0.54, 0.185], steel);
}

function flue(s) {
  s.beam([0, 0.942, 0], [0.788, 0.942, 0.474], brick);
  for (let j = 0; j < 5; j++) {
    s.beam([0, 0.144 + 0.343 * j, 0], [0.837, 0.139, 0.499], wall);
    s.beam([j % 2 ? -0.31 : 0.32, 0.144 + 0.343 * j, 0], [0.039, 0.142, 0.51], brick);
  }
  s.beam([0, 1.796, 0], [1.091, 0.13, 0.617], soot);
  for (const d of signs) {
    s.beam([d * 0.936, 1.986, 0], [0.174, 0.094, 0.674], blue);
    s.beam([0, 1.98, d * 0.528], [0.806, 0.097, 0.15], snow);
  }
}

function oven(s) {
  s.beam([0, 2.672, -0.323], [1.301, 2.672, 0.67], iron);
  s.beam([0, 1.077, 0.56], [1.411, 1.077, 0.671], soot);
  s.beam([0, 1.092, 1.24], [0.932, 0.655, 0.076], brick);
  s.beam([0, 1.113, 1.331], [0.781, 0.515, 0.063], gold);
  for (let j = -2; j <= 2; j++) {
    s.beam([j * 0.265, 0.974, 1.401], [0.096, j % 2 ? 0.21 : 0.381, 0.03], flame, roll(j * 0.107));
    s.beam([j * 0.285, 0.764, 1.454], [0.036, 0.303, 0.034], soot);
  }
  for (let j = 0; j < 6; j++) s.beam([0, 2.282 + j * 0.213, 0.62 - j * 0.128],
    [1.402 - j * 0.058, 0.113, 0.684], j % 2 ? iron : steel);
  for (const y of [3.52, 4.17, 4.814]) s.beam([0, y, -0.319], [1.328, 0.047, 0.713], steel);
  s.beam([0, 5.29, -0.318], [1.429, 0.17, 0.829], blue);
  s.beam([0, 5.427, -0.318], [1.058, 0.029, 0.587], soot);
}

function window(s, round, x, y, z, r) {
  disc(s, round, x, y, z, r, beam, flame);
  for (const d of signs) s.beam([x + d * r * 0.373, y, z + 0.082], [0.044, 0.839 * r, 0.041], plank);
  s.beam([x, y, z + 0.082], [r * 0.922, 0.047, 0.043], beam);
  s.beam([x, y - r * 0.71, z + 0.085], [r, 0.101, 0.13], snow);
}

function cottage(s, round, k, wide, deep) {
  const hall = !k, h = hall ? 6.48 : 4.76;
  const w = wide - 0.156, z = deep - 0.17;
  const pitchH = hall ? 3.276 : 2.384, eave = h - pitchH;
  s.beam([0, eave / 2, 0], [w, eave / 2, z], wall);
  for (const d of signs) {
    for (const e of signs) s.beam([d * (w - 0.064), eave / 2, e * z], [0.091, eave / 2, 0.094], beam);
    s.beam([d * w, eave * 0.911, 0], [0.123, 0.118, z], plank);
  }
  const steps = hall ? 12 : 9;
  for (let i = 0; i < steps; i++) {
    const dh = pitchH / steps;
    const y = eave + (i + 0.5) * dh;
    const step = w / steps;
    s.beam([0, y, 0], [w - (i + 0.5) * step, dh / 2, z], i % 2 ? brick : wall);
    for (const d of signs) {
      s.beam([d * (w - (i + 0.5) * step), y - 0.066, 0], [step * 1.056, dh * 0.66, z + 0.101], i % 2 ? crimson : tile);
      s.beam([d * (w - (i + 0.5) * step), y, z + 0.095], [step * 0.69, dh / 2, 0.071], blue);
    }
  }
  s.beam([0, h - 0.095, 0], [0.234, 0.095, deep], snow);
  window(s, round, 0, eave + 0.25, z + 0.032, hall ? 1.202 : 0.792);
  for (const d of signs) window(s, round, d * w * 0.671, eave * 0.458, z + 0.051, 0.455);
}

function eave(s, round) {
  s.beam([0, 1.281, 0], [3.629, 1.281, 1.376], cookie);
  for (let i = 0; i < 4; i++)
    s.beam([0, 2.632 + i * 0.242, -0.316 * i], [3.693, 0.191, 1.44 - i * 0.313], i % 2 ? blue : snow);
  for (let j = -3; j <= 3; j++) {
    s.beam([j * 1.028, 2.357, 1.379], [0.412, 0.158 + Math.abs(j % 2) * 0.123, 0.103], snow);
  }
  for (const x of [-3, 4.5]) {
    s.beam([x, 1.185, 2.25], [0.319, 1.185, 0.322], brick);
    s.beam([x - 0.306, 2.426, 1.765], [0.739, 0.124, 0.676], snow);
  }
  s.beam([4.5, 0.72, 3.316], [0.447, 0.72, 0.912], cookie);
  s.beam([4.5, 1.493, 3.423], [0.518, 0.088, 0.867], snow);
  window(s, round, 2.184, 1.465, 1.38, 0.69);
  disc(s, round, -1.515, 1.584, 1.386, 0.999, wool, brown);
  for (const d of signs) disc(s, round, -1.515 + d * 0.349, 1.769, 1.49, 0.073, wool);
  s.beam([-1.515, 1.233, 1.483], [0.269, 0.047, 0.046], wool);
}

function sweets(s, round, k) {
  if (k === 189) {
    orb(s, round, 0, 0.488, 0, 0.491, 0.488, berry, red);
    round(s, 0, 0.922, 0, [[0.145, 0, brass], [0.125, 0.132, gold], [0, 0.168, brass]], 7);
  } else {
    const long = k === 206;
    round(s, 0, 0.345, 0, [[0, long ? -0.998 : -0.443, glass],
      [0.231, long ? -0.888 : -0.317, darkIce], [0.345, -0.167, glass], [0.345, 0.167, k === 205 ? ice : berry],
      [0.24, long ? 0.899 : 0.318, ice], [0, long ? 1.004 : 0.454, frost]], 8, roll(Math.PI / 2));
    for (const d of signs) s.beam([d * (long ? 1.058 : 0.463), 0.314, 0], [0.178, 0.118, 0.171], blue, roll(d * 0.427));
  }
}

function biscuit(s, round) {
  for (const d of signs) {
    s.beam([0.377 * d, 0.524, 0], [0.233, 0.466, 0.252], cookie, roll(d * 0.23));
    orb(s, round, d * 0.475, 0.166, 0.026, 0.289, 0.166, brown, cookie);
    s.beam([d * 0.79, 1.494, 0], [0.513, 0.224, 0.232], cookie, roll(d * 0.42));
    orb(s, round, d * 1.141, 1.664, 0, 0.217, 0.227, cookie, snow);
  }
  orb(s, round, 0, 1.293, 0, 0.643, 0.846, brown, cookie);
  orb(s, round, 0, 2.439, 0, 0.728, 0.681, cookie, wool);
  for (const d of signs) {
    orb(s, round, d * 0.249, 2.467, 0.658, 0.059, 0.068, wool);
    orb(s, round, 0, 1.313 + d * 0.23, 0.599, 0.089, 0.089, berry, red);
    s.beam([d * 0.109, 2.187, 0.63], [0.13, 0.029, 0.031], wool, roll(d * 0.389));
  }
}

function bear(s, round) {
  // A snow bank runs along the rear two cells while the left
  // shadow remains a clear lane.
  for (const x of [0, 1.37]) orb(s, round, x, 0.436, -1.847, 0.884, 0.436, blue, snow);
  const fur = 0.827;
  for (const d of signs) {
    orb(s, round, 0.653 * d, 0.362, 0.166, 0.528, 0.362, brown, cookie);
    orb(s, round, 1.092 * d, 1.714, 0, 0.456, 0.761, brown, cookie);
    orb(s, round, d * 1.215, 4.231, 0, 0.604, 0.589, cookie, snow);
    disc(s, round, d * 1.225, 4.194, 0.478, 0.321, brown, velvet);
  }
  orb(s, round, 0, 1.524, 0, 1.072, 1.284, brown, cookie);
  orb(s, round, 0, 3.414, 0, 1.483, 1.237, cookie, snow, 16);
  orb(s, round, 0, 3.122, 1.238, 0.64, 0.454, plank, cookie);
  orb(s, round, 0, 3.288, 1.812, 0.237, 0.167, soot);
  for (const d of signs) orb(s, round, d * 0.569, 3.563, 1.341, 0.118, 0.112, soot);
  round(s, 0, 2.231, 0, [[fur, 0, velvet], [0.91, 0.104, red], [0.883, 0.254, berry]], 12);
}


function sleigh(s, round, k) {
  const team = k === 72, x = team ? 1.242 : 0;
  for (const d of signs) {
    const z = d * 0.437;
    s.beam([x, 0.074, z], [1.823, 0.074, 0.057], brass);
    s.beam([x - 1.913, 0.215, z], [0.209, 0.053, 0.067], gold, roll(-0.724));
    s.beam([x, 0.841, z], [1.581, 0.334, 0.107], red);
    s.beam([x, 1.155, z], [1.632, 0.061, 0.117], gold);
    for (const e of signs) s.beam([x + 1.207 * e, 0.344, z], [0.083, 0.246, 0.079], brass);
  }
  s.beam([x, 0.597, 0], [1.591, 0.105, 0.484], velvet);
  for (let i = 0; i < 3; i++) {
    const a = x + (i - 1) * 0.846, h = [0.43, 0.619, 0.519][i];
    s.beam([a, 0.692 + h, 0], [0.401, h, 0.373], [pine, berry, glass][i]);
    s.beam([a, 0.692 + h, 0], [0.069, h + 0.001, 0.384], wool);
  }
  if (!team) return;
  orb(s, round, -2.213, 0.907, 0, 0.627, 0.373, brown, cookie);
  for (const d of signs) {
    s.beam([-2.241, 0.872, d * 0.337], [1.721, 0.031, 0.024], plank);
    for (const e of signs) s.beam([-2.212 + 0.371 * e, 0.354, d * 0.238], [0.076, 0.354, 0.073], brown);
    s.beam([-2.792, 1.763, d * 0.142], [0.045, 0.305, 0.049], brass, roll(-0.164));
    s.beam([-2.71, 1.944, d * 0.142], [0.145, 0.035, 0.039], brass, roll(0.653));
  }
  s.beam([-2.71, 1.168, 0], [0.16, 0.398, 0.161], cookie, roll(0.418));
  orb(s, round, -2.981, 1.438, 0, 0.341, 0.239, brown, cookie);
  orb(s, round, -3.294, 1.386, 0, 0.094, 0.091, red);
}

// Both halves of the shell are visible from the threshold. Assemble
// tapering ice blocks around a real opening instead of a painted door.
function dome(s, round) {
  const rows = [[2.06, 0], [2.06, 0.58], [2.06, 1.155], [1.993, 1.72], [1.798, 2.28],
    [1.52, 2.673], [1.034, 3.05], [0.471, 3.247]];
  const step = Math.PI / 10;
  for (let j = 1; j < rows.length; j++) {
    const [a, lo] = rows[j - 1], [b, hi] = rows[j];
    const r = (a + b) / 2, dy = hi - lo;
    for (let i = -10; i < 10; i++) {
      if (j <= 4 && i >= -2 && i <= 1) continue;
      const ang = (i + 0.5) * step;
      const turn = new Matrix4().makeRotationY(ang).multiply(pitch(-Math.atan2(a - b, dy)));
      s.beam([Math.sin(ang) * r, lo + dy / 2, Math.cos(ang) * r],
        [a * Math.tan(step / 2) + 0.01, Math.hypot(a - b, dy) / 2, 0.087],
        (i + j) % 4 ? snow : blue, turn);
    }
  }
  round(s, 0, 0, 0, [[0, 3.15, blue], [0.51, 3.181, blue], [0.55, 3.317, snow], [0, 3.35, snow]], 16);
  for (const d of signs) {
    for (let j = 0; j < 4; j++) s.beam([1.078 * d, 0.286 + j * 0.57, 1.795],
      [0.177, 0.286, 0.392], j % 2 ? snow : blue);
    s.beam([0.861 * d, 2.386, 1.64], [0.396, 0.171, 0.469], snow, roll(-0.491 * d));
  }
  s.beam([0, 2.547, 1.593], [0.625, 0.164, 0.419], blue);
}

export const frostlineModels = {
  frostlineFlue: flue, frostlineGable: cottage, frostlineHall: cottage, frostlineEave: eave,
  frostlineLamp: lamp, frostlineSled: sleigh, frostlineSleigh: sleigh, frostlineSweet: sweets,
  frostlineBauble: sweets, frostlineBear: bear, frostlineBiscuit: biscuit, frostlineOven: oven,
  frostlineCrystal: crystal, frostlineDome: dome, frostlineChain: link,
};

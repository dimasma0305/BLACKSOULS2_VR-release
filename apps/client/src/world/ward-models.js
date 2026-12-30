import * as THREE from 'three';

const rgb = hex => new THREE.Color(hex);
const recess = rgb(0x201e22), steel = rgb(0x848589), iron = rgb(0x44444b), silver = rgb(0xb7b4ab);
const lead = rgb(0x5c5e61), pewter = rgb(0x85837a), brass = rgb(0xbb854c), rust = rgb(0x74332c);
const tilt = angle => new THREE.Matrix4().makeRotationZ(angle);

// Tile statues are scenery. A moving actor or scripted event using the
// same artwork stays in the event renderer.
function figure(s, round, style) {
  const suit = style === 'oldArmour' || style === 'redArmour';
  const dark = suit ? iron : lead, light = suit ? steel : pewter;
  const edge = style === 'redArmour' ? rust : suit ? silver : light;
  const joint = (x, y, z, r, h, c) => round(s, x, y, z,
    [[0, -h, dark], [r, -0.4 * h, c], [r, 0.45 * h, c], [0, h, c]], 8);
  s.beam([0, 0.088, 0], [0.53, 0.088, 0.41], dark);
  s.beam([0, 0.187, 0], [0.49, 0.028, 0.37], light);
  for (const sign of [-1, 1]) {
    const x = sign * 0.18;
    s.beam([x, 0.29, 0.065], [0.121, 0.082, 0.21], dark);
    round(s, x, 0.31, 0, [[0.099, 0, dark], [0.128, 0.36, light], [0.093, 0.49, dark],
      [0.143, 0.73, light], [0.151, 0.89, light]], 8);
    joint(x, 0.81, 0.067, 0.134, 0.161, light);
    if (suit) s.beam([x, 0.81, 0.184], [0.077, 0.077, 0.036], edge, tilt(Math.PI / 4));
    const bend = !suit && (style === 'wardFigure' ? sign > 0 : sign < 0);
    const shoulder = sign * (suit ? 0.432 : 0.36);
    joint(shoulder, 1.787, 0, suit ? 0.218 : 0.128, 0.194, light);
    s.beam([shoulder, 1.547, 0], [0.093, 0.237, 0.115], dark, tilt(sign * 0.093));
    if (suit) {
      for (const y of [1.662, 1.758]) round(s, shoulder, y, 0,
        [[0.214, 0, dark], [0.215, 0.04, edge], [0.167, 0.093, light]], 8);
      s.beam([sign * 0.314, 1.354, 0.244], [0.245, 0.103, 0.11], light,
        new THREE.Matrix4().makeRotationY(sign * 0.756));
      joint(sign * 0.106, 1.354, 0.405, 0.124, 0.132, dark);
    } else {
      s.beam([shoulder + sign * (bend ? -0.082 : 0.042), 1.156, 0.046],
        [0.068, 0.234, 0.073], light, tilt(sign * (bend ? -0.493 : 0.084)));
      joint(shoulder + sign * (bend ? -0.176 : 0.06), 0.946, 0.07, 0.075, 0.121, light);
    }
  }
  round(s, 0, 0, 0, [[0.308, 1.02, dark], [0.327, 1.178, light], [0.222, 1.323, dark],
    [0.247, 1.435, light], [0.356, 1.683, light], [0.311, 1.821, light], [0.123, 1.926, dark],
    [0.117, 2.034, dark]], 10);
  if (suit) {
    for (const y of [1.06, 1.166, 1.272]) round(s, 0, y, 0,
      [[0.375, 0, dark], [0.378, 0.032, edge], [0.324, 0.11, iron]], 10);
    // Helmet, visor slit, crest and a sword resting point down.
    round(s, 0, 1.894, 0, [[0.221, 0, dark], [0.251, 0.237, light], [0.25, 0.306, recess],
      [0.266, 0.308, edge], [0.209, 0.439, light], [0.086, 0.506, edge], [0, 0.531, light]], 12);
    s.beam([0, 2.205, 0], [0.025, 0.205, 0.25], edge);
    for (let i = -2; i <= 2; i++) s.beam([0.05 * i, 2.041, 0.243 - Math.abs(i) * 0.012],
      [0.011, 0.063, 0.014], recess);
    s.beam([0, 1.47, 0.423], [0.053, 0.242, 0.052], recess);
    joint(0, 1.706, 0.423, 0.079, 0.102, brass);
    s.beam([0, 1.225, 0.423], [0.365, 0.038, 0.063], brass);
    s.beam([0, 0.745, 0.423], [0.082, 0.462, 0.03], steel);
    s.beam([0, 0.745, 0.457], [0.013, 0.462, 0.008], edge);
  } else {
    round(s, 0, 1.916, 0.024, [[0, 0, dark], [0.143, 0.076, light],
      [0.197, 0.254, light], [0.151, 0.389, light], [0, 0.432, light]], 10);
    s.beam([0, 2.097, 0.211], [0.028, 0.057, 0.027], silver);
    for (const sign of [-1, 1]) s.beam([sign * 0.073, 2.149, 0.197], [0.037, 0.017, 0.014], dark);
  }
}

function maiden(s, round, style) {
  const open = style === 'openMaiden', aged = style !== 'ironMaiden';
  const body = rgb(0x604338), edge = aged ? rust : rgb(0x876659);
  // Hollow lining and hinged shell follow the same tapered outline.
  const profile = [[0.315, 0.103], [0.422, 0.318], [0.442, 1.58], [0.404, 1.89],
    [0.254, 2.065], [0.207, 2.308], [0.059, 2.467]];
  round(s, 0, 0, -0.154, [[0, 0, iron], [0.489, 0, iron], [0.482, 0.121, edge],
    [0.367, 0.196, body], [0, 0.196, body]], 12);
  for (let i = 1; i < profile.length; i++) {
    const [a, y] = profile[i - 1], [b, Y] = profile[i];
    const r = (a + b) / 2, h = (y + Y) / 2;
    s.beam([0, h, -0.235], [Math.min(a, b), (Y - y) / 2, 0.127], recess);
    for (const sign of [-1, 1]) {
      const m = tilt(sign * Math.atan2(a - b, Y - y));
      s.beam([sign * r, h, -0.124], [0.047, Math.hypot(a - b, Y - y) / 2 + 0.014, 0.235], edge, m);
      if (open) {
        s.beam([sign * (r + 0.082), h, 0.293],
          [0.048, Math.hypot(a - b, Y - y) / 2 + 0.008, Math.min(r, 0.243)], body, m);
      } else {
        s.beam([sign * r * 0.49, h, 0.082], [r * 0.49, (Y - y) / 2, 0.134], body);
        s.beam([sign * 0.032, h, 0.221], [0.021, (Y - y) / 2, 0.024], edge);
      }
    }
  }
  for (const sign of [-1, 1]) for (const y of [0.38, 0.876, 1.37, 1.806]) {
    s.beam([sign * 0.447, y, 0.072], [0.044, 0.073, 0.084], iron);
    if (open) for (const z of [0.209, 0.436])
      round(s, sign * 0.457, y, z, [[0.046, 0, iron], [0, 0.154, silver]], 6, tilt(sign * Math.PI / 2));
    else s.beam([sign * 0.312, y, 0.224], [0.105, 0.033, 0.031], iron);
  }
  if (!open) {
    round(s, 0, 2.056, 0.236, [[0.061, 0, edge], [0.127, 0.193, pewter], [0, 0.259, edge]], 9);
    for (const side of [-1, 1]) s.beam([side * 0.05, 2.21, 0.341], [0.027, 0.017, 0.015], recess);
  }
}

function cactus(s, round) {
  const stem = rgb(0x527635), tip = rgb(0x92a842);
  round(s, 0, 0, 0, [[0.154, 0, stem], [0.214, 1.261, stem], [0.16, 1.386, tip], [0, 1.434, tip]], 10);
  for (const sign of [-1, 1]) {
    const h = sign < 0 ? 0.391 : 0.63;
    s.beam([sign * 0.285, h, 0], [0.143, 0.083, 0.092], stem, tilt(sign * 0.22));
    round(s, sign * 0.42, h, 0, [[0.081, -0.056, stem], [0.108, 0.33, stem], [0.076, 0.468, tip], [0, 0.495, tip]], 8);
  }
  for (let j = 0; j < 8; j++) {
    const a = j * Math.PI / 4;
    s.beam([0.17 * Math.sin(a), 0.754, 0.17 * Math.cos(a)], [0.028, 0.564, 0.028], tip);
  }
}

function rushes(s, round) {
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a), y = 0.76 + (i % 5) * 0.126;
    const turn = new THREE.Matrix4().makeRotationY(-a).multiply(tilt(-0.22));
    const x = dx * 0.26, z = dz * 0.26;
    s.beam([x, y / 2, z], [0.019, y * 0.513, 0.02], rgb(0x8b702e), turn);
    round(s, x + dx * y * 0.11, y, z, [[0, -0.14, brass], [0.071, 0.045, brass],
      [0.046, 0.172, rgb(0xd6bf80)], [0, 0.253, silver]], 6, turn);
  }
}

function ivMonitor(s, round) {
  const enamel = rgb(0xd1cabb), screen = rgb(0x263533), glass = rgb(0xa9c9d8);
  const cross = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (const x of [-0.29, 0.29]) {
    s.beam([x, 0.18, 0], [0.04, 0.044, 0.31], steel);
    s.beam([x, 0.53, 0], [0.035, 0.35, 0.035], silver);
    for (const z of [-0.245, 0.245])
      round(s, x, 0.091, z, [[0, -0.045, iron], [0.091, -0.044, iron],
        [0.091, 0.044, iron], [0, 0.045, silver]], 8, cross);
  }
  s.beam([0, 0.591, 0], [0.359, 0.033, 0.277], pewter);
  s.beam([0, 0.98, 0], [0.381, 0.243, 0.266], enamel);
  s.beam([-0.098, 1.016, 0.268], [0.219, 0.15, 0.018], screen);
  for (let j = 0; j < 8; j++) s.beam([0, 0.867 + j * 0.037, -0.269], [0.25, 0.008, 0.007], lead);
  for (const x of [0.198, 0.292]) {
    round(s, x, 1.082, 0.27, [[0.035, 0, iron], [0.035, 0.042, lead], [0, 0.043, silver]], 8, cross);
    s.beam([x, 0.938, 0.27], [0.027, 0.027, 0.013], x < 0.2 ? rust : brass);
  }
  s.beam([0, 1.76, -0.135], [0.025, 0.544, 0.025], silver);
  s.beam([0, 2.28, -0.135], [0.316, 0.024, 0.028], steel);
  for (const x of [-0.238, 0.238]) {
    s.beam([x, 2.206, -0.135], [0.013, 0.081, 0.013], silver);
    round(s, x, 1.79, -0.135, [[0.025, 0, pewter], [0.025, 0.049, silver],
      [0.087, 0.096, glass], [0.087, 0.312, glass], [0, 0.349, enamel]], 8);
    s.beam([x, 1.998, -0.055], [0.061, 0.05, 0.008], enamel);
  }
}

function wardCase(s, round, style) {
  const medical = style === 'medicineCase', frame = medical ? silver : rgb(0xc3a477);
  const trim = medical ? steel : rgb(0x8d7147);
  const contents = [rgb(0x6c4341), rgb(0x596e67), rgb(0xc2bba6), rgb(0x415774), rgb(0x61504a)];
  s.beam([0, 1.6, -0.566], [0.671, 1.6, 0.072], recess);
  for (const x of [-0.623, 0.623]) s.beam([x, 1.6, -0.148], [0.055, 1.6, 0.49], frame);
  for (let r = 0; r <= 5; r++) {
    const y = 0.072 + 0.618 * r;
    s.beam([0, y, -0.138], [0.684, 0.061, 0.502], frame);
    if (r === 5) break;
    if (medical && r < 2) {
      s.beam([0, y + 0.31, 0.28], [0.565, 0.245, 0.056], pewter);
      s.beam([0, y + 0.35, 0.352], [0.179, 0.026, 0.052], iron);
    } else for (let i = 0; i < (medical ? 4 : 8); i++) {
      const c = contents[(3 * r + i) % contents.length];
      if (medical) {
        round(s, (i - 1.5) * 0.271, y + 0.061, 0.118,
          [[0.107, 0, c], [0.107, 0.108, c], [0.108, 0.114, silver], [0.108, 0.24, silver],
            [0.105, 0.266, c], [0.056, 0.318, c], [0.056, 0.364, trim], [0, 0.365, trim]], 8);
      } else {
        const x = (i - 3.5) * 0.139, h = 0.339 + ((i + r * 3) % 5) * 0.033;
        s.beam([x, y + 0.061 + h / 2, 0.014], [0.066, h / 2, 0.276], c);
        s.beam([x, y + h - 0.009, 0.294], [0.064, 0.019, 0.009], frame);
      }
    }
  }
}

export const wardModels = {
  wardBooks: wardCase, medicineCase: wardCase,
  ivMonitor,
  wardFigure: figure, paleFigure: figure, oldArmour: figure, redArmour: figure,
  ironMaiden: maiden, rustMaiden: maiden, openMaiden: maiden, cactus, rushes,
};

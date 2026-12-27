// Hand-shaped profiles for reference drawings and the roster. Bake each hierarchy down to
// one indexed mesh. No scene objects or materials survive the bake.
import * as T from 'three';
import { sheetDesigns } from './sculpt-cards.js';
import { miniature } from './miniatures.js';
import { battleCard, carve, creatureSkin } from './sculpt-volumes.js';

const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, pow, min, max, abs, sqrt } = Math,
  V = (...v) => new T.Vector3(...v);
const pair = [-1, 1],
  colors = {
    steel: '#a1a194',
    bright: '#dddac0',
    gun: '#585751',
    iron: '#393535',
    antique: '#5e564b',
    gold: '#b8b096',
    void: '#010102',
    hide: '#21191c',
    pine: '#294139',
    jade: '#587e68',
    jade2: '#88a78c',
    robe: '#523e3d',
    robe2: '#786767',
    scarf: '#685555',
    scale: '#534f60',
    edge: '#827d8a',
    muscle: '#3f3b49',
    leg: '#35333f',
    shell: '#667481',
    pale: '#9cabb7',
  };

function artKey(p) {
  let value = 0;
  for (let i = 0; i < p.px.length; i += 4) {
    const v = p.px[i + 3] > 200 ? 1 + ((p.px[i] + p.px[i + 1] + p.px[i + 2]) >> 4) : 0;
    value = (Math.imul(value, 31) + v) >>> 0;
  }
  return value;
}

// Check the actual drawing, so a replacement sheet or a reskin still uses its own art.
export function figureProfile(front, name = '', slot = 0) {
  const card = sheetDesigns[name + '#' + slot];
  const key = artKey(front);
  if (card && card[0] === key) return card[1];
  if (front.w !== 32 || front.h !== 32) return null;
  return key === 1956673829 ? 'knight' : key === 848930615 ? 'wanderer' : null;
}

function bake(root, painting = false) {
  root.updateMatrixWorld(true);
  const position = [],
    normal = [],
    index = [],
    uv = [],
    coat = [],
    palette = new Map();
  root.traverse((obj) => {
    if (!obj.geometry) return;
    const g = obj.geometry;
    g.applyMatrix4(obj.matrixWorld);
    const a = g.attributes,
      base = position.length / 3,
      hex = colors[obj.name] || obj.name;
    if (!palette.has(hex)) palette.set(hex, palette.size);
    const tint = new T.Color(hex);
    for (let i = 0; i < a.position.count; i++) {
      position.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      normal.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      if (painting) {
        uv.push(a.position.getX(i) * 29 + painting.w / 2, 229 - a.position.getY(i) * 29);
        coat.push(tint.r, tint.g, tint.b, a.pigment?.getX(i) ?? 0);
      } else uv.push(palette.get(hex) + 0.5, 0.5);
    }
    const ids = g.index.array;
    for (let i = 0; i < ids.length; i += 3) {
      index.push(base + ids[i], base + ids[i + 1], base + ids[i + 2]);
      if (obj.userData.both) index.push(base + ids[i], base + ids[i + 2], base + ids[i + 1]);
    }
  });
  if (painting) return { position, normal, index, uv, coat };
  const px = new Uint8ClampedArray(palette.size * 4);
  for (const [hex, i] of palette) {
    const c = parseInt(hex.slice(1), 16);
    px.set([c >> 16, (c >> 8) & 255, c & 255, 255], 4 * i);
  }
  for (let i = 0; i < uv.length; i += 2) uv[i] /= palette.size;
  return { position, normal, index, uv, skin: { px, w: palette.size, h: 1, palette: true } };
}

// Use each frame's painted bounds for the same ground contact and walk bob as
// its sheet. Opposite feet and gauntlets lead on the two walking frames.
export function sculptFigure(front, profile, lead = 0, back = null) {
  if (profile.startsWith('@')) return creatureSkin({ front, back }, profile.slice(1));
  const root = new T.Group();
  if (profile === 'knight') knight(root);
  else if (profile === 'wanderer') mage(root);
  else miniature(root, profile, { group, oval, loft, band, hoop, curl, stud, surface, cloak });
  const data = bake(root),
    a = data.position;
  data.skin.plate = profile === 'knight' || / (?:plate|heavy) /.test(profile);
  let left = front.w,
    right = 0,
    top = front.h,
    foot = 0;
  for (let y = 0; y < front.h; y++)
    for (let x = 0; x < front.w; x++)
      if (front.px[4 * (y * front.w + x) + 3] > 100) {
        left = min(left, x);
        right = max(right, x + 1);
        top = min(top, y);
        foot = max(foot, y + 1);
      }
  if (right <= left) return null;
  const box = new T.Box3().setFromBufferAttribute(new T.Float32BufferAttribute(a, 3));
  const center = box.getCenter(V()),
    size = box.getSize(V());
  const paired = /^(twins|escort) /.test(profile);
  const depth = profile.startsWith('!')
    ? Math.min(0.91, size.z / size.x)
    : paired
      ? 0.46
      : profile === 'knight' || profile === 'wanderer'
        ? 0.935
        : 0.84;
  const span = right - left;
  for (let i = 0; i < a.length; i += 3) {
    const x = (a[i] - center.x) / size.x,
      y = (a[i + 1] - box.min.y) / size.y,
      z = (a[i + 2] - center.z) / size.z;
    const side = T.MathUtils.clamp(x * 12, -1, 1);
    const step = lead * side * max(0, 1 - y * 3.9) * T.MathUtils.smoothstep(z, -0.31, -0.09);
    const arm = lead * side * T.MathUtils.smoothstep(abs(x), 0.28, 0.418) * max(0, 1 - abs(y - 0.213) * 5);
    a[i] = x * span + (left + right - front.w) * 0.5;
    a[i + 1] = front.h - foot + (y + 0.048 * max(0, step)) * (foot - top);
    a[i + 2] = (z * depth + (0.2 * step - 0.083 * arm) * (paired ? 0.5 : 1)) * span;
  }
  return data;
}

export function sculptPainting(p) {
  const key = p.h === 230 && (p.w === 140 || p.w === 171) ? artKey(p) : null;
  if (key !== (p.w === 140 ? 550331674 : 3173412923)) {
    const card = battleCard(p);
    if (!card) return null;
    const mesh = carve(p, card);
    if (mesh) mesh.carved = true;
    return mesh;
  }
  const root = new T.Group();
  effigy(root, p.w === 171, p);
  const mesh = bake(root, p);
  for (let i = 0; i < mesh.position.length; i++) mesh.position[i] *= 29;
  for (let i = 0; i < mesh.uv.length; i += 2) {
    mesh.uv[i] = T.MathUtils.clamp(mesh.uv[i], 0.5, p.w - 0.5);
    mesh.uv[i + 1] = T.MathUtils.clamp(mesh.uv[i + 1], 0.5, p.h - 0.5);
  }
  return mesh;
}

function place(parent, obj, xyz, r) {
  parent.add(obj);
  if (xyz) obj.position.set(...xyz);
  if (r) obj.rotation.set(...r);
  return obj;
}
const group = (p, xyz, r) => place(p, new T.Group(), xyz, r);
function mesh(p, g, m, xyz, r) {
  const a = new T.Object3D();
  a.geometry = g;
  a.name = m;
  return place(p, a, xyz, r);
}
function oval(p, m, x, y, z, w, h, d, r, seg = 14) {
  const g = new T.SphereGeometry(1, min(seg, 14), max(5, Math.round(min(seg, 14) * 0.55)));
  g.scale(w, h, d);
  return mesh(p, g, m, [x, y, z], r);
}
function hoop(p, m, x, y, z, rx, rz, t, r = [PI / 2, 0, 0]) {
  let g = new T.TorusGeometry(rx, t, 5, 24);
  g.scale(1, rz / rx, 1);
  return mesh(p, g, m, [x, y, z], r);
}
function surface(p, m, nu, nv, point, cycle = true, invert = false) {
  nu = min(nu, 32);
  const pos = [],
    faces = [],
    stride = cycle ? nu : nu + 1;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < stride; i++) {
      pos.push(...point(i / nu, j / nv));
      if (i === nu || j === nv) continue;
      const a = j * stride + i,
        b = j * stride + ((i + 1) % stride),
        c = b + stride,
        d = a + stride;
      if (invert) faces.push(a, c, b, c, a, d);
      else faces.push(a, b, c, c, d, a);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return mesh(p, g, m);
}
function loft(p, m, rows, fold = 0, freq = 10, nu = 52) {
  // Each row specifies height, width and depth radii, centre offsets, and optional flute strength.
  let levels = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[Math.max(0, i - 1)],
      b = rows[i],
      c = rows[i + 1],
      d = rows[Math.min(i + 2, rows.length - 1)];
    for (let j = 0; j < 2; j++) {
      const t = j / 2;
      let arr = [];
      for (let k = 0; k < 6; k++) {
        const v = (q) => q[k] ?? (k === 5 ? 1 : 0),
          A = v(a),
          B = v(b),
          C = v(c),
          D = v(d);
        arr.push(B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))));
      }
      levels.push(arr);
    }
  }
  levels.push(rows.at(-1));
  return surface(p, m, nu, levels.length - 1, (u, v) => {
    const [y, w, d, x = 0, z = 0, f = 1] = levels[Math.round(v * (levels.length - 1))],
      a = u * TAU;
    const bump = 1 + fold * f * (cos(freq * a + v * 0.65) + 0.27 * cos((freq - 3) * a + v * 1.6));
    return [x + max(0.0001, w) * sin(a) * bump, y, z + max(0.0001, d) * cos(a) * bump];
  });
}
function curl(p, m, pts, r = 0.03, segments = 0, sides = 10) {
  const spine = new T.CatmullRomCurve3(pts.map((a) => V(...a.slice(0, 3))));
  const n = max(5, Math.round((segments || max(8, (pts.length - 1) * 5)) * 0.54));
  sides = min(sides, r instanceof Array ? 7 : 5);
  if (!Array.isArray(r)) return mesh(p, new T.TubeGeometry(spine, n, r, sides, false), m);
  const frames = spine.computeFrenetFrames(n, false);
  const loc = spine.getSpacedPoints(n);
  return surface(p, m, sides, n, (u, v) => {
    let j = Math.round(v * n),
      a = u * TAU,
      t = v * (r.length - 1),
      i = Math.min(r.length - 2, Math.floor(t)),
      s = r[i] + (r[i + 1] - r[i]) * (t - i);
    return loc[j]
      .clone()
      .addScaledVector(frames.normals[j], s * cos(a))
      .addScaledVector(frames.binormals[j], s * sin(a))
      .toArray();
  });
}
const stud = (p, x, y, z, m = 'gold', size = 0.046) => oval(p, m, x, y, z, size, size, size, null, 12);
function band(p, m, y, w, d, h, z = 0) {
  return loft(p, m, [
    [y - h * 0.5, w * 0.98, d * 0.98, 0, z],
    [y - h * 0.36, w, d, 0, z],
    [y + h * 0.36, w, d, 0, z],
    [y + h * 0.5, w * 0.98, d * 0.98, 0, z],
  ]);
}
function cloak(p, color, lining, top = 2.27, hem = 0.25, width = 1.23) {
  const point = (u, v, t = 0) => {
    let a = (u - 0.5) * 2.72,
      b = sin(PI * v),
      l = 1 - v;
    let rad = 0.72 + 0.36 * l + 0.1 * b + 0.055 * cos(10 * a + v) * l;
    return [
      width * rad * sin(a) + 0.12 * l * l,
      hem + (top - hem) * v + (0.06 * cos(9 * a) + 0.12 * a * a) * l * l + t,
      -0.02 - (rad + 0.24 * l * l) * cos(a),
    ];
  };
  const a = surface(p, color, 68, 24, point, false, true);
  a.userData.both = true;
  for (const [t, r] of [
    [0.045, 0.026],
    [0.122, 0.01],
  ])
    curl(
      p,
      lining,
      Array.from({ length: 45 }, (_, i) => point(i / 44, 0, t)),
      r,
      74,
      7,
    );
  for (const x of [0, 1])
    curl(
      p,
      lining,
      Array.from({ length: 9 }, (_, i) => point(x, i / 8)),
      0.022,
      26,
    );
}

function knight(p) {
  // Compressed armoured body
  const b = group(p);
  b.scale.set(1.14, 0.86, 1.18);
  oval(b, 'gun', 0, 1.31, 0, 0.78, 0.86, 0.56);
  loft(
    b,
    'steel',
    [
      [1.12, 0.61, 0.47],
      [1.41, 0.79, 0.6],
      [1.72, 0.94, 0.64],
      [1.98, 0.79, 0.5],
      [2.12, 0.47, 0.38],
    ],
    0.022,
    6,
  );
  for (let j = 0; j < 3; j++) {
    band(b, 'gun', 1.17 + j * 0.126, 0.78 - j * 0.012, 0.6, 0.111);
    hoop(b, 'bright', 0, 1.19 + j * 0.126, 0, 0.773 - j * 0.012, 0.592, 0.021);
  }
  band(b, 'iron', 1.13, 0.798, 0.625, 0.174);
  hoop(b, 'antique', 0, 1.204, 0, 0.8, 0.62, 0.018);
  for (const a of [-0.95, -0.54, 0.54, 0.95]) stud(b, 0.8 * sin(a), 1.12, 0.63 * cos(a), 'gold', 0.039);
  for (const s of pair) {
    const leg = group(b, [s * 0.42, 0, 0.035], [0, s * 0.13, 0]);
    oval(leg, 'iron', 0, 0.17, 0.105, 0.38, 0.164, 0.52);
    oval(leg, 'gun', 0, 0.35, 0.075, 0.36, 0.3, 0.49);
    oval(leg, 'steel', 0, 0.3, 0.29, 0.36, 0.228, 0.4);
    for (let j = 0; j < 3; j++)
      curl(
        leg,
        j === 0 ? 'bright' : 'gun',
        [
          [-0.319, 0.32, 0.4 - j * 0.12],
          [-0.21, 0.445, 0.48 - j * 0.12],
          [0, 0.48 + j * 0.035, 0.5 - j * 0.12],
          [0.21, 0.445, 0.48 - j * 0.12],
          [0.319, 0.32, 0.4 - j * 0.12],
        ],
        0.023,
      );
    oval(leg, 'gun', 0, 0.65, 0, 0.31, 0.37, 0.32);
    oval(leg, 'bright', 0, 0.68, 0.294, 0.274, 0.239, 0.143);
    stud(leg, 0, 0.68, 0.436, 'antique');
    const skirt = group(b, [s * 0.462, 0.854, 0.474], [0.2, s * 0.32, s * 0.13]);
    for (let j = 0; j < 3; j++) {
      oval(skirt, j === 2 ? 'steel' : 'gun', 0, 0.104 * j, 0.01 + j * 0.068, 0.392, 0.252, 0.148);
      curl(
        skirt,
        'gold',
        [
          [-0.347, 0.104 * j - 0.06, 0.089 + j * 0.068],
          [0, 0.104 * j - 0.211, 0.097 + j * 0.068],
          [0.347, 0.104 * j - 0.06, 0.089 + j * 0.068],
        ],
        0.02,
      );
    }
    const arm = group(b, [s * 1.012, 1.518, 0], [-0.23, 0, s * 0.18]);
    oval(arm, 'iron', 0, -0.075, 0, 0.31, 0.51, 0.34);
    oval(arm, 'gun', 0, -0.574, 0.084, 0.3, 0.316, 0.313);
    for (let j = 0; j < 3; j++) {
      oval(arm, 'iron', (j - 1) * 0.151, -0.61, 0.31, 0.1, 0.175, 0.1, [-0.18, 0, 0], 16);
      stud(arm, (j - 1) * 0.151, -0.568, 0.408, 'bright', 0.049);
    }
    oval(arm, 'steel', -s * 0.241, -0.463, 0.227, 0.138, 0.177, 0.147);
    band(arm, 'gun', -0.283, 0.35, 0.356, 0.28);
    hoop(arm, 'gold', 0, -0.392, 0, 0.346, 0.36, 0.043);
    hoop(arm, 'gun', 0, -0.145, 0, 0.349, 0.36, 0.034);
    loft(arm, 'steel', [
      [-0.08, 0.39, 0.405],
      [0.018, 0.47, 0.48],
      [0.23, 0.46, 0.47],
      [0.448, 0.325, 0.32],
      [0.525, 0.09, 0.075],
      [0.524, 0.002, 0.002],
    ]);
    hoop(arm, 'iron', 0, -0.014, 0, 0.463, 0.478, 0.063);
    hoop(arm, 'gold', 0, 0.025, 0, 0.476, 0.491, 0.024);
    for (let a = -1.1; a <= 1.12; a += 0.55) stud(arm, sin(a) * 0.466, 0.133, cos(a) * 0.486, 'bright', 0.035);
    curl(
      arm,
      'bright',
      [
        [0, 0.521, 0.012],
        [0, 0.477, 0.23],
        [0, 0.319, 0.446],
        [0, 0.092, 0.478],
      ],
      0.032,
    );
    curl(
      b,
      'antique',
      [
        [s * 0.715, 1.83, 0.38],
        [s * 0.415, 1.68, 0.525],
        [0, 1.53, 0.642],
      ],
      0.028,
    );
    oval(b, 'antique', s * 0.749, 1.839, 0.501, 0.116, 0.115, 0.064);
    stud(b, s * 0.749, 1.839, 0.557, 'gold', 0.064);
  }

  loft(
    b,
    'steel',
    [
      [0.577, 0.03, 0.03, 0, 0.65],
      [0.76, 0.216, 0.113, 0, 0.676],
      [1.08, 0.389, 0.143, 0, 0.629],
      [1.19, 0.32, 0.114, 0, 0.577],
    ],
    0.046,
    6,
  );
  for (const s of pair)
    curl(
      b,
      'gun',
      [
        [0, 0.6, 0.724],
        [s * 0.211, 0.786, 0.733],
        [s * 0.354, 1.082, 0.681],
      ],
      0.033,
    );
  // Tree-green mantle and pale, worn lining
  cloak(b, '#b6a5a3', '#4e4543', 1.952, 0.07, 1.03);
  const g = group(p, [0, 1.648, 0.01], [0.036, 0, 0]);
  loft(
    g,
    'gun',
    [
      [-0.04, 0.36, 0.38],
      [0.01, 0.954, 0.89],
      [0.26, 1.24, 1.102],
      [0.93, 1.375, 1.172],
      [1.51, 1.376, 1.162],
      [1.92, 1.295, 1.184],
      [2.32, 0.856, 0.865],
      [2.51, 0.383, 0.393],
      [2.54, 0.001, 0.001],
    ],
    0.022,
    8,
  );
  loft(
    g,
    'steel',
    [
      [0.526, 1.408, 1.255],
      [1.039, 1.495, 1.272],
      [1.633, 1.477, 1.31],
      [1.96, 1.314, 1.207],
      [2.305, 0.961, 0.95],
      [2.49, 0.5, 0.574],
      [2.558, 0.001, 0.001],
    ],
    0.025,
    8,
    40,
  );
  g.scale.set(0.98, 0.968, 0.99);
  const line = (fn, n = 31) => Array.from({ length: n }, (_, i) => fn(i / (n - 1)));
  for (const s of pair) {
    const guard = group(g, [s * 1.191, 1.016, 0.604], [0.15, s * 1.035, -s * 0.11]);
    oval(guard, 'iron', 0, 0.082, 0, 0.55, 0.94, 0.217);
    oval(guard, 'steel', 0, 0.136, 0.033, 0.532, 0.819, 0.262);
    curl(
      guard,
      'bright',
      [
        [-s * 0.156, -0.526, 0.181],
        [-s * 0.3, 0.053, 0.273],
        [-s * 0.234, 0.518, 0.262],
        [0, 0.832, 0.129],
      ],
      [0.016, 0.06, 0.054, 0.007],
    );
    for (let j = 0; j < 3; j++) stud(guard, s * 0.214, 0.406 - 0.26 * j, 0.273, 'gun', 0.052);
    curl(
      g,
      'gun',
      [
        [s * 1.27, 1.467, 0.633],
        [s * 0.903, 1.741, 1.001],
        [s * 0.576, 2.091, 0.862],
        [s * 0.373, 2.486, 0.384],
      ],
      [0.075, 0.061, 0.036, 0.02],
    );
    curl(
      g,
      'bright',
      [
        [s * 1.423, 1.298, 0.583],
        [s * 1.223, 1.937, 0.662],
        [s * 0.82, 2.36, 0.488],
        [s * 0.324, 2.538, 0.22],
      ],
      0.05,
    );
  }
  const visor = (u, v, o = 0) => {
    let a = (u - 0.5) * 1.971,
      r = abs(sin(a)),
      f = max(0, 1 - r);
    return [
      (1.331 + 0.076 * v + o) * sin(a),
      -0.019 + 0.573 * r * r + v * (1.828 - 0.42 * r - 0.939 * r * r),
      (1.334 + 0.016 * v + o) * cos(a) + (0.121 + 0.143 * v) * f,
    ];
  };
  surface(g, 'iron', 64, 12, visor, false).userData.both = true;
  const lip = (u, t) => {
    let [x, y, z] = visor(u, 1, 0.025);
    return [x, y + (0.313 - 0.268 * abs(u - 0.5) * 2) * t, z - 0.21 * t];
  };
  surface(g, 'void', 64, 4, lip, false);
  for (const v of [0, 1]) {
    curl(
      g,
      'gun',
      line((u) => visor(u, v, 0.012)),
      0.119,
      52,
    );
    curl(
      g,
      'bright',
      line((u) => visor(u, v, 0.095)),
      v ? 0.058 : 0.039,
      50,
    );
  }
  curl(
    g,
    'steel',
    line((u) => lip(u, 0.92)),
    0.068,
    54,
  );
  for (let i = -4; i <= 4; i++) {
    let t = 0.5 + i * 0.111;
    const slot = (u, v) => {
      let w = 0.0349 * sqrt(max(0.001, 1 - pow(2 * v - 1, 10)));
      return visor(t + (u * 2 - 1) * w, 0.094 + v * 0.822, 0.027);
    };
    surface(g, 'void', 5, 20, slot, false);
    if (i < 4) {
      const ridge = (v, d) => visor(t + 0.0555 + d, v, 0.047);
      curl(
        g,
        'steel',
        line((v) => ridge(v, 0)),
        0.082,
        22,
        7,
      );
      curl(
        g,
        i < 0 ? 'bright' : 'steel',
        line((v) => visor(t + 0.041, v, 0.123)),
        0.021,
        22,
        5,
      );
    }
  }
  for (const i of [-1, 1]) {
    curl(
      g,
      'steel',
      line((v) => visor(i > 0 ? 0.975 : 0.025, v, 0.032)),
      0.14,
    );
    stud(g, ...visor(i > 0 ? 0.895 : 0.105, 0.933, 0.143), 'antique', 0.067);
    curl(
      g,
      'bright',
      [
        [i * 0.375, 1.971, 1.334],
        [i * 0.354, 2.22, 1.018],
        [i * 0.246, 2.511, 0.421],
        [i * 0.31, 2.563, -0.1],
        [i * 0.534, 2.412, -0.677],
        [i * 0.809, 1.984, -0.92],
      ],
      0.052,
    );
  }
  // Plume follows the back of the helm.
  for (let i = -3; i <= 3; i++) {
    const k = i / 3,
      x = k * 0.48;
    curl(
      g,
      ['pine', 'jade', 'jade', 'jade2', 'jade', 'jade', 'pine'][i + 3],
      [
        [x * 0.62, 2.478, 0.303],
        [x * 0.716, 2.517, -0.297],
        [x * 0.87, 2.312, -0.871],
        [x, 1.827, -1.227],
        [x * 1.04, 1.175, -1.393],
        [x * 1.214, 0.414, -1.296],
        [x * 1.181, -0.46, -1.327],
        [x * 1.36, -1.04 + 0.28 * abs(k), -1.376],
      ],
      [0.094, 0.163, 0.185, 0.212, 0.185, 0.212, 0.237, 0.009],
      39,
      10,
    );
  }
}
function mage(p) {
  // The face is completely obscured, even when seen from below.
  const h = group(p, [0, 2.35, 0], [0.045, -0.017, 0.036]);
  oval(h, 'void', 0, 0.103, 0, 1.106, 0.94, 1.021);
  const hood = (a, v, extra = 0) => {
    let f = max(0, cos(a)),
      k = abs(sin(a)),
      lip = 0.194 + 0.274 * f ** 8 - 0.775 * (1 - f),
      fall = v ** 1.65;
    let r = (0.015 + 1.329 * sin(1.795 * v)) * (1 + 0.052 * cos(6 * a + v * 1.48) * fall + 0.027 * sin(11 * a - 5 * v) * fall) + extra;
    let folds = 0.021 * sin(19 * a + v * 6) * v + 0.049 * sin(10 * v + cos(a) * 3 - 0.86 * k) + 0.029 * cos(5 * a + v * 7) * fall;
    return [
      (r + folds) * sin(a),
      1.856 - (1.856 - lip) * v ** 1.58 + 0.058 * sin(5 * a + 0.6) * v + 0.094 * cos(4 * a + 1.7 * v) * fall,
      (r + folds) * cos(a) - 0.436 * (1 - v) ** 2 + f * 0.169 * v - 0.04 * v,
    ];
  };
  const ring = (a, b, color) => (surface(h, color, 88, 24, (u, v) => hood(u * TAU, a + (b - a) * v), true, true).userData.both = true);
  ring(0, 0.943, 'scarf');
  ring(0.943, 1, 'robe2');
  const foldLine = (v, r) => Array.from({ length: 73 }, (_, i) => hood((i * TAU) / 72, v, r));
  curl(h, 'robe', foldLine(0.974, 0.005), 0.021, 108);
  curl(h, 'robe', foldLine(1, -0.036), 0.065, 108);
  surface(
    h,
    'hide',
    88,
    4,
    (u, v) => {
      let [x, y, z] = hood(u * TAU, 1, -0.36 * v);
      return [x, y - 0.12 * v, z];
    },
    true,
    true,
  ).userData.both = true;
  for (const s of pair) {
    for (const [a, b, m, r] of [
      [0.65, 0.251, 'robe', 0.045],
      [1.19, 0.45, 'robe', 0.027],
      [2.5, 0.166, 'robe2', 0.031],
      [0.9, 0.56, 'robe2', 0.042],
    ]) {
      curl(
        h,
        m,
        Array.from({ length: 19 }, (_, i) => hood(s * (a + 0.22 * sin((4 * i) / 18 + b)), b + ((0.99 - b) * i) / 18, -0.016)),
        [0.001, r, 0.036, r * 0.6, 0.001],
        28,
      );
    }
  }
  const b = group(p);
  b.scale.set(1.1, 1, 1.08);
  cloak(b, 'robe', '#352627', 2.09, 0.14, 1.04);
  loft(
    b,
    '#353334',
    [
      [0.203, 0.01, 0.01],
      [0.242, 0.776, 0.706],
      [0.409, 0.851, 0.77],
      [0.756, 0.811, 0.694],
      [1.041, 0.773, 0.64],
      [1.833, 0.943, 0.768],
      [1.967, 0.01, 0.03],
    ],
    0.047,
    13,
  );
  for (let j = 0; j < 2; j++) hoop(b, '#676b66', 0, 0.352 + j * 0.076, 0, 0.866, 0.777, 0.044);
  band(b, '#291e17', 0.976, 0.842, 0.742, 0.21);
  band(b, '#794823', 0.98, 0.879, 0.764, 0.128);
  for (const s of pair) {
    oval(b, '#58321b', s * 0.394, 0.16, 0.18, 0.321, 0.164, 0.536, [0, s * 0.136, 0]);
    oval(b, '#93572a', s * 0.431, 0.159, 0.415, 0.253, 0.128, 0.323);
    const a = group(b, [s * 1.061, 1.343, 0.156], [-0.609, 0, -s * 0.246]);
    loft(
      a,
      '#302f30',
      [
        [-0.273, 0.35, 0.36],
        [-0.158, 0.364, 0.369],
        [0.239, 0.305, 0.32],
        [0.483, 0.263, 0.26],
        [0.6, 0.001, 0.001],
      ],
      0.055,
      7,
    );
    band(a, '#231b1b', -0.195, 0.387, 0.399, 0.14);
    oval(a, '#824715', 0, -0.415, 0.039, 0.281, 0.345, 0.311);
    oval(a, '#90511c', -s * 0.177, -0.362, 0.191, 0.132, 0.221, 0.191, [0.28, 0.03, -s * 0.33]);
    for (const t of [-0.112, 0, 0.112])
      curl(
        a,
        '#4e2911',
        [
          [t, -0.464, 0.34 - 0.7 * t * t],
          [t, -0.623, 0.273 - 0.65 * t * t],
          [t, -0.715, 0.143],
        ],
        0.013,
      );
    curl(
      b,
      'scarf',
      [
        [s * 0.82, 1.497, 0.172],
        [s * 0.916, 0.826, 0.345],
        [s * 0.746, 0.291, 0.501],
        [s * 0.592, 0.161, 0.588],
      ],
      [0.151, 0.124, 0.149, 0.011],
    );
  }
  for (const [y, w, d, k, m] of [
    [1.542, 1.345, 0.872, 0.045, 'robe'],
    [1.706, 1.419, 0.915, -0.081, 'scarf'],
    [1.929, 1.213, 0.928, 0.105, 'robe2'],
  ]) {
    const pt = (u, v) => {
      let a = u * TAU,
        t = v * TAU,
        r = 0.201 * cos(t) + 0.027 * cos(a * 8 + 3 * v);
      return [
        (w + r) * sin(a),
        y + 0.218 * sin(t) + k * sin(a) - 0.09 * cos(a) - 0.072 * cos(a * 3 + 0.25) + 0.057 * sin(5 * a + y * 4),
        (d + r) * cos(a),
      ];
    };
    surface(p, m, 88, 20, pt);
    curl(
      p,
      'robe',
      Array.from({ length: 65 }, (_, i) => pt(i / 64, 0.917)),
      0.023,
      95,
    );
  }
  for (const s of pair) {
    const end = (u, v) => [
      s * (0.254 + 0.135 * v + 0.077 * sin(v * 6)) + (u - 0.5) * 0.466,
      1.927 - 1.45 * v + 0.137 * s * v + 0.169 * v * u,
      -1.05 - 0.598 * v + 0.042 * cos(9 * u) + 0.099 * cos(7 * v + u),
    ];
    surface(p, s === 1 ? 'robe' : 'scarf', 16, 31, end, false).userData.both = true;
    for (const v of [0.93, 0.995])
      curl(
        p,
        'robe',
        Array.from({ length: 10 }, (_, i) => end(i / 9, v)),
        0.022,
      );
  }
}
function effigy(p, one, { px: pix, w: W, h: H }) {
  const gray = (x, y) => {
    let i = (max(0, min(H - 1, y)) * W + max(0, min(W - 1, x))) * 4;
    return (pix[i] + pix[i + 1] + pix[i + 2]) / 765;
  };
  function height(x, y) {
    let i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    return (1 - v) * ((1 - u) * gray(i, j) + u * gray(i + 1, j)) + v * ((1 - u) * gray(i, j + 1) + u * gray(i + 1, j + 1));
  }
  const cx = one ? 85.5 : 70,
    S = 1 / 29,
    plate = one ? 'scale' : 'shell',
    crest = one ? 'edge' : 'pale';
  // Each part is sculpted in the coordinates of the battler painting.
  function skin(o, amount = 1, relief = 1) {
    const g = o.geometry,
      pos = g.attributes.position,
      norm = g.attributes.normal;
    const front = [];
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) / S + cx,
        y = 229 - pos.getY(i) / S;
      let a = T.MathUtils.smoothstep(norm.getZ(i), -0.09, 0.46) * amount;
      front.push(a);
      if (a > 0) pos.setZ(i, pos.getZ(i) + S * relief * a * (height(x - 0.5, y - 0.5) - 0.218));
    }
    g.setAttribute('pigment', new T.Float32BufferAttribute(front, 1));
    g.computeVertexNormals();

    return o;
  }
  const pt = ([x, y, z]) => [x * S, (229 - y) * S, z * S];
  function body(m, rows, relief = 2.2, amt = 1) {
    const map = rows.map(([y, l, r, z, d]) => [(229 - y) * S, (r - l) * 0.5 * S, d * S, (r + l) * 0.5 * S, z * S]).reverse();
    const shape = loft(p, m, map, 0, 8, 22);
    return skin(shape, amt, relief);
  }
  function sweep(m, arr, width, amt = 1) {
    const o = curl(
      p,
      m,
      arr.map(pt),
      width.map((w) => w * S),
      max(12, arr.length * 4),
      16,
    );
    if (amt) skin(o, amt, 1.05);
    return o;
  }
  body(
    'leg',
    [
      [16, -1, 1, -4, 0.4],
      [21, -15, 16, -4, 9],
      [31, -25, 25, -3, 14],
      [42, -28, 28, -3, 18],
      [54, -25, 25, -2, 16],
      [65, -19, 19, -1, 14],
      [78, -16, 16, 0, 13],
      [88, -19, 19, 0, 14],
      [100, -21, 22, 0, 16],
      [109, -20, 21, 0, 16],
      [117, -12, 14, -1, 10],
      [119, 0, 1, 0, 0.1],
    ],
    4.3,
  );
  for (const s of pair) {
    const path = (m, arr, r, a) =>
      sweep(
        m,
        arr.map(([x, y, z]) => [x * s, y, z]),
        r,
        a,
      );
    const half = (m, arr, r, a) =>
      body(
        m,
        arr.map(([y, l, h, z, d]) => [y, s < 0 ? -h : l, s < 0 ? -l : h, z, d]),
        r,
        a,
      );
    const f = s === 1 ? -6 : 0,
      z = s === 1 ? -7 : 5;
    half(
      'leg',
      [
        [86, 14, 15, -3, 0.1],
        [94, 6, 20, -3, 8],
        [106, 1, 23, -4, 12],
        [116, 0.1, 27, -2, 14],
        [128, -0.5, 28.5, 0, 14.5],
        [140, 0, 28, z * 0.35, 14],
        [150, 0, 24.5, z * 0.65, 12],
        [160, 1, 20, z, 9.8],
        [169, 2.5, 16, z, 7],
        [179 + f * 0.3, 4, 13, z - 0.5, 5.3],
        [193 + f * 0.4, 5, 12, z - 2, 4.4],
        [204 + f * 0.6, 3, 13.5, z - 2, 5.9],
        [210 + f * 0.7, 4, 12.5, z, 5],
        [218 + f * 0.75, 4, 11.5, z + 2, 5],
        [227 + f, 3, 12.8, z + 4, 8.5],
        [228 + f, 7, 7.1, z + 4, 0.1],
      ].map(([y, l, h, t, d]) => [y, l + (s > 0 ? 1 : -1.55), h + (s > 0 ? 1 : -1.55), t, d]),
      2.56,
    );
    path(
      'leg',
      [
        [16, 80, 0],
        [18, 104, 8],
        [14, 128, 13],
        [9, 150, 9 + z],
        [8, 159, 7 + z],
      ],
      [0.27, 3.5, 4, 3, 1],
    );
    for (const k of [-1, 1]) {
      path(
        'muscle',
        [
          [10, 101, -8],
          [14 + k * 4, 114, -15],
          [15 + k * 5, 132, -12.5 + z * 0.12],
          [12 + k * 3, 151, -10 + z * 0.5],
          [9, 164, z - 5],
        ],
        [0.17, 1.68, 2.4, 1.31, 0.08],
        0,
      );
      if (!one && s > 0)
        path(
          'scale',
          [
            [24, 50, 1],
            [26 + k * 3, 61, -1],
            [30 + k * 3, 74, -0.2],
            [36, 82, 5],
          ],
          [0.32, 1.53, 1.86, 0.11],
          s === 1 && one ? 0.04 : 0.85,
        );
    }
    path(
      'muscle',
      [
        [15, 90, -8],
        [21, 119, -11],
        [20, 138, -10],
        [12, 164, -9 + z],
        [9, 184, -4 + z],
      ],
      [1, 5, 5, 3, 0.1],
      0,
    );
    path(
      'scale',
      [
        [9, 158, z],
        [9, 178, z - 5],
        [8, 196, z - 6],
        [9, 209 + f * 0.6, z - 6],
      ],
      [1.1, 2.84, 1.9, 0.14],
      0,
    );
    for (let j = 0; j < 9; j++) {
      let y = 62 + j * 5.74,
        d = 13.7 + 0.049 * (y - 68),
        w = 16.7 + abs(j - 3) * 0.83;
      path(
        'scale',
        [
          [0.36, y, d - 0.21],
          [4.7, y - 1, d - 0.32],
          [8.4, y + 1, d - 2.45],
          [9.9, y + 4, d - 4],
        ],
        [0.8, 2.48, 1.96, 0.59],
      );
      path(
        'scale',
        [
          [0.4, y, -d - 0.59],
          [9, y - 2, -d + 0.29],
          [w - 2, y - 3, -7.1],
          [w, y - 3.8, -2],
        ],
        [1, 2, 1.48, 0.31],
        0,
      );
    }
    for (let j = 0; j < 3; j++) {
      let y = 54 - j * 5;
      path(
        plate,
        [
          [0.1, y + 4, 14],
          [9, y, 15],
          [18, y - 0.75, 11],
          [25, y - 3, 5],
          [27, y - 8, -6],
          [17, y - 14, -14],
          [0.5, y - 11, -19],
        ],
        [1.5, 5, 5.67, 5.45, 6.25, 5, 1.4],
      );
    }
    if (!one) {
      half('shell', [
        [10 + s * 0.6, 15, 17, 7, 0.01],
        [12 + s * 0.6, 9, 22, 7, 6],
        [18, 4, 26, 7, 10],
        [26, 5, 29, 8, 11],
        [33, 7, 25, 10, 8],
        [39, 10, 19, 11, 5],
        [41, 13, 14, 11, 0.3],
      ]);
      half(
        'pale',
        [
          [12 + s * 0.6, 15, 17, 15, 0.1],
          [14 + s * 0.6, 11, 20, 15, 4],
          [19, 9, 23, 16, 5],
          [24, 9, 22, 18, 5.8],
          [30, 9, 19, 19, 5],
          [35, 10, 16, 19, 3],
          [36, 12, 14, 18, 0.3],
        ],
        1.87,
      );
      path(
        'shell',
        [
          [7, 33, 12],
          [6, 26, 9],
          [10, 15, 3],
          [20, 15, -7],
          [24, 26, -12],
          [20, 37, -15],
          [5, 49, -16],
        ],
        [0.53, 3.5, 4, 6, 7, 5.67, 1],
      );
      path(
        plate,
        [
          [23, 28, -1],
          [32, 34, 1],
          [35, 44, 1],
          [29, 50, -2],
          [25, 57, -3],
        ],
        [3, 6.76, 4.93, 5.84, 1],
      );
    }
  }
  for (let i = 0; i < 18; i++) {
    let y = 21 + i * 5.3,
      z = -(y < 60 ? 18 : 14) - 0.11 * max(0, y - 85);
    sweep(
      'scale',
      [
        [0, y + 2.1, z + 7],
        [0, y, z],
        [0, y - 0.17, z - 2.7],
        [0, y - 2.4, z - 5],
      ],
      [2.9, 3.1, 1.8, 0.1],
      0,
    );
  }

  if (one) {
    body(
      'scale',
      [
        [3, -2, 2, -3, 0.2],
        [6, -14, 10, -4, 8],
        [12, -24, 20, -3, 13],
        [23, -21, 29, -2, 16],
        [33, -21, 36, -1, 18],
        [43, -25, 40, 0, 15],
        [53, -26, 43, 0, 13],
        [60, -23, 42, -2, 9],
        [63, 22, 34, 0, 1],
      ],
      3.8,
    );
    body('scale', [
      [11, -3, 2, 8, 0.1],
      [13, -10, 7, 10, 7],
      [20, -13, 11, 11, 10],
      [29, -10, 11, 14, 9],
      [37, -6, 7, 15, 6],
      [41, -0.5, 0.5, 16, 0.1],
    ]);
    body(
      'pale',
      [
        [15, -3, 1, 18, 0.1],
        [17, -7, 5, 18, 5],
        [23, -9, 7, 20, 6],
        [29, -8, 7, 21, 5],
        [35, -5, 4, 22, 4.3],
        [39, -1, 1, 21, 0.5],
      ],
      1.6,
    );
    sweep(
      plate,
      [
        [-1, 58, 17],
        [-14, 35, 16],
        [-23, 14, 9],
        [-9, 9, 8],
        [1, 6, 4],
        [19, 15, -1],
        [34, 34, -6],
        [39, 58, -8],
      ],
      [0.5, 3.5, 2.9, 3, 4, 5.4, 6.5, 1.1],
    );
    sweep(
      plate,
      [
        [-5, 55, 13],
        [-21, 39, 7],
        [-33, 31, 4],
      ],
      [1.4, 5.51, 1],
    );
    sweep(
      plate,
      [
        [0.3, 57, 13],
        [13, 41, 13],
        [13, 19, 8],
        [6, 10, 7],
        [1, 4, 4],
      ],
      [1.5, 6, 4, 3, 1],
    );
    for (let j = 0; j < 6; j++) {
      const y = 26 + 5.47 * j;
      sweep(
        plate,
        [
          [21, y - 3, -14],
          [32 + j, y, -8],
          [32 + j, y + 4, 4],
          [24 + j, y + 9, 8],
        ],
        [1, 4.5, 3.4, 0.4],
      );
    }
  }
  // Arm, palm and articulated talons
  if (one) {
    for (const s of pair)
      for (let j = 0; j < 3; j++) {
        sweep(
          'scale',
          [
            [s * (4 + j * 2), 10 + 3 * j, -4],
            [s * (12 + j * 2), 19 + 4 * j, -14],
            [s * (13 + j * 3), 29 + 2 * j, -17],
            [s * 6, 43 + j * 2, -19],
          ],
          [0.18, 1.82, 2, 0.05],
          0,
        );
      }
  }
  for (const i of [-1, 1]) {
    sweep(
      'scale',
      [
        [-24 + 2 * i, 49, 0],
        [-26 + 3 * i, 63, -1],
        [-29 + 3 * i, 76, 1],
        [-30, 91, 6],
      ],
      [0.21, 1.91, 2.22, 0.14],
      0.48,
    );
  }
  sweep(
    'scale',
    [
      [-22, 46, 0],
      [-23, 57, 2],
      [-28, 68, 2],
      [-30, 81, 5],
      [-32, 91, 9],
    ],
    [5.6, 6.2, 4.5, 5, 4],
  );
  sweep(
    'scale',
    [
      [-30, 89, 9],
      [-36, 91, 14],
      [-44, 89, 18],
      [-54, 81, 23],
      [-57, 78, 26],
    ],
    [4, 7.8, 7.5, 5, 3.6],
  );
  body('scale', [
    [74, -59, -57, 26, 0.01],
    [77, -62, -51, 26, 5],
    [82, -64, -50, 27, 5],
    [89, -63, -51, 29, 4],
    [93, -62, -52, 29, 1],
  ]);
  for (let j = 0; j < 3; j++) {
    const x = -59 + 3.8 * j;
    sweep(
      'scale',
      [
        [x, 77, 28],
        [x - 1, 81, 31],
        [x - 2, 93, 33],
        [x - 3.15, 105 - j * 1.1, 32],
        [x - 0.67, 111 - j * 2, 26],
        [x + 4, 115 - j * 2, 21],
      ],
      [1.3, 2.71, 2.084, 1.72, 1.65, 0.04],
    );
  }
  sweep(
    'scale',
    [
      [-52, 81, 28],
      [-49, 89, 28],
      [-47, 99, 26],
      [-49, 104, 22],
      [-53, 105, 20],
    ],
    [2.3, 2.31, 2.4, 1.26, 0.15],
  );
  if (!one) {
    sweep(
      'scale',
      [
        [23, 46, 0],
        [25, 57, 3],
        [30, 70, 4],
        [37, 81, 8],
        [41, 88, 9],
      ],
      [5.9, 5.48, 4.8, 5.9, 3.7],
    );
    sweep(
      'scale',
      [
        [41, 88, 9],
        [46, 80, 13],
        [49, 66, 19],
        [51, 57, 22],
      ],
      [3, 6.35, 4, 3.1],
    );
    for (let j = 0; j < 4; j++) {
      const x = 47 + j * 2.75;
      sweep(
        'scale',
        [
          [49, 56, 22],
          [x, 55 + j, 23],
          [x + 3, 65, 25],
          [x + 7, 77, 26],
          [x + 4, 88 - j, 23],
          [x, 95 - j, 18],
        ],
        [1.8, 2.79, 2.02, 2.31, 1.6, 0.03],
      );
    }
  } else {
    sweep(
      'scale',
      [
        [25, 47, -1],
        [30, 60, 2],
        [38, 74, 5],
        [48, 82, 9],
        [57, 88, 13],
        [66, 101, 18],
      ],
      [6.6, 9.2, 9.8, 7.8, 5.9, 6.5],
    );
    for (let j = 0; j < 3; j++)
      sweep(
        'scale',
        [
          [27, 58, 2],
          [39, 66 + j * 3, 6],
          [54 - j * 2, 66 + j * 5, 5],
          [72 - j * 4, 70 + j * 8, 8],
        ],
        [3.2, 5, 3.98, 0.01],
      );
    body('scale', [
      [95, 60, 62, 17, 0.1],
      [101, 55, 73, 18, 6],
      [112, 55, 80, 21, 8],
      [119, 57, 81, 23, 7],
      [132, 70, 82, 25, 4],
      [134, 74, 80, 23, 0.2],
    ]);
    for (let j = 0; j < 4; j++) {
      const x = 56 + 7.5 * j;
      sweep(
        'scale',
        [
          [58 + j * 2.5, 96, 19],
          [x, 106, 24],
          [x + 2.4, 118, 29],
          [x + 2.9, 133, 28],
          [x - 1, 140, 24],
          [x - 1.8, 144 - j, 21],
        ],
        [2.5, 3.46, 4.07, 2.68, 1.48, 0.15],
      );
    }
  }
}

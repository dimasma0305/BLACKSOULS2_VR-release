import * as THREE from 'three';

const rgb = hex => new THREE.Color(hex);
const cream = rgb(0xf4e5c9), parchment = rgb(0xe3c7ab), gills = rgb(0x926745);
const tau = 2 * Math.PI;

// A cage of intersecting red hoops. Leave the holes open to the sky.
function cage(s, round, r, h, tone, shade) {
  round(s, 0, 0, 0, [[0, 0, gills], [0.64 * r, 0, gills], [0.68 * r, 0.15 * h, cream],
    [0.38 * r, 0.21 * h, parchment], [0, 0.21 * h, gills]]);
  const point = (latitude, angle) => [r * Math.cos(latitude) * Math.cos(angle),
    h * (1.04 + 0.92 * Math.sin(latitude)), r * Math.cos(latitude) * Math.sin(angle)];
  const band = (a, b, c) => {
    const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const center = a.map((v, i) => (v + b[i]) / 2), len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    s.beam(center, [0.081 * r, len / 2 + 0.043 * r, 0.069 * r], c, new THREE.Matrix4().makeRotationFromQuaternion(q));
  };
  for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) {
    const a = tau * (i + j * 0.5) / 12, b = (j - 3.5) * Math.PI / 7;
    const p = point(b, a);
    if ((i + j) % 2 === 0) band(p, point(b + Math.PI / 7, a + tau / 24), tone);
    if (j > 0) band(p, point(b, a + tau / 12), i % 3 ? tone : shade);
  }
}

function flecks(s, shape, bright) {
  const { r, lip, rise, form } = shape;
  const pearl = form === 'pearl', small = r < 1.5;
  const count = small ? 12 : pearl ? 72 : 23;
  // Sink the edge of each fleck slightly into the curved cap. The
  // tangent plane of a flat disc would float at the outer rim.
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996323, b = Math.asin(0.109 + 0.876 * (i + 0.5) / count);
    const size = (pearl ? 0.05 : 0.184) * (0.67 + (i * 0.7142 % 1) * 0.43);
    const surface = (d, h) => {
      const u = a + size * Math.cos(d) / Math.cos(b), v = b + size * Math.sin(d);
      return [r * Math.cos(v) * Math.cos(u) * h, lip + rise * Math.sin(v) * h, r * Math.cos(v) * Math.sin(u) * h];
    };
    const p = [r * Math.cos(b) * Math.cos(a) * 1.043, lip + rise * Math.sin(b) * 1.043,
      r * Math.cos(b) * Math.sin(a) * 1.043];
    const sides = pearl ? 6 : 10;
    let last = surface(0, 0.986);
    for (let j = 1; j <= sides; j++) {
      const next = surface(tau * j / sides, 0.986);
      s.tri(p, next, last, bright);
      last = next;
    }
  }
}

export function forestMushroom(s, round, shape, scale) {
  if (scale !== 1) shape = { ...shape, r: shape.r * scale, lip: shape.lip * scale,
    rise: shape.rise * scale, stem: shape.stem * scale };
  const start = s.pos.length;
  grow(s, round, shape);
  // A small bend and a slight tilt keep the large caps from looking
  // machined. The foot stays flat. Apply the inverse transpose to normals.
  const { r, lip, rise, color } = shape;
  const lean = ((color % 19) - 9) * 0.013;
  for (let i = start; i < s.pos.length; i += 3) {
    const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2], t = y / (lip + rise);
    const dx = 2 * lean * r * t / (lip + rise), dy = lean * t;
    const sy = 1 + lean * x / (lip + rise);
    s.pos[i] += lean * r * t * t;
    s.pos[i + 1] += dy * x;
    const nx = sy * s.nor[i] - dy * s.nor[i + 1], ny = s.nor[i + 1] - dx * s.nor[i];
    const nz = (sy - dx * dy) * s.nor[i + 2], len = Math.hypot(nx, ny, nz) || 1;
    s.nor[i] = nx / len; s.nor[i + 1] = ny / len; s.nor[i + 2] = nz / len;
    s.uv[i / 3 * 2 + 1] = 0.2 * (y + 0.41 * z + 0.25 * x);
  }
}

function grow(s, round, shape) {
  const { form, r, lip, rise, stem, color } = shape;
  const tone = rgb(color), shade = tone.clone().multiplyScalar(0.47), glow = tone.clone().lerp(cream, 0.19);
  const small = r < 1.42, tall = lip > 2.5, sides = small ? 14 : 26;
  if (form === 'lattice') return cage(s, round, r, lip, tone, shade);
  if (form === 'cluster') {
    for (const [dx, dz, scale] of [[-0.55, 0.2, 0.72], [0.17, -0.27, 1], [0.54, 0.28, 0.56]]) {
      const x = dx * r, z = dz * r, size = r * scale, y = lip * scale;
      round(s, x, 0, z, [[0, 0, shade], [stem * scale, 0, shade], [0.067 * size, y, shade],
        [0.39 * size, y + size * 0.18, tone], [0.44 * size, y + size * 0.58, tone],
        [0.29 * size, y + size * 0.88, glow], [0, y + size * 0.95, tone]], 10);
    }
    return;
  }
  const cup = form === 'cup', pleat = form === 'pleat', bud = form === 'bud';
  const base = cup || pleat ? glow : cream, neck = bud ? 0.52 : 0.67;
  const stripes = (t, y) => 1 + 0.042 * Math.cos(9 * t + y) + 0.029 * Math.sin(5 * t - y);
  s.lathe([[0, 0, gills], [stem * 0.83, 0, parchment], [stem, lip * 0.13, base],
    [stem * 0.94, lip * 0.32, base], [stem * neck, lip * 0.69, base],
    [stem * 0.76, lip * 0.87, cup ? tone : parchment], [0, lip, gills]], { sides, lobes: stripes });
  if (cup) {
    s.lathe([[0, lip * 0.37, shade], [stem * 0.83, lip * 0.45, tone], [stem * 0.95, lip * 0.6, tone],
      [r * 0.69, lip * 0.79, tone], [r * 0.94, lip * 0.93, glow], [r, lip, tone],
      [r * 0.95, lip + rise * 0.36, glow], [r * 0.8, lip + rise * 0.31, glow],
      [r * 0.71, lip * 0.96, tone], [r * 0.32, lip * 0.77, shade], [0, lip * 0.68, shade]],
    { sides, lobes: (t, y) => 1 + 0.066 * Math.cos(5 * t + y) });
    return;
  }
  if (tall && !bud && !pleat && form !== 'spot') {
    s.lathe([[stem * 0.57, lip * 0.61, gills], [stem * 1.49, lip * 0.56, parchment],
      [stem * 1.52, lip * 0.59, cream], [stem * 0.63, lip * 0.75, parchment]], { sides, lobes: stripes });
  }
  const rows = [[0, lip - rise * 0.22, gills], [r * 0.58, lip - rise * 0.18, parchment],
    [r * 0.91, lip - rise * 0.095, gills], [r, lip, shade]];
  if (pleat || bud) {
    rows.push([r * 0.91, lip + rise * 0.28, tone], [r * 0.51, lip + rise * 0.54, glow],
      [r * 0.19, lip + rise * 0.94, tone], [0, lip + rise, glow]);
  } else for (let i = 1; i <= 8; i++) {
    const b = i * Math.PI / 16;
    rows.push([r * Math.cos(b), lip + rise * Math.sin(b), i > 5 ? glow : tone]);
  }
  const lobes = form === 'ruffle' ? (t, y) => 1 + 0.091 * Math.cos(6 * t + y) + 0.044 * Math.sin(9 * t) :
    pleat || form === 'veil' ? t => 1 + 0.04 * Math.cos(13 * t) : null;
  s.lathe(rows, { sides: lobes ? 42 : sides, lobes });
  if (!small) for (let i = 0; i < 36; i++) {
    const a = i * tau / 36;
    const point = (u, h, t = a) => [u * r * Math.cos(t), lip - rise * h, u * r * Math.sin(t)];
    const tip = point(0.63, 0.206);
    for (const sign of [1, -1]) {
      const e = point(0.63, 0.157, a + 0.058 * sign);
      const inner = point(0.17, 0.206), outer = point(0.93, 0.067);
      s.tri(sign > 0 ? inner : outer, e, tip, parchment);
      s.tri(sign > 0 ? outer : inner, tip, e, cream);
    }
  }
  if (form === 'pearl' || form === 'spot') flecks(s, shape, cream);
  if (form === 'spiral') for (let i = 0; i < 48; i++) {
    const edge = (j, d) => {
      const a = j / 48 * tau * 2.6, b = 0.12 + j * 0.029 + d;
      return [r * 1.032 * Math.cos(a) * Math.cos(b), lip + rise * 1.032 * Math.sin(b), r * 1.032 * Math.sin(a) * Math.cos(b)];
    };
    const a = edge(i, 0), b = edge(i, 0.083), c = edge(i + 1, 0.083), d = edge(i + 1, 0);
    s.tri(a, b, c, cream);
    s.tri(a, c, d, cream);
  }
}

// Sculpt a front-view painting around its hand-placed volumes. Coordinates in the
// design table are relative to the visible drawing, including weapons and wings.
// Width and height are independent. Depth always uses the shorter axis.
import { skinMesh, rimOf } from './solidify.js';
import { paintedRelief } from './painted-relief.js';
import { battleDesigns } from './sculpt-cards.js';

export function battleCard({ w, h, px }) {
  let key = 0;
  for (let i = 3; i < px.length; i += 4) key = (Math.imul(key, 31) + (px[i] > 200 ? 1 : 0)) >>> 0;
  return battleDesigns[w + 'x' + h + ':' + key];
}

const { min, max, round, floor } = Math;
// A two-pass distance transform rounds the edges of each connected strip of paint.
// The coarse grid is only for evaluating depth. Texture coordinates stay at native resolution.
function envelope(p, cell) {
  const w = Math.ceil(p.w / cell) + 2,
    h = Math.ceil(p.h / cell) + 2;
  const field = new Float32Array(w * h);
  let left = p.w,
    top = p.h,
    right = -1,
    bottom = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (p.px[4 * (y * p.w + x) + 3] <= 100) continue;
      field[(1 + floor(y / cell)) * w + 1 + floor(x / cell)] = w + h;
      left = min(left, x);
      right = max(right, x);
      top = min(top, y);
      bottom = max(bottom, y);
    }
  if (right < left) return null;
  for (let i = w + 1; i < field.length - w - 1; i++)
    if (field[i]) field[i] = min(field[i - 1] + 1, field[i - w] + 1, field[i - w - 1] + 1.414, field[i - w + 1] + 1.414);
  for (let i = field.length - w - 2; i > w; i--)
    if (field[i]) field[i] = min(field[i], field[i + 1] + 1, field[i + w] + 1, field[i + w + 1] + 1.414, field[i + w - 1] + 1.414);
  return { left, top, width: right - left + 1, height: bottom - top + 1, w, h, field };
}

// Leave room for the separate fitted sections without crossing the normal
// shatter budget. A swarm can have more edge vertices than surface vertices.
function sampling(p, size) {
  let cell = max(1, Math.ceil(size / 52)),
    rim = max(1, round(size / 108));
  for (;;) {
    let edges = 0;
    rimOf(p, rim, () => edges++);
    const w = Math.ceil(p.w / cell) + 1,
      h = Math.ceil(p.h / cell) + 1;
    const used = new Uint8Array(w * h);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++)
        if (p.px[(y * p.w + x) * 4 + 3] > 20) {
          const k = floor(x / cell) + w * floor(y / cell);
          used[k] = used[k + 1] = used[k + w] = used[k + w + 1] = 1;
        }
    let surface = 0;
    for (const n of used) surface += n * 2;
    if (surface + 4 * edges <= 4000) return { cell, rim };
    if (surface > 2400) cell++;
    if (4 * edges > 1600) rim++;
  }
}

// A stroke is a section type followed by XY knots at the centres of cells
// on a ten-by-ten drawing grid. An asterisk adds the opposing limb.
// Each profile gives width along the stroke, depth, forward reach at the two
// ends, fluting count and strength. Units are tenths of the shorter axis.
const profiles = {
  h: [[0.01, 0.82, 1.12, 1.19, 0.99, 0.67, 0.02], 1.01, 0.62, 0.77, 4, 0.04], // skull
  k: [[0.01, 0.87, 1.26, 1.32, 1.29, 1.18, 0.64, 0.02], 1.06, 0.55, 0.92, 6, 0.074], // helm
  j: [[0.04, 1.16, 1.33, 0.94, 0.85, 0.68, 0.03], 0.91, 0.48, 1.04, 4, 0.09], // jaw
  o: [[0.01, 1.14, 1.57, 1.72, 1.57, 1.14, 0.01], 1, 0.15, 0.43, 0, 0], // globe
  c: [[0.02, 1.54, 1.81, 1.54, 1.06, 1.26, 0.07], 1.05, -0.21, 0.04, 4, 0.044], // trunk
  r: [[0.01, 1.59, 1.85, 1.53, 1.34, 0.83, 0.71, 0.05], 0.86, 0.33, 0.11, 6, 0.07], // ribs
  p: [[0.03, 1.47, 1.64, 1.48, 1.34, 1.18, 0.03], 1.12, 0.17, 0.24, 6, 0.104], // armor
  a: [[0.03, 0.82, 0.94, 0.66, 0.48, 0.63, 0.48, 0.34, 0.49, 0.02], 1.01, 0.18, 1.45, 3, 0.055], // arm
  b: [[0.01, 0.4, 0.25, 0.21, 0.37, 0.24, 0.16, 0.34, 0.01], 1.03, 0.29, 0.57, 4, 0.088], // bone
  l: [[0.01, 0.88, 0.83, 0.59, 0.49, 0.57, 0.41, 0.28, 0.44, 0.04], 1.19, -0.08, 0.21, 3, 0.04], // leg
  n: [[0.01, 0.72, 0.53, 0.88, 0.71, 0.54, 0.33, 0.15, 0.001], 1.03, 0.04, 1.11, 5, 0.082], // claw
  v: [[0.01, 0.58, 0.5, 0.34, 0.19, 0.059, 0.001], 0.98, 0.12, -0.31, 5, 0.09], // horn
  w: [[0.01, 0.73, 1.34, 1.48, 1.16, 0.74, 0.01], 0.34, -0.31, -1.65, 9, 0.12], // wing
  t: [[0.02, 0.62, 0.54, 0.45, 0.39, 0.22, 0.04], 1.05, 0.09, 0.61, 3, 0.063], // taper
  q: [[0.04, 0.84, 0.95, 0.72, 0.49, 0.56, 0.17, 0.02], 1.14, 0.01, -0.58, 5, 0.044], // coil
  d: [[0.01, 0.91, 1.15, 1.29, 1.64, 2.11, 2.37, 2.44, 0.04], 0.66, -0.23, -0.68, 8, 0.11], // skirt
  f: [[0.01, 1.48, 1.86, 1.96, 1.84, 1.58, 0.09], 1.07, -0.06, 0.13, 7, 0.104], // fur
  g: [[0.01, 1.29, 1.61, 1.55, 1.76, 1.42, 0.05], 0.72, -0.32, -1.06, 9, 0.098], // locks
  s: [[0.01, 0.16, 0.18, 0.28, 0.201, 0.168, 0.077, 0.001], 0.41, 1.35, 1.71, 4, 0.16], // blade
};
const { sin, cos, PI, hypot } = Math;
const lerp = (a, b, k) => a + (b - a) * k;
function spline(values, t) {
  const j = min(values.length - 2, floor(t)),
    u = t - j;
  const a = values[max(j - 1, 0)],
    b = values[j],
    c = values[j + 1],
    d = values[min(values.length - 1, j + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
function sweepPaths(card, grid, stride) {
  const { width, height, left, top, field, w, h } = grid,
    unit = min(width, height) * 0.1;
  const strokes = [];
  // A point on a very thin limb can lie outside it after a change of pose.
  // Settle its centre onto the nearest painted ridge within half a cell.
  function centre(x, y) {
    const u = left + (x + 0.5) * width * 0.1,
      v = top + (y + 0.5) * height * 0.1;
    let best = -Infinity,
      bx = u,
      by = v;
    const dx = max(1, width * 0.077),
      dy = max(1, height * 0.077);
    for (let j = max(1, floor((v - dy) / stride) + 1); j <= min(h - 2, floor((v + dy) / stride) + 1); j++)
      for (let i = max(1, floor((u - dx) / stride) + 1); i <= min(w - 2, floor((u + dx) / stride) + 1); i++) {
        const ink = field[j * w + i];
        if (!ink) continue;
        const px = (i - 0.5) * stride,
          py = (j - 0.5) * stride;
        const score = ink * stride - 0.73 * hypot(px - u, py - v);
        if (score > best) {
          best = score;
          bx = px;
          by = py;
        }
      }
    return [bx, by];
  }
  for (const part of card.split(' ')) {
    const pair = part[0] === '*',
      type = part[+pair];
    const knots = part.slice(+pair + 1).match(/../g);
    for (const side of pair ? [1, -1] : [1]) {
      const points = knots.map(([x, y]) => centre(side === 1 ? Number(x) : 9 - Number(x), Number(y)));
      if (points.length === 1) {
        const [x, y] = points[0],
          radius = (type === 'o' ? 1.76 : 1.31) * unit;
        points.splice(0, 1, [x, y - radius], [x, y + radius]);
      }
      // Bury the roots of the arms and legs inside the torso. Span the
      // neck and pelvis with a full rib cage, including on tilted poses.
      if ('prcflab'.includes(type)) {
        const n = points.length - 1;
        const extend = (a, b, s) => {
          const dx = a[0] - b[0],
            dy = a[1] - b[1],
            d = hypot(dx, dy) || 1;
          a[0] += (dx * s) / d;
          a[1] += (dy * s) / d;
        };
        extend(points[0], points[1], unit * ('prcf'.includes(type) ? 1.06 : 0.76));
        extend(points[n], points[n - 1], unit * ('prcf'.includes(type) ? 0.91 : 0.23));
      }
      const xs = points.map(([x]) => x),
        ys = points.map(([, y]) => y);
      const length = points.length - 1,
        [radii, depth, start, end, folds, flute] = profiles[type];
      const round = 'hko'.includes(type);
      const rings = round ? 18 : max(18, length * 8);
      const path = [];
      for (let j = 0; j <= rings; j++) {
        const t = j / rings,
          u = length * t;
        const x = spline(xs, u),
          y = spline(ys, u);
        const left = max(0, u - 0.022),
          right = min(length, u + 0.022);
        const dx = spline(xs, right) - spline(xs, left),
          dy = spline(ys, right) - spline(ys, left);
        const size = hypot(dx, dy);
        const fx = size > 1e-5 ? dy / size : 1,
          fy = size > 1e-5 ? -dx / size : 0;
        const taper = max(0.003, spline(radii, t * (radii.length - 1)));
        const edge = field[min(h - 2, max(1, 1 + floor(y / stride))) * w + min(w - 2, max(1, 1 + floor(x / stride)))] * stride;
        const thickness = min(taper * unit, edge * 0.96 + unit * 0.125);
        const swing =
          type === 'l'
            ? side * (0.57 * sin(t * PI) + 0.34 * t) + 0.35 * t ** 8
            : type === 'q' || type === 't'
              ? 0.69 * sin(PI * t * length)
              : type === 'w'
                ? -0.48 * sin(t * PI)
                : 0.19 * sin(PI * t);
        const z = (lerp(start, end, t) + swing) * unit;
        path.push({ x, y, z, fx, fy, r: thickness });
      }
      // Preserve the silhouette at thin extremities without letting
      // individual pixels dent the sides of a fitted limb.
      for (let pass = 0; pass < 3; pass++) {
        const copy = path.map((p) => p.r);
        for (let j = 1; j < path.length - 1; j++) {
          path[j].r = 0.25 * (copy[j - 1] + 2 * copy[j] + copy[j + 1]);
        }
      }
      strokes.push({ type, path, depth, folds, flute });
    }
  }
  return strokes;
}
// Bind the original ink to the front of each solid. Gather local pigment
// around each joint for unpainted surfaces. A hue swap thus recolours every
// piece including the reverse. The thin outline holds wisps and loose threads.
function sculpt(p, mesh, strokes, unit, paint) {
  const { position, normal, index, uv } = mesh;
  const coat = paint ? [] : null;
  if (paint)
    for (let i = 0; i < position.length / 3; i++) {
      const nz = normal[i * 3 + 2];
      coat.push(0, 0, 0, nz === 0 ? -0.5 : nz < 0 ? -0.8 : -1);
    }
  if (coat) mesh.coat = coat;
  const rows = strokes.reduce((n, s) => n + s.path.length, 0);
  const sides = min(32, floor((11999 - position.length / 3) / rows));
  const full = PI * 2;
  function dye(x, y, radius) {
    let red = 0,
      green = 0,
      blue = 0,
      n = 0;
    for (let i = 0; i < 16; i++) {
      const d = radius * 0.22 * Math.sqrt(i);
      const u = floor(x + cos(i * 2.4) * d),
        v = floor(y + sin(i * 2.4) * d);
      if (u < 0 || u >= p.w || v < 0 || v >= p.h) continue;
      const k = (v * p.w + u) * 4;
      if (p.px[k + 3] <= 100) continue;
      red += p.px[k];
      green += p.px[k + 1];
      blue += p.px[k + 2];
      n++;
    }
    if (!n) return [0.044, 0.032, 0.041];
    return [red, green, blue].map((v) => Math.pow(v / (255 * n), 2.2));
  }
  for (const { type, path, depth, folds, flute } of strokes) {
    const first = position.length / 3,
      last = path.length - 1;
    const spacing = sides;
    for (let j = 0; j <= last; j++) {
      const t = j / last,
        { x, y, z, fx, fy, r } = path[j];
      const [red, green, blue] = paint ? dye(x, y, max(unit * 0.52, r)) : [0, 0, 0];
      // The ridge and undercut are modelled on both sides.
      for (let i = 0; i < sides; i++) {
        const a = (i * full) / sides;
        const wave = cos(a * folds + ('fg'.includes(type) ? 3.6 * t : 0));
        const corrugation =
          type === 'r'
            ? 0.105 * cos(t * PI * 12 + 1.1 * cos(a * 2))
            : 'kp'.includes(type)
              ? 0.063 * cos(t * PI * 8)
              : type === 'q'
                ? 0.067 * cos(t * PI * 18)
                : type === 'j'
                  ? 0.07 * cos(a * 10)
                  : 0;
        const radius = r * (1 + wave * flute + corrugation);
        const u = x + fx * radius * cos(a),
          v = y + fy * radius * cos(a);
        const front = sin(a),
          height = z + depth * r * (1 + 0.45 * wave * flute + corrugation) * front;
        position.push(u - p.w * 0.5, p.h - v, height);
        uv.push(min(p.w - 0.5, max(0.5, u)), min(p.h - 0.5, max(0.5, v)));
        if (coat) {
          const covered = x >= 0 && y >= 0 && x < p.w && y < p.h && p.px[(floor(x) + p.w * floor(y)) * 4 + 3] > 100;
          const light = 0.73 + 0.14 * wave + corrugation;
          coat.push(red * light, green * light, blue * light, covered ? 1 : 0);
        }
        if (j) {
          const prev = first + (j - 1) * spacing + i,
            next = first + (j - 1) * spacing + ((i + 1) % sides);
          index.push(prev, next, prev + spacing, next, next + spacing, prev + spacing);
        }
      }
    }
    // Use the actual swept surface derivatives for fluted normals. The two
    // ends are closed so slicing an arm exposes a cross-section.
    for (let j = 0; j <= last; j++) {
      for (let i = 0; i < sides; i++) {
        const k = first + j * spacing + i;
        const a = (j ? k - spacing : k) * 3,
          b = (j < last ? k + spacing : k) * 3;
        const c = (i ? k - 1 : k + sides - 1) * 3,
          d = (i + 1 < sides ? k + 1 : k - sides + 1) * 3;
        const ax = position[b] - position[a],
          ay = position[b + 1] - position[a + 1],
          az = position[b + 2] - position[a + 2];
        const bx = position[d] - position[c],
          by = position[d + 1] - position[c + 1],
          bz = position[d + 2] - position[c + 2];
        const nx = by * az - bz * ay,
          ny = bz * ax - bx * az,
          nz = bx * ay - by * ax;
        const length = hypot(nx, ny, nz);
        if (length > 1e-8) normal.push(nx / length, ny / length, nz / length);
        else normal.push(0, 0, 1);
      }
    }
    const end = first + last * spacing;
    for (let i = 1; i < sides - 1; i++) index.push(first, first + i + 1, first + i, end, end + i, end + i + 1);
  }
}
export function carve(p, card, paint = true) {
  const size = max(p.w, p.h),
    stride = max(1, Math.ceil(size / 150)),
    grid = envelope(p, stride);
  if (!grid) return null;
  const { w, h, width, height, field } = grid,
    unit = min(width, height) * 0.1;
  const strokes = sweepPaths(card, grid, stride);
  // Blend the outline into the sections, keeping the narrow web of
  // paint between moving limbs tucked well inside the sculpt.
  const support = new Float32Array(field.length);
  for (const { path, depth } of strokes) {
    for (const { x, y, r } of path) {
      if (r < 0.2) continue;
      const extent = r * 1.55;
      for (let j = max(1, floor((y - extent) / stride)); j <= min(h - 2, 1 + floor((y + extent) / stride)); j++)
        for (let i = max(1, floor((x - extent) / stride)); i <= min(w - 2, 1 + floor((x + extent) / stride)); i++) {
          const k = j * w + i,
            dx = (i - 0.5) * stride - x,
            dy = (j - 0.5) * stride - y;
          const q = 1 - (dx * dx + dy * dy) / (extent * extent);
          if (q > 0) support[k] = max(support[k], q * r * depth * 0.85);
        }
    }
  }
  for (let i = 0; i < field.length; i++) {
    const edge = field[i] * stride;
    field[i] = min(0.11 * unit + support[i] + 0.155 * edge, Math.sqrt(edge * (unit * 0.38 + support[i])) * 0.77);
  }
  const at = (x, y) => {
    x = min(w - 1.01, max(0, x / stride + 0.5));
    y = min(h - 1.01, max(0, y / stride + 0.5));
    const i = floor(x),
      j = floor(y),
      k = j * w + i,
      a = x - i,
      b = y - j;
    const d = (1 - b) * (field[k] * (1 - a) + field[k + 1] * a) + b * (field[k + w] * (1 - a) + field[k + w + 1] * a);
    return d;
  };
  const lean = (x, y) => {
    const a = (at(x - stride, y) - at(x + stride, y)) / (2 * stride),
      b = (at(x, y + stride) - at(x, y - stride)) / (2 * stride),
      n = 1 / hypot(a, b, 1);
    return [a * n, b * n, n];
  };
  const { cell, rim } = sampling(p, size);
  const mesh = skinMesh(p, { at, lean }, cell, rim);
  if (!mesh) return null;
  sculpt(p, mesh, strokes, unit, paint);
  return paintedRelief(p, mesh, cell);
}

// Single-view map monsters get a crop of their own. Avoid projecting eyes onto
// their backs when a rear drawing exists. Keep UVs away from the atlas join.
export function creatureSkin(views, card) {
  const { front, back } = views,
    { w, h } = front;
  const data = carve(front, card, false);
  if (!data) return null;
  const px = new Uint8ClampedArray(w * h * 8);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = y * w + w - 1 - x;
      for (let k = 0; k < 4; k++) {
        px[((h - y - 1) * 2 * w + x) * 4 + k] = front.px[i * 4 + k];
        px[((h - y - 1) * 2 * w + w + x) * 4 + k] =
          k === 3 ? front.px[i * 4 + k] : back?.px[j * 4 + 3] > 100 ? back.px[j * 4 + k] : front.px[i * 4 + k] * 0.63;
      }
    }
  for (let i = 0; i < data.uv.length / 2; i++) {
    data.uv[i * 2] = (max(0.5, min(w - 0.5, data.uv[i * 2])) + (data.normal[i * 3 + 2] < 0 ? w : 0)) / (2 * w);
    data.uv[i * 2 + 1] = 1 - data.uv[i * 2 + 1] / h;
  }
  data.skin = { px, w: w * 2, h, crisp: true };
  return data;
}

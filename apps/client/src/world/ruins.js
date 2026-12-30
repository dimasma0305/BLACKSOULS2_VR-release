// Floor and torn faces exposed when entire wall cells are taken away. A plot
// shares one draw. Keep the boundary vertices exact where two plots meet.
import * as THREE from 'three';
import { T } from './debris.js';
import { DIRS } from './tunnels.js';
import { steelGrate } from './bridges.js';
import { forestEdge, forestSeed } from './forest-walls.js';

const grove = {
  bark: [103, 76, 51], shade: [41, 52, 29], under: [50, 75, 32],
  leaf: [73, 106, 44], tip: [107, 132, 53],
};

// Sample half-tile vertices. Bound the depth by the distance to EVERY nearby
// shallower patch, including intact ground across a wrap seam. A 1.6 grade
// on both axes stays within LAND.slope even along the diagonal.
export function excavation(t, neighbor) {
  const samples = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    let d = t.depth;
    if (t.ramp) d = i || j ? 0 : d;
    else {
      const span = Math.ceil(d / (1.6 * T));
      for (let b = -span; b <= span && d; b++) for (let a = -span; a <= span && d; a++) {
        const rim = Math.max(0, Math.abs(a - i / 2) - 0.5, Math.abs(b - j / 2) - 0.5) * (T * 1.6);
        if (rim >= d) continue;
        const other = neighbor(t.x + a, t.y + b);
        d = Math.min(d, rim + (other && !other.ramp && Math.abs(other.floor - t.floor) < 0.001 ? other.depth : 0));
      }
    }
    samples.push(t.floor + (t.across ? i : j) * t.rise / 2 - d);
  }
  return samples;
}

// Same diagonal as the triangles emitted below. A foot never hovers over a cut.
export function excavationHeight(samples, dx, dy) {
  const x = 1 + dx * 2, y = 1 + dy * 2;
  const a = x >= 1 ? 1 : 0, b = y >= 1 ? 1 : 0, i = a + 3 * b;
  const u = x - a, v = y - b;
  return samples[i] * (1 - Math.max(u, v)) + samples[i + 4] * Math.min(u, v) +
    (u > v ? samples[i + 1] * (u - v) : samples[i + 3] * (v - u));
}

export function ruinGeometry(cells, height, timberAt) {
  const pos = [], col = [], uv = [], c = new THREE.Color();
  for (const { x, y, floor, colours, crushed, surface, guarded, steps, across, deck, grate } of cells) {
    let seed = 1 + x * 3743 + y * 971;
    const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    const tile = (a, b, d, e, light, flat = false, tone = null) => {
      const [r, g, blue] = tone || colours[Math.floor(rand() * colours.length)];
      c.setRGB(r / 255, g / 255, blue / 255, THREE.SRGBColorSpace).multiplyScalar(light * (0.88 + rand() * 0.24));
      for (const p of [a, b, d, a, d, e]) {
        pos.push(...p); col.push(c.r, c.g, c.b);
        uv.push((p[0] + p[2]) / T, (flat ? p[2] : p[1]) / T);
      }
    };
    const X = x * T, Z = y * T;
    if (grate) {
      steelGrate((points, normal, light) => tile(...points, light, !!normal[1]),
        (u, v, h) => [X + u * T, excavationHeight(surface, u - 0.5, v - 0.5) + h, Z + v * T], true);
      continue;
    }
    if (deck) {
      // Keep the two board courses continuous across plot seams. Split
      // the fibres towards the middle of the strike, above a dark backing
      // which uses exactly the same diagonals as player collision.
      const point = (u, v, lift = 0) => [X + u * T, excavationHeight(surface, u - 0.5, v - 0.5) + lift, Z + v * T];
      for (const row of [0, 0.5]) for (const side of [0, 0.5]) {
        tile(point(side, row), point(side, row + 0.5), point(side + 0.5, row + 0.5), point(side + 0.5, row), 0.34, true);
        const tone = colours[Math.floor(rand() * colours.length)].map(n => n + 66);
        const end = () => 0.5 + (side ? 1 : -1) * (0.012 + rand() * 0.17);
        for (let j = 0; j < 5; j++) {
          const v = row + 0.1 * j + 0.007, w = v + 0.086;
          const a = side ? end() : 0, b = side ? end() : 0, d = side ? 1 : end(), e = side ? 1 : end();
          const lift = 0.017 + rand() * 0.043;
          const top = [point(a, v, side ? lift : 0), point(b, w, side ? lift : 0),
            point(d, w, side ? 0 : lift), point(e, v, side ? 0 : lift)];
          tile(...top, 0.92, true, tone);
          if (side) tile(top[0], point(a, v), point(b, w), top[1], 0.6, false, tone);
          else tile(top[2], point(d, w), point(e, v), top[3], 0.6, false, tone);
        }
      }
      continue;
    }
    const paving = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => {
      const inner = i && j && i < 4 && j < 4;
      const jog = () => inner ? (rand() - 0.5) * 0.2 : 0;
      if (crushed) return [X + i * T / 4, excavationHeight(surface, i / 4 - 0.5, j / 4 - 0.5), Z + j * T / 4];
      return [X + i * T / 4 + jog(), floor + jog() * 0.3, Z + j * T / 4 + jog()];
    }));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
      tile(paving[i][j], paving[i][j + 1], paving[i + 1][j + 1], paving[i + 1][j], 0.67, true);
    if (crushed && steps) {
      // Torn tread fragments sit on the same cut as the feet. Batch them
      // with the rubble and leave the rim clear of the adjoining flight.
      for (let row = 0; row < 4; row++) for (let lane = 0; lane < 3; lane++) {
        if (rand() < 0.24) continue;
        const u = (lane + 0.5) / 3, v = (row + 0.5) / 4;
        const tone = colours[Math.floor(rand() * colours.length)].map(n => 104 + n * 0.52);
        const chip = (a, b) => {
          const w = u + a * (0.065 + 0.09 * rand()), t = v + b * (0.04 + 0.07 * rand());
          const dx = across ? t : w, dy = across ? 1 - w : t;
          return [X + dx * T, excavationHeight(surface, dx - 0.5, dy - 0.5), Z + dy * T];
        };
        const base = [chip(-1, -1), chip(-1, 1), chip(1, 1), chip(1, -1)];
        const top = base.map(([a, h, b]) => [a, h + 0.02 + rand() * 0.045, b]);
        tile(...top, 1, true, tone);
        for (let i = 0; i < 4; i++) {
          const next = (i + 1) % 4;
          tile(top[i], base[i], base[next], top[next], 0.45, false, tone);
        }
      }
    }
    if (crushed) continue;
    // Leave the centre clear for the event art. Broken stone around it
    // distinguishes a retained boundary from a newly walkable opening.
    if (guarded) for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + rand() * 0.18;
      const cx = X + T / 2 + Math.sin(a) * 0.5, cz = Z + T / 2 + Math.cos(a) * 0.5;
      const size = 0.12 + rand() * 0.11, h = 0.19 + rand() * 0.35;
      const ring = (r, y) => Array.from({ length: 4 }, (_, j) => {
        const angle = a + j * Math.PI / 2;
        return [cx + r * Math.cos(angle), y + rand() * 0.06, cz + r * Math.sin(angle)];
      });
      const foot = ring(size, floor - 0.08), top = ring(size * 0.72, floor + h);
      for (let j = 0; j < 4; j++) {
        const next = (j + 1) % 4;
        tile(foot[j], top[j], top[next], foot[next], 0.55);
      }
      tile(top[3], top[2], top[1], top[0], 0.95, true);
    }
    for (const [dx, dy] of Object.values(DIRS)) {
      const top = height(x + dx, y + dy);
      if (!Number.isFinite(top) || top <= floor + 0.001) continue;
      // The exposed cut belongs to the neighbour that is still standing.
      // Close both ends of a projecting bevel to keep sky out of oblique views.
      const timber = timberAt?.(x + dx, y + dy);
      if (timber === 'forest') {
        // The intact neighbour was buried. Give the revealed edge the
        // same shape as the path, batched with this temporary plot.
        const edge = (u, h) => [X + (1 + dx - dy * u) * T / 2, h, Z + (1 + dy + dx * u) * T / 2];
        const corners = [edge(-1, top), edge(-1, floor), edge(1, floor), edge(1, top)];
        tile(...corners, 0.83, false, grove.shade);
        forestEdge((colour, points, light) => tile(...points, light[0], false, colour),
          corners, [-dx, 0, -dy], grove, forestSeed(x + dx, y + dy));
        continue;
      }
      if (timber) {
        const rows = Math.min(40, Math.ceil((top - floor) / 0.36));
        const step = (top - floor) / rows, bevel = Math.min(step * 0.22, 0.023);
        const edge = (h, depth) => [-T / 2, T / 2].map(u => [
          X + T / 2 + dx * (T / 2 - depth) + dy * u, h, Z + T / 2 + dy * (T / 2 - depth) - dx * u,
        ]);
        let a = edge(floor, 0);
        for (let j = 0; j < rows; j++) {
          const h = floor + j * step, depth = bevel * (1 + rand() * 0.7);
          const b = edge(h + bevel, depth), d = edge(h + step - bevel, depth), e = edge(h + step, 0);
          const tone = [155 + rand() * 28, 94 + rand() * 18, 54 + rand() * 12];
          tile(a[0], b[0], b[1], a[1], 0.32, false, tone);
          tile(b[0], d[0], d[1], b[1], 0.72 + 0.22 * j / rows, false, tone);
          tile(d[0], e[0], e[1], d[1], 1.24, false, tone);
          tile(a[0], e[0], d[0], b[0], 0.53, false, tone);
          tile(a[1], b[1], d[1], e[1], 0.53, false, tone);
          a = e;
        }
        continue;
      }
      const rows = Math.min(40, Math.ceil((top - floor) / 0.34));
      // Stagger the joints, with a rough inner face that tapers to the old edge.
      const row = j => Array.from({ length: 5 }, (_, i) => {
        const inner = i && i < 4 && j && j < rows;
        const u = (i / 4 - 0.5) * T + (inner ? (j % 2 - rand()) * 0.14 : 0);
        const r = T / 2 - (inner ? rand() * 0.17 : 0);
        return [X + T / 2 + dx * r + dy * u, floor + (top - floor) * (j + (inner ? (rand() - 0.5) * 0.35 : 0)) / rows, Z + T / 2 + dy * r - dx * u];
      });
      let a = row(0);
      for (let j = 1; j <= rows; j++) {
        const b = row(j);
        for (let i = 0; i < 4; i++) tile(a[i], b[i], b[i + 1], a[i + 1], 0.6 + 0.4 * j / rows);
        a = b;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

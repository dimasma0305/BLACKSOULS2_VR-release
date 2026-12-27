// Floor and torn faces exposed when entire wall cells are taken away. A plot
// shares one draw. Keep the boundary vertices exact where two plots meet.
import * as THREE from 'three';
import { T } from './debris.js';
import { DIRS } from './tunnels.js';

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
    samples.push(t.floor + j * t.rise / 2 - d);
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

export function ruinGeometry(cells, height) {
  const pos = [], col = [], uv = [], c = new THREE.Color();
  for (const { x, y, floor, colours, crushed, surface, guarded } of cells) {
    let seed = 1 + x * 3743 + y * 971;
    const rand = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    const tile = (a, b, d, e, light, flat = false) => {
      const [r, g, blue] = colours[Math.floor(rand() * colours.length)];
      c.setRGB(r / 255, g / 255, blue / 255, THREE.SRGBColorSpace).multiplyScalar(light * (0.88 + rand() * 0.24));
      for (const p of [a, b, d, a, d, e]) {
        pos.push(...p); col.push(c.r, c.g, c.b);
        uv.push((p[0] + p[2]) / T, (flat ? p[2] : p[1]) / T);
      }
    };
    const X = x * T, Z = y * T;
    const paving = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => {
      const inner = i && j && i < 4 && j < 4;
      const jog = () => inner ? (rand() - 0.5) * 0.2 : 0;
      if (crushed) return [X + i * T / 4, excavationHeight(surface, i / 4 - 0.5, j / 4 - 0.5), Z + j * T / 4];
      return [X + i * T / 4 + jog(), floor + jog() * 0.3, Z + j * T / 4 + jog()];
    }));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
      tile(paving[i][j], paving[i][j + 1], paving[i + 1][j + 1], paving[i + 1][j], 0.67, true);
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

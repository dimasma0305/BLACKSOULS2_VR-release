import { sandboxField } from '../../client/src/world/sandbox-map.js';
import { TILE, autotileKind } from '../../client/src/world/tiles.js';
import { Stones } from '../../client/src/world/stones.js';
import { stoneGeometry } from '../../client/src/world/masonry.js';
import { planCrater } from '../../client/src/world/craters.js';
import { landOf } from '../../client/src/world/land.js';

const floor = { floor: () => 0, great: true, shock: true, beside: () => null };
const terrain = new Map([
  [autotileKind(TILE.A1), [0.045, 0.15, 0.19]],
  [autotileKind(TILE.A2) + 1, [0.34, 0.25, 0.16]],
  [autotileKind(TILE.A2) + 2, [0.23, 0.22, 0.20]],
  [autotileKind(TILE.A2) + 16, [0.55, 0.39, 0.18]],
  [autotileKind(TILE.A2) + 24, [0.71, 0.75, 0.76]],
]);
const turf = [0.13, 0.20, 0.09], soil = [0.16, 0.081, 0.043];

// The native pass uses the map's real cell types and the gameplay height
// query. Only the diagnostic ground palette and tessellation are new.
function ground(map, land, host) {
  const { width, height, data: { data } } = map;
  if (host?.ground && !land.tiles.size) {
    const cells = width * height, palette = new Float32Array(cells * 3);
    for (let i = 0; i < cells; i++)
      palette.set(terrain.get(autotileKind(data[i + cells] || data[i])) || turf, 3*i);
    return host.ground(width, height, palette);
  }
  const div = 3, stride = width * div + 1, step = 1.5 / div;
  const heights = new Float32Array(stride * (height * div + 1));
  for (let i = 0; i < heights.length; i++) heights[i] = land.at((i % stride) * step, Math.floor(i / stride) * step);
  const vertices = new Float32Array(width * height * div * div * 6 * 12);
  let p = 0;
  const offsets = [0, stride, 1, 1, stride, stride + 1];
  for (let y = 0; y < height * div; y++) for (let x = 0; x < width * div; x++) {
    const cell = Math.floor(y / div) * width + Math.floor(x / div);
    const base = terrain.get(autotileKind(data[cell + width * height] || data[cell])) || turf;
    for (const off of offsets) {
      const i = y * stride + x + off, h = heights[i];
      const nx = (heights[i - 1] ?? h) - (heights[i + 1] ?? h);
      const nz = (heights[i - stride] ?? h) - (heights[i + stride] ?? h);
      vertices.set([(i % stride) * step, h, Math.floor(i / stride) * step, nx, 2 * step, nz,
        ...(h < -0.1 ? soil : base), 0, 0, -1], p);
      p += 12;
    }
  }
  return vertices;
}

function masonry(field, host, stones = Array.from(field.all.values())) {
  const live = stones.filter(s => s.gone === null);
  if (!live.length) return new Float32Array(0);
  const g = stoneGeometry(live, field.now.bind(field), field.was.bind(field));
  if (host?.pack) {
    const vertices = host.pack(g.attributes);
    g.dispose();
    return vertices;
  }
  const { position, normal, color, uv, look } = g.attributes;
  const v = new Float32Array(position.count * 12);
  for (let i = 0, p = 0; i < position.count; i++, p += 12) {
    for (let a = 0; a < 3; a++) {
      v[p + a] = position.array[3 * i + a];
      v[p + a + 3] = normal.array[3 * i + a];
      v[p + a + 6] = color.array[3 * i + a];
    }
    v[p + 9] = uv.array[2 * i];
    v[p + 10] = uv.array[2 * i + 1];
    v[p + 11] = look.array[i];
  }
  g.dispose();
  return v;
}

// Preserve unchanged buildings across edits. Include the adjacent chunks
// marked dirty by Stones.soil because they can acquire new faces or cracks.
function buildingCache(field, host) {
  const mesh = [];
  return () => {
    if (!host?.pack) return [masonry(field)];
    const changed = new Set();
    for (const key of field.stale) {
      for (const stone of field.chunks.get(key) || []) changed.add(stone.b);
    }
    field.stale.clear();
    for (let i = 0; i < field.own.length; i++) {
      if (!mesh[i] || changed.has(i)) {
        // Native packing uses one scratch buffer. Keep only the live range.
        mesh[i] = masonry(field, host, field.own[i]).slice();
      }
    }
    return mesh.filter(vertices => vertices.length);
  };
}

// Fixed geometry inputs isolate the renderer from combat, save slots and RNG.
// Each snapshot is prepared once and can be redrawn without rebuilding meshes.
export function* sandboxSnapshots(host) {
  const { works, map } = sandboxField();
  const field = new Stones();
  for (const { kind, x, y } of works) field.build(kind, x, y);
  const flat = ground(map, landOf([]), host);
  const start = field.standing();
  const blast = host?.prepareBlast?.(field) ?? field.blast.bind(field);
  const buildings = buildingCache(field, host);
  const first = buildings();
  yield { phase: 'initial', count: start, meshes: [flat, ...first] };
  field.time = 1;
  const cut = field.sever([0, 1, 0, 7.21], (x, _y, z) => Math.hypot(x - 45, z - 18) < 7, true);
  if (!cut.loose.length) throw new Error('Spire did not split');
  yield { phase: 'cut', count: field.standing(), meshes: [flat, ...buildings()] };
  field.time = 2;
  blast({ x: 45, y: 1, z: 18 }, 13);
  const land = landOf([planCrater(45, 18, 12, floor)]);
  if (!(land.at(45, 18) < -1)) throw new Error('No crater');
  yield { phase: 'blast', count: field.standing(), land, meshes: [host?.pack ? flat : ground(map, land), ...buildings()] };
  field.restore(1);
  const restored = buildings();
  if (field.standing() !== start || restored.length !== first.length ||
      !restored.every((v,i) => v.length === first[i].length && v.every((a,k) => a === first[i][k])))
    throw new Error('Rewind mesh mismatch');
  yield { phase: 'restored', count: field.standing(), meshes: [flat, ...first] };
}

import { F, autotileKind, isRoof, isWallSide, isWallType, wallMiddleTile } from './tiles.js';

// VXTileC has two gable drawings and two repeatable strips of shingles.
// Their transparent corners and tips span multiple rows above the facade.
// Only claim connected drawings. A lone ridge, window or banner is unrelated.
export function roofView(source) {
  const { w, h } = source, names = source.tileset.tileset_names;
  const layer = names.indexOf('VXTileC', 5), panels = new Map();
  if (layer < 5 || names[4] !== 'VXTileA5') return { grid: source, panels };
  const offset = (layer - 5) * 256, candidates = new Map(), covered = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = source.tile(x, y, 2) - offset, lower = source.tile(x, y, 0);
    const base = lower >= 1616 && lower <= 1636 && lower % 8 <= 4;
    const red = t >= 80 && t < 128;
    const k = red ? t - 80 : t;
    const strip = k === 7 || k === 15 || k === 23;
    const gable = t + offset > 0 && k >= 0 && k < 45 && k % 8 <= 4 && k !== 42;
    if (!base && !strip && !gable) continue;
    candidates.set(y * w + x, red);
  }
  for (const [first, red] of candidates) {
    const group = [first];
    candidates.delete(first);
    for (const i of group) {
      const x = i % w;
      for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
        if (candidates.get(j) !== red) continue;
        candidates.delete(j);
        group.push(j);
      }
    }
    if (group.length < 3) continue;
    // Validate the run against the actual sheet, so decorative ridge tips
    // repeated as fence finials never create buildings.
    const at = i => source.tile(i % w, Math.floor(i / w), 2) - offset - (red ? 80 : 0);
    const span = new Set(group);
    if (!group.some(i => {
      const k = at(i);
      return k >= 0 && k < 40 && (k % 8 <= 4 || k === 7) && span.has(i + w) && at(i + w) === k + 8 &&
        !(source.flag(source.tile(i % w, Math.floor(i / w) + 1, 2)) & F.STAR);
    })) continue;
    const cells = group.filter(i => !source.anyPassable(i % w, Math.floor(i / w)));
    if (!cells.length) continue;
    // Continue the roof over the wall rows painted underneath it. Stop at
    // doors, changes of material, the next roof or a walkable square.
    for (const i of cells.slice()) {
      if (span.has(i + w)) continue;
      const x = i % w, y = Math.floor(i / w), firstWall = source.tile(x, y + 1, 0);
      if (!isWallSide(firstWall)) continue;
      for (let r = y + 1; r < h && r <= y + 6; r++) {
        const j = r * w + x;
        if (span.has(j) || candidates.has(j) || panels.has(j) || source.anyPassable(x, r) ||
            autotileKind(source.tile(x, r, 0)) !== autotileKind(firstWall)) break;
        cells.push(j);
      }
    }
    const ridge = new Set(), bounds = new Map();
    for (const i of group) {
      const x = i % w, k = at(i);
      if (k % 8 === 2 && k <= 34 && k >= 2) ridge.add(x);
    }
    for (const i of cells) {
      const x = i % w, y = Math.floor(i / w), b = bounds.get(x) || [y, y];
      bounds.set(x, [Math.min(b[0], y), Math.max(b[1], y)]);
    }
    const run = { cells };
    for (const i of group) {
      const k = at(i);
      if (k >= 0 && ((k < 45 && k % 8 <= 4 && k !== 42) || [7, 15, 23].includes(k))) covered.add(i);
    }
    for (const i of cells) {
      const x = i % w, y = Math.floor(i / w), [a, b] = bounds.get(x);
      const axis = [x, x - 1, x + 1, x - 2, x + 2].find(cx => ridge.has(cx));
      const along = axis === undefined;
      const middle = along ? (a + b + 1) / 2 - y : axis + 0.5 - x;
      const radius = along ? (b - a + 1) / 2 : 2.5;
      const rise = t => 0.1 + Math.max(0, radius - Math.abs(t - middle)) * Math.min(0.52, 1.5 / radius);
      panels.set(i, { run, along, middle, rise, tile: offset + (red ? 95 : 15),
        wall: isWallType(source.tile(x, y, 0)) ? 0 : 1609 });
    }
  }
  if (!panels.size) return { grid: source, panels };
  return { panels, covered, grid: Object.assign(Object.create(source), {
    tile(x, y, z) {
      if (!source.valid(x, y)) return 0;
      const i = x + w * y;
      if (z === 2 && covered.has(i)) return 0;
      if (z === 0 && panels.get(i)?.wall) return panels.get(i).wall;
      return source.tile(x, y, z);
    },
    passage: (x, y, bit, extra) => source.passage(x, y, bit, extra),
  }) };
}

// A3 is arranged in paired roof/wall bands. Require adjacent columns,
// a matching facade, and blocked ground. Keep single trim tiles, passages,
// walkable roofs and hand-set elevations out of the inference.
export function pairedRoofs(grid, panels, eligible) {
  if (!grid.tileset.tileset_names[2]) return;
  const { w, h } = grid;
  for (let y = 0; y + 1 < h; y++) {
    let run = [];
    const finish = () => {
      if (run.length >= 2) {
        const group = { cells: run.flatMap(c => c.cells), paired: true };
        for (const { cells, tile } of run) {
          const r = cells.length / 2;
          for (let j = 0; j < cells.length; j++) {
            const middle = r - j;
            const rise = t => 0.12 + (r - Math.abs(t - middle)) * Math.min(0.46, 1.25 / r);
            panels.set(cells[j], { run: group, along: true, tile, middle, rise });
          }
        }
      }
      run = [];
    };
    for (let x = 0; x < w; x++) {
      const tile = grid.tile(x, y, 0), kind = autotileKind(tile);
      if (!isRoof(tile) || autotileKind(grid.tile(x, y + 1, 0)) !== kind + 8) { finish(); continue; }
      const valid = j => !panels.has(x + j * w) && eligible(x + j * w) && !grid.anyPassable(x, j) && !grid.tile(x, j, 1);
      let a = y, b = y + 1;
      if (!valid(a) || !valid(b)) { finish(); continue; }
      while (a > 0 && y - a < 5 && autotileKind(grid.tile(x, a - 1, 0)) === kind && valid(a - 1)) a--;
      while (b + 1 < h && b - y < 6 && autotileKind(grid.tile(x, b + 1, 0)) === kind + 8 && valid(b + 1)) b++;
      if (run.length && run[0].kind !== kind) finish();
      run.push({ kind, tile: wallMiddleTile(kind), cells: Array.from({ length: b - a + 1 }, (_, j) => x + (a + j) * w) });
    }
    finish();
  }
}

// Closed roof prisms are part of the wall's own damage range. A removed
// neighbour exposes a finished end instead of a view through the roof.
export function drawRoof(p, x, y, size, roof, wood, edge, quad) {
  const point = (t, s, h) => p.along ? [(x + 1 - s) * size, h * size, (y + t) * size]
    : [(x + t) * size, h * size, (y + s) * size];
  const normal = (a, b, c) => p.along ? [-c, b, a] : [a, b, c];
  const board = [0.73, 0.46, 0.46, 0.73], base = p.eave;
  // The small return is closed on all sides and dies with this cell.
  for (const side of [-1, 1]) {
    if (!(side < 0 ? p.westEave : p.eastEave)) continue;
    const end = side < 0 ? 0 : 1, h = base + p.rise(end);
    const a = Math.min(end, end + side * 0.19), b = a + 0.19;
    const section = (t, v) => [point(t, 0, v), point(t, 1, v), point(t, 1, v - 0.064), point(t, 0, v - 0.064)];
    const [A, B, C, D] = section(a, side < 0 ? h - 0.12 : h);
    const [E, F, G, H] = section(b, side > 0 ? h - 0.12 : h);
    const len = Math.hypot(0.12, 0.19);
    quad(roof, [A, B, F, E], board, normal(side * 0.12 / len, 0.19 / len, 0));
    quad(wood, [D, H, G, C], board, normal(-side * 0.12 / len, -0.19 / len, 0));
    quad(edge, [A, D, C, B], board, normal(-1, 0, 0));
    quad(edge, [E, F, G, H], board, normal(1, 0, 0));
    quad(edge, [B, C, G, F], board, normal(0, 0, 1));
    quad(edge, [E, H, D, A], board, normal(0, 0, -1));
  }
  const cut = p.middle > 0 && p.middle < 1 ? [0, p.middle, 1] : [0, 1];
  for (let j = 1; j < cut.length; j++) {
    const a = cut[j - 1], b = cut[j], h = base + p.rise(a), k = base + p.rise(b);
    const A = point(a, 0, h), B = point(a, 1, h), C = point(b, 1, k), D = point(b, 0, k);
    const length = Math.hypot(b - a, k - h);
    quad(roof, [A, B, C, D], [0.93, 0.85, 0.85, 0.93], normal((h - k) / length, (b - a) / length, 0));
    quad(wood, [B, point(a, 1, base), point(b, 1, base), C], board, normal(0, 0, 1));
    quad(wood, [D, point(b, 0, base), point(a, 0, base), A], board, normal(0, 0, -1));
    // Barge boards follow the pitch, with a horizontal tie at the eave.
    for (const z of [-0.006, 1.006]) {
      const l = z < 0 ? b : a, r = z < 0 ? a : b;
      const bar = (u, v, d) => quad(edge, [point(l, z, u), point(l, z, u - d),
        point(r, z, v - d), point(r, z, v)], board, normal(0, 0, Math.sign(z)));
      bar(base + p.rise(l), base + p.rise(r), 0.076);
      bar(base + 0.015, base + 0.015, 0.072);
    }
    if (a === 0) quad(wood, [A, point(a, 0, base), point(a, 1, base), B], board, normal(-1, 0, 0));
    if (b === 1) quad(wood, [C, point(b, 1, base), point(b, 0, base), D], board, normal(1, 0, 0));
  }
}

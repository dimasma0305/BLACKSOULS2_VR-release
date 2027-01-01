import { F, autotileKind, isRoof, isWallSide, isWallTop, wallMiddleTile } from './tiles.js';

// The crest spills onto the street behind the house. A 155 return
// ends the short west wing while the east wing continues to the south.
// Keep the crest out of both the building footprint and collision.
export function goldRoofs(grid, panels, eligible) {
  const tips = new Set(), layer = grid.tileset.tileset_names.indexOf('Outside_C', 5);
  if (layer < 5) return tips;
  const base = (layer - 5) * 256, at = (x, y) => x + y * grid.w;
  const frame = (x, y) => grid.tile(x, y, 2) - base;
  function fit(left, top, width) {
    const cells = [], columns = [];
    for (let j = 0; j < width; j++) {
      const x = left + j;
      if (!(grid.flag(grid.tile(x, top, 2)) & F.STAR) || panels.has(at(x, top))) return;
      const column = [];
      let y = top;
      while (++y < grid.h) {
        const key = at(x, y), ground = grid.tile(x, y, 0), k = frame(x, y);
        if (!eligible(key) || panels.has(key) || grid.anyPassable(x, y) ||
            !isRoof(ground) && !isWallTop(ground)) return;
        column.push(key);
        if (k >= 149 && k <= 151) break;
        if (k !== 155 && (k < 141 || k > 143)) return;
      }
      const backing = grid.tile(x, y + 1, 0);
      if (column.length < 2 || !isWallSide(backing)) return;
      columns.push({ column, end: y, wall: wallMiddleTile(autotileKind(backing)) });
      cells.push(...column);
    }
    const seam = columns.findIndex(c => c.end !== columns[0].end);
    const join = seam < 0 ? width : seam, west = columns[0].end, east = columns.at(-1).end;
    if (seam >= 0 && (join < 2 || width - join < 2 || east <= west)) return;
    // Check the whole border before reserving a single panel. This
    // also rejects a clipped corner pasted beside an unrelated roof.
    for (const [j, { end }] of columns.entries()) {
      if (end !== (j < join ? west : east)) return;
      for (let y = top + 1; y <= end; y++) {
        const start = !j || j === join && y > west;
        const expected = j === join && y === west ? 155 :
          (y === end ? 149 : 141) + (start ? 0 : j === width - 1 ? 2 : 1);
        if (frame(left + j, y) !== expected) return;
      }
    }
    // Shared eave, separate ridges. The gutter at the join reaches
    // exactly the same height from either side even on an odd span.
    const run = { cells, art: new Set(cells), gold: true, wallRows: 4 };
    for (const [j, { column, wall }] of columns.entries()) {
      tips.add(at(left + j, top));
      const radius = (j < join ? join : width - join) / 2;
      const middle = radius - (j < join ? j : j - join);
      const rise = t => 0.128 + (radius - Math.abs(t - middle)) * Math.min(0.68, 1.55 / radius);
      for (const i of column) panels.set(i, { run, wall, tile: base + 142, middle, rise,
        westEave: j === 0, eastEave: j === width - 1 });
    }
  }
  for (let y = 0; y + 3 < grid.h; y++) for (let x = 0; x + 2 < grid.w; x++) {
    if (frame(x, y) !== 133) continue;
    let right = x + 1;
    while (frame(right, y) === 134) right++;
    if (right > x + 1 && frame(right, y) === 135) fit(x, y, right - x + 1);
  }
  return tips;
}

import { F } from './tiles.js';

// A tower drawn in the frozen moat still has stone walls. The STAR
// silhouettes and the two open courses of the red roof stay traversable.
const shafts = [157, 165, 173, 181];
const masonry = new Set([72, 141, 142, 149, 150, 157, 158, 160, 161, 165, 166, 168, 169,
  173, 174, 176, 177, 181, 182, 184, 185, 189, 190, 192, 193, 213, 214]);
export function winterMasonry(sheet, tile) {
  return sheet === '雪国 (1)' && masonry.has(tile & 255);
}

// In the two versions of the south ward the four blocked shaft rows
// end at the map boundary. There is no street below the drawing. The
// ordinary terrain pass infers the same drop here as on the bare cliff.
// Keep the original upper-street footing under a complete paired tower.
export function winterCliffTowers(grid, supported) {
  const layer = grid.tileset.tileset_names.indexOf('雪国 (1)', 5);
  const cells = [], { w, h } = grid;
  if (layer < 5 || h < 5) return cells;
  const start = (layer - 5) * 256 + 133, top = h - 5;
  const bed = [6732, 7090, 7088, 7088, 7096];
  for (let x = 0; x + 1 < w; x++) {
    if (grid.tile(x, top, 2) !== start) continue;
    const pair = [];
    for (let j = 0; j < 5; j++) for (let u = 0; u < 2; u++) {
      const a = x + u, b = top + j, i = a + w * b, t = start + 8 * j + u;
      if (grid.tile(a, b, 2) !== t || grid.tile(a, b, 0) !== bed[j] || grid.tile(a, b, 1)) continue;
      if (j === 0 ? (grid.flag(t) & F.STAR) && grid.anyPassable(a, b) :
        !grid.anyPassable(a, b) && supported(i, a + w * top)) pair.push(i);
    }
    if (pair.length === 10) cells.push(...pair.slice(2));
  }
  return cells;
}

// Trim the exposed side of each window block, including the lit east
// and west faces along the narrow street. Nothing projects across a
// second cell, so the masonry and its light share one damage range.
export function winterWindows(tile, side, row, last, corners, normal, quad, sample, trim, color) {
  const k = tile & 255;
  if (row !== Math.max(0, last - 1)) return;
  const warm = [221, 222, 229, 230, 238, 239].includes(k);
  if (!warm && (k !== 49 || side !== 'S')) return;
  const layer = 5 + (tile >> 8);
  const lattice = warm ? sample(layer, 'winter-amber', 419, 370, 24, 26)
    : sample(layer, 'winter-lancet', 34, 150, 28, 35);
  if (lattice) trim(quad, corners, normal, color(78, 74, 89), { lattice });
}

// Run after the regular castle and bell towers. These are additional
// silhouettes on the same sheet, including towers cut by a map edge.
// All rows are checked before committing the ridge or consuming art.
export function winterFragments(grid, panels, eligible) {
  const tips = new Set(), layer = grid.tileset.tileset_names.indexOf('雪国 (1)', 5);
  if (layer < 5) return tips;
  const base = (layer - 5) * 256, { w, h } = grid;
  const key = (x, y) => x + y * w;
  const frame = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const row = (x, y, frames) => frames.every((t, j) => frame(x + j, y) === t);
  function fit(x, y, width, depth, skin = 'slate') {
    const cells = [];
    for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
      const k = key(x + i, y + j);
      if (panels.has(k) || !eligible(k) || grid.anyPassable(x + i, y + j)) return false;
      cells.push(k);
    }
    const run = { cells, castle: 'slate', winterFragment: skin, layer, art: new Set(cells) };
    for (const k of cells) {
      const middle = x + width / 2 - k % w;
      const rise = t => 0.16 + (width / 2 - Math.abs(t - middle)) * (skin === 'red' ? 1.85 : 1.24);
      panels.set(k, { run, middle, rise });
    }
    return true;
  }
  const tipsAt = (x, y, width, depth) => {
    for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) tips.add(key(x + i, y + j));
  };
  const star = t => grid.flag(base + t) & F.STAR;
  for (let y = 0; y + 2 < h; y++) for (let x = 0; x < w; x++) {
    const t = frame(x, y);
    // The bell towers have their own gables. Consume the two painted
    // rows only with the complete matching tower already in place.
    if ((t === 8 || t === 15) && panels.get(key(x, y + 2))?.run.winter) {
      const cap = t === 8 ? [8, 9, 10] : [15, 136, 137];
      if (row(x, y, cap) && row(x, y + 1, cap.map(a => a + 8)) && cap.every(a => star(a) && star(a + 8))) {
        tipsAt(x, y, 3, 2);
        if (t === 15 && frame(x + 3, y) === 138 && frame(x + 3, y + 1) === 146 &&
            grid.anyPassable(x + 3, y) && grid.anyPassable(x + 3, y + 1)) tipsAt(x + 3, y, 1, 2);
      }
    }
    if (t === (x ? 133 : 134) && (x === 0 || x === w - 1) && star(t) &&
        frame(x, y + 1) === t + 8 && frame(x, y + 2) === t + 16) {
      let end = y + 3;
      while (end < h && shafts.includes(frame(x, end) - (t - 133))) end++;
      if (fit(x, y + 1, 1, end - (y + 1))) tips.add(key(x, y));
    }
    // The two passable halves of the red roof project into the next
    // lane. Only the masonry behind them gets a new solid ridge.
    if (t === 197 && row(x, y, [197, 198]) && row(x, y + 1, [205, 206]) &&
        grid.anyPassable(x + 1, y) && grid.anyPassable(x + 1, y + 1) &&
        [213, ...shafts].every((a, i) => row(x, y + 2 + i, [a, a + 1])) &&
        fit(x, y + 2, 2, 5, 'red')) tipsAt(x + 1, y, 1, 2);
    if (t !== 8 && t !== 136) continue;
    const broad = t === 8, cap = broad ? [8, 136, 137] : [136, 137];
    if (![0, 1, 2, 3].every(j => row(x, y + j, cap.map(a => a + 8 * j))) ||
        !cap.every(a => star(a) && star(a + 8))) continue;
    let end = y + 4;
    if (broad) {
      while (end < h && row(x, end, [72, 200, 201])) end++;
      if (end === y + 4) continue;
    } else {
      if (![160, 168, 176, 184, 192].every((a, j) => row(x, end + j, [a, a + 1]))) continue;
      end += 5;
    }
    if (!fit(x, y + 2, cap.length, end - y - 2)) continue;
    tipsAt(x, y, cap.length, 2);
    if (!broad && frame(x + 2, y + 3) === 154 && frame(x + 2, y + 4) === 162 &&
        grid.anyPassable(x + 2, y + 3) && grid.anyPassable(x + 2, y + 4)) tipsAt(x + 2, y + 3, 1, 2);
  }
  return tips;
}

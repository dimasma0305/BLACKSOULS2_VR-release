import { autotileKind, F, isA2, isWallType } from './tiles.js';

export const manor = 'evilcastle_B', chains = 'evilcastle_E';

// A frame describes the drawing, not the volume it occupies. Find the
// supporting cells from the original collision and leave shadows walkable.
const shapes = new Map([
  [2, ['snappedShaft', 1, 2, 2.05]], [5, ['basaltPile', 1, 2, 0.81]], [8, ['shackleHeap', 2, 2, 0.81]],
  [29, ['flutedShaft', 1, 4, 4.56]], [40, ['blackKnight', 2, 2, 2.68]], [42, ['blackKnight', 2, 2, 2.68]],
  [67, ['cauldron', 2, 2, 1.15]], [69, ['cauldron', 2, 2, 1.15]],
  [90, ['chainedTrunk', 2, 2, 1.26]], [104, ['ritualBench', 2, 2, 1.24]],
  [114, ['slabBench', 4, 2, 1.14]], [128, ['fallenShaft', 4, 3, 2.04]],
  [132, ['manorCandles', 1, 2, 1.91]], [149, ['manorCandles', 1, 2, 1.91]],
  [165, ['slateWreck', 2, 1, 0.94]], [171, ['slateWreck', 2, 2, 0.94]],
  [173, ['slateWreck', 2, 1, 0.94]], [177, ['slateWreck', 2, 1, 0.94]],
  [184, ['basaltPile', 2, 2, 1.13]], [186, ['basaltPile', 2, 2, 1.27]],
  [200, ['vaultSeal', 2, 3, 3.54]], [202, ['silverCasket', 2, 2, 0.86]],
  [213, ['manorCandles', 1, 2, 1.91]],
  [236, ['ironMaiden', 3, 3, 3.63]],
]);

export function manorPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names, slot = names.indexOf(manor, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, extra = (names.indexOf(chains, 5) - 5) * 256;
  const tile = (x, y) => !grid.valid(x, y) || occupied.has(x + y * grid.w) ? -1 : grid.tile(x, y, 2);
  const mask = t => grid.flag(t) & (F.STAR | F.ALL);
  function place(x, y, rows, style, high, pose) {
    const cells = [], feet = [], cols = rows[0].map(() => []);
    let top = grid.h, bottom = -1;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols.length; i++) {
      const t = rows[j][i], a = x + i, b = y + j;
      if (t === null) continue;
      if (t <= 0 || tile(a, b) !== t) return;
      const flags = mask(t);
      if (flags !== 0 && flags !== F.STAR && flags !== F.ALL) return;
      if (flags === F.ALL && !isWallType(grid.tile(a, b, 0)) && !isWallType(grid.tile(a, b, 1))) {
        feet.push([a, b]);
        top = Math.min(top, b);
        bottom = Math.max(bottom, b);
      }
      cells.push([a, b]);
      cols[i].unshift(t);
    }
    // A section painted entirely on masonry belongs to the wall. A
    // one-sided cage or a missing pot foot must not infer new collision.
    const loose = pose === 5 || ['chainedTrunk', 'ritualBench', 'manorChips', 'blackKnight', 'slateWreck'].includes(style);
    const raised = !feet.length;
    if (style === 'dropChain') {
      // This long run is painted over the back of a solid A2 ledge.
      // Hang it on the exposed face, never inside the supporting mass.
      const kind = autotileKind(grid.tile(x, y + 2, 1));
      const course = b => rows[0].every((_, i) => {
        if (!grid.valid(x + i, b)) return false;
        const t = grid.tile(x + i, b, 1);
        return isA2(t) && autotileKind(t) === kind && !grid.anyPassable(x + i, b);
      });
      if (!raised || rows.some(row => row.some(t => mask(t) !== F.STAR)) ||
          !course(y + 2) || !course(y + 3) || !course(y + 4)) return;
      bottom = y + 4;
      while (course(bottom + 1)) bottom++;
      top = bottom;
      for (let i = 0; i < cols.length; i++) {
        if (!isWallType(grid.tile(x + i, y + 1, 0)) || !grid.valid(x + i, bottom + 1)) return;
        feet.push([x + i, bottom]);
      }
    } else if (raised) {
      if (!loose && style !== 'floorLinks') return;
      top = bottom = y + rows.length - 1;
      for (let i = 0; i < cols.length; i++) {
        const flag = style === 'floorLinks' ? F.STAR : 0;
        if (!grid.anyPassable(x + i, bottom) || mask(rows[bottom - y][i]) !== flag ||
            isWallType(grid.tile(x + i, bottom, 0)) || isWallType(grid.tile(x + i, bottom, 1))) return;
        feet.push([x + i, bottom]);
      }
    }
    if (style === 'ironCage' || style === 'cauldron') {
      if (feet.length !== 2 || top !== bottom || bottom !== y + rows.length - 1) return;
    } else if (style === 'silverCasket' && feet.length !== 4 || style === 'floorLinks' && !raised) return;
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style, model: 'scenery', interior: true, pose, high, w: cols.length,
      x: x + (cols.length - 1) / 2, y: (top + bottom) / 2, depth: bottom - top + 1,
      anchor: feet[0], cells, feet, cols, preserveLane: true, onLedge: raised, keepBed: raised,
      flatBase: !raised, foundation: !raised });
  }

  const pair = (x, y, t) => tile(x, y) === t && tile(x + 1, y) === t + 1;
  function cage(x, y) {
    const empty = extra >= 0 && pair(x, y + 1, extra + 6);
    const bars = empty ? extra + 6 : base + 65;
    if (!pair(x, y + 2, bars + 8) || !pair(x, y + 1, bars) || !pair(x, y, base + 57)) return;
    const rows = [base + 57, bars, bars + 8].map(t => [t, t + 1]);
    // Stop at a different drawing. The next cage may have its shadow
    // on the same row as the first link of this one.
    while (extra >= 0 && y > 0) {
      const t = tile(x, y - 1);
      if (![8, 16, 24].includes(t - extra) || !pair(x, y - 1, t) ||
          mask(t) !== F.STAR || mask(t + 1) !== F.STAR) break;
      rows.unshift([t, t + 1]);
      y--;
    }
    if (extra >= 0 && y > 0 && tile(x, y - 1) === base + 82 &&
        tile(x + 1, y - 1) === extra + 17 && mask(extra + 17) === F.STAR) {
      rows.unshift([null, extra + 17]);
      y--;
    }
    place(x, y, rows, 'ironCage', 4.41, empty ? 6 : 57);
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = tile(x, y), k = t - base;
    if (k === 57) cage(x, y);
    else if (shapes.has(k) || extra >= 0 && t === extra + 80) {
      const [style, w, h, high] = shapes.get(k) || ['manorFlail', 4, 4, 3.87];
      place(x, y, Array.from({ length: h }, (_, j) =>
        Array.from({ length: w }, (_, i) => t + i + 8 * j)), style, high, t & 255);
    } else if ([3, 11, 18, 21, 170].includes(k)) {
      place(x, y, [[t]], 'manorChips', k === 170 ? 0.59 : 0.32, k);
    } else if (k === 24 && pair(x, y, t)) {
      const rows = [[t, t + 1], [t + 8, t + 9]];
      if (tile(x + 1, y + 1) !== t + 9) rows.pop();
      place(x, y, rows, 'shackleHeap', 0.81, k);
    } else if (k === 32) place(x, y, [[t]], 'manorChips', 0.32, k);
  }
  // Read from the cages first so their suspension links are never
  // mistaken for the independent chains along a neighbouring passage.
  if (extra < 0) return;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = tile(x, y), k = t - extra;
    if (k === 8) place(x, y, [8, 16, 8, 16, 24].map(a => [extra + a, extra + a + 1]), 'dropChain', 3.26, k);
    if ((k !== 17 && k !== 25) || isWallType(grid.tile(x, y, 0)) ||
        [extra + 16, extra + 24].includes(tile(x - 1, y))) continue;
    if ([-1, 1].some(d => grid.valid(x, y + d) && [17, 25].includes(grid.tile(x, y + d, 2) - extra) &&
        ![16, 24].includes(grid.tile(x - 1, y + d, 2) - extra)))
      place(x, y, [[t]], 'floorLinks', 0.16, k);
  }
}

import { F, isWallType, isA1 } from './tiles.js';

const mask = F.ALL | F.STAR;

// do2 appears as both A5 and B/C. Only the dark green A5 ground is
// shallow water. Its neighbours include a black drop and a lava bed.
export function autumnPool(grid, x, y) {
  const names = grid.tileset.tileset_names;
  if (names[4] !== 'do2' || grid.tile(x, y, 1)) return 0;
  const bed = grid.tile(x, y, 0);
  if (bed === 1628 && !(grid.flag(bed) & mask)) return bed;
  const t = grid.tile(x, y, 2), k = t & 255;
  const rim = k === 88 || k === 89;
  const gap = rim || bed === 1625 ? 2 : 1;
  if (y + gap >= grid.h || grid.tile(x, y + gap, 0) !== 1628 ||
      grid.tile(x, y + gap, 1) || (grid.flag(1628) & mask)) return 0;
  if (!t && !(grid.flag(bed) & mask) && (bed === 1633 || bed === 1625 &&
      grid.tile(x, y + 1, 0) === 1633 && !grid.tile(x, y + 1, 1) && !grid.tile(x, y + 1, 2) &&
      !(grid.flag(1633) & mask))) return 1628;
  if (bed !== 1545 || names[5 + (t >> 8)] !== 'do2' || (grid.flag(t) & mask)) return 0;
  if (rim ? grid.tile(x, y + 1, 2) !== t + 8 || grid.tile(x, y + 1, 0) !== 1545 ||
      grid.tile(x, y + 1, 1) || (grid.flag(t + 8) & mask) : k !== 96 && k !== 97) return 0;
  return 1628;
}

export function autumnSurface(grid, x, y, t) {
  const k = t & 255;
  if (grid.flag(t) & F.STAR) return null;
  if (k === 83 && y + 1 < grid.h && grid.tile(x, y + 1, 2) === t + 8 ||
      k === 91 && y > 0 && grid.tile(x, y - 1, 2) === t - 8) return 'forest cave doorway';
  if (!grid.anyPassable(x, y)) return null;
  if (k <= 4 || k >= 8 && k <= 12 || k >= 16 && k <= 18) return 'autumn trail border';
  if (k === 54 || k === 55 || k === 62 || k === 63 || k === 71 || k === 75) return 'painted root edge';
  if (k === 78 || k === 79 || k === 86 || k === 87) return 'shallow leaf ripples';
  if (grid.tile(x, y, 0) !== 1545) return null;
  if (k === 101 || k >= 64 && k <= 66 || k >= 72 && k <= 74) return 'ravine shadow';
  if (autumnPool(grid, x, y)) return 'forest shoreline';
  return null;
}

export function autumnPieces(grid, pieces, occupied) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  if (!names.includes('do2', 5)) return;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || names[5 + (t >> 8)] !== 'do2' || occupied.has(x + y * w)) continue;
    const k = t & 255;
    function place(style, width, depth, high, radius, flag, fixedBed = false) {
      if (x + width > w || y + depth > h) return;
      const cells = [], cols = [];
      for (let i = 0; i < width; i++) {
        const col = [];
        for (let j = depth - 1; j >= 0; j--) {
          const a = x + i, b = y + j, tile = t + i + j * 8;
          const bed = grid.tile(a, b, 1) || grid.tile(a, b, 0);
          if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== tile ||
              (grid.flag(tile) & mask) !== flag || !bed || isWallType(bed)) return;
          if (fixedBed) {
            // The low corner of the dry ledge shares a drawing with the
            // river edge, but has a blocked A5 stone bed instead of lava.
            if ((grid.flag(bed) & mask) !== F.ALL || (k === 32 ? bed !== 1569 : bed < 2624 || bed >= 2672)) return;
          } else if (isA1(bed) || (grid.flag(bed) & mask) && !(style === 'leafSteps' && bed === 1569)) return;
          cells.push([a, b]);
          col.push(tile);
        }
        cols.push(col);
      }
      for (const [a, b] of cells) occupied.add(a + b * w);
      const low = flag !== F.ALL;
      pieces.push({ style, model: 'scenery', autumn: true, foundation: true, preserveLane: true,
        keepBed: low || fixedBed, flatBase: fixedBed, onLedge: low,
        pose: k + ((x * 3 + y) % 4) * 256, w: width, depth, high, radius, cols,
        x: x + (width - 1) / 2, y: y + (depth - 1) / 2, anchor: cells[0], cells, feet: cells });
    }
    if (k === 76) place('leafDrift', 2, 2, 0.46, 0.67, 0);
    if (k === 94 || k === 102 || k === 103) place('riverStones', 1, 1, 0.83, 0.65, F.ALL);
    if (k >= 56 && k <= 58) place('emberBank', 1, 1, 1.43, 0.74, F.ALL, true);
    if (k === 32 || k === 33) place('emberBank', 1, 1, 1.43, 0.74, F.ALL, k === 32);
    if (k >= 13 && k <= 15) place('leafSteps', 1, 2, 0.2, 0.72, k === 13 ? F.LEFT : k === 15 ? F.RIGHT : 0);
  }
}

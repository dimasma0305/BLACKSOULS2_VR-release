import { tileDrawing } from './tile-drawing.js';
import { LIBRARY_ART } from './scenery-catalog.js';
import { F, isWallSide, isWallType } from './tiles.js';

// Clipped spines, single volumes and the open margin at the bottom
// of the library. Full bookcases and event art have first claim.
const spines = new Set([0, 1, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 23,
  24, 25, 31, 32, 33, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 61, 62, 63]);

export function folioPieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes(LIBRARY_ART)) return;
  const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, LIBRARY_ART, 'folio');
  const star = (x, y) => grid.flag(grid.tile(x, y, 2)) & F.STAR;
  // Read upwards from the binding so that a stack crossing a wall
  // takes the height of its foot, never the height of its painted top.
  for (let y = grid.h - 1; y >= 0; y--) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const bed = grid.tile(x, y, 0);
    if (k === 69 && bed === 1537 && grid.tile(x, y, 1) === 3776 && grid.anyPassable(x, y))
      rect(x, y, k, 1, 1, 'roundStool', 0.73, 0.41, { onLedge: true });
    if (isWallSide(bed)) continue;
    const onLedge = isWallType(bed) || grid.isTableTop(x, y) || grid.anyPassable(x, y);
    if (spines.has(k)) {
      const pattern = [[k]];
      while (pattern.length < 3) {
        const row = y - pattern.length, above = at(x, row);
        if (!spines.has(above) || !(above + 8 === pattern[0][0] ||
            k === 54 && (above === 54 || above === 0) || k === 55 && (above === 55 || above === 1))) break;
        pattern.unshift([above]);
      }
      const n = pattern.length;
      // A cropped star drawing over an aisle must still be passable.
      const ledge = onLedge || !!star(x, y);
      const size = n === 3 && !star(x, y) ? 2 : n > 1 && !star(x, y) ? 1 : 0;
      stamp(x, y - n + 1, pattern, ['books', 'bookPile', 'bookTower'][size],
        [0.57, 1.71, 2.66][size], 0.56, { onLedge: ledge, pose: 0 });
    }
    if (k === 66 && grid.isTableTop(x, y) === grid.isTableTop(x + 1, y))
      rect(x, y, k, 2, 1, 'folioChart', 0.16, 0.55, { onLedge });
    if (k === 64 || k === 89 || k === 81)
      rect(x, y, k, 1, 1, 'folioLeaf', 0.079, 0.43, { onLedge });
    if ([73, 115, 122, 123].includes(k))
      rect(x, y, k, 1, 1, 'scrolls', 0.24, 0.45, { onLedge });
  }
}

export function folioTargets(prop, piece) {
  if (piece.style === 'roundStool') prop.seatHeight = piece.high;
}

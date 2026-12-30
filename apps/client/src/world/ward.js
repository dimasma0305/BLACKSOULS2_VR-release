import { F, isWallSide, isWallType, isWater } from './tiles.js';

export const wardSheet = 'クリミア (4)';

// A machine on a trolley at left, a bed at right. Both reach up
// onto the wall in some rooms. Neither owns a patient's event page.
export function wardPieces(grid, pieces, occupied) {
  const { w, h } = grid;
  const base = (grid.tileset.tileset_names.indexOf(wardSheet, 5) - 5) * 256;
  if (base < 0) return;
  const mask = F.ALL | F.STAR;
  for (let y = 0; y + 2 < h; y++) for (let x = 0; x < w; x++) {
    if (grid.tile(x, y, 2) !== base + 173) continue;
    const edge = x + 1 === w;
    const cut = !edge && [x, x + 1].every(a => !grid.tile(a, y + 2, 2) && isWallType(grid.tile(a, y + 2, 0)));
    const clipped = !edge && !grid.tile(x + 1, y + 2, 2) &&
      (cut || isWallSide(grid.tile(x + 1, y, 0)));
    const columns = [];
    for (let col = 0; col < (edge ? 1 : 2); col++) {
      const a = x + col, bed = col === 1, cells = [], feet = [], tiles = [];
      const rows = (bed ? clipped : cut) ? 2 : 3;
      for (let j = 0; j < rows; j++) {
        const r = y + j, t = base + 173 + col + j * 8;
        const margin = bed && j === 2;
        if (grid.tile(a, r, 2) !== t || occupied.has(a + r * w) ||
            (grid.flag(t) & mask) !== (margin ? 0 : F.ALL)) break;
        const cell = [a, r];
        cells.push(cell);
        tiles.unshift(t);
        if (!margin && (j !== 0 || !isWallSide(grid.tile(a, r, 0)))) feet.unshift(cell);
      }
      if (cells.length !== rows || !feet.length) break;
      // Let flooded wards draw one continuous surface under the legs.
      const flooded = feet.every(([u, v]) => {
        const t = grid.tile(u, v, 0);
        return isWater(t) && !(grid.flag(t) & mask) && !grid.tile(u, v, 1);
      });
      columns.push({ style: bed ? 'clinicCot' : 'ivMonitor', model: 'scenery',
        w: 1, depth: feet.length, x: a, y: (feet[0][1] + feet.at(-1)[1]) / 2,
        cells, feet, anchor: feet[0], cols: [tiles], preserveLane: true,
        keepBed: !flooded, foundation: true, ward: true });
    }
    if (columns.length !== (edge ? 1 : 2)) continue;
    for (const piece of columns) {
      for (const [a, b] of piece.cells) occupied.add(a + b * w);
      pieces.push(piece);
    }
  }
}

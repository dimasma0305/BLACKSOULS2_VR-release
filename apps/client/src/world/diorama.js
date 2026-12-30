import { F, isA2, isWallTop } from './tiles.js';

export const toySheet = 'クイーン・ランド4';

// A miniature town painted on the black board around the castle.
// These single cells are different from the full-size doors below them
// on the same sheet. The four keeps are complete 2 x 2 drawings.
function miniature(k) {
  if (k === 64) return 'toyFence';
  if (k === 65) return 'toyGrove';
  if (k === 66) return 'toyPond';
  if (k === 67) return 'toyMill';
  if (k >= 68 && k <= 75 || k >= 81 && k <= 83) return 'toyHouse';
  if (k >= 76 && k <= 79) return 'toyTerrace';
  if (k === 80 || [171, 173, 184, 186].includes(k)) return 'toyKeep';
  if (k >= 84 && k <= 87) return 'toyChapel';
}

export function dioramaPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (!names.includes(toySheet) && !names.includes('VXTileE') && !names.includes('VXTileC')) return;
  const at = (x, y) => x + y * grid.w;
  const flags = t => grid.flag(t) & (F.ALL | F.STAR);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const tile = grid.tile(x, y, 2), sheet = names[5 + (tile >> 8)], k = tile & 255;
    if (!tile || occupied.has(at(x, y))) continue;
    const bed = grid.tile(x, y, 0), layer = grid.tile(x, y, 1);
    // Isolated pairs of ridge shingles line the arcade's open approaches.
    // Preserve the original chevron as shallow slate inlay. A longer roof,
    // an adjacent course, a ledge or a blocking tile rules out this fit.
    if (sheet === 'VXTileC' && k === 2 && bed === 1571 && !layer) {
      const cells = [[x, y], [x, y + 1]];
      if (grid.tile(x, y + 2, 2) === tile + 16 || !cells.every(([a, b], j) =>
        grid.valid(a, b) && !occupied.has(at(a, b)) && grid.tile(a, b, 2) === tile + j * 8 &&
        flags(tile + j * 8) === F.STAR && grid.tile(a, b, 0) === bed && !grid.tile(a, b, 1) &&
        grid.anyPassable(a, b) && !grid.tile(a - 1, b, 2) && !grid.tile(a + 1, b, 2))) continue;
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'slateInlay', model: 'scenery', w: 1, depth: 2, x, y: y + 0.5, cells,
        feet: cells, anchor: cells[0], cols: [[tile + 8, tile]], diorama: true,
        preserveLane: true, keepBed: true });
      continue;
    }
    if (flags(tile) !== F.ALL) continue;
    if (sheet === toySheet) {
      const style = miniature(k);
      if (!style || !isWallTop(bed) || layer) continue;
      const w = k < 128 ? 1 : 2, cells = [], cols = [];
      for (let u = 0; u < w; u++) {
        const col = [];
        for (let v = w - 1; v >= 0; v--) {
          const a = x + u, b = y + v, t = tile + u + v * 8;
          if (!grid.valid(a, b) || grid.tile(a, b, 2) !== t || flags(t) !== F.ALL ||
              grid.tile(a, b, 0) !== bed || grid.tile(a, b, 1) || occupied.has(at(a, b))) break;
          cells.push([a, b]);
          col.push(t);
        }
        cols.push(col);
      }
      if (cells.length !== w * w) continue;
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style, model: 'scenery', x: x + (w - 1) / 2, y: y + (w - 1) / 2,
        w, depth: w, cells, feet: cells, cols, pose: k, anchor: cells[0],
        foundation: true, keepBed: true, preserveLane: true, diorama: true,
        boardFloor: bed >= 6800 && bed < 6848 && !flags(bed), onLedge: bed < 6800 || bed >= 6848 || !!flags(bed) });
    } else if (sheet === 'VXTileE' && k === 201 && bed === 1571 && y >= 2) {
      // A free-standing arcade pier. The same drawing under a lintel
      // or in an A1/A4 wall is structural and belongs to that wall.
      const cells = [[x, y], [x, y - 1], [x, y - 2]];
      if (grid.tile(x, y - 3, 2) === tile - 24 || flags(bed) ||
          !cells.every(([a, b], j) => grid.tile(a, b, 2) === tile - 8 * j &&
            flags(tile - 8 * j) === F.ALL && grid.tile(a, b, 0) === bed &&
            !grid.tile(a, b, 1) && !occupied.has(at(a, b)))) continue;
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'arcadePier', model: 'scenery', w: 1, depth: 3, x, y: y - 1, cells,
        feet: cells, anchor: cells[1], cols: [[tile, tile - 8, tile - 16]], diorama: true,
        preserveLane: true, keepBed: true, foundation: true });
    } else if (sheet === 'VXTileE' && k === 112 && isA2(bed)) {
      // The first row clips the handle. Elsewhere require both halves.
      if (y && (grid.tile(x, y - 1, 2) !== tile - 8 || !(flags(tile - 8) & F.STAR) ||
          occupied.has(at(x, y - 1)))) continue;
      const cells = y ? [[x, y], [x, y - 1]] : [[x, y]];
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'reefPick', model: 'scenery', w: 1, depth: 1, x, y, cells,
        feet: [[x, y]], anchor: [x, y], cols: [cells.map(([a, b]) => grid.tile(a, b, 2))],
        diorama: true, preserveLane: true, keepBed: true, foundation: true, onLedge: !!(flags(layer || bed) & F.ALL) });
    }
  }
}

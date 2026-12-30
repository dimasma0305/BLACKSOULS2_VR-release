import { F, isA2, isWallSide } from './tiles.js';

// The castle artist projects the arcade down over the lane, but the
// guards up over the wall. Only the blocked floor cells own the model.
export function palacePieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names, { w, h } = grid;
  if (!names.includes('tilec_interior') && !names.includes('VXTileE')) return;
  const mask = F.ALL | F.STAR;
  const floor = t => isA2(t) && !(grid.flag(t) & mask);
  const pond = t => t === 1589 || t >= 2624 && t < 2672;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tile = grid.tile(x, y, 2), k = tile & 255, sheet = names[5 + (tile >> 8)];
    if (!tile || occupied.has(x + w * y) || (sheet !== 'tilec_interior' && sheet !== 'VXTileE')) continue;
    const next = grid.tile(x, y + 1, 2) - tile + k;
    function claim(style, frames, bed, first = 0, end = frames.length, star = () => false) {
      if (y + frames.length > h) return;
      const cells = [], col = [];
      for (let j = 0; j < frames.length; j++) {
        const r = y + j, t = tile - k + frames[j];
        if (occupied.has(x + w * r) || grid.tile(x, r, 2) !== t || grid.tile(x, r, 1) ||
            (grid.flag(t) & mask) !== (star(j) ? F.STAR : F.ALL) || !bed(grid.tile(x, r, 0), j)) return;
        cells.push([x, r]);
        col.push(t);
      }
      const feet = cells.slice(first, end).reverse();
      for (const [, r] of cells) occupied.add(x + w * r);
      pieces.push({ style, model: 'scenery', w: 1, depth: feet.length, x, y: y + (first + end - 1) / 2,
        cells, feet, anchor: feet[0], cols: [col.reverse()], pose: k, preserveLane: true,
        keepBed: true, foundation: true, palace: true });
    }
    if (sheet === 'tilec_interior') {
      if (k === 47 || k === 71) {
        // The last pair in the dream is clipped at the edge of the map.
        const frames = y + 2 === h ? [k, k + 8] : [k, k + 8, k + 16];
        claim('palaceGuard', frames, floor, 1, frames.length, j => j === 0);
      } else if (k === 95) {
        claim('palaceGuard', [95, 103, 111], (t, j) => j < 2 ? isWallSide(t) : floor(t), 2);
      } else if (k >= 129 && k <= 131) {
        claim('vaultBay', [k, k + 8, k + 16, k + 24], floor, 0, 1, j => j > 0);
      }
    } else if (k === 177 && next === 185) {
      claim('pondBastion', y + 3 === h ? [177, 185, 193] : [177, 185, 193, 201], pond);
    } else if (k === 209 || k === 177 && next === 209) {
      claim('pondReturn', [k], pond);
    } else if (k === 177 && (next === 179 || next === 180)) {
      claim('pondPier', [k, next, next + 8, next + 16], pond);
    } else if (k === 179 || k === 180) {
      claim('pondPier', [k, k + 8, k + 16], pond);
    }
  }
}

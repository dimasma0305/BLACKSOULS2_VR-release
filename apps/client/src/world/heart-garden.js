import { F, isWallSide, isWallTop } from './tiles.js';

export const heartSheet = '心臓の庭園2';

// Fixed ornaments only. A Card Knight or other event sharing this cell
// keeps its own sprite, AI, switch conditions and combat result.
const plants = new Map([
  [55, 'mineAmber'], [71, 'mineCyan'], [89, 'candyTree'], [93, 'cardTree'],
  [209, 'roseSwirl'], [210, 'scarletButton'], [212, 'orangeSwirl'],
  [214, 'blueSwirl'], [225, 'rainbowSwirl'],
]);

export function heartPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(heartSheet, 5) - 5;
  if (slot < 0) return;
  const at = (x, y) => x + y * grid.w;
  for (let top = 0; top < grid.h; top++) for (let left = 0; left < grid.w; left++) {
    const tile = grid.tile(left, top, 2), k = tile & 255;
    if (!tile || tile >> 8 !== slot || occupied.has(at(left, top))) continue;
    // The outer hedges crop drawings at the map boundary. Require the
    // complete in-bounds rectangle, including a real blocked centre.
    const hem = !top && k >= 136 && k <= 143;
    const card = hem || k >= 128 && k <= 198 && k % 16 < 8;
    const trimmed = !left && k === 94;
    const tree = trimmed || k === 89 || k === 93;
    const bed = k >= 227 && k <= 230 || k >= 242 && k <= 247;
    const style = card ? 'gardenCard' : bed ? 'capBorder' : plants.get(trimmed ? 93 : k);
    if (!style) continue;
    const w = tree ? Math.min(trimmed ? 2 : 3, grid.w - left) : 1;
    const h = tree ? Math.min(4, grid.h - top) :
      hem ? 1 : k === 192 && grid.tile(left, top + 2, 2) === tile + 16 ? 3 : 2;
    const centre = tree && !trimmed ? 1 : 0;
    const cells = [], feet = [], cols = [];
    let anchor;
    for (let u = 0; u < w; u++) {
      const col = [];
      for (let v = h - 1; v >= 0; v--) {
        const x = left + u, y = top + v, t = tile + u + 8 * v;
        if (grid.tile(x, y, 2) !== t || occupied.has(at(x, y))) break;
        const flag = grid.flag(t) & (F.ALL | F.STAR);
        if (flag === F.ALL) {
          feet.push([x, y]);
          if (u === centre && !anchor) anchor = [x, y];
        } else if (flag !== F.STAR) break;
        col.push(t);
        cells.push([x, y]);
      }
      cols.push(col);
    }
    if (!anchor || cells.length !== w * h) continue;
    const lower = ([x, y]) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
    const root = lower(anchor);
    if (!root || isWallSide(root)) continue;
    // A hedge top has walkable autotile flags even when the mesh raises
    // it two tiles. Leave its blocked footprint and damage batch intact.
    const onLedge = isWallTop(root) || !!(grid.flag(root) & F.ALL);
    for (const p of cells) occupied.add(at(...p));
    pieces.push({ style, model: 'scenery', x: anchor[0], y: card || bed ? top + (h - 1) / 2 : anchor[1],
      w, depth: 1, anchor, cells, cols, feet, pose: card ? 1 + k % 8 : bed ? 1 + k % 3 : 0,
      onLedge, preserveLane: true, keepBed: onLedge, tree });
  }
}

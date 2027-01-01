import { F, isWater, isWallTop, isWallSide } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

export const coveSheet = 'PirateShipInv-Cove';

const scatter = {
  5: ['coveSpire', 0.45, 0.36],
  6: ['coveShingle', 0.149, 0.41],
  13: ['coveShingle', 0.19, 0.41],
  14: ['coveShingle', 0.218, 0.41],
  93: ['coveEmbers', 0.242, 0.46],
  101: ['coveBoards', 0.128, 0.51],
  234: ['coveMooring', 0.466, 0.25],
};

export function covePieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  // Hold and cabin drawings with the same chest and locker frames use
  // their own layout and passage rules.
  if (!names.includes(coveSheet, 5) || names.includes('PirateShipInsideE', 5)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, coveSheet, 'cove');
  const mask = (x, y) => grid.flag(grid.tile(x, y, 2)) & (F.ALL | F.STAR);
  const free = (x, y) => !mask(x, y) && grid.anyPassable(x, y);
  const wall = (x, y) => isWallSide(grid.tile(x, y, 0));
  const loose = { onLedge: true };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const lower = grid.tile(x, y, 0), upper = grid.tile(x, y, 1);
    if (scatter[k] && free(x, y) && !wall(x, y)) {
      rect(x, y, k, 1, 1, ...scatter[k], loose);
      // On the painted seabed the walkable drawing is the only nonzero
      // tile. Keep its floor height when the little stones are struck.
      if (!lower && !upper) pieces.at(-1).parallaxFloor = true;
    } else if ((k === 37 || k === 45) && free(x, y) && free(x + 1, y)) {
      rect(x, y, k, 2, 1, 'coveShingle', 0.18, 0.48, loose);
    } else if (k >= 20 && k <= 22 && mask(x, y) === F.STAR && mask(x, y + 1) === F.ALL) {
      rect(x, y, k, 1, 2, 'coveSpire', k === 21 ? 2.12 : 1.67, 0.53);
    } else if (k === 35 && mask(x, y) === F.ALL && mask(x + 1, y) === F.ALL &&
        mask(x, y + 1) === F.ALL && mask(x + 1, y + 1) === F.ALL && wall(x, y) === wall(x + 1, y)) {
      // Some boulders meet a wall partway up, others span two floor rows.
      const depth = wall(x, y) ? 1 : 2;
      if (rect(x, y, k, 2, 2, 'coveBoulder', 1.48, 0.67, { depth })) pieces.at(-1).flatBase = true;
    } else if (k === 224 && mask(x, y) === F.STAR && mask(x, y + 1) === F.ALL) {
      rect(x, y, k, 1, 2, 'coveBanner', 2.46, 0.32);
    } else if (k === 246 && mask(x, y) === F.STAR && mask(x + 1, y) === F.STAR &&
        mask(x, y + 1) === F.ALL && mask(x + 1, y + 1) === F.ALL) {
      rect(x, y, k, 2, 2, 'coveRaft', 0.57, 0.68);
    } else if (mask(x, y) === F.ALL && !wall(x, y)) {
      if ([53, 61, 69].includes(k) && mask(x + 1, y) === F.ALL)
        rect(x, y, k, 2, 1, 'coveChest', 1.21, 0.61);
      else if (k === 90) rect(x, y, k, 1, 1, 'rumCask', 1.168, 0.49);
      else if (k === 97 && mask(x + 1, y) === F.ALL && isWater(lower) && upper)
        rect(x, y, k, 2, 1, 'coveRope', 0.31, 0.61);
      else if (k === 220 && isWallTop(lower) &&
          [0, 1, 2].every(i => [0, 1].every(j => mask(x + i, y + j) === F.ALL &&
          isWallTop(grid.tile(x + i, y + j, 0)))))
        rect(x, y, k, 3, 2, 'coveDinghy', 1.15, 0.65, { depth: 2, onLedge: true });
      else if ((k === 94 || k === 102) && !upper && (lower === 1569 || isWater(lower))) {
        rect(x, y, k, 1, 1, k === 94 ? 'castaway' : 'sailorBones', 0.569, 0.43, loose);
        // The blocked sand continues along the cavern edge. Its passage
        // flag stays, but a bare patch must not turn into a three-high pier.
        if (lower === 1569) pieces.at(-1).flatBase = true;
      }
    }
  }
}

export function coveTargets(prop, piece) {
  const { style, x, y, high, radius } = piece;
  if (style === 'coveBanner') prop.targets = [[x - 0.29, y, 0, 1.3, 0.16], [x, y, 1.3, high, 0.53]];
  if (style === 'coveSpire' && piece.pose !== 5)
    prop.targets = [[x, y, 0, high * 0.49, radius], [x, y, high * 0.49, high, 0.25]];
  if (style === 'coveDinghy') {
    prop.targets = [];
    for (const dx of [-1, 0, 1]) for (const sign of [-1, 1])
      prop.targets.push([x + dx, y + (dx ? 0.236 : 0.38) * sign, 0, dx ? high : 0.85, dx ? 0.51 : 0.62]);
  }
}

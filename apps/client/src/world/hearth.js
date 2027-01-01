import { F, isWallType, isWater } from './tiles.js';

const single = {
  53: ['hearthBottles', 1.28, 0.58],
  61: ['hearthBottles', 1.64, 0.58],
  69: ['hearthShelf', 2.14, 0.61],
  116: ['hearthFlowers', 1.57, 0.49],
  174: ['hearthEasel', 1.83, 0.51],
  185: ['hearthVessel', 0.97, 0.32],
  201: ['hearthBarrel', 1.32, 0.59],
  203: ['hearthBrazier', 1.46, 0.51],
  207: ['hearthRock', 0.94, 0.56],
  210: ['hearthBucket', 0.88, 0.34],
  211: ['hearthBasket', 0.79, 0.48],
  219: ['hearthLion', 1.32, 0.5],
  221: ['hearthRuin', 1.47, 0.51],
  222: ['hearthStone', 0.61, 0.47],
  224: ['hearthCrate', 1.16, 0.61],
  242: ['hearthSack', 1.03, 0.61],
  248: ['hearthSack', 1.18, 0.48],
};

export function hearthPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('Inside_B', 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, key = (a, b) => a + grid.w * b;
  const wall = (a, b) => isWallType(grid.tile(a, b, 0)) || isWallType(grid.tile(a, b, 1));
  const floor = (a, b) => grid.tile(a, b, 1) || grid.tile(a, b, 0);
  const at = (a, b) => {
    if (!grid.valid(a, b) || occupied.has(key(a, b))) return -1;
    const t = grid.tile(a, b, 2);
    return t && (t & ~255) === base ? t - base : -1;
  };
  const flag = k => grid.flag(base + k) & (F.STAR | F.ALL);
  function place(x, y, pose, [style, high, radius], { rows = 1, w = 1, depth = 1,
    raised = false, shift = 0, anchor = [x, y] } = {}) {
    const cells = [], feet = [], cols = [];
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = 0; j < rows; j++) {
        const a = x + i, b = y - j;
        cells.push([a, b]);
        if (j < depth) feet.push([a, b]);
        col.push(grid.tile(a, b, 2));
        occupied.add(key(a, b));
      }
      cols.push(col);
    }
    pieces.push({ model: 'scenery', interior: true, hearth: true, style, high, radius, pose, w, depth,
      x: x + (w - 1) / 2, y: y - (depth - 1) / 2 + shift, anchor, feet, cells, cols,
      preserveLane: true, flatBase: !raised, foundation: !raised, keepBed: raised, onLedge: raised,
      standKey: 'hearth:' + cells[0] });
  }
  // Work from the feet so clipped pictures do not swallow unrelated
  // shelves, wall fittings or neighbouring event pages.
  for (let y = grid.h - 1; y >= 0; y--) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || wall(x, y)) continue;
    const bed = floor(x, y), mask = flag(k);
    if (!bed) {
      // A single row of grilles closes the north lip of two rooms.
      // The blank map behind it must stay empty when the bars break.
      if (k >= 245 && k <= 247 && mask === F.ALL && grid.valid(x, y + 1) &&
          floor(x, y + 1) && !wall(x, y + 1))
        place(x, y, k, ['hearthGrille', 2.48, 0.69], { raised: true, anchor: [x, y + 1], shift: 0.48 });
      continue;
    }
    if (!mask && grid.anyPassable(x, y)) {
      // The real ladder flight still owns the climb. Only the end
      // knots lie on this floor, or a loose rope ladder on map 4.
      if (k === 22 && grid.isLadder(x, y) && grid.isLadder(x, y - 1) && at(x, y - 1) === 14)
        place(x, y, k, ['hearthLadder', 0.129, 0.58], { raised: true, shift: -0.27 });
      if (k === 29) place(x, y, k, ['hearthRope', 0.129, 0.62], { raised: true });
      if (k === 185) place(x, y, k, single[k], { raised: true, shift: -0.26 });
      continue;
    }
    if (mask !== F.ALL) continue;
    const upper = at(x, y - 1);
    if (k === 234 && at(x + 1, y) === 235 && upper === 226 && at(x + 1, y - 1) === 227 &&
        flag(235) === F.ALL && flag(226) === F.STAR && flag(227) === F.STAR &&
        wall(x, y - 1) && wall(x + 1, y - 1) && !wall(x + 1, y) && floor(x + 1, y))
      place(x, y, k, ['hearthFruit', 1.25, 0.67], { w: 2, rows: 2 });
    else if (k === 79 && upper === 71 && flag(71) === F.ALL && wall(x, y - 1))
      place(x, y, k, ['hearthShelf', 2.14, 0.61], { rows: 2 });
    else if ((k === 63 || k === 153) && upper === k - 8 && flag(upper) === F.ALL &&
        floor(x, y - 1) && !wall(x, y - 1))
      place(x, y, k, k === 63 ? ['hearthShelf', 2.14, 0.65] : ['hearthCurtain', 2.51, 0.59],
        { rows: 2, depth: 2 });
    else if ((k === 214 && upper === 206 || k === 252 && upper === 245) && flag(upper) === F.STAR &&
        floor(x, y - 1) && !wall(x, y - 1))
      place(x, y, k, k === 214 ? ['hearthPillar', 2.68, 0.53] : ['hearthGrille', 2.48, 0.65], { rows: 2 });
    else if (single[k] && k !== 185) {
      // Other matched cabinets have already been claimed by scenery.
      // The remaining rack halves stand on a ledge or in shallow water.
      // Consecutive boards use the shared fence builder and its paired
      // break ranges. Only the isolated crate is a freestanding prop.
      if (k === 224 && (at(x - 1, y) === k || at(x + 1, y) === k)) continue;
      const raised = (grid.flag(bed) & F.ALL) === F.ALL;
      if (k === 53 && !raised || k === 61 && !isWater(bed) || k === 174 && !(raised && isWater(bed))) continue;
      place(x, y, k, single[k], { raised });
    }
  }
}

export function hearthTargets(prop, piece) {
  const { style, pose, x, y, high, radius } = piece;
  if (piece.onLedge) prop.targets = [[x, y, 0, high, radius]];
  if (style === 'hearthGrille' && pose !== 252) prop.supports = [piece.anchor];
  if (style === 'hearthFlowers') prop.targets = [[x, y, 0, 0.81, radius], [x, y, 0.81, high, 0.29]];
}

import { F, isWallSide, isWallTop } from './tiles.js';

export const azureSheet = '地中海Tile_B';

export function azureSurface(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== azureSheet || !grid.anyPassable(x, y)) return null;
  const k = t & 255, mask = grid.flag(t) & (F.ALL | F.STAR);
  if (mask === F.STAR && k === 11) return 'window light';
  if (!mask && (k >= 197 && k <= 203 || k >= 205 && k <= 211 ||
      k >= 216 && k <= 218 || k >= 224 && k <= 226)) return 'woven rug';
  return null;
}

// These columns overlap walls, floor tiles and occasionally the void behind
// a terrace. Match the complete drawing before choosing its load-bearing rows.
const cupboards = [
  [128, 136, 144, 152], [129, 137, 145, 153], [131, 137, 145, 153],
  [128, 136, 144], [129, 137, 145], [130, 136, 144],
  [156, 138, 146], [156, 139, 147], [154, 160, 168], [155, 161, 169],
  [157, 165, 168], [158, 166, 169], [154, 162, 170], [155, 163, 171],
  [156, 164, 172], [157, 165, 173], [158, 166, 174], [159, 167, 175],
  [154, 173], [155, 174],
];
const small = {
  7: ['azureLamp', 0.77, 0.23],
  14: ['azureFrame', 0.69, 0.39],
  22: ['cushion', 0.237, 0.39],
  133: ['azurePot', 0.74, 0.35],
  180: ['azureFruit', 0.42, 0.42],
};

export function azurePieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(azureSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, key = (a, b) => a + grid.w * b;
  const at = (a, b) => {
    if (!grid.valid(a, b) || occupied.has(key(a, b))) return -1;
    const t = grid.tile(a, b, 2);
    return t && (t & ~255) === base ? t - base : -1;
  };
  const flag = k => grid.flag(base + k) & (F.STAR | F.ALL);
  const wall = (x, y) => isWallSide(grid.tile(x, y, 0));
  const counter = (x, y) => !!(grid.flag(grid.tile(x, y, 1)) & F.COUNTER);

  // The shared catalogue already owns some feet. Extend those owners instead
  // of leaving flowers above a broken pot or painted shadows on the floor.
  for (const p of pieces) {
    if (p.style === 'planter' && p.cells.length === 1) {
      const [[x, y]] = p.cells, k = at(x, y - 1);
      if (k < 140 || k > 143 || flag(k) !== F.STAR || grid.tile(x, y, 2) !== base + k + 8) continue;
      occupied.add(key(x, y - 1));
      p.cells.push([x, y - 1]);
      p.cols[0].push(base + k);
      Object.assign(p, { style: 'azurePlanter', pose: k, high: 1.42, radius: 0.4, azure: true,
        interior: true, preserveLane: true, anchor: [x, y], standKey: 'azure:' + p.cells[0] });
    } else if (p.style === 'seaTable' && p.w === 3) {
      const [x, y] = p.feet[0];
      if (!p.cols.every((col, i) => col[0] === base + 58 + i && at(x + i, y + 1) === 66 + i &&
          !flag(66 + i) && grid.anyPassable(x + i, y + 1))) continue;
      p.cols.forEach((col, i) => {
        occupied.add(key(x + i, y + 1));
        p.cells.push([x + i, y + 1]);
        col.unshift(base + 66 + i);
      });
      p.preserveLane = true;
    }
  }

  function place(x, y, pose, [style, high, radius], { rows = 1, w = 1, depth = 1,
    raised = false, shift = 0, tail = 0 } = {}) {
    const cells = [], feet = [], cols = [];
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = -tail; j < rows; j++) {
        const a = x + i, b = y - j;
        cells.push([a, b]);
        if (j >= 0 && j < depth) feet.push([a, b]);
        col.push(grid.tile(a, b, 2));
        occupied.add(key(a, b));
      }
      cols.push(col);
    }
    pieces.push({ model: 'scenery', interior: true, azure: true, style, high, radius, pose, w, depth,
      x: x + (w - 1) / 2, y: y - (depth - 1) / 2 + shift, anchor: feet[0], feet, cells, cols,
      preserveLane: true, flatBase: !raised, foundation: !raised, keepBed: raised, onLedge: raised,
      standKey: 'azure:' + feet[0] });
  }
  for (let y = grid.h - 1; y >= 0; y--) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y), bed = grid.tile(x, y, 0);
    if (k < 0 || !bed || wall(x, y)) continue;
    // On the southern cutaway only the crowns of these props were painted.
    // Set their shallow backs against the wall without closing the aisle.
    if (flag(k) === F.STAR && isWallTop(grid.tile(x, y + 1, 0)) && grid.anyPassable(x, y)) {
      const rim = { raised: true, shift: 0.32 };
      if ([154, 155, 157, 158].includes(k)) place(x, y, k, ['azureCabinet', 2.32, 0.5], rim);
      if (k === 79) place(x, y, k, ['azurePlanter', 1.42, 0.33], rim);
      if (k === 33) place(x, y, k, ['azureLamp', 1.8, 0.26], rim);
      continue;
    }
    if (flag(k) !== F.ALL) continue;
    const upper = at(x, y - 1), raised = counter(x, y) || isWallTop(bed);
    const column = cupboards.find(seq => seq.at(-1) === k &&
      seq.every((f, j) => at(x, y + j + 1 - seq.length) === f));
    if (column) {
      let depth = 1;
      while (depth < column.length && !wall(x, y - depth) && grid.tile(x, y - depth, 0) &&
        flag(column.at(-1 - depth)) === F.ALL) depth++;
      const side = column[0] < 132;
      place(x, y, side ? column[0] : k, [side ? 'azureWardrobe' : 'azureCabinet', 2.32, 0.67],
        { rows: column.length, depth, raised });
    } else if (k >= 193 && k <= 196 && upper === k - 8 && wall(x, y - 1)) {
      place(x, y, k, k <= 194 ? ['azureSink', 1.46, 0.68] : ['azureHob', 1.31, 0.68], { rows: 2 });
    } else if (k === 48 && at(x + 1, y) === 49 && flag(49) === F.ALL &&
        at(x, y + 1) === 56 && at(x + 1, y + 1) === 57 && !flag(56) && !flag(57) &&
        grid.anyPassable(x, y + 1) && grid.anyPassable(x + 1, y + 1)) {
      place(x, y, k, ['azureTable', 0.85, 0.68], { w: 2, tail: 1 });
    } else if (k === 80 && upper === 77 && flag(upper) === F.STAR) {
      place(x, y, upper, ['sofaBay', 1.153, 0.68], { rows: 2 });
    } else if ((k === 87 || k === 103 || k === 41) && upper === k - 8 && flag(upper) === F.STAR) {
      place(x, y, k, k === 41 ? ['azureLamp', 1.8, 0.3] : ['azurePlanter', 1.42, 0.4], { rows: 2, raised });
    } else if ([55, 61, 62, 63, 69, 70, 71].includes(k)) {
      // The terrace has dishes but no counter layer. Supply a small
      // matching stand there. Real counters keep their own top and damage.
      const h = k >= 69 ? 0.36 : 0.16;
      place(x, y, raised ? k : k + 256, ['azureCup', h + (raised ? 0 : 0.85), 0.43], { raised });
    } else if (small[k]) place(x, y, k, small[k], { raised });
  }
}

export function azureTargets(prop, piece) {
  const { x, y, high, radius } = piece;
  if (piece.onLedge) prop.targets = [[x, y, 0, high, radius]];
}

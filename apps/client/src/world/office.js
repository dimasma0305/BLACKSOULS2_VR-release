import { F, isWallType } from './tiles.js';

export const officeSheet = 'クリミア (3)';

// Both rugs can have actors standing on them. Keep the painted floor in
// all nine (or six) cells, including the fringe, without creating a stand.
export function officeRug(grid, x, y, t) {
  if (!(t > 0 && t < 1024) || grid.tileset.tileset_names[5 + (t >> 8)] !== officeSheet) return false;
  const k = t & 255, start = k < 192 ? 168 : 192, rows = start === 168 ? 3 : 2;
  const i = k % 8, j = (k - start) >> 3;
  if (i > 2 || j < 0 || j >= rows) return false;
  for (let dy = 0; dy < rows; dy++) for (let dx = 0; dx < 3; dx++) {
    const a = x + dx - i, b = y + dy - j, tile = t - k + start + 8 * dy + dx;
    if (!grid.valid(a, b) || grid.tile(a, b, 2) !== tile || grid.flag(tile) & (F.ALL | F.STAR)) return false;
  }
  return 'library rug';
}

// First frame -> style, width, rows, model height, target radius, projected rows.
// A projected row belongs to the drawing but doesn't supply a collision foot.
const drawings = {
  40: ['officeSofa', 2, 1, 1.17, 0.61],
  42: ['officeSofa', 2, 1, 1.17, 0.61],
  50: ['officeSofa', 1, 2, 1.17, 0.61],
  51: ['officeSofa', 1, 2, 1.17, 0.61],
  53: ['officeSofa', 1, 2, 1.17, 0.61],
  62: ['officeSofa', 2, 1, 1.17, 0.61],
  64: ['officeChair', 1, 1, 1.14, 0.48],
  65: ['officeChair', 1, 1, 1.14, 0.48],
  67: ['officeChair', 1, 1, 1.14, 0.48],
  69: ['officeSofa', 1, 2, 1.17, 0.61],
  70: ['officeWheelchair', 1, 1, 1.13, 0.57],
  74: ['officeSofa', 2, 1, 1.17, 0.61],
  82: ['officeDesk', 2, 1, 0.87, 0.64],
  86: ['officeChair', 1, 1, 1.14, 0.48],
  87: ['officeChair', 1, 1, 1.14, 0.48],
  93: ['officeDesk', 1, 2, 0.87, 0.64],
  94: ['officeChair', 1, 2, 1.14, 0.48, 1],
  95: ['officeChair', 1, 2, 1.14, 0.48, 1],
  128: ['officeCabinet', 1, 2, 2.11, 0.43],
  130: ['officeBed', 2, 3, 1.34, 0.7],
  213: ['officeStand', 1, 1, 0.87, 0.58],
  243: ['officeTable', 5, 2, 0.91, 0.72],
};

export function officePieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(officeSheet, 5);
  if (layer < 5) return;
  const offset = (layer - 5) * 256, index = (x, y) => x + grid.w * y;
  scan: for (let n = 0; n < grid.w * grid.h; n++) {
    const x = n % grid.w, y = (n - x) / grid.w, k = grid.tile(x, y, 2) - offset;
    if (!drawings[k] || occupied.has(n)) continue;
    const [style, w, rows, high, radius, projection = 0] = drawings[k];
    const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
    const wall = style === 'officeCabinet';
    for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, tile = offset + k + 8 * j + i;
      if (!grid.valid(a, b) || occupied.has(index(a, b)) || grid.tile(a, b, 2) !== tile) continue scan;
      const base = grid.tile(a, b, 0);
      if (!(base || grid.tile(a, b, 1)) || isWallType(base) !== wall) continue scan;
      if (j < projection) {
        if (!(grid.flag(tile) & F.STAR)) continue scan;
      } else {
        if ((grid.flag(tile) & (F.ALL | F.STAR)) !== F.ALL) continue scan;
        feet.push([a, b]);
      }
      cells.push([a, b]);
      cols[i].unshift(tile);
    }
    // The narrow cabinet backs onto a real wall. Sample its base in the
    // room, keeping both masonry cells and the lane beside it untouched.
    if (wall && !feet.every(([a, b]) => grid.valid(a + 1, b) && grid.anyPassable(a + 1, b))) continue;
    const anchor = wall ? [x + 1, y + 1] : feet[Math.floor(feet.length / 2)], depth = rows - projection;
    for (const cell of cells) occupied.add(index(...cell));
    pieces.push({ style, pose: k, w, depth, high, radius, model: 'scenery', interior: true, office: true,
      x: x + (wall ? 0.5 : (w - 1) / 2), y: y + projection + (depth - 1) / 2, cols, cells, feet, anchor,
      preserveLane: true, flatBase: !wall, foundation: true, onLedge: wall, keepBed: wall,
      standKey: 'office:' + cells[0] });
  }
}

export function officeTargets(prop, piece) {
  const { style, feet, high, radius, x, y } = piece;
  if (style === 'officeChair' || style === 'officeWheelchair' || style === 'officeSofa') prop.seatHeight = 0.54;
  if (style === 'officeCabinet') prop.targets = feet.map(([a, b]) => [a + 0.57, b, 0, high, radius]);
  // A straight strike down the middle can miss every tile-centred
  // cylinder. Cover the seams without widening the outer hit boxes.
  if (feet.length === 2) prop.targets.push([style === 'officeCabinet' ? x + 0.07 : x, y, 0, high, radius]);
  if (style === 'officeTable') for (let i = -2; i <= 2; i++)
    prop.targets.push([x + i, y, 0.56, high, 0.76]);
  if (style === 'officeBed') for (let i = -1; i <= 1; i++)
    prop.targets.push([x, y + i, 0.22, i === -1 ? high : 0.98, radius]);
}

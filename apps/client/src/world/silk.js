import { F, isWallType } from './tiles.js';

export const silkSheet = '781c035dc5496cbcb657bcf6614820cd_7de2f85da276dda46891a8622757a406';
export const gardenSheet = 'B_おばけ改編③';
export const silkArt = name => name === silkSheet || name === gardenSheet;
const mask = F.ALL | F.STAR;
const lilies = new Set([192, 193, 194, 200, 201, 202, 208, 209]);

// Only a connected drawing containing lilies is a pond. The very same
// black autotile is also used for dry holes in other dungeon rooms.
// Return the original blue bed or the matching A1 shore shape. Zero keeps
// the stone apron or dry pit art at ground level, out of the wall builder.
export function gardenBasins(grid) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const cells = new Map();
  if (!names.includes(gardenSheet)) return cells;
  const rim = names[1] === 'A2_おばけ改編①' && names[0] === 'Outside_A1';
  const blue = names[4] === 'A5_おばけ改変③';
  function surface(x, y) {
    const a = grid.tile(x, y, 0), b = grid.tile(x, y, 1);
    if (rim && b >= 3824 && b < 3872 && (grid.flag(b) & mask) === F.ALL) return 2048 + b - 3824;
    if (!blue || b || (grid.flag(a) & mask) !== F.ALL) return;
    if (a >= 1656 && a <= 1658) return a;
    if (a >= 1632 && a <= 1650 && (a & 7) <= 2) return 0;
  }
  const pending = [];
  function visit(x, y) {
    const i = x + y * w;
    if (x < 0 || y < 0 || x >= w || y >= h || cells.has(i)) return;
    const bed = surface(x, y);
    if (bed === undefined) return;
    cells.set(i, bed);
    pending.push(i);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2);
    if (lilies.has(t & 255) && names[5 + (t >> 8)] === gardenSheet) visit(x, y);
  }
  for (const i of pending) {
    const x = i % w, y = Math.floor(i / w);
    visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
  }
  if (rim) for (let i = 0; i < w * h; i++) {
    if (!cells.has(i) && surface(i % w, Math.floor(i / w)) >= 2048) cells.set(i, 0);
  }
  return cells;
}

// These sheets mix overhead fragments, wall paint, solid scenery and
// walkable drawings. An incomplete pattern keeps its original renderer.
export function silkPieces(grid, pieces, occupied) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  if (!names.some(silkArt)) return;
  function place(x, y, style, width, height, high, radius, mode) {
    if (x + width > w || y + height > h) return;
    const first = grid.tile(x, y, 2), cells = [], cols = [], feet = [];
    let raised;
    for (let i = 0; i < width; i++) {
      const col = [];
      for (let j = height - 1; j >= 0; j--) {
        const a = x + i, b = y + j, t = first + i + 8 * j;
        if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== t) return;
        const flag = grid.flag(t) & mask, cap = j < height - 1;
        const expected = mode === 'ground' ? 0 : cap && mode === 'upright' ? F.STAR : F.ALL;
        if (flag !== expected) return;
        const cell = [a, b];
        col.push(t);
        cells.push(cell);
        if (cap && mode === 'upright') continue;
        const cover = grid.tile(a, b, 1);
        const bed = cover && !(grid.flag(cover) & F.STAR) ? cover : grid.tile(a, b, 0);
        if (!bed) return;
        const ledge = !!(grid.flag(bed) & F.ALL);
        if (style === 'floorWeb' && (ledge || isWallType(bed))) return;
        // Do not turn a projected painting on masonry into a floor rack.
        if (cap && style === 'hangingSack' && ledge) continue;
        if (mode === 'rack' && ledge || raised !== undefined && raised !== ledge) return;
        raised = ledge;
        feet.push(cell);
      }
      cols.push(col);
    }
    if (!feet.length) return;
    for (const [a, b] of cells) occupied.add(a + b * w);
    const depth = feet.length / width, onLedge = raised || mode === 'ground';
    pieces.push({ style, model: 'scenery', silk: true, onLedge, keepBed: onLedge,
      preserveLane: true, foundation: true, pose: first & 255, w: width, depth,
      x: x + (width - 1) / 2, y: y + height - (1 + depth) / 2, anchor: feet[0],
      high, radius, cols, cells, feet });
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2), k = t & 255;
    if (!t || occupied.has(x + y * w)) continue;
    const sheet = names[5 + (t >> 8)];
    if (sheet === silkSheet) {
      if (k === 152 || k === 156 || k === 198 || k === 214) {
        const size = k < 198 ? 4 : 2;
        place(x, y, 'floorWeb', size, size, 0.21, 0.73, 'ground');
      }
      if (k >= 216 && k <= 219) place(x, y, 'hangingSack', 1, 2, 2.86, 0.64, 'rack');
    } else if (sheet === gardenSheet) {
      if (k === 104) place(x, y, 'amethystLamp', 1, 3, 3.31, 0.47, 'upright');
      if (k === 177) place(x, y, 'fungusLog', 1, 2, 1.09, 0.6, 'upright');
      if (k === 52 || k === 148 || k === 184) place(x, y, 'caveSprout', 1, 1, 0.31, 0.45, 'ground');
      if (k === 176) place(x, y, 'hydrangea', 1, 1, 0.69, 0.56);
      if (k === 128) place(x, y, 'gardenCask', 1, 1, 1.05, 0.57);
      if (k === 7) place(x, y, 'gardenCask', 1, 3, 1.05, 0.57, 'rack');
      if (lilies.has(k))
        place(x, y, 'pondBloom', 1, 1, k < 200 ? 0.28 : 0.39, 0.59);
    }
  }
}

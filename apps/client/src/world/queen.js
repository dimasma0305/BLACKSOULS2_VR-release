import { F, isWallType } from './tiles.js';

export const queenSheet = 'クインランド';
const fixed = F.ALL, star = F.STAR;
const gallery = new Set([64, 80, 88, 96, 198, 214, 222, 230]);

// The two handed flights repeat their outermost nine pixels down the
// balconies. An open stair mouth instead uses a transparent margin.
export function queenStep(sheet, tile) {
  if (sheet !== queenSheet) return false;
  const k = tile & 255;
  return k >= 64 && k <= 100 && k % 8 <= 5 && k !== 85 && k !== 93 ||
    k >= 193 && k <= 230 && k % 8 >= 1 && k % 8 <= 6;
}

// Source art at the outside of the flight is either transparent or a
// narrow overhang from the side elevation. Preserve its original movement.
export function queenMargin(sheet, tile) {
  return sheet === queenSheet && [67, 68, 69, 72, 77, 193, 201, 206].includes(tile & 255);
}

// Keep all faces in the tread's quad range so cutting and rewinding a
// single step also removes and restores both ends of its handrail.
export function stairBanister(buf, wood, gold, x, z, size, from, to) {
  const rise = (to - from) / size, length = Math.hypot(1, rise);
  function beam(a, b, h, H, d, uv) {
    const point = (u, y, v) => [x + u * size, from + (to - from) * u + y, z + v];
    const ring = y => [point(a, y, -d), point(a, y, d), point(b, y, d), point(b, y, -d)];
    const low = ring(h), high = ring(H);
    const bright = [1, 1, 1, 1], dark = [0.6, 0.6, 0.6, 0.6];
    buf.quad(high, uv, bright, [-rise / length, 1 / length, 0]);
    buf.quad([...low].reverse(), uv, dark, [rise / length, -1 / length, 0]);
    const normals = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      buf.quad([high[j], low[j], low[n], high[n]], uv, [0.94, 0.61, 0.61, 0.94], normals[j]);
    }
  }
  // Close the serrated edge of the outer treads against the sloping
  // stringer. Keep its end caps within the owning tile.
  beam(0, 1, -0.165, 0.14, 0.126, wood);
  beam(0, 1, 0.14, 0.17, 0.099, gold);
  beam(0, 1, 0.88, 1.01, 0.091, wood);
  beam(0, 1, 1.01, 1.042, 0.097, gold);
  for (const u of [0.08, 0.36, 0.64, 0.92]) {
    beam(u - 0.033, u + 0.033, 0.17, 0.88, 0.047, wood);
    beam(u - 0.046, u + 0.046, 0.47, 0.58, 0.067, gold);
  }
}

const patterns = new Map([
  [1, ['drapedBay', 2, [fixed, fixed, fixed], 4.14]],
  [3, ['latticeBay', 2, [fixed, fixed, fixed], 4.14]],
  [26, ['drapedBay', 2, [fixed, fixed], 3.02]],
  [40, ['palaceCandles', 1, [star, fixed], 2.06]],
  [55, ['phonograph', 1, [star, fixed], 1.66]],
  [70, ['queenEffigy', 1, [star, fixed], 2.74]],
  [104, ['stoneBust', 1, [star, fixed], 1.63]],
  [105, ['stoneBust', 1, [star, fixed], 1.63]],
  [116, ['courtFlowers', 1, [fixed], 1.31]],
  [121, ['stoneBust', 1, [fixed], 1.63]],
  [152, ['foldingScreen', 1, [star, fixed, 0], 2.34, 1]],
  [163, ['clubChair', 1, [fixed], 1.36]],
  [171, ['clubSofa', 3, [fixed], 1.36]],
  [181, ['courtFlowers', 1, [star, fixed], 1.31]],
  [182, ['courtFlowers', 1, [star, fixed], 1.31]],
  [187, ['brassLamp', 1, [fixed], 1.61]],
]);

export function queenPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(queenSheet, 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const tile = grid.tile(x, y, 2), k = tile - offset;
    if (!tile || occupied.has(x + grid.w * y)) continue;
    if ((k === 5 || k === 133) && x + 1 < grid.w && y + 2 < grid.h) {
      const inset = k === 133;
      const cells = [], cols = [[], []];
      const rows = inset ? [133, 141] : [5, 13, 141];
      for (const [j, first] of rows.entries()) for (const i of [0, 1]) {
        const a = x + i, b = y + j, t = offset + first + i;
        if (occupied.has(a + grid.w * b) || grid.tile(a, b, 2) !== t ||
            (j === 0 ? !(grid.flag(t) & star) : !grid.anyPassable(a, b)) ||
            isWallType(grid.tile(a, b, 0)) !== inset) continue;
        cells.push([a, b]);
        cols[i].unshift(t);
      }
      if (cells.length === 2 * rows.length) {
        for (const c of cells) occupied.add(c[0] + grid.w * c[1]);
        pieces.push({ style: 'courtPortal', pose: k, model: 'scenery', interior: true, high: 3.58, w: 2,
          depth: 1, x: x + 0.5, y: y + (inset ? 1.72 : 1), anchor: inset ? [x, y + 2] : cells[2],
          cells, feet: cells.slice(2, 4), cols,
          keepBed: true, onLedge: true, preserveLane: true });
      }
      continue;
    }
    const rail = gallery.has(k), direction = k < 128 ? 4 : 2;
    const pattern = rail ? ['galleryBaluster', 1, [direction], 1.07] : patterns.get(k);
    if (!pattern) continue;
    const [style, w, flags, high, foot = flags.length - 1] = pattern;
    if (x + w > grid.w || y + flags.length > grid.h) continue;
    const cells = [], cols = [], feet = [];
    for (let i = 0; i < w; i++) {
      const column = [];
      for (let j = 0; j < flags.length; j++) {
        const a = x + i, b = y + j, t = tile + i + j * 8;
        if (occupied.has(a + grid.w * b) || grid.tile(a, b, 2) !== t ||
            (grid.flag(t) & (F.STAR | F.ALL)) !== flags[j]) break;
        if (j === foot && (isWallType(grid.tile(a, b, 0)) || isWallType(grid.tile(a, b, 1)))) break;
        cells.push([a, b]);
        column.unshift(t);
        if (j === foot) feet.push([a, b]);
      }
      cols.push(column);
    }
    if (cells.length !== w * flags.length) continue;
    for (const [a, b] of cells) occupied.add(a + grid.w * b);
    pieces.push({ style, pose: k, model: 'scenery', interior: true, high, w, depth: 1,
      x: x + (w - 1) / 2, y: y + foot, anchor: feet[0], cells, feet, cols,
      preserveLane: true, flatBase: !rail, foundation: !rail, onLedge: rail, keepBed: rail });
  }
}

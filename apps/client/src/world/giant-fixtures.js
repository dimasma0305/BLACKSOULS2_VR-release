import { isWallSide } from './tiles.js';
import { giantSheets } from './giant.js';

const sheet = giantSheets[3];
const tileAt = (x, y) => 8 * y + x % 8 + (x >= 8 ? 128 : 0);
const picture = Array.from({ length: 4 }, (_, y) => Array.from({ length: 16 }, (_, x) => tileAt(x, y + 7)));
const recess = [
  [89, 90, null, 92, 93, 94, 95, 216, 217, 218, 219, 220, 221, 222, 223],
  [97, 98, null, null, null, 100, 101, 102, 103, 224, 225, 226, 227, 228],
  [105, 106, null, null, 107, 108, 109, 110, 111, 232, 233, 234, 235, 236],
  [113, 114, 115, null, 115, 116, 117, 118, 119, 240, 241, 242, 243, 244],
  [121, 122, null, null, 123, 124, 125, 126, 127, 248, 249, 250, 251, 252],
];

export function giantFixture(name, k) {
  if (name !== sheet) return null;
  return (k & 127) < 88 ? 'giant portrait' : 'giant recess';
}

export function giantMounts(grid, occupied, hidden, mounts) {
  const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256, key = (x, y) => x + y * grid.w;
  const free = (x, y) => !hidden.has(key(x, y)) && !occupied.has(key(x, y)) && !mounts.has(key(x, y));
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
  function hang(x, y, pattern) {
    const cells = [], group = [];
    for (const [j, row] of pattern.entries()) for (const [i, k] of row.entries()) if (k != null) {
      if (!wall(x + i, y + j) || !free(x + i, y + j) || grid.tile(x + i, y + j, 2) !== base + k) return;
      cells.push(key(x + i, y + j));
    }
    if (pattern === picture) {
      // The giant wall uses just the bottom four courses of one continuous
      // framed painting. Read all eleven rows from the installed sheet.
      // Two source columns share each breakable support at half tile scale.
      for (let i = 0; i < 8; i++) {
        const a = x + 4 + i;
        let b = y + 3;
        while (wall(a, b + 1)) b++;
        if (!free(a, b) || grid.anyPassable(a, b) || grid.tile(a, b, 2)) return;
        const columns = [0, 1].map(d => ({
          sheet, left: d / 2, right: (1 + d) / 2, bottom: 0.25, high: 5.5,
          tiles: Array.from({ length: 11 }, (_, j) => base + tileAt(2 * i + d, j)),
        }));
        group.push([key(a, b), { columns }]);
      }
    } else {
      // Blank padding around the blackened opening has its own passage
      // flags. Preserve the four-cell walk-in notch and line its back wall.
      for (let i = 4; i < 14; i++) {
        const a = x + i, b = y + (grid.anyPassable(a, y + 4) ? 3 : 4);
        if (!wall(a, b) || !free(a, b) || grid.anyPassable(a, b)) return;
        const tiles = recess.slice(1).map(row => base + (row[i] ?? 89));
        group.push([key(a, b), { sheet, bottom: 0, high: 4, tiles }]);
      }
    }
    for (const cell of cells) hidden.add(cell);
    for (const [id, mount] of group) mounts.set(id, mount);
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = grid.tile(x, y, 2) - base;
    if (k === picture[0][0]) hang(x, y, picture);
    if (k === recess[0][0]) hang(x, y, recess);
  }
}

export function fitGiant(kind, k, color, original, bar) {
  if (kind === 'giant portrait') {
    const x = k % 8 + (k >= 128 ? 8 : 0), y = (k & 127) >> 3;
    const oak = color(91, 53, 26), bronze = color(171, 113, 58), gold = color(225, 171, 104);
    original([0.038, 0.038]);
    function frame(p, q, tint, w, depth) {
      if (x === 0 || x === 15) bar(tint, x ? 1 - p : p, 0, x ? 1 - p : p, 1, w, 0, depth);
      if (y === 0 || y === 10) bar(tint, 0, y ? 0.55 - q : p, 1, y ? 0.55 - q : p, w, 0, depth + 0.004);
    }
    frame(0.17, 0.17, oak, 0.16, 0.133);
    frame(0.28, 0.28, bronze, 0.058, 0.215);
    frame(0.36, 0.36, gold, 0.022, 0.149);
  } else if (kind === 'giant recess') {
    original([0.025, 0.025]);
    // A broken lip in the exposed soot. The dark painted centre remains
    // unlit, with no mesh spanning the walkable part of the recess.
    if (k === 123 || k >= 124 && k < 126 || k >= 250 && k <= 252) {
      const edge = color(67, 59, 49), low = color(37, 32, 31);
      bar(low, 0.043, 0.833, 0.95, 0.799, 0.133, 0.011, 0.092, 0.179);
      bar(edge, 0.06, 0.849, 0.43, 0.638, 0.073, 0.041, 0.177, 0.091);
      bar(low, 0.396, 0.638, 0.869, 0.757, 0.087, 0.071, 0.211, 0.142);
    }
  }
}

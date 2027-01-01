import { isWallSide } from './tiles.js';
import { pageantSheets } from './pageant.js';

const [quay, , signs, , , , , ossuary] = pageantSheets;

export function pageantFixture(sheet, k) {
  if (sheet === quay && (k === 181 || k === 189)) return 'pageant hatch';
  if (sheet === signs && k === 39) return 'pageant board';
  if (sheet === ossuary && (k === 9 || k === 17)) return 'pageant root';
  return null;
}

export function pageantMounts(grid, occupied, hidden, mounts) {
  const key = (x, y) => x + y * grid.w;
  const free = i => !hidden.has(i) && !occupied.has(i) && !mounts.has(i);
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) &&
    !grid.tile(x, y, 1) && !grid.anyPassable(x, y);
  const names = grid.tileset.tileset_names;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t) continue;
    const sheet = names[5 + (t >> 8)], k = t & 255;
    if (sheet === quay ? k !== 181 : sheet === signs ? k !== 39 : sheet !== ossuary || k !== 9) continue;
    if (!wall(x, y) || !free(key(x, y))) continue;
    let b = y;
    while (wall(x, b + 1)) b++;
    if (b === y || !free(key(x, b)) || !grid.valid(x, b + 1)) continue;
    const pair = sheet !== signs;
    if (pair && (!free(key(x, y + 1)) || grid.tile(x, y + 1, 2) !== t + 8)) continue;
    if (sheet === quay && b !== y + 1) continue;
    // The notice and the bronze roots occupy the upper courses only.
    // Keep the underlying shopfront and headstone on the same wall.
    const bottom = sheet === signs ? 3.25 : sheet === ossuary ? 2.65 : 0;
    if (b < y + Math.ceil(bottom / 2)) continue;
    mounts.set(key(x, b), { sheet, tiles: pair ? [t, t + 8] : [t], bottom, high: pair ? 2 : 1 });
    hidden.add(key(x, y));
    if (pair) hidden.add(key(x, y + 1));
  }
}

export function fitPageant(kind, k, color, original, bar, loop) {
  const dark = color(47, 39, 39), brass = color(176, 125, 63), steel = color(92, 99, 109);
  original([0.056, 0.056]);
  if (kind === 'pageant root') {
    if (k === 9) bar(dark, 0.07, 0.09, 0.93, 0.09, 0.06, 0, 0.11);
    for (const x of [0.104, 0.896]) {
      bar(brass, x, 0, x, 1, 0.029, 0, 0.091);
      loop(dark, x, 0.74, 0.07, 0.112, 0.022, 0.146, 8);
    }
    return;
  }
  const trim = kind === 'pageant hatch' ? steel : brass;
  for (const x of [0.043, 0.957]) {
    bar(dark, x, 0, x, 1, 0.041, 0, 0.096);
    bar(trim, x, 0, x, 1, 0.021, 0.094, 0.137);
  }
  for (const y of [0.059, 0.941]) {
    if (k === 181 && y > 0.5 || k === 189 && y < 0.5) continue;
    bar(trim, 0.042, y, 0.958, y, 0.056, 0, 0.113);
    for (const x of [0.106, 0.894]) loop(brass, x, y, 0.036, 0.033, 0.013, 0.148, 8);
  }
}

import { isWallSide } from './tiles.js';
import { entertainSheets } from './entertain.js';

const sheet = entertainSheets[1];

export function entertainFixture(name, k) {
  return name === sheet && (k === 40 || k === 41) ? 'entertain fortune' : null;
}

// Recessed behind the stage curtain in the flat source. Both halves
// must have a visible supporting course before either is projected.
export function entertainMounts(grid, occupied, hidden, mounts) {
  const index = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (index < 5) return;
  const left = 256 * (index - 5) + 40;
  const key = (x, y) => x + grid.w * y;
  const free = (x, y) => !occupied.has(key(x, y)) && !hidden.has(key(x, y)) && !mounts.has(key(x, y));
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w - 1; x++) {
    if (grid.tile(x, y, 2) !== left || grid.tile(x + 1, y, 2) !== left + 1 ||
        !wall(x, y) || !wall(x + 1, y) || !free(x, y) || !free(x + 1, y)) continue;
    let b = y;
    while (wall(x, b + 1) && wall(x + 1, b + 1)) b++;
    if (b === y || wall(x, b + 1) || wall(x + 1, b + 1) || !grid.valid(x, b + 1) ||
        ![x, x + 1].every(a => free(a, b) && !grid.anyPassable(a, b) && !grid.tile(a, b, 2))) continue;
    for (const a of [x, x + 1]) {
      hidden.add(key(a, y));
      mounts.set(key(a, b), { sheet, tiles: [left + a - x], bottom: 1.42, high: 1 });
    }
  }
}

export function fitEntertain(kind, k, color, original, bar, loop) {
  if (kind !== 'entertain fortune') return;
  const red = color(115, 23, 34), gold = color(220, 178, 69), wood = color(62, 25, 22);
  const outer = k === 40 ? 0.041 : 0.959;
  original([0.051, 0.051]);
  for (const y of [0.049, 0.951]) {
    bar(wood, 0, y, 1, y, 0.046, 0, 0.103);
    bar(gold, 0, y, 1, y, 0.019, 0.097, 0.143);
  }
  bar(red, outer, 0.09, outer, 0.91, 0.041, 0, 0.116);
  for (const y of [0.146, 0.853]) loop(gold, outer, y, 0.039, 0.039, 0.029, 0.159, 8);
}

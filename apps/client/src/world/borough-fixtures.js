import { isWallSide } from './tiles.js';

const dining = 'RoyalTileset-TileC', lift = 'InsideChai1';
const sign = k => k >= 96 && k <= 101 || k >= 104 && k <= 106;

export function boroughFixture(sheet, k) {
  if (sheet === dining) {
    if (k === 27 || k === 35) return 'borough mantle';
    if (k >= 82 && k <= 85 || k >= 90 && k <= 93) return 'borough shop';
  }
  if (sheet === lift && (k === 95 || sign(k))) return 'borough level';
  return null;
}

// The floor numbers run down the middle of the shaft's wall, facing
// east. Keep their original row instead of stacking them at the foot.
export function boroughMounts(grid, occupied, hidden, mounts) {
  const key = (x, y) => x + y * grid.w;
  const free = i => !hidden.has(i) && !occupied.has(i) && !mounts.has(i);
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) && !grid.anyPassable(x, y);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t) continue;
    const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
    if (sheet === lift ? k !== 95 && !sign(k) : sheet !== dining || k !== 27 && (k < 82 || k > 85)) continue;
    if (!wall(x, y) || !free(key(x, y))) continue;
    if (sheet === dining && (grid.tile(x, y + 1, 2) !== t + 8 || !free(key(x, y + 1)))) continue;
    const east = sheet === lift && k !== 95;
    let u = x, v = y;
    if (east) while (wall(u + 1, v)) u++;
    else while (wall(u, v + 1)) v++;
    if (!grid.valid(east ? u + 1 : u, east ? v : v + 1)) continue;
    const support = key(u, v), lower = mounts.get(support);
    // When the sign is directly over a range, preserve both halves of
    // the lower painting and the stove's original walkable apron.
    const stove = sheet === dining && lower?.sheet === 'tileb_interior' &&
      lower.tiles?.length === 2 && [222, 223].includes(lower.tiles[0] & 255);
    if (!stove && (lower || hidden.has(support))) continue;
    // A cupboard drawing in the upper layer can continue over this
    // support. Its actual foot is on the row below the wall.
    if (sheet === dining && v < y + 1) continue;
    const bank = sheet === dining ? { tiles: [t, t + 8], bottom: 2.07, high: 1.77 } :
      { tiles: [t], bottom: 0.763, high: 0.95 };
    const upper = { ...bank, sheet, side: east ? 'E' : 'S' };
    mounts.set(support, stove ? { columns: [lower, upper] } : upper);
    hidden.add(key(x, y));
    if (sheet === dining) hidden.add(key(x, y + 1));
  }
}

export function fitBorough(kind, k, color, original, bar, loop) {
  const oak = color(67, 40, 23), brass = color(185, 131, 60), iron = color(65, 65, 73);
  original([0.041, 0.041]);
  if (kind === 'borough level') {
    for (const y of [0.221, 0.769]) {
      bar(iron, 0.071, y, 0.929, y, 0.022, 0, 0.091);
      for (const x of [0.069, 0.93]) loop(brass, x, y, 0.038, 0.036, 0.018, 0.107, 8);
    }
    return;
  }
  for (const x of [0.048, 0.952]) bar(oak, x, 0, x, 1, 0.042, 0, 0.072);
  const y = k === 27 || k >= 82 && k <= 85 ? 0.054 : 0.946;
  bar(oak, 0.051, y, 0.949, y, 0.049, 0, 0.1);
  bar(brass, 0.051, y, 0.949, y, 0.019, 0.094, 0.127);
}

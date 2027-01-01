import { isWallType } from './tiles.js';

// Shelves and fittings can be taller than the six visible courses, or
// recessed behind another ledge. Move only complete, known paintings
// onto the nearest exposed face. Never replace the floor or event page.
export function houseMounts(grid, occupied, hidden, mounts) {
  const layer = grid.tileset.tileset_names.indexOf('Inside_B', 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256, key = (x, y) => x + y * grid.w;
  const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const wall = (x, y) => grid.valid(x, y) && isWallType(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
  function mount(x, y, frames, end, bottom, high = frames.length, side = 'S') {
    const id = key(x, end);
    if (!wall(x, end) || mounts.has(id) || grid.anyPassable(x, end)) return;
    for (let j = 0; j < frames.length; j++) {
      const p = key(x, y + j);
      if (!wall(x, y + j) || at(x, y + j) !== frames[j] || occupied.has(p) || hidden.has(p)) return;
    }
    for (let j = 0; j < frames.length; j++) hidden.add(key(x, y + j));
    mounts.set(id, { sheet: 'Inside_B', tiles: frames.map(k => k + base), side, bottom, high });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k <= 0 || hidden.has(key(x, y)) || occupied.has(key(x, y))) continue;
    if ((k === 53 || k === 61) && y === 0 && wall(x, 3) && at(x, 3) === 53) {
      const next = at(x, 1);
      if ((next >= 53 && next <= 55 || next === 61) && [61, 62, 63].includes(at(x, 2))) {
        const below = occupied.has(key(x, 3));
        mount(x, y, [k, next, at(x, 2)], 3, below ? 0 : 1, below ? 3 : 2);
      }
    } else if (k >= 53 && k <= 55 && at(x, y + 1) === k + 8 && wall(x, y + 6) && !wall(x, y + 7)) {
      const shelves = Array.from({ length: 6 }, (_, j) => at(x, y + j));
      if (shelves.every(f => f >= 52 && f <= 55 || f >= 60 && f <= 63))
        mount(x, y, shelves, y + 6, 1, 5);
    } else if (k === 68 && at(x, y + 4) === 68 && at(x, y + 5) === 76 && !wall(x, y + 7)) {
      mount(x, y, [68, 76], y + 6, 5, 1);
    } else if (k === 160 && wall(x, y + 5) && !wall(x, y + 6) &&
        [2, 3, 4, 5].every(j => !grid.tile(x, y + j, 2) && wall(x, y + j))) {
      mount(x, y, [160, 168], y + 5, 3);
    } else if (k === 69 && at(x - 1, y) === 70 && at(x + 1, y) === 71 && !grid.tile(x, y + 4, 2)) {
      mount(x, y, [69, 77], y + 4, 0);
    } else if (k === 117 && at(x + 1, y) === 118 && at(x + 2, y) === 119 &&
        at(x, y + 1) === 125 && at(x + 1, y + 1) === 126 && at(x + 2, y + 1) === 127) {
      // The organ wraps around a staggered corner with a two-course
      // plinth on the west and an open aisle to the east.
      mount(x, y, [117, 125], y + 2, 2, 1);
      mount(x + 1, y, [118, 126], y + 3, 1);
      mount(x + 2, y, [119, 127], y + 1, 0, 2, 'E');
    } else if (k === 124 && !wall(x, y + 2) && (grid.tile(x, y + 1, 2) & 255) === 35) {
      mount(x, y, [124], y + 1, 1);
    } else if ((k === 228 || k === 229) && [4, 5, 17].includes(grid.tile(x, y + 1, 2) & 255) &&
        grid.tile(x, y + 2, 2) === grid.tile(x, y + 1, 2) + 8) {
      mount(x, y, [k], y + 1, 3);
    }
  }
}

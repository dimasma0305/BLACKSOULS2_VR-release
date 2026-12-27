import { FINE } from './land.js';
import { WAVES } from './waves.js';

// Follow submerged shared edges from the original banks. Two overlapping
// hits can create a channel even if only the first hit touched the lake.
// Work is proportional to flooded tiles, independent of the map dimensions.
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function connected(water, land, banks, sunk) {
  const { w, h, spots, byCell } = water, flooded = new Map();
  function spread(x, y, source) {
    for (const [dx, dy] of SIDES) {
      const nx = x + dx, ny = y + dy, key = nx + ny * w;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || byCell.has(key) || flooded.has(key)) continue;
      const t = land.tile(nx, ny);
      if (!t || t.none || Math.abs(t.floor - source.level - sunk) >= 0.1) continue;
      const a = Math.max(x, nx) * FINE, b = Math.max(y, ny) * FINE;
      for (let q = 0; q <= FINE; q++) {
        if (t.floor + land.h(a + (dx ? 0 : q), b + (dy ? 0 : q)) >= source.level - WAVES.film) continue;
        flooded.set(key, { x: nx, y: ny, floor: t.floor, n: t.n, level: source.level, source });
        break;
      }
    }
  }
  for (const id of banks) {
    const s = spots.get(id);
    if (s.dug && !s.wade) spread(id % w, Math.floor(id / w), s);
  }
  // Map iteration visits newly inserted neighbours in breadth-first order.
  for (const t of flooded.values()) spread(t.x, t.y, t.source);
  return flooded;
}

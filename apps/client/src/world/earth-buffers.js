import { jobArray } from './destruction-cpu.js';
import { Land, idOf } from './land.js';
import { reachOf } from './craters.js';

// Use two contiguous copies. No shared data from a past or live floor
// can become detached, even on a cancelled worker transfer.
export function packLand(land, plan, previous, worker = false) {
  const tiles = [], r = plan ? reachOf(plan) + 5 : Infinity;
  for (const [key, t] of land.tiles) {
    if (previous?.tiles.get(key) === t || plan && (Math.abs(t.cx * 1.5 - plan.x) > r || Math.abs(t.cy * 1.5 - plan.z) > r)) continue;
    tiles.push(t);
  }
  const meta = worker ? jobArray(Float64Array,tiles.length*5) : new Float64Array(tiles.length*5);
  const heights = worker ? jobArray(Float32Array,tiles.length*64) : new Float32Array(tiles.length*64);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i], k = i * 5;
    meta[k] = t.cx; meta[k + 1] = t.cy; meta[k + 2] = t.floor; meta[k + 3] = t.n;
    meta[k + 4] = +!!t.none + 2 * !!t.shore + 4 * !!t.impact;
    heights.set(t.h, i * 64);
  }
  return { meta, heights };
}
export function unpackLand({ meta, heights }, before) {
  const tiles = new Map(before?.tiles);
  for (let k = 0, i = 0; k < meta.length; k += 5, i += 64) {
    const cx = meta[k], cy = meta[k + 1], flags = meta[k + 4];
    tiles.set(idOf(cx, cy), { cx, cy, floor: meta[k + 2], n: meta[k + 3],
      none: !!(flags & 1), shore: !!(flags & 2), impact: !!(flags & 4), h: heights.subarray(i, i + 64) });
  }
  return new Land(tiles);
}

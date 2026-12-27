// A transparent base tile can carry passage flags while leaving nothing
// under the player in 3D. Supply pixels only, without changing tile IDs.
import { TILE, TS, isA1, isA2, isA5 } from './tiles.js';

export function groundBacking(grid, { floor, sample, outdoor, opening, openSky, sideView }) {
  const stars = grid.map.parallax_name === '64380033_p2_master1200' && grid.map.scroll_type && grid.w === 37 && grid.h === 28;
  if ((grid.map.parallax_name && !stars) || openSky || sideView) return null;
  const { w, h } = grid, missing = new Set(), surfaces = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!floor(x, y)) continue;
    const a = grid.tile(x, y, 0), b = grid.tile(x, y, 1);
    if (stars && (!grid.anyPassable(x, y) || a !== 1544)) continue;
    // An animated sheet can have an empty first frame. A cell without
    // lower tiles is eligible only if the map actually lets us stand there.
    if (isA1(a) || isA1(b) || (!a && !b && !grid.anyPassable(x, y))) continue;
    if ((!a || sample(a).empty) && (!b || sample(b).empty)) {
      missing.add(x + y * w);
    } else if ((isA2(a) || isA5(a)) && grid.anyPassable(x, y)) {
      const id = isA2(a) ? a - (a - TILE.A2) % 48 : a;
      if (sample(id).cover === 1 && sample(id).lum > 18) surfaces.set(id, (surfaces.get(id) || 0) + 1);
    }
  }
  if (!missing.size) return null;
  const garden = opening && w === 20 && h === 20 && grid.tileset.tileset_names[1] === 'Outside_A2';
  const local = [...surfaces].sort((a, b) => b[1] - a[1])[0]?.[0];
  const tile = garden ? TILE.A2 : local || (outdoor && sample(TILE.A2).cover === 1 ? TILE.A2 : 0);
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && missing.has(x + y * w);
  return { tile, garden, stars, outdoor, has, count: missing.size };
}

// Share the same cached layer with meadow grass, cut turf and craters.
// It sits below the map's shadows, plants, decals and event pictures.
export function backedBorders(base, edges, drawer, make = () => document.createElement('canvas')) {
  if (!base) return edges;
  const cache = new Map();
  let stone;
  function of(x, y) {
    if (!base.has(x, y)) return edges?.of(x, y);
    const dx = x - 10, dy = y - 9;
    const paved = base.garden && Math.hypot(dx, dy) < 5.8;
    const key = paved ? `garden${x},${y}` : 'ground';
    if (cache.has(key)) return cache.get(key);
    const canvas = make();
    canvas.width = canvas.height = TS;
    const ctx = canvas.getContext('2d');
    // Leave the star panorama visible through a silver lattice.
    if (base.stars) {
      ctx.fillStyle = '#647195';
      ctx.fillRect(0, 0, TS, 1); ctx.fillRect(0, 0, 1, TS);
      ctx.fillStyle = '#c1d5e6';
      for (let i = -3; i <= 3; i++) ctx.fillRect(16 + i, 16 - (3 - Math.abs(i)), 1, 7 - 2 * Math.abs(i));
      const result = { canvas, key };
      cache.set(key, result);
      return result;
    }
    ctx.fillStyle = base.outdoor ? '#53663c' : '#484448';
    ctx.fillRect(0, 0, TS, TS);
    if (base.tile) drawer.draw(ctx, base.tile, 0, 0);
    else {
      // A room with no usable floor art gets staggered stone courses.
      ctx.fillStyle = '#373338';
      for (let j = 0; j < 4; j++) {
        ctx.fillRect(0, j * 8, TS, 1);
        for (let i = 0; i < 2; i++) ctx.fillRect(16 * i + (j % 2) * 8, j * 8, 1, 8);
      }
    }
    if (paved) {
      // Weathered paving around the arrival point and the two rows of
      // choices. Work in map pixels so the rings meet at tile boundaries.
      if (!stone) {
        stone = make();
        stone.width = stone.height = TS;
        drawer.draw(stone.getContext('2d'), TILE.A2 + 2 * 48, 0, 0);
      }
      for (let j = 0; j < TS; j++) {
        let start = -1;
        for (let i = 0; i <= TS; i++) {
          const u = dx * TS + i - 15.5, v = dy * TS + j - 15.5;
          const r = Math.hypot(u, v), wear = ((u * 17 + v * 37 + u * v * 13) & 7) - 3;
          const edge = Math.min(r - 43, Math.abs(r - 53) - 2, Math.abs(r - 104) - 17,
            Math.max(Math.abs(v) - 13, Math.abs(u) - 100), Math.max(Math.abs(u) - 13, Math.abs(v) - 100));
          if (i < TS && edge + wear <= 0) { if (start < 0) start = i; }
          else if (start >= 0) { ctx.drawImage(stone, start, j, i - start, 1, start, j, i - start, 1); start = -1; }
        }
      }
    }
    const result = { canvas, key };
    cache.set(key, result);
    return result;
  }
  return { of };
}

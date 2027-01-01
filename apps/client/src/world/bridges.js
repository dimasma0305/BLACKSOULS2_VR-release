import { F } from './tiles.js';
import { lutwidge } from './mill.js';

// Positive counts run across the image, negative counts run down it.
// Deck surfaces are never rail markers. Leave the movement graph alone.
export function deckBoards(sheet, tile) {
  const k = tile & 255;
  if (sheet === 'VXTileC' && k === 219) return 3;
  if (sheet === 'Dungeon_B' && k === 33) return 4;
  if (sheet === 'Outside_B') return k === 16 ? 2 : k === 17 ? -3 : 0;
  if (sheet === lutwidge) {
    if (k === 193 || k === 201 || k === 209) return 5;
    if (k >= 224 && k <= 226 || k === 235 || k === 236) return -4;
  }
  if (sheet === 'VXTileE' && [101, 108, 109, 110, 115, 117, 118].includes(k))
    return k === 101 || k === 109 || k === 117 ? -4 : 4;
  if (sheet === 'VXTileB') {
    if (k === 5) return 4;
    if (k === 7 || k === 15 || k === 23 || k === 31) return -4;
    if (k === 6 || k === 14 || k === 22) return -2;
    if (k >= 19 && k <= 21) return 2;
  }
  if (sheet === 'mapc_01') {
    if (k === 1 || k === 9) return 4;
    if ([2, 3, 10, 11].includes(k)) return -4;
  }
  return 0;
}

// The two directions of the log raft have different numbers of timbers.
// Leave the original pool beneath it so a strike never deletes lake water.
export function logFloor(buf, uv, shade, x, z, size, y, count) {
  const n = Math.abs(count), vertical = count < 0;
  const [u, v, right, end] = uv;
  const point = (a, t, h) => vertical ? [x + a * size, y + h, z + t * size] : [x + (1 - t) * size, y + h, z + a * size];
  const normal = (a, up, t) => vertical ? [a, up, t] : [-t, up, a];
  const h = [0.012, 0.061, 0.077, 0.061, 0.012];
  for (let j = 0; j < n * 4; j++) {
    const l = j / (4 * n), r = (j + 1) / (4 * n), a = h[j % 4], b = h[j % 4 + 1];
    const slope = (a - b) / (size * (r - l)), len = Math.hypot(1, slope);
    const A = point(l, 0, a), B = point(l, 1, a), C = point(r, 1, b), D = point(r, 0, b);
    const slice = vertical ? [u + l * (right - u), v, u + r * (right - u), end] :
      [u, v + l * (end - v), right, v + r * (end - v)];
    buf.quad(vertical ? [A, B, C, D] : [B, C, D, A], slice, shade, normal(slope / len, 1 / len, 0));
    const tint = shade.map(q => q * 0.62);
    buf.quad([D, point(r, 0, -0.09), point(l, 0, -0.09), A], slice, tint, normal(0, 0, -1));
    buf.quad([B, point(l, 1, -0.09), point(r, 1, -0.09), C], slice, tint, normal(0, 0, 1));
  }
}

// Recess the original painted seams. The groove stops at both ends so a
// different board direction, bank or cut cannot open a view under the floor.
export function deckFloor(buf, uv, shade, x, z, size, y, count) {
  const n = Math.abs(count), vertical = count < 0, w = 0.022;
  const [u, v, endU, endV] = uv;
  const point = (a, t, h) => vertical ? [x + size * a, y - h, z + size * t] : [x + size * (1 - t), y - h, z + size * a];
  const strip = (a, b, depth, next) => {
    const slope = (next - depth) / ((b - a) * size), len = Math.hypot(slope, 1);
    const normal = vertical ? [slope / len, 1 / len, 0] : [0, 1 / len, slope / len];
    const ends = depth || next ? [0, w, 1 - w, 1] : [0, 1];
    for (let j = 1; j < ends.length; j++) {
      const l = ends[j - 1], r = ends[j], start = l > 0 ? 1 : 0, stop = r < 1 ? 1 : 0;
      const A = point(a, l, start * depth), B = point(a, r, stop * depth);
      const C = point(b, r, stop * next), D = point(b, l, start * next);
      const [x0, y0, x1, y1] = vertical ? [a, l, b, r] : [1 - r, a, 1 - l, b];
      const tint = vertical ? [depth * start, depth * stop, next * stop, next * start]
        : [depth * stop, next * stop, next * start, depth * start];
      const light = (s, t, i) => ((1 - t) * (shade[0] * (1 - s) + shade[3] * s) +
        t * (shade[1] * (1 - s) + shade[2] * s)) * (1 - tint[i] * 18);
      buf.quad(vertical ? [A, B, C, D] : [B, C, D, A],
        [u + x0 * (endU - u), v + y0 * (endV - v), u + x1 * (endU - u), v + y1 * (endV - v)],
        [light(x0, y0, 0), light(x0, y1, 1), light(x1, y1, 2), light(x1, y0, 3)], normal);
    }
  };
  let from = 0;
  for (let j = 1; j < n; j++) {
    const joint = j / n;
    strip(from, joint - w, 0, 0);
    strip(joint - w, joint, 0, 0.022);
    strip(joint, joint + w, 0.022, 0);
    from = joint + w;
  }
  strip(from, 1, 0, 0);
}

// Original VXTileE cells 102 and 107 are complete wooden bridge decks.
// Their boards are painted in opposite directions; neighboring cells contain
// railings, broken ends and stairs, which must keep their existing placement.
export function isBridgeDeckTile(id, tilesetNames) {
  if (!Number.isInteger(id) || id <= 0 || id >= 1024) return false;
  const slot = 5 + Math.floor(id / 256), cell = id % 256;
  if (tilesetNames?.[slot] === lutwidge) return !!deckBoards(lutwidge, id);
  if (tilesetNames?.[slot] === 'Dungeon_B') return cell === 33 || cell === 39;
  if (tilesetNames?.[slot] === 'evilcastle_C') return [9, 10, 17, 18, 25, 26, 33, 34, 41, 42, 50, 56, 57, 58, 59].includes(cell);
  if (tilesetNames?.[slot] === 'PirateShipInv-Cove') return cell === 117;
  if (tilesetNames?.[slot] === 'RoyalTileset-TileD') return cell === 85 || cell === 93 || cell === 101;
  return tilesetNames?.[slot] === 'VXTileE' && (cell === 102 || cell === 107);
}

// The lower rail of the slaughterhouse walk is sometimes painted as
// the top of a long steel leg. Its tail runs down into the panorama.
// Only fold an uninterrupted run over empty space under the rail.
function steelLeg(grid, x, y, at) {
  const k = at(x, y);
  if (k !== 45 && k !== 46 || y < 4 || at(x, y - 4) !== 5 ||
      at(x, y - 3) !== 13 || at(x, y - 2) !== 21 || at(x, y - 1) !== 29) return 0;
  let row = y;
  for (; row < grid.h; row++) {
    const t = at(x, row);
    if (row > y && t !== k + 8 && t !== k + 16) break;
    if (grid.tile(x, row, 0) || grid.tile(x, row, 1) || grid.region(x, row) ||
        grid.anyPassable(x, row) || !(grid.flag(grid.tile(x, row, 2)) & F.STAR)) return 0;
  }
  if (row < grid.h && grid.layered(x, row).some(Boolean)) return 0;
  return row - y >= 3 ? row - y - 1 : 0;
}

export function gratingCells(grid) {
  const slot = grid.tileset.tileset_names.indexOf('InsideDhai2', 5), cells = new Set();
  const mine = grid.tileset.tileset_names.indexOf('Dungeon_B', 5);
  if (mine >= 5) {
    const grate = (mine - 5) * 256 + 39;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++)
      if (grid.tile(x, y, 2) === grate && grid.anyPassable(x, y)) cells.add(x + y * grid.w);
  }
  if (slot < 5) return cells;
  const frame = (x, y) => grid.tile(x, y, 2) - (slot - 5) * 256;
  for (let y = 1; y + 1 < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (frame(x, y - 1) !== 5 || frame(x, y) !== 13 || frame(x, y + 1) !== 21) continue;
    for (let r = y; r < grid.h; r++) {
      const k = frame(x, r);
      if (!grid.anyPassable(x, r) || r > y && k !== 21 && k !== 29) break;
      cells.add(x + r * grid.w);
      if (k === 29) break;
    }
  }
  return cells;
}

// One range per contact surface. Damage uses the same grate with a
// centre bend, leaving the outside ends welded at their old height.
export function steelGrate(emit, point, bent = false) {
  const beam = (x, z, u, v, lo, hi, light) => {
    const a = point(x, v, hi), b = point(x, v, lo), c = point(u, v, lo), d = point(u, v, hi);
    const e = point(x, z, hi), f = point(x, z, lo), g = point(u, z, lo), h = point(u, z, hi);
    emit([e, a, d, h], [0, 1, 0], light);
    emit([b, f, g, c], [0, -1, 0], 0.38);
    emit([a, b, c, d], [0, 0, 1], 0.68);
    emit([h, g, f, e], [0, 0, -1], 0.55);
    emit([e, f, b, a], [-1, 0, 0], 0.6);
    emit([d, c, g, h], [1, 0, 0], 0.72);
  };
  for (let j = 0; j < (bent ? 2 : 1); j++) {
    const start = j / 2, end = bent ? start + 0.5 : 1;
    for (let i = 0; i < 6; i++)
      beam((i + 0.31) / 6, start, (i + 0.69) / 6, end, -0.035, 0, 1 - (i % 3) * 0.1);
    for (let i = 0; i < 4; i++)
      beam(start, (i + 0.29) / 4, end, (i + 0.71) / 4, -0.07, -0.006, 0.84);
  }
}

// Match the outside edges of a walkable span. Broken
// boards (including a gap across the whole width) keep their own flags.
export function bridgeSides(grid) {
  const sides = new Map(), slot = grid.tileset.tileset_names.indexOf('VXTileE', 5);
  const city = grid.tileset.tileset_names.indexOf('City_TileD', 5);
  if (city >= 5) stoneSides(grid, city, sides);
  const town = grid.tileset.tileset_names.indexOf(lutwidge, 5);
  if (town >= 5) {
    const offset = (town - 5) * 256;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = grid.tile(x, y, 2) - offset;
      const dx = k === 192 || k === 200 || k === 208 ? 1 : k === 194 || k === 202 || k === 210 ? -1 : 0;
      const dy = k >= 216 && k <= 218 ? 1 : k >= 232 && k <= 234 || k === 243 || k === 244 ? -1 : 0;
      if (!(dx || dy) || grid.anyPassable(x, y)) continue;
      const a = x + dx, b = y + dy;
      if (grid.valid(a, b) && grid.tile(a, b, 2) === offset + k + dx + 8 * dy && grid.anyPassable(a, b))
        sides.set(x + grid.w * y, { floor: a + grid.w * b, dx, dy, town: true });
    }
  }
  const catwalk = grid.tileset.tileset_names.indexOf('InsideDhai2', 5);
  const pier = grid.tileset.tileset_names.indexOf('PirateShipInv-Cove', 5);
  if (pier >= 5) {
    const offset = (pier - 5) * 256;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = grid.tile(x, y, 2) - offset;
      const dy = k === 109 ? 1 : k === 125 ? -1 : 0;
      if (dy && !grid.anyPassable(x, y) && grid.valid(x, y + dy) &&
          grid.tile(x, y + dy, 2) === offset + 117 && grid.anyPassable(x, y + dy))
        sides.set(x + y * grid.w, { floor: x + (y + dy) * grid.w, dx: 0, dy });
    }
  }
  if (catwalk >= 5) {
    const at = (x, y) => grid.tile(x, y, 2) - (catwalk - 5) * 256;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      const leg = steelLeg(grid, x, y, at);
      if (grid.anyPassable(x, y) || k < 4 || k > 38 && !leg) continue;
      const dx = [4, 12, 20, 28, 36].includes(k) ? 1 : [6, 14, 22, 30, 38].includes(k) ? -1 : 0;
      const dy = k >= 4 && k <= 6 ? 1 : k >= 36 && k <= 38 || leg ? -1 : 0;
      const a = x + dx, b = y + dy;
      if (!(dx || dy) || !grid.valid(a, b)) continue;
      if (dx && dy && (at(a, y) !== k + dx || at(x, b) !== k + dy * 8)) continue;
      if ([13, 21, 29].includes(at(a, b)) && grid.anyPassable(a, b)) {
        sides.set(x + y * grid.w, { floor: a + b * grid.w, dx, dy, metal: true, leg });
      } else if (at(a, b) === 29 && !grid.tile(a, b, 0) && !grid.tile(a, b, 1) &&
          b > 0 && at(a, b - 1) === 21 && grid.anyPassable(a, b - 1) &&
          grid.valid(a, b + 1) && at(a, b + 1) === 37 && !grid.anyPassable(a, b + 1)) {
        // The end rail wraps around a missing grate. Reference the last
        // sound deck for height, without filling the gap with a new floor.
        sides.set(x + y * grid.w, { floor: a + (b - 1) * grid.w, dx, dy, metal: true,
          gap: a + b * grid.w });
      }
    }
  }
  if (slot < 5) return sides;
  const offset = (slot - 5) * 256;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const tile = grid.tile(x, y, 2) - offset;
    const dx = tile === 101 ? 1 : tile === 103 ? -1 : 0;
    const dy = tile === 99 ? 1 : tile === 115 ? -1 : 0;
    if (tile >= 100 && tile <= 116 && [100, 108, 109, 110, 111, 116].includes(tile) && !grid.anyPassable(x, y)) {
      // Use the intact lane beside a hole, or the span immediately before
      // it when the original drawing breaks across the entire bridge.
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
        [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1], [x + 1, y + 1]]) {
        if (!grid.valid(a, b)) continue;
        const id = grid.tile(a, b, 2);
        if (!isBridgeDeckTile(id, grid.tileset.tileset_names) || !grid.anyPassable(a, b)) continue;
        sides.set(x + y * grid.w, { floor: a + b * grid.w, broken: true, across: id === offset + 107 });
        break;
      }
      continue;
    }
    if (!(dx || dy) || grid.anyPassable(x, y)) continue;
    // A missing board just inside the rail can leave the next lane intact.
    for (let n = 1; n <= 3; n++) {
      const a = x + dx * n, b = y + dy * n;
      if (!grid.valid(a, b)) break;
      const id = grid.tile(a, b, 2) - offset;
      if (id === 110 || id === 116 || id === 108) continue;
      if (id === (dx ? 102 : 107) && grid.anyPassable(a, b)) {
        sides.set(x + y * grid.w, { floor: a + b * grid.w, dx, dy });
      } else if (tile === 115 && n === 1 && !grid.tile(x, y, 0) && !grid.tile(x, y, 1) &&
          grid.anyPassable(a, b) && grid.valid(a + 1, b) && grid.tile(a + 1, b, 2) === offset + 107 &&
          grid.anyPassable(a + 1, b)) {
        // The end post steps around the corner of the landing.
        sides.set(x + y * grid.w, { floor: a + 1 + b * grid.w, dx, dy });
      }
      break;
    }
  }
  return sides;
}

// The city stonework is painted down onto the street on one bank and
// up over the street on the other. Only the outer square stops movement.
// A side strip also occurs against buildings. Require a run beside a
// clear, walkable lane before replacing it with a low parapet.
function stoneSides(grid, sheet, sides) {
  const offset = (sheet - 5) * 256, at = (x, y) => grid.tile(x, y, 2) - offset;
  const lane = (x, y) => grid.valid(x, y) && grid.anyPassable(x, y) &&
    [0, 1].some(z => {
      const t = grid.tile(x, y, z);
      return t && !(grid.flag(t) & (F.ALL | F.STAR));
    });
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = at(x, y), i = x + grid.w * y;
    if (t < 208 || t > 243 || grid.anyPassable(x, y)) continue;
    const dy = t === 209 || t === 210 ? 1 : t === 241 || t === 242 ? -1 : 0;
    if (dy) {
      const other = at(x, y + dy);
      if (!lane(x, y + dy) || !(dy > 0 ? other === 217 || other === 218 : other === 233 || other === 234)) continue;
      const floor = i + dy * grid.w;
      // The stripe immediately below a suspended span is its skirt.
      // Leave ordinary castle walls, exits and nonempty banks alone.
      const skirt = dy < 0 && !grid.tile(x, y, 0) && !grid.tile(x, y, 1) &&
        grid.tile(x, y + 1, 0) === 5754 && !grid.tile(x, y + 1, 1) && !grid.tile(x, y + 1, 2) &&
        grid.valid(x, y + 2) && grid.layered(x, y + 2).every(id => !id) && !grid.region(x, y + 1);
      sides.set(i, { floor, dx: 0, dy, stone: sheet, skirt });
    } else if (t % 8 === 0 || t % 8 === 3) {
      const preferred = t % 8 === 0 ? 1 : -1, row = t - t % 8;
      const before = at(x, y - 1), after = at(x, y + 1);
      // A corner stands one square beyond the deck on both axes.
      // Require both returns and the matching diagonal walkway.
      if (row === 208 && after === t + 8 && [209, 210].includes(at(x + preferred, y)) &&
          [217, 218].includes(at(x + preferred, y + 1)) && lane(x + preferred, y + 1)) {
        sides.set(i, { floor: i + preferred + grid.w, dx: preferred, dy: 0, stone: sheet });
        continue;
      }
      const turn = row === 224 && [233, 234].includes(at(x - preferred, y)) &&
        [241, 242].includes(at(x - preferred, y + 1)) && lane(x - preferred, y);
      if (turn) {
        sides.set(i, { floor: i - preferred, dx: -preferred, dy: 0, stone: sheet });
        continue;
      }
      if (!(row === 224 && (before === t || after === t) ||
          row > 208 && before === t - 8 || row < 240 && after === t + 8)) continue;
      const dx = [preferred, -preferred].find(d => lane(x + d, y) &&
        (!grid.tile(x + d, y, 2) || [217, 218, 233, 234].includes(at(x + d, y))));
      if (dx) sides.set(i, { floor: i + dx, dx, dy: 0, stone: sheet });
    }
  }
  if (grid.tileset.tileset_names[3] !== 'TileA4') return;
  // A paired pier drawn down to the bottom of the panorama is a
  // vertical support. Never flatten a bank or a route through an arch.
  for (const [i, side] of sides) {
    if (side.dy !== -1 || sides.get(i + 1)?.dy !== -1) continue;
    const x = i % grid.w, y = Math.floor(i / grid.w);
    if (x + 1 >= grid.w || grid.h - y < 4) continue;
    let r = y + 1;
    for (; r < grid.h; r++) {
      const left = r === y + 1 ? 6371 : r === grid.h - 1 ? 6377 : 6369;
      const matches = a => grid.tile(a, r, 0) === left + (a - x) * 3 &&
        !grid.tile(a, r, 1) && !grid.tile(a, r, 2) && !grid.region(a, r) && !grid.anyPassable(a, r);
      if (!matches(x) || !matches(x + 1)) break;
    }
    if (r === grid.h) side.pier = sides.get(i + 1).pier = r - y - 1;
  }
}

// Hide only the paint absorbed into the solid. Keep region flags, lower
// layers, original event checks and the 2D map unchanged.
export function parapetView(grid, sides) {
  const paint = new Set(), skirts = new Set();
  for (const side of sides.values()) if (side.gap != null) paint.add(side.gap);
  for (const [i, side] of sides) if (side.leg) {
    for (let n = 1; n <= side.leg; n++) paint.add(i + n * grid.w);
  }
  for (const [i, side] of sides) if (side.stone) {
    if (side.dy) paint.add(side.floor);
    if (side.skirt) skirts.add(i + grid.w);
    for (let n = 1; n <= side.pier; n++) skirts.add(i + n * grid.w);
  }
  if (!paint.size && !skirts.size) return grid;
  return Object.assign(Object.create(grid), {
    passage: (x, y, bit, extra) => grid.passage(x, y, bit, extra),
    tile(x, y, z) {
      // Like the neighbouring rail with no painted support, the head
      // needs a solid artwork tile to survive empty-space detection.
      if (z === 2 && grid.valid(x, y) && sides.get(x + grid.w * y)?.leg)
        return (grid.tile(x, y, 2) & ~255) + 37;
      if (grid.valid(x, y) && (z === 2 && paint.has(x + grid.w * y) || z === 0 && skirts.has(x + grid.w * y))) return 0;
      return grid.tile(x, y, z);
    },
  });
}

export const PARAPET_HEIGHT = 0.68;

// A footing, rubble core and projecting coping. Close the end faces of
// each section so cutting out the next one exposes real masonry.
export function parapet(quad, x, y, side, start, end, size, stone, cap) {
  const east = !!side.dx;
  const edge = (east ? x : y) + (side.dx + side.dy > 0 ? 1 : 0);
  const center = edge - (side.dx + side.dy) * 0.15;
  const point = (u, h, v) => [
    (east ? center + v : x + u) * size, start + u * (end - start) + h * size,
    (east ? y + 1 - u : center + v) * size,
  ];
  const front = east ? [1, 0, 0] : [0, 0, 1], left = east ? [0, 0, 1] : [-1, 0, 0];
  const face = [1, 0.74, 0.74, 1], shade = [0.76, 0.63, 0.63, 0.76];
  const course = (lo, hi, d, texture) => {
    const a = point(0, hi, d), b = point(0, lo, d), c = point(1, lo, d), f = point(1, hi, d);
    const g = point(0, hi, -d), h = point(0, lo, -d), j = point(1, lo, -d), k = point(1, hi, -d);
    quad(texture, [a, b, c, f], face, front);
    quad(texture, [k, j, h, g], shade, front.map(n => -n));
    quad(texture, [g, h, b, a], shade, left);
    quad(texture, [f, c, j, k], shade, left.map(n => -n));
    quad(cap, [g, a, f, k], [1.06, 1, 1, 1.06], [0, 1, 0]);
    quad(cap, [b, h, j, c], shade, [0, -1, 0]);
  };
  if (side.pier) {
    for (let n = side.pier; n > 1; n--) course(-n, 1 - n, 0.38, stone);
    course(-1, -0.16, 0.43, cap);
  } else if (side.skirt) course(-1.08, -0.16, 0.15, stone);
  course(-0.16, 0.105, 0.173, cap);
  course(0.105, 0.554, 0.143, stone);
  course(0.554, PARAPET_HEIGHT, 0.184, cap);
}

// Splintered ends leave a visible gap. Each closed board belongs to the
// original blocked square, including its end grain when seen from below.
export function brokenDeck(buf, x, y, across, height, size, uv) {
  const point = (u, v, h) => across
    ? [(x + u) * size, height + h, (y + v) * size]
    : [(x + 1 - v) * size, height + h, (y + u) * size];
  const light = [0.96, 0.87, 0.87, 0.96], dark = [0.61, 0.44, 0.44, 0.61];
  for (const end of [0, 1]) for (let j = 0; j < 4; j++) {
    const length = 0.13 + ((x + y + 3 * j + end) % 5) * 0.043;
    const a = end ? 1 - length : 0, b = end ? 1 : length;
    const l = j / 4 + 0.008, r = (j + 1) / 4 - 0.008;
    const corners = h => [point(a, l, h), point(a, r, h), point(b, r, h), point(b, l, h)];
    const top = corners(0), bottom = corners(-0.115);
    buf.quad(top, uv, light, [0, 1, 0]);
    buf.quad([...bottom].reverse(), uv, dark, [0, -1, 0]);
    const normal = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      buf.quad([top[i], bottom[i], bottom[k], top[k]], uv, dark, normal[(i + (across ? 0 : 3)) % 4]);
    }
  }
}

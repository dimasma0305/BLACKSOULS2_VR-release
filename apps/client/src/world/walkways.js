import { F, isWallType } from './tiles.js';

const bridge = '雪仕様吊橋タイル', balcony = '地中海Tile_C';
export const winterBoards = 'ウィンターベル (7)';
export const ropeBridge = 'VXTileEkaidan';
export const walkwaySheet = name => name === bridge || name === balcony || name === winterBoards ||
  name === 'クリミア (5)' || name === 'VXTileC' || name === ropeBridge || name === 'World_B';

// The far handrail is drawn over water. The near one occupies two
// rows, with its upper half painted on the walkable edge of the deck.
// Each section owns only its outside foot, never a chest on the deck.
function timberCrossing(grid, source, occupied, boards, add) {
  const sheet = grid.tileset.tileset_names.indexOf(ropeBridge, 5);
  if (sheet < 5) return;
  const at = (x, y) => x + y * grid.w;
  const frame = (x, y) => source(x, y) - (sheet - 5) * 256;
  const flag = (x, y) => grid.flag(source(x, y)) & (F.ALL | F.STAR);
  for (let y = 0; y + 4 < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const back = frame(x, y);
    if (back < 218 || back > 222 || flag(x, y) !== F.ALL) continue;
    const front = frame(x, y + 4), end = back === 218 || back === 222;
    if (end ? front !== back + 16 : front < 235 || front > 237) continue;
    if (flag(x, y + 4) !== F.ALL || frame(x, y + 3) !== front - 8 || flag(x, y + 3) !== F.STAR) continue;
    const span = [1, 2, 3].map(j => y + j);
    if (!span.every(b => grid.anyPassable(x, b) && (end || grid.tile(x, b, 0) === 1612) &&
        !grid.tile(x, b, 1) && (b === y + 3 || !source(x, b)))) continue;
    const cap = end && frame(x, y - 1) === back - 8;
    const far = cap ? [[x, y], [x, y - 1]] : [[x, y]], near = [[x, y + 4], [x, y + 3]];
    if (end && !cap || [...far, ...near].some(c => occupied.has(at(...c)))) continue;
    if (!end) for (const b of span) boards.set(at(x, b), sheet);
    for (const [cells, side] of [[far, 1], [near, -1]]) {
      const row = cells[0][1];
      add(end ? 'tetherPost' : 'tetherRail', x, row + side * 0.4, cells, [cells[0]], {
        pose: end ? back : side > 0 ? back : front, anchor: [x, row + side],
        foundation: true, preserveLane: true, keepBed: true,
      });
    }
  }
}

// World_B uses a single cloud in four quadrants. Some straddle the
// horizon. They are mist over the path, independent of events below.
function lakeMist(grid, source, occupied, add) {
  const names = grid.tileset.tileset_names, sheet = names.indexOf('World_B', 5);
  if (sheet < 5 || names[0] !== 'World_A1') return;
  const start = (sheet - 5) * 256 + 238;
  for (let y = 0; y + 1 < grid.h; y++) for (let x = 0; x + 1 < grid.w; x++) {
    if (source(x, y) !== start) continue;
    const cells = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    const water = (a, b) => grid.tile(a, b, 0) >= 2048 && grid.tile(a, b, 0) < 2096 &&
      grid.tile(a, b, 1) >= 2096 && grid.tile(a, b, 1) < 2144;
    if (!cells.every(([a, b], j) => source(a, b) === start + (j % 2) + 8 * (j >> 1) &&
        grid.flag(source(a, b)) & F.STAR && !occupied.has(a + b * grid.w) &&
        (water(a, b) || grid.tile(a, b, 0) === 6272 && !grid.tile(a, b, 1)))) continue;
    const feet = cells.filter(c => water(...c));
    if (!feet.length) continue;
    add('mistBank', x + 0.5, y + 0.5, cells, feet, { w: 2, depth: 2,
      cols: [[start + 8, start], [start + 9, start + 1]], anchor: feet[0], pose: (x * 7 + y * 3) % 5,
      preserveLane: true, keepBed: true, onLedge: true, foundation: true });
  }
}

// The near and far runs of this railing have different perspective.
// Match only the cap that belongs to the slats below it. A gate's
// painted threshold (219) and any event there remain independent.
const gardenCaps = new Map([
  [176, [168]], [177, [169]], [178, [170]], [185, [169]],
  [200, [192]], [201, [193, 208, 209]], [202, [194]], [218, [210]], [220, [212, 228]],
]);

// Resolve these before the standard vertical stacks. A drawing of a rope
// running along a bridge is a row of independent spans, not a tall object.
export function walkways(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names, boards = new Map();
  const at = (x, y) => x + grid.w * y;
  const source = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) : -1;
  const add = (style, x, y, cells, feet, options = {}) => {
    for (const cell of cells) occupied.add(at(...cell));
    pieces.push({ style, model: 'scenery', x, y, cells, feet, w: 1, depth: 1,
      cols: [cells.map(c => source(...c))], ...options });
  };
  const garden = names.indexOf('VXTileC', 5);
  timberCrossing(grid, source, occupied, boards, add);
  lakeMist(grid, source, occupied, add);
  if (garden >= 5) {
    const offset = (garden - 5) * 256;
    const frame = (x, y) => source(x, y) - offset;
    const supported = (x, y) => {
      const ground = grid.tile(x, y, 1) || grid.tile(x, y, 0);
      return ground && !isWallType(ground) && !occupied.has(at(x, y));
    };
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = frame(x, y), caps = gardenCaps.get(k);
      if (!caps && k !== 184 && k !== 186) continue;
      if (!supported(x, y) || (grid.flag(source(x, y)) & (F.STAR | F.ALL)) !== F.ALL) continue;
      const cells = [[x, y]], feet = [[x, y]], top = frame(x, y - 1);
      const side = k === 184 || k === 186;
      if (side) {
        // The quarter-width returns are sometimes the only drawing on
        // their row. Require an adjacent matching rail or corner.
        const prev = k === 184 ? 176 : 178, next = k === 184 ? 192 : 194;
        if (top !== k && top !== prev && ![k, next].includes(frame(x, y + 1))) continue;
        // Fold the projecting bracket onto the end post. The square
        // ahead stays open even when this section breaks.
        if (k === 186 && top === 196 && supported(x, y - 1) && grid.anyPassable(x, y - 1) &&
            grid.flag(source(x, y - 1)) & F.STAR) cells.push([x, y - 1]);
      } else if (y || k >= 200) {
        if (!caps.includes(top) || occupied.has(at(x, y - 1))) continue;
        if (top === 192 || top === 194) {
          if (!supported(x, y - 1) || (grid.flag(source(x, y - 1)) & (F.STAR | F.ALL)) !== F.ALL) continue;
          feet.push([x, y - 1]);
        } else if (!(grid.flag(source(x, y - 1)) & F.STAR)) continue;
        cells.push([x, y - 1]);
      }
      const style = side ? 'gardenReturn' : k === 185 || top === 208 || top === 209 ? 'flowerRail' :
        k === 218 || k === 220 ? 'gateRail' : 'gardenRail';
      const pose = side && cells.length === 2 ? top : side || !y || k === 176 || k === 178 || k === 200 || k === 202 ? k : top;
      add(style, x, y - (feet.length - 1) / 2, cells, feet, { pose, anchor: feet[0],
        depth: feet.length, preserveLane: true, keepBed: true, foundation: true, gardenRail: true });
    }
  }
  const sheet = names.indexOf(bridge, 5);
  if (sheet >= 5) {
    const base = (sheet - 5) * 256;
    const tile = (x, y) => source(x, y) - base;
    // The centre of each repeated row has five walkable planks. Accept
    // complete rows only, so a gap or a changed route keeps its map art.
    const row = (x, y, start) => {
      for (let i = 0; i < 7; i++) {
        if (tile(x + i, y) !== start + i || occupied.has(at(x + i, y)) ||
            grid.anyPassable(x + i, y) !== (i > 0 && i < 6)) return false;
      }
      return true;
    };
    for (let x = 0; x + 6 < grid.w; x++) for (let y = 0; y < grid.h; y++) {
      if (!row(x, y, 57)) continue;
      let end = y + 1;
      while (row(x, end, 57)) end++;
      if (end - y < 2) continue;
      // Match the original end frames, including the far half of the sheet.
      // Unpainted pixels and the passable centre are never tower feet.
      function tower(top) {
        const cells = [], feet = [], first = top ? y - 6 : end;
        for (let j = 0; j < (top ? 6 : 8); j++) for (let i = 0; i < 9; i++) {
          const a = x + i - 1, b = first + j, t = tile(a, b);
          if (!grid.valid(a, b)) return false;
          const expected = (top ? 8 : 64) + j * 8 + (i === 8 ? 128 : i);
          if (top ? [10, 11, 12, 13, 14, 37, 43, 44, 45, 51, 52, 53].includes(expected) : expected === 64) {
            if (source(a, b)) return false;
            continue;
          }
          if (t !== expected || occupied.has(at(a, b))) return false;
          if (!top && i >= 2 && i <= 6) {
            if (!grid.anyPassable(a, b)) return false;
            continue;
          }
          if (!top && j < 5 && (i === 1 || i === 7)) continue;
          cells.push([a, b]);
          if (!grid.anyPassable(a, b)) feet.push([a, b]);
        }
        if (!feet.length) return false;
        const z = top ? y - 2 : end + 6;
        add('snowTrestle', x + 3, z, cells, feet, { w: 7, pose: top ? -1 : 1, anchor: [x + 3, z],
          cols: Array.from({ length: 9 }, (_, i) => cells.filter(c => c[0] === x - 1 + i).reverse().map(c => source(...c))) });
        return true;
      }
      const near = tower(true);
      const far = [65, 73, 81, 89, 97].every((start, j) => row(x, end + j, start)) && tower(false);
      const stop = end + (far ? 5 : 0);
      for (let z = y; z < stop; z++) {
        for (const side of [-1, 1]) {
          const a = x + 3 + side * 3;
          const distance = Math.min(z - y, stop - 1 - z);
          const pose = distance >= 10 ? 0 : (z - y === distance ? -1 : 1) * (10 - distance);
          add('ropeSpan', a - side * 0.36, z, [[a, z]], [[a, z]], { pose, anchor: [a - side, z] });
        }
      }
      for (let z = y; z < end + (far ? 8 : 0); z++)
        for (let i = 1; i < 6; i++) boards.set(at(x + i, z), sheet);
      // The last two lengths at each bank are part of the trestle.
      if (near) for (let i = 1; i < 6; i++) {
        const k = at(x + i, y - 1);
        if (grid.anyPassable(x + i, y - 1)) boards.set(k, sheet);
      }
      y = end - 1;
    }
  }
  // The route across the snow is drawn over a wall in the lower town.
  // The centre is walkable. The two narrow rims belong along its edges.
  // Event spans fill some gaps at a different height and keep their own
  // owners. Never bridge a missing row or infer passage from a rim.
  const winter = names.indexOf(winterBoards, 5);
  if (winter >= 5) {
    const base = (winter - 5) * 256;
    // Two versions of the same street. Down below the whole snow bridge
    // is overhead art. On the upper route the centre row is the walkway.
    for (let y = 0; y + 2 < grid.h; y++) for (let x = 0; x + 4 < grid.w; x++) {
      if (!base || source(x, y) !== base) continue;
      const cols = [], cells = [];
      let above = true, across = true;
      for (let u = 0; u < 5; u++) {
        const col = [], inner = u > 0 && u < 4;
        for (let v = 2; v >= 0; v--) {
          const a = x + u, b = y + v, t = source(a, b);
          if (t !== base + (inner ? 1 : u / 2) + 8 * v || occupied.has(at(a, b))) break;
          col.push(t);
          cells.push([a, b]);
          const pass = grid.anyPassable(a, b);
          if (!(grid.flag(t) & F.STAR) || pass !== inner) above = false;
          if (grid.flag(t) & F.STAR || pass !== (!inner || v === 1)) across = false;
        }
        cols.push(col);
      }
      if (cells.length !== 15) continue;
      if (above) {
        const feet = cells.filter(([a]) => a !== x && a !== x + 4);
        add('snowOverpass', x + 2, y + 1, cells, feet, { w: 5, depth: 3, cols, keepBed: true,
          preserveLane: true, supports: cells.filter(([a]) => a === x || a === x + 4) });
      } else if (across) {
        for (let a = x; a <= x + 4; a++) {
          boards.set(at(a, y + 1), winter);
          if (a === x || a === x + 4) continue;
          for (const side of [-1, 1]) {
            const foot = [a, y + 1 + side];
            add('snowParapet', a, y + 1 + 0.57 * side, [foot], [foot],
              { pose: side, anchor: [a, y + 1] });
          }
        }
      }
    }
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const t = source(x, y) - base;
      if (![4, 12, 20].includes(t) || occupied.has(at(x, y)) || !grid.anyPassable(x, y)) continue;
      const pair = source(x - 1, y) === base + t - 1 && source(x + 1, y) === base + t + 1 &&
        !occupied.has(at(x - 1, y)) && !occupied.has(at(x + 1, y));
      if (!pair && (t !== 12 || ![-1, 1].some(d => source(x, y + d) === base + 12 &&
          !occupied.has(at(x, y + d)) && grid.anyPassable(x, y + d)))) continue;
      boards.set(at(x, y), winter);
      if (!pair) continue;
      for (const side of [-1, 1]) {
        const a = x + side, cells = [[a, y]];
        add('frostRail', x + side * 0.58, y, cells, cells,
          { anchor: [x, y], pose: side * t, openEnd: grid.anyPassable(a, y) });
      }
    }
  }
  const yard = names.indexOf('クリミア (5)', 5);
  if (yard >= 5) {
    const base = (yard - 5) * 256;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const t = source(x, y) - base;
      if (![64, 65, 66, 72, 88, 89, 90].includes(t) || occupied.has(at(x, y)) || grid.anyPassable(x, y)) continue;
      const floor = grid.tile(x, y, 0);
      // The perimeter is painted on a strip of blocked path. Leave the
      // same railing on the outside of a building to its wall owner.
      if (grid.tile(x, y, 1) || !(floor === 1552 || floor === 1545 || floor >= 3328 && floor < 3376)) continue;
      const cells = [[x, y]];
      if (t !== 72) {
        if (source(x, y - 1) !== base + t - 8 || occupied.has(at(x, y - 1)) ||
            !(grid.flag(base + t - 8) & F.STAR)) continue;
        cells.push([x, y - 1]);
      } else {
        const cap = source(x, y - 1) - base, foot = source(x, y + 1) - base;
        if ((cap === 56 || cap === 58 && (grid.flag(base + cap) & F.STAR)) &&
            !occupied.has(at(x, y - 1))) cells.push([x, y - 1]);
        if ((foot === 80 || foot === 82) && source(x, y + 2) !== base + foot + 8 && (grid.flag(base + foot) & F.STAR) &&
            !occupied.has(at(x, y + 1))) cells.push([x, y + 1]);
      }
      add(t === 89 ? 'yardScroll' : 'yardPier', x, y, cells, [[x, y]], { pose: t, flatBase: true });
    }
  }
  const pond = names.indexOf('VXTileE', 5), blue = names.indexOf(balcony, 5);
  if (pond < 5 && blue < 5) return boards;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = source(x, y);
    if (!t || occupied.has(at(x, y))) continue;
    const k = t & 255, slot = 5 + (t >> 8), cells = [[x, y]];
    if (slot === pond && [120, 121, 128, 129, 136, 137].includes(k) && !grid.anyPassable(x, y)) {
      const mid = (t & ~255) + 128 + (k & 1);
      const before = source(x, y - 1), after = source(x, y + 1);
      // Keep single two-high posts for the ordinary furniture recognizer.
      if (k < 128 ? after !== mid : k > 129 ? before !== mid || source(x, y - 2) !== mid :
        before !== mid && after !== mid) continue;
      const side = k & 1 ? -1 : 1;
      const anchor = grid.valid(x + side, y) && grid.anyPassable(x + side, y) ? [x + side, y] : [x, y];
      add('pondRail', x + side * 0.33, y, cells, cells, { anchor, pose: k });
    }
    if (slot !== blue || !grid.anyPassable(x, y)) continue;
    const left = k === 146 || k === 154, right = k === 148 || k === 156;
    const front = [132, 133, 134, 135, 138, 139, 140, 147, 154, 155, 156].includes(k);
    if (!(left || right || front) || !(grid.flag(t) & (F.ALL | F.STAR))) continue;
    const side = left ? -1 : right ? 1 : 0;
    add('balconyRail', x, y, cells, cells, { pose: k, side, front, anchor: [x, y] });
  }
  return boards;
}

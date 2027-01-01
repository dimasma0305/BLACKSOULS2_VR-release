import { F, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const spills = '少女の悪夢 (2)', school = '少女の悪夢3', bears = '子供部屋';
const beds = '子供部屋2', toys = '子供部屋 (2)', tombs = 'B_おばけ改変④', manor = 'B_おばけ改変②';

export function nurserySheet(name) {
  return name === spills || name === school || name === bears || name === beds ||
    name === toys || name === tombs || name === manor;
}

// Do not raise paint, chalk or the visible smear between two heaps into
// another collision object. They share the ground's break and rewind.
export function nurserySurface(grid, x, y, t) {
  if (!t || t >= 1024 || grid.flag(t) & (F.ALL | F.STAR)) return false;
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === spills && (k === 40 || k === 41 || k >= 88 && k <= 119 ||
      k >= 130 && k <= 149 || k >= 162 && k <= 214)) return 'blood smear';
  if (sheet === school && (k === 80 || k === 81 || k >= 88 && k <= 94 ||
      k >= 201 && k <= 203 || k >= 209 && k <= 211)) return 'blood smear';
  if (sheet === toys && k === 26 || sheet === manor && k === 234) return 'loose paper';
  if (sheet === manor && k === 253) return 'window light';
  if (sheet === manor && k === 231) return 'painted sigil';
  return false;
}

export function nurseryMargin(grid, x, y, t) {
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if ((sheet === manor && k === 236 || sheet === spills && [91, 92, 93, 95, 116, 130, 133, 162, 165, 177, 215].includes(k)) &&
      grid.anyPassable(x, y)) return 'transparent floor';
}

function heaps(grid, pieces, occupied) {
  const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, spills, 'nursery');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 139 || k === 163) rect(x, y, k, 2, 2, 'nurseryHeap', 1.38, 0.699);
    if (k === 174) rect(x, y, k, 1, 1, 'nurseryHeap', 0.639, 0.529);
    if (k === 179 && stamp(x - 1, y, [[null, 179, 180, null, null],
      [186, 187, 188, 189, 190], [194, 195, 196, 197, 198]], 'nurseryHeap', 1.38, 0.705,
    { depth: 2, pose: 179 })) {
      const p = pieces.at(-1);
      p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b));
    }
    if (k === 89 && stamp(x - 1, y, [[null, 89, 90], [96, 97, null], [104, 105, null]],
        'nurseryHeap', 1.38, 0.71, { depth: 2, pose: 89 })) {
      const p = pieces.at(-1);
      p.w = 2;
      p.x = x - 0.5;
    }
    if (k === 102) rect(x, y, k, 1, 2, 'nurseryHeap', 0.97, 0.617, { depth: 2 });
  }
}

function schoolroom(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, school, 'nursery');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 132) rect(x, y, k, 3, 3, 'nurseryPlush', 3.81, 0.67, { depth: 2 });
    if (k === 224 || k === 248) rect(x, y, k, 1, 1, 'skullHeap', 0.949, 0.57);
    if (k === 240) stamp(x, y, [[240, 241, 242, null], [248, 249, 250, 251]], 'nurserySkull', 1.636, 0.68);
    if (k === 217) {
      if (at(x, y + 1) === 225) rect(x, y, k, 3, 2, 'nurserySkull', 1.636, 0.68);
      // A second clipped row is drawn across the passage, without a
      // blocking base underneath. Keep only loose skulls at foot level.
      else if (at(x + 3, y) === 248)
        rect(x, y, k, 3, 1, 'nurserySkull', 0.285, 0.68, { onLedge: true, pose: 218 });
    }
    if (k === 239 && stamp(x, y, [[239, 237, 238], [247, 245, 246], [255, 253, 254]],
      'nurseryCouch', 1.563, 0.642, { depth: 2 })) {
      // The drawn hem crosses a walkable tile along the front.
      const p = pieces.at(-1);
      p.y--;
      p.feet = p.feet.map(([a, b]) => [a, b - 1]);
      p.anchor = p.feet[0];
    }
  }
}

function coffins(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, tombs, 'nursery');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y), sideways = k === 1 || k === 5 || k === 25 || k === 29;
    if (!sideways && ![9, 10, 13, 14].includes(k)) continue;
    const h = sideways ? 1 : 2, w = sideways ? 2 : 1;
    if (grid.anyPassable(x, y) || grid.anyPassable(x + w - 1, y + h - 1)) continue;
    if (rect(x, y, k, w, h, 'nurseryCoffin', k === 5 || k === 29 || k === 13 || k === 14 ? 0.941 : 0.857,
      0.591, { depth: h })) pieces.at(-1).flatBase = true;
  }
}

function playroom(grid, pieces, occupied, sheet) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, sheet, 'nursery');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (sheet === bears && k === 227) rect(x, y, k, 3, 4, 'nurseryPlush', 3.81, 0.67, { depth: 2 });
    if (sheet === beds) {
      if (k === 0 && grid.anyPassable(x, y) && grid.anyPassable(x, y + 2) &&
          rect(x, y, 0, 1, 3, 'nurseryCot', 0.994, 0.64)) {
        const p = pieces.at(-1);
        p.y--;
        p.anchor = [x, p.y];
        p.feet = [p.anchor];
      }
      if (k === 2) rect(x, y, k, 1, 2, 'nurseryShelf', 2.21, 0.599);
      if (k === 3 || k === 11) rect(x, y, k, 1, 1, 'nurseryBasket', 0.984, 0.64);
    }
    if (sheet === toys) {
      if (k === 2) rect(x, y, k, 1, 1, 'nurseryCar', 0.56, 0.496);
      if (k === 9) rect(x, y, k, 1, 1, 'nurseryPlush', 1.143, 0.492);
      if (k === 16 || k === 17) rect(x, y, k, 1, 1, 'nurseryBook', 0.247, 0.578);
      if (k === 18 || k === 19) rect(x, y, k, 1, 1, 'nurseryBlocks', 0.874, 0.577);
    }
  }
}

function hall(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, manor, 'nursery');
  const wall = (x, y) => isWallType(grid.tile(x, y, 0));
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 6 && wall(x, y) && !wall(x, y + 2))
      stamp(x - 1, y, [[null, 6, 7], [13, 14, 15], [21, 22, 23]], 'nurseryPiano', 2.068, 0.677, { pose: 6 });
    if ((k === 32 || k === 34) && wall(x, y) && !wall(x, y + 1))
      rect(x, y, k, 2, 2, 'nurseryCounter', 1.356, 0.643);
    if (k === 110 && !wall(x, y + 1)) rect(x, y, k, 1, 2, 'nurseryMirror', 1.947, 0.559);
    if (wall(x, y)) continue;
    const onLedge = grid.anyPassable(x, y);
    if (k === 77) rect(x, y, k, 1, 1, 'nurseryKeg', 1.37, 0.557);
    if (k === 100) rect(x, y, k, 1, 1, 'nurseryStool', 0.643, 0.475, { onLedge });
    if (k === 147) rect(x, y, k, 2, 2, 'nurseryCouch', 1.563, 0.647);
    if (k === 214) rect(x, y, k, 1, 1, 'nurseryDish', 0.309, 0.561);
    if (k >= 219 && k <= 222) rect(x, y, k, 1, 1, 'nurseryBottle', 0.759, 0.469, { onLedge });
    if (k === 229) rect(x, y, k, 1, 1, 'nurseryBook', 0.247, 0.552);
    if (k === 230) rect(x, y, k, 1, 1, 'nurseryKeg', 1.01, 0.542);
    if (k === 243) rect(x, y, k, 1, 2, 'nurseryDesk', 1.306, 0.603);
  }
}

export function nurseryPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (names.includes(spills, 5)) heaps(grid, pieces, occupied);
  if (names.includes(school, 5)) schoolroom(grid, pieces, occupied);
  if (names.includes(tombs, 5)) coffins(grid, pieces, occupied);
  if (names.includes(manor, 5)) hall(grid, pieces, occupied);
  for (const sheet of [toys, beds, bears]) if (names.includes(sheet, 5)) playroom(grid, pieces, occupied, sheet);
}

export function nurseryTargets(prop, { style, x, y, feet, high, pose }) {
  if (style === 'nurseryCouch' || style === 'nurseryStool') prop.seatHeight = 0.643;
  if (style === 'nurseryPlush' && pose !== 9) {
    prop.targets = feet.map(([a, b]) => [a, b, 0, 1.953, 0.632]);
    prop.targets.push([x, y, 1.59, high, 1.606]);
  }
  if (style === 'nurseryCot') prop.targets = [-0.353, 0.353].map(d => [x, y + d, 0, high, 0.526]);
}

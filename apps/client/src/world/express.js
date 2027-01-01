import { F } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

export const palaceSheet = 'RoyalTileset-TileE', expressSheet = '廃駅３';

// Gilded margins and carpet are part of the walking surface. Keep their
// original step art on the tread instead of raising an obstruction.
export function expressSurface(grid, x, y, t) {
  if (!(t > 0 && t < 1024) || grid.tileset.tileset_names[5 + (t >> 8)] !== palaceSheet ||
      grid.flag(t) & F.STAR || !grid.anyPassable(x, y)) return false;
  const k = t & 255;
  if (k < 48 && k % 8 >= 6) return 'stair tread';
  if (k === 36) return 'window light';
  if (k === 59) return 'transparent floor mask';
  return false;
}

const wagon = [
  [216, 217, 218, 219, 220, 221], [224, 225, 226, 227, 228, 229],
  [234, 235, 236, 234, 235, 236], [242, 243, 244, 242, 243, 244], [248, 249, 250, 251, 252, 253],
];
const gateway = [
  [165, 165, 165, 165, 165, 165, 165], [184, 185, 186, 186, 186, 187, 188],
  [192, 193, 194, 194, 194, 195, 196],
  [200, null, null, null, null, null, 204], [208, null, null, null, null, null, 212],
];
const alcove = [[28, 29, 30, 31], [76, 77, 78, 79], [84, 101, 102, 87]];
const counter = [[144, 145, 145, 145, 146], [152, 153, 153, 153, 154]];

export function expressPieces(grid, pieces, occupied) {
  for (const sheet of [palaceSheet, expressSheet]) {
    if (!grid.tileset.tileset_names.includes(sheet, 5)) continue;
    const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, sheet, 'express');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k < 0) continue;
      const start = pieces.length;
      if (sheet === palaceSheet) {
        if (k === 21) rect(x, y, k, 1, 3, 'expressLamp', 2.14, 0.43);
        if (k === 5) rect(x, y, k, 1, 2, 'expressPlanter', 1.46, 0.44);
        if (k === 128) rect(x, y, k, 2, 3, 'expressWardrobe', 2.91, 0.79);
        if (k === 8) stamp(x, y, [[8]], 'expressHearth', 1.17, 0.46);
        if (k === 57 || k === 58 || k === 73 || k === 74)
          stamp(x, y, [[k], [k < 73 ? k + 8 : 67]], 'expressRail', k < 73 ? 1.28 : 1.02, 0.31);
        if (k === 64 || k === 68)
          stamp(x, y, [[k]], 'expressRail', 1.02, 0.31, { onLedge: grid.anyPassable(x, y) });
        if (k === 42 && !y && grid.anyPassable(x, y) && grid.valid(x, y + 1) &&
            grid.anyPassable(x, y + 1) && rect(x, y, k, 1, 2, 'expressCellDoor', 2.34, 0.4, { onLedge: true })) {
          const p = pieces.at(-1);
          p.y = y;
          p.feet = [p.anchor = [x, y]];
        }
      } else {
        if (k === 165) stamp(x, y, gateway, 'expressArch', 5.86, 0.73);
        if (k === 216 && stamp(x, y, wagon, 'expressCar', 3.98, 0.8, { depth: 2 })) {
          // Doorways and the track bed are walkable. Keep the map's
          // original stops, even those drawn up in the roof of the car.
          const p = pieces.at(-1), stops = p.cells.filter(([a, b]) => !grid.anyPassable(a, b));
          if (stops.length) {
            p.feet = stops;
            p.anchor = stops.find(([, b]) => b >= y + 3) || stops[0];
          } else p.onLedge = p.keepBed = true;
        }
        if (k === 28 && stamp(x, y, alcove, 'expressWindow', 3.58, 0.74)) {
          // The two outer jambs belong to the structural wall behind
          // the trim. Only the two panes close the recess.
          const p = pieces.at(-1);
          p.feet = p.cells.filter(([a, b]) => a > x && a < x + 3 && b > y && !grid.anyPassable(a, b));
          if (!p.feet.length) {
            p.onLedge = p.keepBed = true;
            p.feet = [[x + 1, y + 2], [x + 2, y + 2]];
          }
          p.anchor = p.feet[0];
        }
        if (k === 8) stamp(x, y, [[8, 9], [8, 9], [16, 17]], 'expressSeat', 1.52, 0.74, { depth: 3 });
        if (k === 130) rect(x, y, k, 1, 2, 'expressCounter', 1.18, 0.75, { depth: 2 });
        // The last row of each drawing is a shadow cast into the aisle.
        if (k === 2 && stamp(x, y, [[2, 3], [10, 11], [10, 11], [22, 23]], 'expressSeat', 1.52, 0.74, { depth: 3 }) ||
            k === 144 && stamp(x, y, counter, 'expressCounter', 1.18, 0.75) ||
            k === 173 && rect(x, y, k, 1, 2, 'expressCounter', 1.18, 0.75)) {
          const p = pieces.at(-1);
          p.y--;
          p.feet = p.feet.map(([a, b]) => [a, b - 1]);
          p.anchor = p.feet[0];
        }
        if (k === 172) stamp(x, y, [[172, 172, 172], [189, 190, 191]], 'expressCounter', 1.18, 0.75, { depth: 2 });
      }
      if (pieces.length > start) pieces.at(-1).flatBase = true;
    }
  }
}

export function expressTargets(prop, piece) {
  const { x, y, style, pose, high } = piece;
  // The original pickup glints sit on these cells. The same live ledge
  // used for seated actors drops them to the floor while the prop is gone.
  if (style === 'expressSeat') prop.seatHeight = 0.61;
  if (style === 'expressCounter') prop.seatHeight = high;
  if (style === 'expressWardrobe') prop.seatHeight = 1.05;
  if (style === 'expressRail' || style === 'expressCellDoor') {
    const side = pose === 64 ? 1 : pose === 68 ? -1 : 0;
    prop.targets = [-0.33, 0, 0.33].map(u =>
      [x + (side ? 0.42 * side : u), y + (side ? u : pose === 42 ? -0.395 : 0), 0, high, 0.29]);
    if (side && piece.onLedge) prop.edgeRail = true;
  }
  if (style === 'expressArch') {
    for (let i = -2; i <= 2; i++) prop.targets.push([x + i, y, Math.abs(i) === 2 ? 3.26 : 4.22, high, 0.76]);
  }
  if (style === 'expressWindow') {
    prop.targets = [-1.5, -0.5, 0.5, 1.5].map(dx => [x + dx, y + 0.46, 0, high, 0.69]);
  }
  if (style === 'expressCar') {
    prop.targets = [];
    for (let i = -2.5; i <= 2.5; i++) for (const side of [-1, 1]) {
      prop.targets.push([x + i, y + side * 0.5, 0.73, high, 0.8]);
      if (Math.abs(i) >= 1.5) prop.targets.push([x + i, y + side * 0.72, 0, 0.78, 0.44]);
    }
  }
}

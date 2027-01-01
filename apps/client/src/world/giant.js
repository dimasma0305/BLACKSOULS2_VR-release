import { tileDrawing } from './tile-drawing.js';

export const giantSheets = ['巨大部屋-1', '巨大部屋-2', '巨大部屋-3', '巨大部屋-4', 'フリッセル (4)'];

// The drawing is wider than the tabletop. Its left shadow is displaced
// down one row and the right margin repeats a transparent tile.
const table = Array.from({ length: 10 }, (_, j) => [j < 2 ? null : (j - 1) * 8,
  ...Array.from({ length: 6 }, (_, i) => 8 * j + i + 1), j < 4 ? 92 : 8 * j + 7]);
table.push([72, null, null, null, null, null, null, null]);

// The two settees use opposite halves of the same giant upholstery. A
// repeated middle row extends their seats along the length of the hall.
const settees = [0, 4].map(k => [0, 8, 16, k ? 24 : 40, 40, 40, 40, 40, 40, 48, 56, 64, 72, 80]
  .map(n => [n + k, n + k + 1, n + k + 2, n + k + 3]));
const cabinet = Array.from({ length: 11 }, (_, y) => [0, 1, 2, 3, 4, 5, 6, 7, 128].map(x => x + y * 8));

const pavilion = [
  ...Array.from({ length: 7 }, (_, j) => [...Array.from({ length: 8 }, (_, i) => 8 * j + i),
    j < 2 ? null : 41 + 8 * j]),
  [56, null, 58, null, null, null, 62, 63, 97], [64, null, 66, null, null, null, 70, null, 105],
  ...[74, 82, 90].map(k => [null, null, k, null, null, null, k + 4, null, null]),
];

// Keep the ironwork six metres above the aisle. The northeastern return
// has a seventh pier, independent of the two event tiles on the rear pair.
export const giantPiers = [[-4, 0], [-2, -3], [2, -3], [4, 0], [2, 3], [-2, 3]];

export function giantPieces(grid, pieces, occupied) {
  for (const sheet of giantSheets) {
    if (!grid.tileset.tileset_names.includes(sheet, 5) || sheet === giantSheets[3]) continue;
    const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, sheet, 'giant');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k < 0) continue;
      const before = pieces.length;
      if (sheet === giantSheets[0]) {
        if (k === 1 && stamp(x - 1, y, table, 'giantTable', 5.16, 0.77, { depth: 9, pose: 1 })) {
          const p = pieces.at(-1);
          p.w = 6;
          p.depth = 8;
          p.y = y + 5.5;
          p.feet = p.feet.filter(([a]) => a >= x && a < x + 6);
          p.anchor = p.feet[0];
        }
      } else if (sheet === giantSheets[1]) {
        if (k === 0 || k === 4)
          stamp(x, y, settees[k / 4], 'giantSettee', 6.32, 0.78, { depth: 12 });
      } else if (sheet === giantSheets[2]) {
        // The feet sit in front of the masonry, above a walkable, painted
        // shadow. Do not claim the last row with its live pickup.
        if (k === 0 && stamp(x, y, cabinet, 'giantCabinet', 8.91, 0.76)) {
          const p = pieces.at(-1);
          p.y--;
          p.feet = p.feet.map(([a, b]) => [a, b - 1]);
          p.anchor = p.feet[0];
        }
      } else {
        if (k === 0 && stamp(x, y, pavilion, 'giantGazebo', 7.75, 0.54, { depth: 9 })) {
          const p = pieces.at(-1);
          p.y = y + 7.5;
          p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b));
          if (!p.feet.length) {
            p.feet = [[x + 2, y + 11], [x + 6, y + 11]];
            p.onLedge = p.keepBed = true;
          }
          p.anchor = p.feet[0];
        }
        if (k === 113) rect(x, y, k, 1, 2, 'giantChair', 1.54, 0.52);
        if (k === 118) rect(x, y, k, 1, 2, 'giantHedge', 1.59, 0.68, { depth: 2 });
        if (k === 155 && rect(x, y, k, 3, 3, 'giantHedge', 3.76, 0.69, { depth: 2 })) {
          const p = pieces.at(-1);
          p.feet = p.feet.filter(([a, b]) => b === y + 1 || a === x + 1);
          p.anchor = p.feet[0];
        }
        if (k === 203 || k === 227) rect(x, y, k, 3, 3, 'giantHedge', k === 203 ? 3.91 : 3.99, 0.71);
        if (k === 238) stamp(x - 1, y, [[null, 238, 239], [null, 246, 247], [253, 254, 255]],
          'giantHedge', 3.54, 0.67, { pose: k });
        if (k === 240) rect(x, y, k, 3, 2, 'giantHedge', 2.26, 0.72);
      }
      if (pieces.length > before) pieces.at(-1).flatBase = true;
    }
  }
}

export function giantTargets(prop, { x, y, style, high, pose, feet }) {
  if (style === 'giantChair') prop.seatHeight = 0.54;
  if (style === 'giantSettee') {
    prop.seatHeight = 2.94;
    const back = x + (pose === 4 ? 1.5 : -1.5);
    prop.targets = feet.map(([a, b]) => [a, b, 0, a === back ? high : Math.abs(b - y) > 5 ? 4.18 : 2.94, 0.79]);
  }
  if (style === 'giantTable') {
    // Crossbars and posts catch lower attacks. The centre of the
    // tabletop can be cut from above without an invisible slab below it.
    prop.targets = feet.map(([a, b]) => [a, b, 4.04, high, 0.79]);
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      prop.targets.push([x + i * 2.33, y + j * 3.26, 0, 4.21, 0.81]);
      for (const u of [0.5, 1.5]) prop.targets.push([x + i * u, y + j * 3.26, 0.69, 1.25, 0.77]);
    }
  }
  if (style === 'giantHedge') {
    if (pose === 118) prop.seatHeight = 0.67;
    else if (pose === 155) prop.targets = [[x, y, 0, high, 0.85],
      [x - 0.83, y, 1.45, high, 0.88], [x + 0.83, y, 1.45, high, 0.88]];
    else if (pose === 238) prop.targets = [[x, y, 0, 1.38, 0.9], [x - 0.91, y, 0, 1.19, 0.68],
      [x + 0.82, y, 0, 2.59, 0.74], [x + 0.45, y, 2.31, high, 0.6]];
    else if (pose !== 240) prop.targets = [[x, y, 0, high, 0.86],
      [x - 0.86, y, 0.45, 2.81, 0.89], [x + 0.86, y, 0.45, 2.81, 0.89]];
  }
  if (style === 'giantGazebo') {
    prop.targets = [];
    for (const [a, b] of [...giantPiers, [4, -4]]) {
      const top = b === -4 ? 4.68 : 5.28;
      prop.targets.push([x + a, y + b, 0, top, 0.58]);
      for (const j of [-0.5, 0.5]) prop.targets.push([x + a, y + b + j, 0, 0.68, 0.62]);
    }
    for (let i = 0; i < giantPiers.length; i++) {
      const [a, b] = giantPiers[i], [c, d] = giantPiers[(i + 1) % giantPiers.length];
      for (const u of [0.25, 0.5, 0.75]) {
        prop.targets.push([x + a * u, y + b * u, 6.72 - u * 1.94, high - u * 1.64, 0.64]);
        prop.targets.push([x + a + (c - a) * u, y + b + (d - b) * u, 4.51, 5.29, 0.77]);
      }
    }
    prop.targets.push([x, y, 6.99, high, 0.64]);
  }
}

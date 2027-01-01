import { tileDrawing } from './tile-drawing.js';
import { F } from './tiles.js';

export const entertainSheets = ['クインランド (3)', 'クインランド (2)'];

// The transparent upper tile caps the solid front of the raised stage.
// Preserve both the stage lip and the special battle crossing on map 374.
export function entertainSurface(grid, x, y, t) {
  if ((t & 255) !== 255 || grid.tileset.tileset_names[5 + (t >> 8)] !== entertainSheets[0] ||
      (grid.flag(t) & (F.ALL | F.STAR)) !== F.ALL) return false;
  const floor = grid.tile(x, y, 0), trim = grid.tile(x, y, 1);
  return floor === 3744 && trim === 3480 || floor === 3728 && trim === 3468 ||
    floor === 3752 && trim === 3478 ? 'stage lip' : false;
}

export function entertainPieces(grid, pieces, occupied) {
  for (const sheet of entertainSheets) {
    if (!grid.tileset.tileset_names.includes(sheet, 5)) continue;
    const { at, rect } = tileDrawing(grid, pieces, occupied, sheet, 'entertain');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k < 0) continue;
      const start = pieces.length;
      if (sheet === entertainSheets[0]) {
        if ((k === 0 || k === 40) && rect(x, y, k, 5, k === 0 ? 5 : 4,
          'entertainTent', k === 0 ? 5.88 : 5.62, 0.76, { depth: k === 0 ? 3 : 2 })) {
          // The top two rows overlap the gallery's back wall. The eaves
          // cover two side aisles, and one guy is pegged to the next row.
          const p = pieces.at(-1);
          p.depth = 2;
          p.y = y + 2.5;
          p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b));
          if (!p.feet.length) {
            p.feet = [[x + 2, y + 3]];
            p.onLedge = p.keepBed = true;
          }
          p.anchor = p.feet[0];
        }
        if (k === 23) rect(x, y, k, 1, 1, 'entertainCasks', 1.26, 0.72);
        if (k === 200) rect(x, y, k, 1, 1, 'entertainCrate', 0.893, 0.63);
        if (k === 61) rect(x, y, k, 2, 3, 'entertainWagon', 2.82, 0.76, { depth: 2 });
        if (k === 87) rect(x, y, k, 1, 3, 'entertainBanner', 2.97, 0.2);
        if (k === 84 && rect(x, y, k, 2, 3, 'entertainBanner', 3.78, 0.27))
          pieces.at(-1).feet = [[x, y + 2]];
      } else {
        if (k === 43) rect(x, y, k, 1, 1, 'entertainStool', 0.72, 0.424);
        if (k === 48 || k === 80) {
          if (rect(x, y, k, k === 48 ? 4 : 3, 4, 'entertainStatue', 4.61, 0.71, { depth: 2 }) && k === 80) {
            const p = pieces.at(-1);
            p.feet = p.feet.filter(([a]) => a === x + 1);
            p.anchor = p.feet[0];
          }
        }
      }
      if (pieces.length > start) pieces.at(-1).flatBase = true;
    }
  }
}

export function entertainTargets(prop, { x, y, style, pose, high, feet }) {
  if (style === 'entertainTent') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, b > y + 1 ? 0.46 : 2.93, b > y + 1 ? 0.31 : 0.75]);
    for (let u = -2; u <= 2; u++) {
      const roof = Math.abs(u) === 2 ? 3.45 : u ? 4.18 : 4.84;
      prop.targets.push([x + u, y, 2.81, roof, 0.79]);
      for (const side of [-1, 1]) prop.targets.push([x + u, y + side * 0.66, 2.81, 3.58, 0.68]);
    }
    prop.targets.push([x, y, 4.6, high, 0.265]);
    if (pose === 0) prop.targets.push([x - 2, y + 1, 0.34, 2.93, 0.21]);
  }
  if (style === 'entertainCasks' || style === 'entertainCrate' || style === 'entertainStool') prop.seatHeight = high;
  if (style === 'entertainBanner') {
    prop.targets = pose === 84 ?
      [[x - 0.5, y, 0, high, 0.141], [x, y, 2.38, 3.58, 0.649], [x + 0.649, y, 2.81, 3.31, 0.397]] :
      [[x - 0.376, y, 0, high, 0.117], [x + 0.376, y, 0, high, 0.117], [x, y, 0.563, 2.9, 0.514]];
  }
  if (style === 'entertainStatue') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, pose === 48 && Math.abs(a - x) > 1 ? 1.59 : 0.96, 0.72]);
    prop.targets.push([x, y, 0.93, 3.67, 0.754], [x, y, 3.64, high, 0.415]);
  }
}

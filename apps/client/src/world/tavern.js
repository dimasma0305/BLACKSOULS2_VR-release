import { isWallSide } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';
import { studySheet } from './regal.js';

// The Dean's study already owns the chairs, stools and long writing desks
// on this sheet. Only match complete drawings left after those claims.
export function tavernPieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes(studySheet, 5)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, studySheet, 'tavern');
  const wall = (x, y) => isWallSide(grid.tile(x, y, 0));
  const open = (x, y) => grid.anyPassable(x, y);
  const pair = { depth: 2 };
  // The lower border of these furnishings spills onto the walkable
  // floor. Keep the sprite claim there but put the feet one row back.
  function skirt(x, y, k, w, h, style, high, radius) {
    for (let i = 0; i < w; i++) if (!open(x + i, y + h - 1) || open(x + i, y + h - 2)) return;
    if (!rect(x, y, k, w, h, style, high, radius)) return;
    const p = pieces.at(-1);
    p.y--;
    p.feet = p.feet.map(([a]) => [a, p.y]);
    p.anchor = p.feet[0];
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 50 || k === 52) {
      if (!wall(x, y + 1) && !wall(x + 1, y + 1)) rect(x, y, k, 2, 2, 'tavernCabinet', 2.34, 0.68);
    } else if (k === 88 && at(x, y + 1) === 96 && !wall(x, y + 1))
      rect(x, y, k, 2, 2, 'tavernHood', 2.54, 0.68);
    else if (k === 169 && !wall(x, y + 1)) rect(x, y, k, 2, 2, 'tavernWriting', 1.22, 0.68);
    else if (wall(x, y)) continue;
    else if ([16, 32, 48].includes(k))
      rect(x, y, k, 2, 2, 'tavernFeast', k === 48 ? 1.19 : 1.38, 0.62, pair);
    else if (k === 18 && open(x, y) && open(x, y + 1))
      rect(x, y, k, 1, 2, 'tavernBare', 0.86, 0.59, { depth: 2, onLedge: true });
    else if (k === 21 || k === 27)
      rect(x, y, k, 2, 2, 'tavernDining', k === 21 ? 1.38 : 1.62, 0.7, pair);
    else if (k === 6 || k === 7 || k === 23 || k === 37)
      rect(x, y, k, 1, 2, 'tavernPantry', 2.06, 0.61);
    else if (k === 46 || k === 47)
      rect(x, y, k, 1, 3, 'tavernPantry', 2.06, 0.61, pair);
    else if (k === 64) rect(x, y, k, 2, 1, 'tavernCooktop', 1.22, 0.71);
    else if (k === 72) rect(x, y, k, 2, 1, 'tavernSink', 1.39, 0.71);
    else if (k >= 80 && k <= 83) rect(x, y, k, 1, 1, 'tavernPrep', 1.21, 0.71);
    else if (k === 90 || k === 91) {
      const full = at(x, y + 1) === k + 8;
      rect(x, y, k, 1, full ? 2 : 1, 'tavernPrep', 1.21, 0.71, full ? pair : {});
    } else if (k === 118) skirt(x, y, k, 2, 2, 'tavernBed', 1.29, 0.68);
    else if (k === 142) rect(x, y, k, 1, 3, 'tavernSettee', 1.49, 0.65, pair);
    else if (k === 148) skirt(x, y, k, 2, 2, 'tavernSettee', 1.49, 0.65);
    else if (k === 163 || k === 164) skirt(x, y, k, 1, 3, 'tavernStand', k === 163 ? 1.67 : 1.59, 0.51);
    else if (k === 173) rect(x, y, k, 1, 3, 'tavernWriting', 1.22, 0.58, pair);
    else if (k === 174) rect(x, y, k, 1, 1, 'tavernStand', 0.89, 0.59);
    else if (k === 196) rect(x, y, k, 1, 2, 'tavernLectern', 1.33, 0.62);
  }
}

export function tavernTargets(prop, { style, pose, feet, x, y, high }) {
  if (style === 'tavernSettee') prop.seatHeight = 0.63;
  if (style === 'tavernDining') {
    const h = pose === 21 ? 1.26 : 0.93;
    prop.targets = feet.map(([a, b]) => [a, b, 0, h, 0.65]);
    prop.targets.push([x, y, 0.89, high, 0.56]);
  }
  if (style === 'tavernFeast') {
    const radius = pose === 48 ? 0.948 : 1.175;
    prop.targets = [[x, y, 0, 0.162, 0.563], [x, y, 0.162, 0.762, 0.26],
      [x, y, 0.762, 0.923, radius], [x, y, 0.923, high, radius - 0.31]];
  }
}

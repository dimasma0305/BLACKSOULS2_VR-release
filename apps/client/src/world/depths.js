import { tileDrawing } from './tile-drawing.js';

const rail = '廃駅 (2)', sea = '海底';

export function depthsSurface(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== sea || grid.tile(x, y, 0) !== 1538 ||
      !grid.anyPassable(x, y)) return null;
  const k = t & 255;
  if (k >= 29 && k <= 31 || k >= 37 && k <= 39 || k >= 45 && k <= 47) return 'abyssal floor eye';
  if (k === 40 || k === 41 || k === 43 || k === 44) return 'blue light on floor';
  return null;
}

function gallery(grid, pieces, occupied) {
  const { at, stamp } = tileDrawing(grid, pieces, occupied, sea, 'depths');
  for (let y = 0; y + 1 < grid.h; y++) for (let x = 0; x + 4 < grid.w; x++) {
    if (at(x, y) !== 24) continue;
    const end = at(x + 2, y) === 42;
    const frame = [[24, 25, end ? 42 : 26, 27, 28], [32, 33, end ? null : 34, 35, 36]];
    if (!frame.every((row, j) => row.every((k, i) => k == null ||
        grid.tile(x + i, y + j, 0) === 1538 && grid.anyPassable(x + i, y + j)))) continue;
    if (!stamp(x, y, frame, 'depthsRib', 4.07, 0.17,
      { depth: 2, onLedge: true, pose: end ? 1 : 0 })) continue;
    const p = pieces.at(-1);
    p.feet = [[x, y + 1], [x + 4, y + 1]];
    p.anchor = p.feet[0];
  }
}

function yard(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, rail, 'depths');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 208 || k === 212) {
      // Each kiosk projects three courses up the wall behind its counter.
      if (rect(x, y, k, 4, 4, 'depthsCounter', 3.66, 0.71)) pieces.at(-1).flatBase = true;
    } else if (k === 40 || k === 0) {
      if (rect(x, y, k, 5, 5, 'railFreight', 3.09, 0.74, { depth: 2 })) pieces.at(-1).flatBase = true;
    } else if (k === 240) rect(x, y, k, 2, 2, 'depthsPyre', 1.07, 0.71, { depth: 2 });
    else if (k === 198 || k === 182) rect(x, y, k, 2, 2, 'depthsIron', 1.26, 0.68, { depth: 2 });
    else if (k === 166) rect(x, y, k, 2, 2, 'depthsFreight', 1.59, 0.71, { depth: 2 });
    else if (k === 143) rect(x, y, k, 1, 2, 'railCrate', 1.12, 0.64);
    else if (k === 101 || k === 117) {
      if (rect(x, y, k, 2, 2, 'depthsCargo', 1.28, 0.705)) {
        const p = pieces.at(-1);
        p.y = k === 101 ? y : y + 1;
        p.feet = p.cells.filter(([, j]) => j === p.y);
        p.anchor = p.feet[0];
      }
    } else if ([13, 21, 29, 69, 135, 149, 150, 157, 158, 165, 173, 189, 197].includes(k)) {
      if (k === 29 && at(x, y - 1) === 21) continue;
      if (k === 21 && at(x, y + 1) === 29) {
        if (rect(x, y, k, 1, 2, 'depthsAmmo', 0.92, 0.621)) {
          const p = pieces.at(-1);
          p.y = y;
          p.feet = [[x, y]];
          p.anchor = p.feet[0];
        }
      } else {
        const bag = k === 149 || k === 165, crate = k >= 150 && k !== 189;
        rect(x, y, k, 1, 1, bag ? 'depthsSack' : crate ? 'railCrate' : 'depthsAmmo',
          bag ? 0.803 : crate ? 1.12 : 0.92, 0.64, { onLedge: grid.anyPassable(x, y) });
      }
    }
  }
}

export function depthsPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (names.includes(sea)) gallery(grid, pieces, occupied);
  if (names.includes(rail)) yard(grid, pieces, occupied);
}

export function depthsTargets(prop, { x, y, feet, style, high }) {
  prop.supports = feet;
  if (style !== 'depthsRib') return;
  prop.targets = [[x, y, 3.59, high, 0.62]];
  for (const d of [-1, 1]) {
    prop.targets.push([x + d * 2.37, y, 0, 2.69, 0.195],
      [x + d * 1.93, y, 2.41, 3.14, 0.698],
      [x + d * 0.98, y, 3.03, 3.76, 0.792]);
  }
}

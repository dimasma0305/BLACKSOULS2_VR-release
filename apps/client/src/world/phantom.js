import { isWallSide, isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';
import { gardenSheet } from './silk.js';

const banquet = 'B_おばけ改変①';
const wall = (grid, x, y) => isWallSide(grid.tile(x, y, 0)) || isWallTop(grid.tile(x, y, 0));

function garden(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, gardenSheet, 'phantom');
  const raised = { onLedge: true };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const bank = wall(grid, x, y);
    if (k === 28 || k === 30) {
      if (!bank) rect(x, y, k, 2, 2, 'phantomFlowers', 0.536, 0.625, { depth: 2, onLedge: true });
    } else if (k === 132) rect(x, y, k, 1, 1, 'phantomVine', 1.82, 0.463, { onLedge: bank });
    else if (k === 140) rect(x, y, k, 1, 1, 'caveSprout', 0.31, 0.363, raised);
    else if (k === 7 && rect(x, y, k, 1, 3, 'gardenCask', 1.05, 0.57)) pieces.at(-1).flatBase = true;
    else if (k === 248) rect(x, y, k, 1, 1, 'phantomBrazier', 0.93, 0.372);
    else if (k === 147 || k === 169 || k === 170 || k === 171) {
      rect(x, y, k, 1, 1, 'phantomStump', 0.59, 0.54, raised);
    } else if (k === 187 && !bank) rect(x, y, k, 1, 2, 'phantomPot', 1.029, 0.41, raised);
    else if (k === 216 && stamp(x, y, [[216, 217, 218], [224, 234, 226]],
      'phantomLine', 2.5, 0.251)) {
      const p = pieces.at(-1);
      p.feet = p.feet.filter(([a]) => a !== p.x);
    } else if (k === 220 || k === 221 || k === 222 || k === 238 || k === 239) {
      const rows = k === 220 ? 3 : 2;
      if (rect(x, y, k, 1, rows, k === 221 ? 'gardenCask' : k === 220 ? 'depthsSack' : 'phantomTorch',
        k === 221 ? 1.05 : k === 220 ? 0.803 : 2.141, 0.51, raised)) continue;
    }
  }
}

function dining(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, banquet, 'phantom');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 243 || k === 94 || k === 58) {
      const wide = k === 58 ? 1 : 2;
      if (rect(x, y, k, wide, 2, k === 243 ? 'phantomBed' : k === 94 ? 'phantomLamp' : 'phantomCandle',
        k === 243 ? 1.397 : k === 94 ? 1.367 : 1.01, 0.55)) pieces.at(-1).flatBase = true;
    } else if (k === 144) rect(x, y, k, 3, 2, 'phantomCurtain', 2.87, 0.134, { onLedge: grid.anyPassable(x, y + 1) });
    else if (k === 192 || k === 194 || k === 196 || k === 213)
      rect(x, y, k, 2, 2, 'phantomTable', 1.482, 0.709, { depth: 2 });
    else if (k === 71) rect(x, y, k, 1, 3, 'phantomWindow', 3.29, 0.516);
    else if (k === 55 || k === 83) rect(x, y, k, 1, 2, 'phantomPot', 1.029, 0.467);
    else if (k === 110 && !wall(grid, x, y)) rect(x, y, k, 2, 2, 'phantomLamp', 1.367, 0.55);
    else if (k === 75 && !wall(grid, x, y)) rect(x, y, k, 2, 1, 'phantomLoaf', 0.747, 0.606);
    else if (k === 248) rect(x, y, k, 1, 1, 'gardenCask', 1.05, 0.541);
    else if (k === 8) rect(x, y, k, 1, 1, 'phantomWell', 0.903, 0.554);
    else if (k === 72 || k === 74 || k === 82) rect(x, y, k, 1, 1, 'phantomLoaf', 0.747, 0.575);
    else if (k === 241 || k === 232 || k >= 12 && k <= 14)
      rect(x, y, k, 1, 1, 'phantomBeam', 3.183, 0.48, { onLedge: true });
  }
}

export function phantomPieces(grid, pieces, occupied) {
  if (grid.tileset.tileset_names.includes(gardenSheet)) garden(grid, pieces, occupied);
  if (grid.tileset.tileset_names.includes(banquet)) dining(grid, pieces, occupied);
}

export function phantomTargets(prop, { style, x, y, feet, pose, high }) {
  prop.supports = feet;
  if (style === 'phantomLine') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, high, 0.159]);
    prop.targets.push([x, y, 1, high, 0.729]);
  }
  if (style === 'phantomBeam') {
    prop.targets = [[x, y, 2.838, high, 0.683]];
    if (pose !== 241) prop.targets.push([x - 0.33, y, 0, 2.874, 0.133]);
  }
}

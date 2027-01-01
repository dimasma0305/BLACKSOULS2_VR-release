import { F, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const pantry = '食肉園 (7)', ruby = '食肉園 (5)', hospital = '病棟', inn = 'かぼちゃの家Ｃ';
const shop = '古い羊の店', factory = 'InsideDhai1';
const sheets = [pantry, ruby, hospital, inn, shop, factory];
export const treatsSheet = name => sheets.includes(name);

export function treatsSurface(grid, x, y, t) {
  if (!t || t >= 1024 || grid.flag(t) & (F.ALL | F.STAR)) return false;
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === factory && (k === 243 || k === 251)) return 'floor studs';
  return false;
}

export function treatsMargin(grid, x, y, t) {
  if ((t & 255) === 8 && grid.tileset.tileset_names[5 + (t >> 8)] === hospital && grid.anyPassable(x, y))
    return 'transparent floor';
}

// The large inn has a one-cell strip from the following image row on
// its right. The open door, stepping stones and flanking planters are
// separate map events and art. None is a foot or a damage target.
function pumpkinHouse({ stamp }, x, y, grid, pieces) {
  const pattern = Array.from({ length: 7 }, (_, j) =>
    [...Array.from({ length: 8 }, (_, i) => i + 8 * j), j < 2 ? null : 56 + j * 8]);
  pattern.push([56, null, 58, 59, 60, 61, 62, null, null],
    [null, null, null, 67, null, 69, null, null, null]);
  if (!stamp(x, y, pattern, 'treatsInn', 7.485, 0.704, { depth: 5 })) return;
  const p = pieces.at(-1);
  p.feet = p.cells.filter(([a, b]) => b >= y + 2 && b < y + 7 && !grid.anyPassable(a, b));
  p.anchor = [x + 4, y + 4];
  p.y = y + 4;
  p.flatBase = true;
}

function sweetshop(draw, x, y, k, grid, pieces) {
  const { rect, at } = draw;
  const wall = isWallType(grid.tile(x, y, 0));
  if (k === 4 || k === 6) rect(x, y, k, 1, 1, 'macaron', 0.719, 0.635, { pose: k + 8 });
  if ([24, 25, 33, 34].includes(k))
    rect(x, y, k, 1, 1, 'treatsPumpkin', k === 34 ? 1.345 : 1.01, 0.628);
  if (k === 21 || k === 22) rect(x, y, k, 1, 3, 'treatsCandle', 2.671, 0.296);
  if (k === 46 && !wall) rect(x, y, k, 1, 1, 'treatsLamp', 1.579, 0.426);
  if (k === 52 || k === 60)
    rect(x, y, k, 1, k === 52 && at(x, y + 1) === 60 ? 2 : 1, 'treatsChair', 1.236, 0.521, { onLedge: true });
  if (k === 40 || k === 41 || k >= 184 && k <= 189 || k >= 201 && k <= 204)
    rect(x, y, k, 1, 1, 'treatsCandy', k < 42 ? 0.243 : k < 200 ? 0.423 : 0.358, 0.514,
      { onLedge: grid.anyPassable(x, y) });
  // The leftmost cupboard has a repeated left half in one of the shops.
  if ([64, 66, 80, 82, 84, 86, 96, 100, 116].includes(k)) {
    const width = at(x + 1, y) === k + 1 ? 2 : 1;
    if (rect(x, y, k, width, 2, 'treatsShelf', 2.241, 0.658)) pieces.at(-1).flatBase = true;
  }
  if (k === 133) rect(x, y, k, 1, 2, 'treatsBed', 0.915, 0.628);
  if (k >= 233 && k <= 237 && rect(x, y, k, 1, 1, 'treatsGlass', k === 233 ? 0.142 : 1.19, 0.709,
    { onLedge: k === 233 })) pieces.at(-1).flatBase = true;
  if (k === 240 || k === 246) rect(x, y, k, 1, 2, 'treatsGlobe', k === 240 ? 1.936 : 1.32, 0.507);
}

function kitchen({ at, rect, stamp }, x, y, k, grid) {
  const wall = isWallType(grid.tile(x, y, 0));
  if (k === 168) rect(x, y, k, 3, 2, 'treatsKitchen', 1.348, 0.702);
  if (k === 52 && at(x, y + 1) === 60)
    rect(x, y, k, 2, 2, 'treatsBottle', 1.642, 0.653);
  if (k === 69) rect(x, y, k, 1, 2, 'treatsBottle', 0.854, 0.586, { onLedge: true });
  if (k >= 78 && k <= 87 && !wall)
    rect(x, y, k, 1, 1, 'treatsBottle', 0.854, 0.476);
  if (k === 140 || k === 148) rect(x, y, k, 1, 1, 'treatsSeat', 0.751, 0.458);
  if (k === 240 || k === 245 && !wall) rect(x, y, k, 1, 2, 'treatsCake', 1.702, 0.548);
  if (k === 104) rect(x, y, k, 1, 1, 'treatsBench', 0.483, 0.591, { onLedge: true });
  // The shadow is a part of the lamp. Keep the support to one side of
  // the lane and leave no black circle behind when the light is cut.
  if (k === 175) stamp(x, y, [[175], [199], [221]], 'treatsLamp', 3.736, 0.382, { onLedge: true });
  if (k === 205) rect(x, y, k, 1, 2, 'treatsLamp', 3.736, 0.382, { onLedge: true });
}

function clinic({ rect, at }, x, y, k, grid, pieces) {
  const start = pieces.length;
  if (k === 24) rect(x, y, k, 3, 2, 'treatsTable', 0.893, 0.692, { depth: 2 });
  if (k === 67 || k === 68 || k === 75) rect(x, y, k, 1, 1, 'treatsWheel', 1.13, 0.546);
  if (k === 83 && at(x + 1, y) === 84)
    rect(x, y, k, 2, 3, 'treatsCurtain', 2.282, 0.442);
  if (k === 91) rect(x, y, k, 2, 2, 'treatsCurtain', 2.282, 0.442);
  if (k === 95) rect(x, y, k, 1, 2, 'treatsScreen', 1.485, 0.452);
  if (k === 150 || k === 151) rect(x, y, k, 1, 2, 'treatsRail', 2.084, 0.261);
  if (k === 195) rect(x, y, k, 1, 3, 'treatsWard', 1.149, 0.656, { depth: 3 });
  if (k === 204 || k === 212)
    rect(x, y, k, 3, 1, 'treatsSeat', 1.088, 0.621, { onLedge: grid.anyPassable(x, y) });
  if (pieces.length > start && !pieces.at(-1).onLedge) pieces.at(-1).flatBase = true;
}

function holiday({ rect }, x, y, k) {
  if (k === 14) rect(x, y, k, 1, 1, 'treatsGift', 0.796, 0.519);
  if (k === 48) rect(x, y, k, 1, 2, 'treatsPortrait', 2.314, 0.574);
  if (k === 64) rect(x, y, k, 1, 1, 'treatsCandelabra', 0.785, 0.436);
  if (k === 53 || k === 55 || k === 73 || k === 75)
    rect(x, y, k, k === 55 ? 1 : 2, 3, 'treatsFir', k === 55 ? 2.051 : 3.574, 0.615);
  if (k === 77) rect(x, y, k, 1, 2, 'treatsDeer', 1.414, 0.671);
  if (k === 78) rect(x, y, k, 2, 2, 'treatsSleigh', 1.917, 0.665);
}

export function treatsPieces(grid, pieces, occupied) {
  for (const sheet of grid.tileset.tileset_names.slice(5)) {
    if (!treatsSheet(sheet)) continue;
    const draw = tileDrawing(grid, pieces, occupied, sheet, 'treats');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = draw.at(x, y);
      if (k < 0) continue;
      if (sheet === inn && k === 0) pumpkinHouse(draw, x, y, grid, pieces);
      if (sheet === pantry) sweetshop(draw, x, y, k, grid, pieces);
      if (sheet === ruby) kitchen(draw, x, y, k, grid);
      if (sheet === hospital) clinic(draw, x, y, k, grid, pieces);
      if (sheet === shop) holiday(draw, x, y, k);
      // The factory uses wall autotiles as a walkable floor. These
      // two solid cells are the back and front of a deep locker.
      if (sheet === factory && k === 241 && draw.rect(x, y, k, 1, 2, 'treatsLocker', 2.563, 0.697, { depth: 2 }))
        pieces.at(-1).flatBase = true;
    }
  }
}

export function treatsTargets(prop, { style, pose, feet, x, y, high }) {
  if (style === 'treatsSeat' || style === 'treatsWheel' || style === 'treatsChair' || style === 'treatsBench')
    prop.seatHeight = style === 'treatsBench' ? 0.483 : pose === 140 || pose === 148 ? 0.751 : 0.54;
  if (style === 'treatsInn') {
    prop.targets = feet.map(([a, b]) => {
      const d = ((a - x) / 4.72) ** 2 + ((b - y) / 2.71) ** 2;
      return [a, b, 0, Math.max(2.21, 6.744 - 2.91 * d), 0.72];
    });
    prop.targets.push([x, y, 6.425, high, 0.81]);
  } else if (style === 'treatsLamp' && pose !== 46) {
    prop.targets = [[x - 0.396, y, 0, high, 0.096], [x, y, 2.233, high, 0.411]];
  } else if (style === 'treatsCurtain') {
    prop.targets = [-1, 0, 1].map(a => [x + a * 0.648, y, 0, high, 0.539]);
  }
}

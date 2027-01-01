import { F, isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const forest = 'do8', snow = '雪国 (10)';

export function thicketSurface(grid, x, y, t) {
  if (!t || t >= 1024 || grid.flag(t) & (F.ALL | F.STAR)) return false;
  const k = t & 255, sheet = grid.tileset.tileset_names[5 + (t >> 8)];
  if (sheet === forest && (k === 41 || k === 54 || k === 57)) return 'canopy edge';
  if (sheet === snow && (k >= 88 && k <= 90 || k >= 104 && k <= 106)) return 'stair tread';
  return false;
}

function forestPieces(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, forest, 'thicket');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    const hanging = { onLedge: true };
    // The canopy crosses both paths and drops. Only the last row is
    // planted. In particular, 75/76 can be high above a different pit.
    if (k === 136) stamp(x, y, [[136, 137, 138, 139], [144, null, null, null]],
      'thicketVine', 3.49, 0.34, hanging);
    else if (k === 145) rect(x, y, k, 3, 1, 'thicketVine', 3.49, 0.34, hanging);
    else if (k === 75 || k === 99 || k === 101)
      rect(x, y, k, 2, 2, 'thicketCrown', 3.49, 0.42, hanging);
    else if (k === 91 || k === 93) rect(x, y, k, 2, 1, 'thicketCrown', 3.49, 0.42, hanging);
    else if ((k === 94 && (!x || grid.tile(x - 1, y, 2) !== grid.tile(x, y, 2) - 1)) || k === 103 || k === 111)
      rect(x, y, k, 1, 1, 'thicketCrown', 3.49, 0.34, hanging);
    else if (k === 140) rect(x, y, k, 2, 4, 'ivyStump', 4.73, 0.82, { depth: 2 });
    else if (k === 116 || k === 124) rect(x, y, k, 2, 1, 'thicketRoot', 0.67, 0.49);
    else if (k === 119 || k === 133) rect(x, y, k, 1, 1, 'thicketRoot', 0.67, 0.54);
    else if (k >= 237 && k <= 239) rect(x, y, k, 1, 1, 'thicketSeed', k === 239 ? 0.56 : 0.27, 0.29, hanging);
  }
}

function snowPieces(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, snow, 'thicket');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (![6, 22, 23, 31, 38, 46, 168, 170, 176, 177].includes(k)) continue;
    if ((k === 23 || k === 177) && x && grid.tile(x - 1, y, 2) === grid.tile(x, y, 2) - 1) continue;
    const large = k === 6 || k === 170, pair = large || k === 22 || k === 168 || k === 176;
    const loose = k === 38 || k === 46 || k === 168, ledge = isWallTop(grid.tile(x, y + Number(large), 0));
    const height = loose ? 0.19 : k === 6 ? 1.91 : k === 170 ? 1.08 : pair ? 0.95 : 0.68;
    if (!rect(x, y, k, pair ? 2 : 1, large ? 2 : 1, 'thicketShale', height, loose ? 0.33 : 0.61,
      { onLedge: loose || ledge })) continue;
    const piece = pieces.at(-1);
    piece.flatBase = !ledge;
    piece.parallaxFloor = piece.feet.every(([a, b]) => !grid.tile(a, b, 0) && !grid.tile(a, b, 1));
  }
}

export function thicketPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (names.includes(forest)) forestPieces(grid, pieces, occupied);
  if (names.includes(snow)) snowPieces(grid, pieces, occupied);
}

export function thicketTargets(prop, { x, y, style, w, high }) {
  if (style !== 'thicketVine' && style !== 'thicketCrown') return;
  prop.targets = [];
  for (let i = 0; i < w; i++)
    prop.targets.push([x + i - (w - 1) / 2, y, 2.34, high, 0.56]);
  const offset = w / 2 - 0.14;
  for (const side of [-1, 1]) prop.targets.push([x + side * offset, y, 0, 2.87, 0.19]);
  if (w > 2) prop.supports = prop.feet.filter(([a]) => Math.abs(a - x) === (w - 1) / 2);
}

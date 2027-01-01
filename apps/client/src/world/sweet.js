import { isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const sheet = '食肉園 (8)';
// Match the whole drawing before removing its upper rows from a wall.
// Only the mattress and bath occupy more than one row of floor space.
const furniture = new Map([
  [0, [2, 3, 'sweetLinen', 2.35, 0.7]], [2, [2, 3, 'sweetLinen', 2.35, 0.7]],
  [4, [1, 2, 'sweetWardrobe', 2.35, 0.67]], [5, [1, 2, 'sweetWardrobe', 2.35, 0.67]],
  [6, [1, 2, 'sweetWardrobe', 2.35, 0.67]], [31, [1, 2, 'sweetShelf', 1.82, 0.61]],
  [25, [1, 2, 'sweetDresser', 1.45, 0.64]], [26, [1, 2, 'sweetDresser', 2.04, 0.64]],
  [27, [1, 2, 'sweetDresser', 1.54, 0.64]], [28, [1, 2, 'sweetDresser', 1.64, 0.64]],
  [110, [1, 2, 'sweetPorcelain', 1.5, 0.56]], [128, [1, 2, 'sweetTree', 2.12, 0.52]],
  [130, [3, 5, 'sweetCanopy', 3.58, 0.7, 3]], [133, [1, 1, 'sweetBooks', 0.75, 0.39]],
  [145, [1, 3, 'sweetBath', 1.35, 0.68, 2]], [168, [3, 3, 'sweetDisplay', 2.38, 0.73]],
  [211, [1, 2, 'sweetBear', 1.84, 0.55]], [224, [2, 3, 'sweetLibrary', 3.26, 0.69]],
]);

export function sweetPieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes(sheet)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, sheet, 'sweet');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const drawing = furniture.get(k);
    if (drawing) {
      const [width, height, style, high, r, depth = 1] = drawing;
      const ledge = isWallType(grid.tile(x, y + height - 1, 0));
      // The end unit can be built into an A3 partition. Retain it
      // on the exposed face beside the other drawers, not on the roof.
      if (ledge && k === 25) continue;
      if (rect(x, y, k, width, height, style, high, r, { depth, onLedge: ledge || k === 145 }))
        pieces.at(-1).flatBase = !ledge;
    } else if (k === 173 || k === 180 || k === 181 || k === 214 || k === 215 || k === 222 || k === 223)
      rect(x, y, k, 1, 1, 'sweetBonbon', k >= 214 ? 0.69 : 0.79, 0.48);
  }
}

export function sweetTargets(prop, { style, x, y, high, feet }) {
  if (style === 'sweetCanopy') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, b < y ? 1.58 : 1.03, 0.68]);
    for (const sign of [-1, 1]) for (const side of [-1, 1])
      prop.targets.push([x + sign * 1.226, y + side * 1.234, 0, high, 0.16]);
    for (const [a, b] of feet) prop.targets.push([a, b, 3.09, high, 0.69]);
  } else if (style === 'sweetBath')
    prop.targets = [[x, y - 0.5, 0, high, 0.67], [x, y + 0.5, 0, 0.83, 0.67]];
  else if (style === 'sweetDresser' && high > 1.9)
    prop.targets = [[x, y, 0, 1, 0.64], [x, y - 0.25, 1, high, 0.45]];
}

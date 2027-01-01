import { tileDrawing } from './tile-drawing.js';

const castle = 'evilcastle_C';

export function spirePieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes(castle)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, castle, 'spire');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 47) rect(x, y, k, 1, 5, 'spireColumn', 5.81, 0.6);
    if (k === 146) rect(x, y, k, 1, 2, 'spireNiche', 2.56, 0.64);
    if (k === 6 || k === 22) {
      if (rect(x, y, k, k === 6 ? 2 : 1, 2, k === 6 ? 'spireTomb' : 'cryptCoffin',
        k === 6 ? 1.08 : 0.86, 0.69, { depth: 2, pose: 0 })) pieces.at(-1).flatBase = true;
    }
    // A transfer is painted into the centre of the seal. Never give the
    // trim a solid footprint or replace the event with a scenery trigger.
    if (k === 37) rect(x, y, k, 2, 2, 'spireSeal', 0.117, 0.72, { depth: 2, onLedge: true });
    if (k === 193 && !grid.anyPassable(x + 1, y + 2) &&
        rect(x, y, k, 3, 4, 'spireGuardian', 4.72, 0.68)) {
      const p = pieces.at(-1);
      p.y = y + 2;
      p.anchor = [x + 1, p.y];
      p.feet = [p.anchor];
      p.flatBase = true;
    }
    if (k === 8 && at(x + 4, y) === 11) {
      // The painted balustrade and the navigable deck have different
      // owners. Match both edges before taking any part of the drawing.
      const rails = [[8, 16, 24, 32, 40, 40, 48], [11, 19, 19, 27, 35, 43, 51]];
      if (!rails.every((side, d) => side.every((frame, j) => at(x + 4 * d, y + j) === frame &&
          !grid.anyPassable(x + 4 * d, y + j)))) continue;
      for (const [d, side] of rails.entries()) for (const [j, frame] of side.entries()) {
        const tall = j === 0 || j === side.length - 1;
        rect(x + 4 * d, y + j, frame, 1, 1, 'spireRail', tall ? 2.82 : 1.08,
          tall ? 0.6 : 0.41, { pose: tall ? 1 : 0 });
      }
    }
  }
}

export function spireTargets(prop, { x, y, style, high, feet, pose }) {
  prop.supports = feet;
  if (style === 'spireGuardian') prop.targets = [
    [x, y, 0, 3.62, 0.69], [x - 0.82, y, 2.08, high, 0.71], [x + 0.82, y, 2.08, high, 0.71],
  ];
  if (style === 'spireRail' && !pose) prop.targets = [-0.24, 0.24].map(d => [x, y + d, 0, high, 0.411]);
}

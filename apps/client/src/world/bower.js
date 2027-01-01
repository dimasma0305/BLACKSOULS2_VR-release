import { tileDrawing } from './tile-drawing.js';

export const bowerSheet = 'RoyalTileset-TileD';

export function bowerPieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes(bowerSheet)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, bowerSheet, 'bower');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 24) continue;
    const onLedge = grid.anyPassable(x, y);
    if (k <= 39 || k === 56) {
      const high = k === 56 ? 1.36 : k >= 32 && k <= 34 ? 1.11 : 0.69;
      rect(x, y, k, 1, 1, 'bowerBush', high, k < 32 ? 0.47 : 0.66, { onLedge });
    } else if (k === 40) rect(x, y, k, 1, 2, 'bowerSpiral', 2.89, 0.6);
    else if (k === 41) rect(x, y, k, 5, 3, 'bowerArch', 4.36, 0.64);
    else if (k === 54 || k === 62) rect(x, y, k, 2, 1, 'bowerBench', 1.27, 0.53, { onLedge });
    else if (k === 64) rect(x, y, k, 2, 2, 'bowerCoach', 2.45, 0.68, { depth: 2 });
    else if (k === 66) rect(x, y, k, 2, 2, 'bowerTable', 1.16, 0.63, { depth: 2 });
    else if (k >= 69 && k <= 71) rect(x, y, k, 1, 2, 'bowerRail', k === 70 ? 1.69 : 1.28, 0.37);
    else if (k === 80 || k === 82) rect(x, y, k, 2, 3, 'bowerGuardian', 4.28, 0.69);
    // Keep the cobbled centre under the player's feet. The raised
    // kerbs are independent, so either bank can be cut away.
    else if ([84, 86, 92, 94, 100, 102].includes(k) && !onLedge &&
        at(x + (k % 8 === 4 ? 1 : -1), y) === k + (k % 8 === 4 ? 1 : -1))
      rect(x, y, k, 1, 1, 'bowerKerb', 0.78, 0.31);
  }
}

export function bowerTargets(prop, { x, y, style, high, pose, feet }) {
  if (style === 'bowerArch') {
    prop.supports = [feet[0], feet[4]];
    prop.feet = prop.supports;
    prop.targets = feet.map(([a, b], i) => [a, b, i === 0 || i === 4 ? 0 : i === 2 ? 2.64 : 3, high, 0.69]);
  }
  if (style === 'bowerBench') prop.seatHeight = 0.56;
  if (style === 'bowerKerb') prop.targets = [[x + (pose % 8 === 4 ? 0.27 : -0.27), y, 0, high, 0.42]];
  if (style === 'bowerRail') prop.targets = [-0.29, 0.29].map(d => [x + d, y, 0, high, 0.37]);
  if (style === 'bowerGuardian') prop.targets = [[x, y, 0, 1, 1.15], [x, y, 1, high, 0.7]];
}

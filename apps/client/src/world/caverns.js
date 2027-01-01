import { F, isA1, isWallSide, isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const singles = new Map([
  [9, ['cavernsVine', 0.817, 0.49]], [17, ['cavernsStone', 0.83, 0.61]],
  [101, ['cavernsPillar', 1.398, 0.591]], [103, ['cavernsPillar', 0.617, 0.591]],
  [107, ['cavernsLog', 0.508, 0.567]], [110, ['cavernsBench', 0.667, 0.561]],
  [111, ['cavernsBench', 0.667, 0.561]], [144, ['cavernsSplit', 0.491, 0.561]],
]);
const loose = new Map([
  [25, ['cavernsStone', 0.107, 0.569]], [141, ['cavernsLamp', 0.323, 0.386]],
  [126, ['cavernsSplinters', 0.102, 0.509]], [127, ['cavernsSplinters', 0.102, 0.509]],
  [146, ['cavernsPlaque', 0.125, 0.591]],
]);

// Mine supports painted on a wall belong to that wall. Those same beams
// standing in floodwater are a single freestanding timber frame.
export function cavernsPieces(grid, pieces, occupied) {
  if (!grid.tileset.tileset_names.includes('Dungeon_B', 5)) return;
  const { at, rect } = tileDrawing(grid, pieces, occupied, 'Dungeon_B', 'caverns');
  const raised = { onLedge: true };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y), lower = grid.tile(x, y, 0);
    if (k < 0 || !lower || isWallSide(lower)) continue;
    const flag = grid.flag(grid.tile(x, y, 2)) & (F.STAR | F.ALL);
    if (singles.has(k) && flag === F.ALL) rect(x, y, k, 1, 1, ...singles.get(k));
    else if (loose.has(k) && !flag && grid.anyPassable(x, y)) rect(x, y, k, 1, 1, ...loose.get(k), raised);
    else if (k === 66 && isA1(lower) && isA1(grid.tile(x, y + 1, 0)))
      rect(x, y, k, 1, 2, 'cavernsIron', 1.32, 0.646, raised);
    else if (k === 83 && flag === F.STAR && grid.tile(x, y + 1, 2) !== grid.tile(x, y, 2) + 8)
      rect(x, y, k, 1, 1, 'cavernsPillar', 0.247, 0.566, raised);
    else if (k === 115 && isA1(lower) && isA1(grid.tile(x + 1, y, 0)) &&
        isA1(grid.tile(x, y + 1, 0)) && isA1(grid.tile(x + 1, y + 1, 0)))
      rect(x, y, k, 2, 2, 'cavernsFrame', 2.613, 0.622);
    else if (k === 155 && isWallTop(lower))
      rect(x, y, k, 1, 1, 'cavernsStone', 0.984, 0.595);
    else if ((k === 156 || k === 164) && isWallTop(lower)) {
      const pair = k === 156 && at(x, y + 1) === 164 && isWallTop(grid.tile(x, y + 1, 0));
      rect(x, y, k, 1, pair ? 2 : 1, 'cavernsSplit', 1.332, 0.669, { depth: pair ? 2 : 1 });
    }
  }
}

export function cavernsTargets(prop, { style, x, y, high }) {
  if (style === 'cavernsBench') prop.seatHeight = high;
  if (style === 'cavernsFrame') {
    prop.targets = [[x - 0.696, y, 0, high, 0.312], [x + 0.696, y, 0, high, 0.312],
      [x, y, 2.19, high, 0.631]];
  }
  if (style === 'cavernsLog' || style === 'cavernsBench')
    prop.targets = [-0.232, 0.232].map(d => [x + d, y, 0, high, 0.374]);
}

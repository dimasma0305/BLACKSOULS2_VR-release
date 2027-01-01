import { F, isWallSide, isWallTop, isWater } from './tiles.js';

export const oysterSheet = 'オイスターＣ';

// These are the clipped, waterborne and ledge variants left over after
// complete reef gates, pillars and pottery have been assembled.
const pairs = new Map([
  [43, ['reefColumn', 3.28, 0.68]], [46, ['oysterCrystal', 1.86, 0.43]],
  [50, ['oysterPillar', 1.93, 0.66]], [53, ['oysterPillar', 1.93, 0.66]],
  [136, ['oysterConch', 2.07, 0.49]], [137, ['oysterConch', 2.07, 0.49]],
  [177, ['oysterCrystal', 1.86, 0.43]], [179, ['oysterCrystal', 1.86, 0.43]],
  [181, ['reefBars', 2.78, 0.73]],
  ...[86, 87, 102, 103, 118, 119].map(k => [k, ['oysterStatue', 2.59, 0.66]]),
]);
const singles = new Map([
  [5, ['oysterBoard', 0.105, 0.6, 6]], [6, ['reefPot', 0.894, 0.66, 8]],
  [57, ['oysterPillar', 0.49, 0.66]], [143, ['oysterChain', 0.185, 0.45, 0]],
  ...[133, 134, 135].map(k => [k, ['oysterCase', 0.856, 0.68]]),
  ...[138, 146, 164].map(k => [k, ['oysterPearl', 0.602, 0.43]]),
]);

export function oysterPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(oysterSheet, 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256, key = (x, y) => x + grid.w * y;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) ? grid.tile(x, y, 2) - offset : -1;
  const mask = k => grid.flag(offset + k) & (F.STAR | F.ALL);
  for (let y = grid.h - 1; y >= 0; y--) for (let x = 0; x < grid.w; x++) {
    const foot = at(x, y);
    if (foot < 0) continue;
    const b = grid.tile(x, y, 0), t = grid.tile(x, y, 1);
    if (!b && !t || isWallSide(b) || isWallSide(t)) continue;
    let pose = foot, rows = 1, info = singles.get(foot);
    if (info) {
      if (mask(foot) !== (info[3] ?? F.ALL)) continue;
    } else if (foot === 118 && y === grid.h - 1 && isWallTop(b) && mask(foot) === F.STAR) {
      // Only the head reaches the bottom boundary of this map. A
      // short bust stays on that lip, never in the next map's cell.
      info = ['oysterBust', 1.334, 0.43];
    } else {
      rows = foot === 59 ? 3 : 2;
      pose = foot - (rows - 1) * 8;
      info = pairs.get(pose);
      if (!info || mask(foot) !== F.ALL || at(x, y - rows + 1) !== pose ||
          mask(pose) !== (pose === 46 ? F.ALL : F.STAR)) continue;
      if (rows === 3 && (at(x, y - 1) !== 51 || mask(51) !== F.ALL)) continue;
    }
    const [style, high, radius] = info;
    const cells = Array.from({ length: rows }, (_, j) => [x, y - j]);
    const col = cells.map(([a, b]) => grid.tile(a, b, 2));
    const raised = isWallTop(b) || isWater(b) || isWater(t) || grid.anyPassable(x, y) ||
      (grid.flag(t || b) & F.ALL) === F.ALL;
    const feet = [cells[0]];
    if (pose === 43 || pose === 46 && !isWallSide(grid.tile(x, y - 1, 0))) feet.push(cells[1]);
    for (const p of cells) occupied.add(key(...p));
    pieces.push({ style, model: 'scenery', oyster: true, interior: true, pose, x, y, cells, cols: [col],
      w: 1, depth: 1, feet, high, radius, anchor: cells[0], preserveLane: true, keepBed: raised,
      onLedge: raised, flatBase: !raised, foundation: !raised, standKey: 'oyster:' + cells[0] });
  }
}

export function oysterTargets(prop, { x, y, high, radius, style }) {
  // Tall drawings sometimes cover a second blocked tile. Keep the old
  // occupancy until the object breaks, but strike its actual silhouette.
  prop.targets = [[x, y, 0, high, radius]];
  if (style === 'oysterStatue' || style === 'oysterCrystal')
    prop.targets = [[x, y, 0, 0.39, radius], [x, y, 0.39, high, radius * 0.69]];
}

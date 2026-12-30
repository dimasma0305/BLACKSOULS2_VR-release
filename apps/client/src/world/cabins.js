import { F } from './tiles.js';

// Cabin drawings bake their furniture into floorboards. Some use no
// lower tile at all, others use a black placeholder or the curved stern
// from A5. Only replace those beds inside a complete, blocked drawing.
const rooms = 'PirateShipInsideC_set', aft = 'PirateShipInsideD_set';
const mask = F.ALL | F.STAR;
const furniture = new Map([
  [rooms, [
    [27, 2, 1, 'galleyRail', 1.37],
    [1, 2, 1, 'shipBunk', 0.88],
    [106, 2, 1, 'shipBunk', 0.88, 229],
    [122, 2, 1, 'shipBunk', 0.88, 229],
    [9, 1, 1, 'cabinLight', 1.52], [14, 1, 1, 'cabinLight', 1.52],
    [78, 1, 1, 'cabinLight', 1.52], [115, 1, 1, 'cabinLight', 1.52],
    [35, 2, 1, 'supplyCasks', 1.52],
    [43, 2, 1, 'galleyPot', 1.69],
    [130, 2, 2, 'wineHutch', 2.43],
    [146, 1, 1, 'lashedCask', 1.3],
    [153, 2, 1, 'twinKegs', 1.3],
    [140, 2, 1, 'messTable', 1.68],
    [148, 2, 2, 'messTable', 1.68],
    [155, 1, 1, 'roundStool', 0.73],
    [161, 1, 1, 'roundStool', 0.73],
    [180, 2, 2, 'messTable', 1.68],
    [182, 2, 2, 'messTable', 1.68],
    [196, 2, 2, 'messTable', 1.68],
    [198, 1, 2, 'messTable', 1.68],
    [201, 1, 1, 'roundShot', 0.65],
    [209, 2, 1, 'cannon', 1.6, Math.PI],
    [210, 1, 1, 'roundShot', 0.65],
    [217, 2, 1, 'roundShot', 0.65],
    [225, 2, 1, 'roundShot', 0.65],
    [226, 1, 1, 'roundShot', 0.65],
    [235, 1, 1, 'roundShot', 0.65],
    [242, 2, 1, 'cannon', 1.6, 0],
  ]],
  [aft, [
    [26, 2, 2, 'supplyCasks', 1.52],
    [81, 3, 1, 'chartDesk', 1.23],
    [89, 1, 1, 'roundStool', 0.73],
    [94, 1, 1, 'cabinLight', 1.52],
    [100, 1, 1, 'roundStool', 0.73],
    [101, 2, 1, 'logbookDesk', 1.49],
    [106, 2, 1, 'captainChest', 1.21],
    [109, 2, 1, 'shipBunk', 0.88, 110],
  ]],
  ['PirateShipInsideAlt', [
    [186, 2, 1, 'twinKegs', 1.3], [193, 1, 1, 'holdCask', 1.3],
    [194, 1, 2, 'lineLocker', 1.46], [208, 1, 2, 'logbookDesk', 1.49],
    [208, 1, 1, 'holdCrate', 1.3],
  ]],
  ['PirateShipInv-Cove', [
    [53, 2, 1, 'captainChest', 1.21], [59, 2, 1, 'captainChest', 1.21],
    [67, 2, 1, 'captainChest', 1.21], [97, 2, 1, 'lineLocker', 1.46],
  ]],
]);

// The top drawing blocks the player. The next two rows are a
// north/south lane that can include a transfer event. Keep that lane
// and the bottom landing, with the ladder standing only at its head.
const ladderHeads = new Map([['PirateShipInsideB_set', 36], [rooms, 31], ['PirateShipInsideAlt', 80]]);
function ladder(grid, x, y, t, pieces, occupied, apron) {
  if (y + 3 >= grid.h) return;
  const cells = [], col = [];
  for (let j = 0; j < 4; j++) {
    const tile = t + j * 8, bed = grid.tile(x, y + j, 0);
    if (grid.tile(x, y + j, 2) !== tile || grid.tile(x, y + j, 1) || !bed ||
        grid.flag(bed) & mask || occupied.has(x + (y + j) * grid.w) ||
        (grid.flag(tile) & mask) !== (!j ? F.ALL : j === 3 ? 0 : F.LEFT | F.RIGHT)) return;
    cells.push([x, y + j]);
    col.push(tile);
  }
  for (const [a, b] of cells) {
    occupied.add(a + b * grid.w);
    if (grid.tile(a, b, 0) === 1585) apron.set(a + b * grid.w, 1596);
  }
  pieces.push({ model: 'scenery', cabin: true, foundation: true, preserveLane: true,
    style: 'holdLadder', high: 3.26, radius: 0.69, x, y, w: 1, depth: 1, cols: [col],
    cells, feet: [cells[0]], anchor: cells[0] });
}

export function cabinPieces(grid, pieces, occupied, apron) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const hold = names.includes('PirateShipInsideE', 5) && names.includes(aft, 5);
  if (!hold && (names[4] !== 'PirateShip-A5' || !names.includes(rooms, 5) || grid.flag(1596) & mask)) return;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || occupied.has(x + w * y)) continue;
    const sheet = names[5 + (t >> 8)], k = t & 255;
    if (ladderHeads.get(sheet) === k) {
      ladder(grid, x, y, t, pieces, occupied, apron);
      continue;
    }
    if (hold && sheet === 'PirateShipInsideAlt' && k === 201 && !(grid.flag(t) & mask) &&
        grid.tile(x, y, 0) >= 4016 && grid.tile(x, y, 0) < 4064 && !grid.tile(x, y, 1)) {
      const anchor = [x, y];
      occupied.add(x + y * w);
      pieces.push({ model: 'scenery', cabin: true, foundation: true, preserveLane: true, onLedge: true,
        style: 'deckCoil', high: 0.23, radius: 0.54, x, y, w: 1, depth: 1, cols: [[t]],
        anchor, feet: [anchor], cells: [anchor] });
      continue;
    }
    if (hold !== (sheet === 'PirateShipInsideAlt' || sheet === 'PirateShipInv-Cove')) continue;
    const spec = furniture.get(sheet)?.find(([first, , rows]) => first === k &&
      (rows === 1 || y + 1 < h && grid.tile(x, y + 1, 2) === t + 8));
    if (!spec) continue;
    const [, width, depth, style, high, pose = k] = spec;
    if (x + width > w || y + depth > h) continue;
    const cells = [], cols = [];
    for (let i = 0; i < width; i++) {
      const col = [];
      for (let j = depth - 1; j >= 0; j--) {
        const a = x + i, b = y + j, tile = t + i + j * 8, bed = grid.tile(a, b, 0);
        const over = hold && k === 194 && !j;
        if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== tile ||
            (grid.flag(tile) & mask) !== (over ? F.STAR : F.ALL) || grid.tile(a, b, 1)) break;
        if (hold ? bed < 4016 || bed >= 4064 || (grid.flag(bed) & mask) :
          bed && (bed < 1536 || bed > 1647)) break;
        cells.push([a, b]);
        col.push(tile);
      }
      cols.push(col);
    }
    if (cells.length !== width * depth) continue;
    for (const [a, b] of cells) {
      occupied.add(a + b * w);
      if (!hold) apron.set(a + b * w, 1596);
    }
    // The chart's overhanging lower edge includes a chair painted
    // onto two floor squares. It is not a second solid desk.
    const feet = hold && k === 194 ? [cells[0]] : cells;
    const covered = cells.slice();
    if (style === 'chartDesk' && y + 1 < h) {
      for (let i = 1; i <= 2; i++) {
        const a = x + i, b = y + 1, tile = t + 8 + i;
        if (grid.tile(a, b, 2) !== tile || grid.tile(a, b, 1) || (grid.flag(tile) & mask) ||
            grid.tile(a, b, 0) !== 1553 + i || occupied.has(a + b * w)) continue;
        occupied.add(a + b * w);
        covered.push([a, b]);
        apron.set(a + b * w, 1596);
      }
    }
    pieces.push({ model: 'scenery', cabin: true, foundation: true, style, high, radius: 0.74,
      x: x + (width - 1) / 2, y: y + depth - (feet.length / width + 1) / 2, w: width,
      depth: feet.length / width, cols, pose, cells: covered, feet, anchor: feet[0], preserveLane: true });
  }
}

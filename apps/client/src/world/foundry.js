import { F, isWallType } from './tiles.js';

export const cabinets = 'InsideBhai2a2', stacks = 'InsideDhai2', machines = 'InsideEhai2';
export const foundrySheet = name => name === cabinets || name === stacks || name === machines;
const cases = [2, 3, 4, 5, 26, 27, 29, 30, 128, 129, 133, 134, 135, 152, 156, 157, 158, 178, 179, 180];

// The last half of each door is painted on the aisle. Fold that
// part onto the lower wall course, leaving the event square free.
export function cabinetToe(grid, x, y, tile) {
  if (!cases.includes((tile & 255) - 16) || y < 2 || !grid.anyPassable(x, y) ||
      grid.tileset.tileset_names[5 + (tile >> 8)] !== cabinets || isWallType(grid.tile(x, y, 0))) return false;
  return [1, 2].every(j => grid.tile(x, y - j, 2) === tile - j * 8 && isWallType(grid.tile(x, y - j, 0)));
}

export function foundrySurface(grid, x, y, tile) {
  const sheet = grid.tileset.tileset_names[5 + (tile >> 8)], k = tile & 255;
  if (sheet === machines) {
    if (k === 49 && isWallType(grid.tile(x, y, 0))) return 'empty machine margin';
    if ([135, 143, 151, 158].includes(k) && !isWallType(grid.tile(x, y, 0))) return 'floor spatter';
  }
  if (sheet === cabinets) {
    if (cabinetToe(grid, x, y, tile)) return 'cabinet foot';
    if (grid.anyPassable(x, y) && !isWallType(grid.tile(x, y, 0))) {
      if (k === 69 && grid.tile(x, y - 1, 2) === tile - 8) return 'pipe foot';
      if (k === 124) return 'loose papers';
      if (k === 203) return 'grime';
    }
  }
  if (sheet === stacks && grid.anyPassable(x, y) && grid.tile(x, y, 0) === 1538 &&
      (k === 117 && grid.tile(x, y + 1, 2) === tile + 8 || k === 125 && grid.tile(x, y - 1, 2) === tile - 8))
    return 'steel tread';
}

export function foundryFixture(sheet, k) {
  if (sheet === machines) {
    if (k === 15) return 'vent cover';
    if (k === 32) return 'switch box';
    if (k >= 176 && k <= 194 && k % 8 < 3) return 'lift surround';
  }
  if (sheet === cabinets) {
    if (cases.includes(k) || cases.includes(k - 8)) return 'cabinet';
    if (k === 39 || k === 47) return 'tap';
    if (k === 211 || k === 219) return 'service panel';
    if (k === 212 || k === 220 || k === 123) return 'vent cover';
    if (k === 233 || k === 235) return 'switch box';
    if ([206, 214, 222, 223, 228, 229, 230, 231, 236, 237, 238, 239, 247].includes(k)) return 'service frame';
    if ([240, 241, 243, 248, 249, 251].includes(k)) return 'steel band';
    if (k === 183 || k === 191 || k === 199) return 'ribbed duct';
  }
  if (sheet === stacks) {
    if ([224, 225, 226, 227, 232, 233, 234, 235].includes(k)) return 'observation slot';
    if (k === 246 || k === 254) return 'mesh screen';
    if (k === 34 || k === 42) return 'service panel';
    if (k === 231) return 'level sign';
  }
}

const range = (k, width) => Array.from({ length: width }, (_, i) => k + i);
const rect = (k, width, height) => Array.from({ length: height }, (_, j) => range(k + j * 8, width));
// Null entries are independent map art or events, never part of this prop.
const flue = [...rect(48, 4, 4), ...rect(80, 5, 6)];
const furnace = [...rect(73, 3, 4).map(row => [null, ...row]), range(131, 5), [null, ...range(140, 4)],
  range(147, 5).concat(151), [null, ...range(156, 4)], ...rect(163, 5, 8)];
const sideTank = [...Array.from({ length: 19 }, (_, j) => [
  [null, 159, 159, 159, 159, 159, 159, 159, null, 131, 155, 147, 155, 147, 155, 131, 139, 147, 155][j],
  156, 157]), ...rect(163, 3, 8)];

export function foundryPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (!names.some(foundrySheet)) return;
  const key = (x, y) => x + grid.w * y;
  const block = (x, y) => (grid.flag(grid.tile(x, y, 2)) & (F.STAR | F.ALL)) === F.ALL;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), k = t & 255, sheet = names[5 + (t >> 8)];
    if (!t || !foundrySheet(sheet) || occupied.has(key(x, y))) continue;

    // Source rectangle and physical footprint are deliberately separate.
    // A high flue can run behind many walkable rows, even over a transfer.
    function place(style, drawing, high, first, last = first, left = 0, width = drawing[0].length,
      origin = x, pose = k, partial = false) {
      const cells = [], feet = [], cols = Array.from({ length: width }, () => []);
      for (let j = 0; j < drawing.length; j++) for (let i = 0; i < drawing[j].length; i++) {
        const frame = drawing[j][i];
        if (frame === null) continue;
        const a = origin + i, b = y + j, tile = t - k + frame;
        if (!grid.valid(a, b) || grid.tile(a, b, 2) !== tile || occupied.has(key(a, b))) return;
        const contact = j >= first && j <= last && i >= left && i < width + left;
        if (contact && (block(a, b) || !partial)) {
          const bed = grid.tile(a, b, 0);
          const jamb = style === 'Conveyor' && i === 0 && bed === 6166;
          if (!block(a, b) || !bed || isWallType(bed) && !jamb && (bed !== 6224 || grid.flag(bed) & F.ALL)) return;
          feet.push([a, b]);
        } else if (block(a, b) && !isWallType(grid.tile(a, b, 0))) return;
        cells.push([a, b]);
        if (i >= left && i < left + width) cols[i - left].unshift(tile);
      }
      if (!feet.length) return;
      for (const c of cells) occupied.add(key(...c));
      const depth = last - first + 1;
      const counter = style === 'Supplies' && grid.isTableTop(...feet[0]);
      pieces.push({ style: 'foundry' + style, model: 'scenery', foundry: true, interior: true, high, pose,
        w: width, depth, x: origin + left + (width - 1) / 2, y: y + (first + last) / 2,
        cells, feet, cols, anchor: style === 'Conveyor' ? feet.at(-1) : feet[0], standKey: 'foundry:' + feet[0],
        onLedge: counter, keepBed: counter, foundation: true, flatBase: !counter, preserveLane: true,
        boardFloor: grid.tile(...feet[0], 0) === 6224 });
    }
    const upright = (style, h, rows = 1, first = rows - 1, last = first) =>
      place(style, rect(k, 1, rows), h, first, last);

    if (sheet === machines) {
      // The picture spans a three-wide wall. The belt in its centre
      // continues into the room on a directional walking surface.
      if (k === 1 && grid.tile(x + 1, y + 4, 0) === 1623 && grid.anyPassable(x + 1, y + 4) &&
          block(x, y + 4) && block(x + 2, y + 4) && !isWallType(grid.tile(x + 2, y + 4, 0)))
        place('Conveyor', [...rect(1, 3, 6), [null, 50]], 5.9, 4, 4, 0, 3, x, k, true);
      if (k === 56) place('Retort', rect(56, 3, 6), 6.08, 2, 4);
      if (k === 4) place('Vat', rect(4, 2, 3), 2.66, 0, 1);
      if (k === 28 && block(x, y + 1) && !isWallType(grid.tile(x, y + 1, 0))) upright('Locker', 2.8, 3, 1, 2);
      else if (k >= 28 && k <= 30) upright('Locker', 2.8, 3);
      if (k === 8 || k === 161 || k === 162 || k === 119) upright('Locker', 2.37, 2);
      if (k === 152) upright('Locker', 2.81, 3);
      if (k === 63) upright('Rations', 1.93, 2, 0, 1);
      if (k === 23 || k === 31 || k === 223 || k === 231)
        upright('Supplies', k === 23 ? 0.63 : k === 31 ? 0.55 : 0.14);
      // Two neighbouring columns of drums can be hit independently.
      if (k === 149 || k === 108 || k === 109) upright('Drums', 1.26, 2);
      if (k === 200 || k === 201) upright('Drums', 2.52, 3, 1);
      continue;
    }
    if (sheet === cabinets) {
      if (k === 177) upright('Cage', 2.21, 3, 1);
      if (k === 40 || k === 41) upright('Sack', 0.69);
      if (k === 111) upright('Coal', 0.48);
      if (k === 118) upright('Cases', 1.59, 2);
      if (k === 181 || k === 182) upright('Drawers', 2.28, 3);
      continue;
    }
    if (k === 48) place('Flue', flue, 10.26, 7, 8, 1, 3);
    if (k === 73 && !y) place('Furnace', furnace, 14.06, 10, 14, 0, 5, x - 1);
    if (k === 156 && !y && x + 2 === grid.w) place('Furnace', sideTank, 15.81, 21, 25, 0, 3, x - 1);
    if (k === 128) place('Boiler', rect(128, 3, 6), 5.93, 3, 4);
    if (k === 176) place('Pump', rect(176, 3, 5), 3.52, 1, 3, 0, 3, x, k, true);
    if (k === 26) upright('Rail', 1.37);
    if (k === 46) upright('Brace', 3.1, 4);
    if (k === 8) upright('Crate', 2.25, 2);
    if (k === 243) upright('Bones', 0.63);
    if (k === 251) upright('Marker', 0.89);
    if (k === 109 || k === 110 || k === 111) upright('Wire', 1.21);
    if (k === 119) upright('Crate', 1.23);
    if (k === 218) upright('Boxes', 0.9);
    if (k === 240) {
      if (grid.tile(x, y + 1, 2) === t + 8) upright('Boxes', 1.62, 2, 0, 1);
      else upright('Boxes', 0.85);
    }
  }
}

export function foundryTargets(prop, piece) {
  const { style, x, y, high, feet } = piece;
  if (style === 'foundryConveyor') {
    prop.targets.push([x, y, 2.37, high, 0.75]);
  }
  if (style === 'foundryBrace') prop.targets = [[x, y, 0, 2.86, 0.23], [x, y, 2.86, high, 0.76]];
  if (style === 'foundryFlue' || style === 'foundryFurnace' || style === 'foundryBoiler') {
    const lower = style === 'foundryFurnace' ? 5.1 : 2.64;
    prop.targets = feet.map(([a, b]) => [a, b, 0, lower]);
    prop.targets.push([x, y, lower, high, style === 'foundryFurnace' && piece.w === 5 ? 1.72 : 1.19]);
  }
}

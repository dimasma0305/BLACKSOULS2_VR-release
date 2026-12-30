import { F, isWallType } from './tiles.js';
import { shapeOfTile } from './shape-list.js';

const small = new Map([
  [127, ['stoneBust', 1.63]], [169, ['wovenMat', 0.046]], [173, ['goldStand', 1.17]],
  [186, ['openHearth', 1.27]], [187, ['oakTable', 0.86]], [203, ['washStand', 0.99]],
  [211, ['wineService', 0.66]], [212, ['wineService', 0.66]],
  [219, ['porcelain', 0.09]], [220, ['porcelain', 0.51]], [224, ['porcelain', 0.09]],
  [225, ['porcelain', 0.34]], [226, ['porcelain', 0.34]], [227, ['porcelain', 0.51]],
  [228, ['porcelain', 0.28]],
]);
const star = F.STAR, closed = F.ALL;

// Give adjacent casks and boxes independent feet before the wall builder
// can join them into a single stack. Leave mounted or buried art in place.
const stores = new Map([
  ['model:barrel', 1.32], ['model:crate', 1.32], ['model:darkcrate', 1.32],
  ['model:tub', 1.11], ['model:tubful', 1.11], ['model:emptybin', 0.84],
]);
export function storagePieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names, slot = names.indexOf('Outside_B', 5);
  if (slot < 5) return;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), i = x + y * grid.w;
    if (!t || t >> 8 !== slot - 5 || occupied.has(i)) continue;
    const kind = shapeOfTile(t, names), sign = (t & 255) === 85;
    if (!sign && !stores.has(kind)) continue;
    const bed = grid.tile(x, y, 1) || grid.tile(x, y, 0);
    if ((grid.flag(t) & (star | closed)) !== closed || !bed || isWallType(bed) ||
        grid.flag(bed) & (star | closed) || grid.isTableTop(x, y)) continue;
    const style = sign ? 'oakSign' : kind.slice(6);
    occupied.add(i);
    pieces.push({ model: 'scenery', interior: true, style, high: sign ? 1.42 : stores.get(kind),
      x, y, w: 1, depth: 1, anchor: [x, y], feet: [[x, y]], cells: [[x, y]], cols: [[t]],
      preserveLane: true, foundation: true });
  }
}

export function storageLook(style) {
  if (!stores.has('model:' + style)) return null;
  const dark = style === 'darkcrate';
  return { kind: 'prop', model: style, style, wide: 0.75, high: 1.5, deep: 0.75, fixed: true,
    dark: [50, 31, 21], mid: dark ? [97, 60, 31] : [141, 91, 47], light: dark ? [147, 102, 50] : [192, 144, 83] };
}

// VX interiors share parts between furniture seen from above and ornaments
// on vertical walls. A wall can carry the upper drawing, never the feet.
export function interiorPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('VXTileD', 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256;
  const key = (x, y) => x + grid.w * y;
  const at = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(key(x, y))) return -1;
    const t = grid.tile(x, y, 2);
    return t && t >> 8 === slot - 5 ? t - offset : -1;
  };
  const bits = k => grid.flag(offset + k) & (star | closed);
  const wall = (x, y) => isWallType(grid.tile(x, y, 1) || grid.tile(x, y, 0));
  const table = (x, y) => grid.isTableTop(x, y) && !grid.counterOnFloorOnly(x, y);

  function place(x, y, rows, flags, style, high, firstFoot, pose = rows[0][0]) {
    const w = rows[0].length, cells = [], feet = [], cols = Array.from({ length: w }, () => []);
    const end = y + rows.length - 1;
    if (!grid.valid(x, end)) return;
    const supported = table(x, end);
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, k = rows[j][i];
      if (at(a, b) !== k || bits(k) !== flags[j]) return;
      if (j >= firstFoot) {
        if (wall(a, b) || table(a, b) !== supported || !(grid.tile(a, b, 1) || grid.tile(a, b, 0))) return;
        feet.push([a, b]);
      }
      cells.push([a, b]);
      cols[i].unshift(offset + k);
    }
    for (const cell of cells) occupied.add(key(...cell));
    const passable = flags.slice(firstFoot).every(f => f !== closed);
    pieces.push({ model: 'scenery', interior: true, style, pose, high, w, cells, cols, feet, anchor: feet.at(-1),
      x: x + (w - 1) / 2, y: (y + firstFoot + end) / 2, depth: rows.length - firstFoot,
      preserveLane: true, foundation: true, onLedge: passable || supported, keepBed: passable || supported });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const below = at(x, y + 1), f = bits(k);
    if (k === 68 && (f === star || f === closed)) {
      place(x, y, [[68], [76]], [f, closed], 'armchair', 1.65, 1);
    } else if (k === 87) {
      place(x, y, [[87], [95]], [star, closed], 'housePlant', 2.32, 1);
    } else if (k === 108 || k === 109) {
      const side = bits(k + 8);
      if (side && side !== (k === 108 ? 2 : 4)) continue;
      const rows = [[k]], flags = [closed];
      while (at(x, y + rows.length) === k + 8) { rows.push([k + 8]); flags.push(side); }
      if (rows.length > 1) {
        rows.push([k + 16]); flags.push(closed);
        place(x, y, rows, flags, 'velvetSeat', 1.23, 0);
      }
    } else if (k === 120) {
      place(x, y, [[120, 121, 122]], [0], 'oakBench', 0.51, 0);
    } else if (k === 107) {
      place(x, y, [[107], [115], [123]], [0, 0, 0], 'oakBench', 0.51, 0);
    } else if (k === 150) {
      const complete = at(x, y + 2) === 166;
      if (complete) place(x, y, [[150], [158], [166]], [star, closed, closed], 'oakTable', 0.86,
        wall(x, y + 1) ? 2 : 1);
      else place(x, y, [[150], [158]], [star, closed], 'oakTable', 0.86, 1);
    } else if (k === 104) {
      place(x, y, [[104, 105, 106], [112, 113, 114]], [star, closed], 'chapelAltar', 1.72, 1);
    } else if (k === 83 && at(x, y + 2) === 99) {
      place(x, y, [[83, 84, 85], [91, 92, 93], [99, 100, 101]], [star, closed, closed], 'grandPiano', 2.69, 1);
    } else if (k === 110 && f === star) {
      place(x, y, [[110], [118], [126]], [star, star, closed], 'chapelLight', 3.23, 2);
    } else if (k === 103 && below === 111) {
      place(x, y, [[103], [111]], [star, closed], 'altarCross', 2.38, 1);
    } else if (k === 11) {
      place(x, y, [[11], [19]], [closed, closed], 'ironSteps', 2.89, 1);
    } else if (k === 164 || k === 171 || k === 194 || k === 143) {
      const [style, high] = k === 164 ? ['standingMirror', 2.11] : k === 171 ? ['larder', 2.26] :
        k === 194 ? ['archedDoor', 2.46] : ['bookPress', 1.86];
      place(x, y, [[k], [k === 143 ? 140 : k + 8]], [k === 164 || k === 171 ? star : closed, closed], style, high, 1);
    } else if ([5, 7, 21, 22, 23].includes(k) && [13, 14, 15].includes(below)) {
      // The backing row is often set in the wall behind the actual counter.
      place(x, y, [[k], [below]], [closed, closed], 'kitchenUnit', k === 23 ? 1.43 : k === 21 ? 1.29 : k === 22 ? 1.2 : 1.11, 1, 16 * k + below);
    } else if (k === 232) {
      place(x, y, [[232, 233], [240, 241], [248, 249]], [star, closed, closed], 'stoneOven', 3.34, 2);
    } else if (k === 192 || k === 193) {
      place(x, y, [[k], [k + 8]], [k === 193 ? star : closed, closed], 'linenPile', k === 193 ? 1.29 : 0.64, 1);
    } else if (k === 168 && below === 184) {
      place(x, y, [[168], [184]], [0, 0], 'strawMat', 0.19, 0);
    } else if (k >= 208 && k <= 210 && below === k + 8) {
      place(x, y, [[k], [below]], [k === 208 ? star : closed, closed], 'storeBin', 1.24, 1);
    } else if (k >= 209 && k <= 210 || k === 216) {
      place(x, y, [[k]], [closed], 'storeBin', 1.24, 0);
    } else if (small.has(k)) {
      const [style, high] = small.get(k);
      place(x, y, [[k]], [k === 169 ? 0 : closed], style, high, 0);
    }
  }
}

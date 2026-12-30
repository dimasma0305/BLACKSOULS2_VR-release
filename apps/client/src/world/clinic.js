import { F, isWallType } from './tiles.js';

export const clinicSheet = 'クリミア (5)';

// The hospital reuses one sheet on dry floors, flooded wards, rooftops
// and wall faces. Match the full drawing before hiding any upper tile.
// Actor pages, pickups and the source passage grid stay independent.
export function clinicPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(clinicSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, at = (x, y) => x + y * grid.w;
  const frame = (x, y) => grid.valid(x, y) && !occupied.has(at(x, y)) && grid.tile(x, y, 2) ?
    grid.tile(x, y, 2) - base : -1;
  const wall = (x, y) => isWallType(grid.tile(x, y, 0)) || isWallType(grid.tile(x, y, 1));
  const star = k => grid.flag(base + k) & F.STAR;
  function place(style, cells, feet, high, extra) {
    const xs = [...new Set(cells.map(([a]) => a))].sort((a, b) => a - b);
    const cols = xs.map(u => cells.filter(([a]) => a === u).sort((a, b) => b[1] - a[1])
      .map(([a, b]) => grid.tile(a, b, 2)));
    const low = Math.min(...feet.map(p => p[1])), end = Math.max(...feet.map(p => p[1]));
    const x = (xs[0] + xs.at(-1)) / 2, y = (low + end) / 2;
    for (const p of cells) occupied.add(at(...p));
    pieces.push({ style, x, y, cells, feet, cols, high, model: 'scenery', interior: true,
      anchor: feet.at(-1), depth: end - low + 1, w: xs.length, foundation: true,
      preserveLane: true, flatBase: true, ...extra });
  }
  const ledge = { onLedge: true, keepBed: true, flatBase: false };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0 || k > 255) continue;
    const matches = rows => rows.every((r, j) => r.every((t, i) => t === null || frame(x + i, y + j) === t));
    const coords = rows => rows.flatMap((r, j) => r.flatMap((t, i) => t === null ? [] : [[x + i, y + j]]));
    const draw = (style, rows, high, options) => {
      if (!matches(rows)) return;
      const cells = coords(rows), floor = cells.filter(c => !wall(...c) && !grid.anyPassable(...c) && grid.tile(...c, 0));
      if (floor.length) place(style, cells, floor, high, options);
    };
    const one = [[x, y]], below = frame(x, y + 1);
    if (k === 2 && star(k) && star(3) && star(4)) {
      const rows = [[2, 3, 4], [10, 11, 12], [null, 19, 20]];
      if (matches([...rows, [null, 27, 28]])) rows.push([null, 27, 28]);
      if (matches(rows)) place('courtPlanter', coords(rows), [[x + 1, y + 2], [x + 2, y + 2]], 4.32);
    } else if (k === 1 && below === 9 && !grid.tile(x, y, 0) && wall(x, y + 1)) {
      place('hangingFern', [[x, y], [x, y + 1]], [[x, y + 1]], 0.84, ledge);
    } else if (k === 5 && frame(x + 1, y) === 6) {
      // Two bins have their right foot obscured by an adjacent divider.
      const bottom = below === 13 && frame(x + 1, y + 1) === 14;
      const overlap = below === 13 && frame(x + 1, y + 1) === 21 && frame(x + 2, y + 1) === 22;
      const end = isWallType(grid.tile(x, y + 1, 0)) && isWallType(grid.tile(x + 1, y + 1, 0));
      if (bottom || overlap || end) draw('refuseSkip', bottom ? [[5, 6], [13, 14]] :
        overlap ? [[5, 6], [13, null]] : [[5, 6]], 1.39, overlap ? { pose: 1, x, w: 1 } : {});
    } else if ((k === 7 || k === 31) && below === k + 8) {
      const full = frame(x, y + 2) === k + 16;
      if (!full || wall(x, y) || grid.tile(x, y + 1, 1) === 3424)
        draw('screenReturn', full ? [[k], [k + 8], [k + 16]] : [[k], [k + 8]], 2.01,
          { pose: full && !wall(x, y) ? 3 : 2 });
    } else if (k === 21 && frame(x + 1, y) === 22 && below !== 29 &&
        wall(x, y + 1) && wall(x + 1, y + 1)) {
      draw('partition', [[21, 22]], 2);
    } else if (k >= 44 && k <= 46 && below === k + 8 && !grid.tile(x, y, 0) && wall(x, y + 1)) {
      place('wireCrest', [[x, y], [x, y + 1]], [[x, y + 1]], 1.74, ledge);
    } else if (k >= 61 && k <= 63 && below === k + 8) {
      draw('wireBay', [[k], [below]], 2.12);
    } else if (k === 59 && below === 67) {
      draw('stoneMarker', [[59], [67]], 1.95);
    } else if (k === 75 && below === 83) {
      draw('boundaryStone', [[75], [83]], 1.53);
    } else if (k >= 75 && k <= 79 && !wall(x, y) && star(k) && y === grid.h - 1 && !grid.map.scroll_type) {
      // The lower course is outside this map. Keep the last walkable
      // strip, with the fence placed at the very edge of the drawing.
      place(k === 75 ? 'boundaryStone' : k === 77 ? 'splitScreen' : 'plankScreen',
        one, one, k === 75 ? 1.53 : 2.14, { ...ledge, y: y + 0.393 });
    } else if ((k === 76 || k === 78) && below === k + 8 && grid.tile(x, y + 1, 0) === 3708) {
      draw('plankScreen', [[k], [below]], 2.14);
    } else if (k === 97 && below === 105 && frame(x, y + 2) !== 113) {
      draw('brokenFlute', [[97], [105]], 1.55);
    } else if (k === 106 && below === 114) {
      draw('bronzeFinial', [[106], [114]], 1.86);
    } else if (k === 107 && below === 115) {
      draw('wallSpout', [[107], [115]], 1.61);
    } else if (k === 110 || k === 126) {
      draw('waitingBench', k === 110 ? [[110], [118]] : [[126, 127]], 0.62, { pose: k });
    } else if (k >= 148 && k <= 151 && below === k + 8 && !wall(x, y + 1)) {
      draw('wardLocker', [[k], [below]], 2.32, { pose: k });
    } else if ((k === 151 || k === 158) && !wall(x, y)) {
      draw('wardLocker', [[k]], 2.32, { pose: k });
    } else if (k === 160 || k === 217) {
      // These end-on bays are drawn down the west wall. Keep each
      // complete bay (or its cropped return) on the inside of that wall.
      const n = k === 160 ? 5 : 4, cells = [];
      for (let j = 0; j < n && frame(x, y + j) === k + 8 * j && wall(x, y + j); j++)
        cells.push([x, y + j]);
      if (cells.length === n || k === 160 && cells.length === 3 && frame(x, y + 3) < 0) {
        const support = cells.find(([a, b]) => grid.valid(a + 1, b) && !wall(a + 1, b) && grid.tile(a + 1, b, 0));
        if (support) place(k === 160 ? 'sideStores' : 'sideDivider', cells, cells, 2.63,
          { ...ledge, x: x + 0.6, anchor: [x + 1, support[1]], pose: cells.length });
        else if (k === 217 && cells.every(([a, b]) => grid.valid(a + 1, b) && wall(a + 1, b))) {
          // Above the entrance the first bay is recessed into the roof.
          place('sideDivider', cells, cells, 2.63, { ...ledge, pose: cells.length });
        }
      }
    } else if (k === 195 || k === 196 || k === 198) {
      draw(k === 195 ? 'wardTrolley' : k === 196 ? 'sealedBoxes' : 'plantCrate', [[k]], k === 195 ? 1.13 : 1.04);
    } else if (k === 199) {
      draw('plantCrate', [[199], [207]], 1.32, { pose: 199 });
    } else if ((k === 201 || k === 202) && below === k + 8) {
      draw(k === 201 ? 'doublePallet' : 'loosePallet', [[k], [below]], k === 201 ? 0.48 : 0.72);
    } else if (k === 205 && below === 213) {
      draw('openCarton', [[205], [213]], 1.05);
    } else if (k === 219 && below === 227) {
      draw('noticeBoard', [[219], [227]], 2.13);
    } else if (k === 214 || k === 220 || k === 222) {
      const rows = [[222, 223], [230, 231]];
      if (k === 214) rows.unshift([214, 215]);
      if (k === 220) rows.splice(0, 2, [220, 221], [228, 229]);
      if (!matches(rows)) continue;
      const b = y + rows.length - 1, cells = coords(rows), feet = [[x, b], [x + 1, b]];
      if (feet.every(c => !wall(...c))) draw('supplyRack', rows, 2.84);
      else if (feet.every(c => wall(...c))) {
        // A painted rack may span a cap and several wall courses. The
        // last course faces the room. Do not fill the aisle or the bed.
        let face = b;
        while (face < b + 3 && grid.valid(x, face + 1) && feet.every(([a]) => wall(a, face + 1))) face++;
        if (grid.valid(x, face + 1) && !wall(x, face + 1)) {
          const supports = [[x, face], [x + 1, face]];
          place('supplyRack', cells, supports, 1.65, { ...ledge, anchor: [x, face + 1],
            y: face + 0.665, pose: k === 220 ? 1 : 2 });
        }
      }
    } else if (k === 236 || k === 238) {
      draw('recordsDesk', [[k, k + 1], [k + 8, k + 9], [k + 16, k + 17]], 1.12, { pose: k });
    }
  }
}

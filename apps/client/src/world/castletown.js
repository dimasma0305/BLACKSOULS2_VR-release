import { F, isWallType } from './tiles.js';

export const castleSheetName = 'ウィンターベル (1)';

// The same street was drawn twice, once for each elevation. Never infer
// permission to cross from the shape of the artwork.
export function castletownPieces(grid, pieces, occupied, boards) {
  const slot = grid.tileset.tileset_names.indexOf(castleSheetName, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const at = (x, y) => x + grid.w * y;
  const frame = (x, y) => grid.valid(x, y) && !occupied.has(at(x, y)) && grid.tile(x, y, 2) ?
    grid.tile(x, y, 2) - base : -1;
  const star = k => grid.flag(base + k) & F.STAR;
  const row = (x, y, a) => a.every((k, i) => k === null || k === frame(x + i, y));
  function add(style, x, y, cells, feet, options) {
    const xs = [...new Set(cells.map(([a]) => a))].sort((a, b) => a - b);
    const cols = xs.map(u => cells.filter(([a]) => a === u).sort((a, b) => b[1] - a[1])
      .map(([a, b]) => grid.tile(a, b, 2)));
    for (const c of cells) occupied.add(at(...c));
    pieces.push({ style, model: 'scenery', x, y, cells, feet, cols, w: xs.length, depth: 1,
      anchor: feet[0], preserveLane: true, ...options });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0 || k > 255) continue;
    const fits = rows => rows.every((a, j) => row(x, y + j, a));
    const points = rows => rows.flatMap((r, j) => r.flatMap((v, i) => v === null ? [] : [[x + i, y + j]]));
    const placed = (style, rows, high, options = {}) => {
      if (!fits(rows)) return;
      const cells = points(rows), feet = cells.filter(([, b]) => b === y + rows.length - 1);
      add(style, x + (rows[0].length - 1) / 2, y + rows.length - 1, cells, feet,
        { high, interior: true, foundation: true, fieldProp: true, ...options });
    };
    if (k >= 56 && k <= 60 && !star(k) && grid.anyPassable(x, y)) {
      // A second copy of the coping runs across the inaccessible cliff.
      // It already has relief and damage through the supporting wall.
      if (isWallType(grid.tile(x, y, 0))) continue;
      // These are the tops of the city walls on the alternate walk.
      boards.set(at(x, y), slot);
      if (k === 57 && fits([[57, 58], [65, 66], [73, 74], [81, 82]]) &&
          [0, 1].every(i => !grid.anyPassable(x + i, y + 1))) {
        for (let i = 0; i < 2; i++) {
          const foot = [x + i, y + 1];
          // The cropped teeth and shadow behind this lip belong to the
          // downstairs portal. Keep the snow beneath them uncovered.
          const cells = [foot, [x + i, y + 2], [x + i, y + 3]];
          add('snowParapet', x + i, y + 0.57, cells, [foot],
            { pose: 1, anchor: [x + i, y], keepBed: true, foundation: true });
        }
      }
    } else if (k === 57 && star(k) && star(65)) {
      const rows = [[57, 58], [65, 66], [73, 74], [81, 82]];
      if (fits(rows) && points(rows).every(([a, b]) => grid.anyPassable(a, b))) {
        add('raisedGrille', x + 0.5, y + 3, points(rows), [[x, y + 3], [x + 1, y + 3]],
          { high: 3.64, interior: true, onLedge: true, keepBed: true, foundation: true, pose: 57 });
      }
    } else if (k === 227) {
      const rows = [[227, 228, 229], [235, 236, 237], [235, 236, 237], [243, 244, 245], [251, 252, 253]];
      if (!fits(rows) || !rows.every((_, j) => grid.anyPassable(x + 1, y + j))) continue;
      for (let j = 0; j < rows.length; j++) {
        const b = y + j;
        boards.set(at(x + 1, b), slot);
        for (const side of [-1, 1]) {
          const a = x + 1 + side, cells = [[a, b]];
          add('frostRail', x + 1 + 0.58 * side, b, cells, cells,
            { anchor: [x + 1, b], pose: side * (j === 4 ? 20 : j ? 12 : 4), openEnd: grid.anyPassable(a, b) });
        }
      }
    } else if (k === 216) {
      const rows = [0, 8, 16, 24].map(n => [216, 217, 217, 217, 218].map(t => t + n));
      if (!fits(rows)) continue;
      const cells = points(rows), z = y + 2;
      if (rows.every(r => r.every(star)) && [1, 2, 3].every(i => grid.anyPassable(x + i, z))) {
        add('snowOverpass', x + 2, z, cells, cells.filter(([a]) => a > x && a < x + 4),
          { depth: 3, keepBed: true, supports: [[x, z], [x + 4, z]], foundation: true, onLedge: true });
      } else if (cells.every(([a, b]) => !star(frame(a, b)) && grid.anyPassable(a, b) === (b === z))) {
        for (let a = x; a <= x + 4; a++) boards.set(at(a, z), slot);
        for (let a = x + 1; a <= x + 3; a++) for (const side of [-1, 1]) {
          const rim = cells.filter(([u, v]) => Math.max(x + 1, Math.min(x + 3, u)) === a && Math.sign(v - z) === side);
          add('snowParapet', a, z + 0.57 * side, rim, [[a, z + side]],
            { w: 1, pose: side, anchor: [a, z], keepBed: true, foundation: true });
        }
      }
    } else if (k === 171) {
      placed('waysideShrine', [[171, 172], [179, 180]], 2.32,
        { onLedge: true, keepBed: true, fieldProp: false, y: y + 0.84 });
    } else if (k === 161 && [100, 101].includes(frame(x, y + 1)) && grid.tile(x, y, 0) === 2624) {
      // The canvas hides the bottom half of this fence. The event
      // segments in the middle of the row remain separate page owners.
      add('snowRail', x, y + 1, [[x, y]], [[x, y + 1]], { keepBed: true });
    } else if (k === 254) {
      placed('snowSeat', [[254, 255]], 0.78);
    } else if (k === 223 || k === 231) {
      placed('waresBoard', [[k]], 1.63, { pose: k, keepBed: k === 223, onLedge: k === 223 });
    } else if (k === 102) {
      placed('winterGibbet', [[102, 88], [110, 96], [118, null]], 3.52,
        { keepBed: true, onLedge: true, fieldProp: false, y: y + 1.31, anchor: [x, y + 1] });
    } else if (k === 199 && x > 0 && (grid.tile(x - 1, y, 2) & 255) === 238 &&
        grid.tileset.tileset_names[5 + (grid.tile(x - 1, y, 2) >> 8)] === 'ウィンターベル (7)') {
      add('frostRail', x - 0.382, y, [[x, y]], [[x, y]],
        { anchor: [x, y], pose: frame(x, y + 1) === 199 ? -12 : -20, foundation: true, fieldProp: true });
    } else if (k === 90) {
      placed('bellTower', [[90, 91], [98, 99], [106, 107], [114, 115]], 3.96,
        { onLedge: true, keepBed: true, fieldProp: false });
    } else if (k === 45) {
      placed('frostDormer', [[45, 46], [53, 54]], 2.38, { onLedge: true, keepBed: true, fieldProp: false });
    } else if (k === 100) {
      const lower = frame(x, y + 1);
      if ([104, 108, 116, 124].includes(lower)) placed('winterStall', [[100, 101], [lower, lower + 1]], 2.72,
        { pose: lower, onLedge: lower === 124, keepBed: lower === 124, fieldProp: lower !== 124 });
    } else if (k === 112) {
      placed('winterCounter', [[112, 113], [120, 121]], 1.14, { depth: 2, y: y + 0.5, feet: points([[112, 113], [120, 121]]) });
    } else if (k === 124) {
      placed('winterCounter', [[124, 125]], 1.14, { pose: 124, onLedge: true, keepBed: true });
    } else if (k === 77 || k === 78) {
      placed('snowStandard', [[k], [k + 8], [k + 16]], 3.62, { pose: k === 77 ? 1 : -1 });
    } else if (k === 177) {
      const rows = [[null, 177, null], [184, 185, 186], [192, null, 194], [200, null, 202], [208, null, 210]];
      if (!rows.every((r, j) => row(x - 1, y + j, r))) continue;
      const cells = points(rows).map(([a, b]) => [a - 1, b]);
      add('pineArch', x, y + 3.5, cells, cells.filter(([, b]) => b >= y + 3),
        { depth: 2, interior: true, high: 4.95, foundation: true, fieldProp: true });
    } else if (k === 61 && star(k) && star(62) && grid.anyPassable(x, y + 1) && grid.anyPassable(x + 1, y + 1)) {
      const cap = row(x, y - 1, [57, 58]) && star(57);
      const rows = [[61, 62], [69, 70]];
      if (!fits(rows)) continue;
      const cells = points(rows);
      if (cap) cells.push([x, y - 1], [x + 1, y - 1]);
      add('raisedGrille', x + 0.5, y + 1, cells, [[x, y + 1], [x + 1, y + 1]],
        { high: 3.64, interior: true, onLedge: true, keepBed: true, foundation: true });
    } else if (k === 189 || k === 190) {
      placed('snowPillow', k === 189 ? [[189], [197]] : [[190, 191]], 0.32,
        { pose: k, y: k === 189 ? y + 0.5 : y, depth: k === 189 ? 2 : 1, keepBed: true, onLedge: true,
          feet: [[x, y], k === 189 ? [x, y + 1] : [x + 1, y]] });
    } else if (k === 173) {
      placed('snowGrave', [[k]], 1.16);
    } else if (k === 155) {
      placed('snowPier', [[155], [163]], 3.42);
    }
  }
}

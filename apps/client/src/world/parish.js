import { F, isWallType } from './tiles.js';

export const parish = 'VXTileC';

// Only remove complete, supported drawings. Windows and moving doors
// stay on the building. The same belfry also occurs freestanding.
export function parishPieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(parish, 5);
  if (layer < 5) return;
  const offset = (layer - 5) * 256, index = (x, y) => x + grid.w * y;
  const frame = (x, y) => grid.tile(x, y, 2) - offset;
  const wall = (x, y) => isWallType(grid.tile(x, y, 0));
  const blocked = (x, y) => (grid.flag(grid.tile(x, y, 2)) & (F.ALL | F.STAR)) === F.ALL;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0 || k > 255 || occupied.has(index(x, y))) continue;

    function add(style, drawing, high, anchorRow, depth, onLedge = false, pose = k, left = x, top = y) {
      const cells = [], feet = [], w = drawing[0].length, cols = drawing[0].map(() => []);
      for (let j = 0; j < drawing.length; j++) for (let i = 0; i < w; i++) {
        if (drawing[j][i] == null) continue;
        const a = left + i, b = top + j;
        if (!grid.valid(a, b) || occupied.has(index(a, b)) || frame(a, b) !== drawing[j][i]) return;
        if (!grid.tile(a, b, 0) && !grid.tile(a, b, 1)) return;
        if (j >= anchorRow && j < anchorRow + depth) {
          if (!onLedge && (!blocked(a, b) || wall(a, b))) return;
          feet.push([a, b]);
        }
        cells.push([a, b]);
        cols[i].unshift(offset + drawing[j][i]);
      }
      const anchor = feet[Math.floor(feet.length / 2)];
      for (const cell of cells) occupied.add(index(...cell));
      pieces.push({ style, pose, w, depth, high, model: 'scenery', interior: true, parish: true,
        x: left + (w - 1) / 2, y: top + anchorRow + (depth - 1) / 2, cols, cells, feet, anchor,
        preserveLane: true, flatBase: !onLedge, foundation: true, onLedge, keepBed: onLedge,
        standKey: 'parish:' + anchor });
    }

    if (k === 129 || k === 136 && y === 0) {
      const cap = k === 129, left = cap ? x - 1 : x, top = y + Number(cap);
      const roof = wall(left, top);
      const drawing = [[136, 137, 138], [144, 145, 146], [152, 153, 154]];
      if (cap) drawing.unshift([null, 129, null]);
      if (roof && !drawing.every((row, j) => row.every((t, i) => t == null ||
          wall(left + i, y + j) && !grid.anyPassable(left + i, y + j)))) continue;
      add('parishBell', drawing, roof ? 5.18 : 6.28, Number(cap), 3, roof, roof ? 1 : 2, left);
    } else if (k === 131 && [0, 1, 2, 3].every(j => wall(x, y + j))) {
      add('parishChimney', [[131], [139], [147], [155]], 3.3, 2, 1, true);
    } else if (k === 179 && frame(x, y + 1) === 187) {
      add('parishTimber', [[179], [187]], 2.39, 0, 2);
    } else if (k === 191 && grid.tile(x, y, 0) === 1609) {
      add('parishShutter', [[191]], 1.65, 0, 1);
    } else if (k === 87 && frame(x, y + 1) === 103 && [0, 1].every(j =>
      grid.tile(x, y + j, 0) === 1544 && grid.anyPassable(x, y + j))) {
      add('parishAwning', [[87], [103]], 0.92, 0, 2, true);
    } else if (k === 109 && grid.tile(x, y, 0) === 1544 && grid.tile(x, y, 1) === 4160) {
      add('parishPlinth', [[109]], 1.23, 0, 1, true);
    } else if (k === 2 && frame(x, y + 1) === 10 && !occupied.has(index(x, y + 1)) && wall(x, y) && wall(x, y + 1) &&
      [0, 1].every(j => grid.flag(offset + 2 + j * 8) & F.STAR) && frame(x, y + 2) !== 18 &&
      ![1, 3].includes(frame(x - 1, y)) && ![1, 3].includes(frame(x + 1, y))) {
      // Paired chevrons continue the arcade floor pattern onto a terrace.
      // Separate pieces follow its changing height, even over the parapet.
      add('parishSlate', [[2]], 0.071, 0, 1, true);
      add('parishSlate', [[10]], 0.071, 0, 1, true, 10, x, y + 1);
    }
  }
}

export function parishTargets(prop, piece) {
  const { style, high, x, y, feet } = piece;
  if (style === 'parishBell') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, high - 2.7]);
    prop.targets.push([x, y, high - 2.7, high - 1.4, 1.84], [x, y, high - 1.4, high, 0.63]);
  }
  if (style === 'parishTimber') prop.targets = feet.map(([a, b]) => [a + 0.25, b, 0, high, 0.245]);
}

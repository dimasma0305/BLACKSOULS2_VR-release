import { F, isWallSide } from './tiles.js';

// Each reef drawing has a second, cooler variant sixteen frames later.
// A complete group shares one footprint. The two cropped clumps along
// the edge of the map must not borrow a stem from a neighbouring reef.
const coral = [
  // frame, width, rows, height in metres
  [0, 1, 2, 1.8], [1, 1, 1, 1.07], [2, 2, 1, 1.34], [4, 2, 2, 1.89],
  [6, 2, 2, 2.02], [9, 1, 1, 1.22], [10, 1, 1, 0.94], [11, 1, 1, 1.46],
].flatMap(row => [row, [row[0] + 16, ...row.slice(1)]]);
const drawings = new Map(coral.map(([key, ...shape]) => [key, shape]));

// Intact aperture, collapsed shrine and crystal niche. Each row matches
// an entire course. Alternate corners show damage in the original tiles.
const shrine = [
  [[32, 33, 34, 35, 36], [32, 33, 34, 69, 70]],
  [[40, 41, 42, 43, 44]],
  [[48, 49, 50, 51, 52], [77, 78, 50, 51, 52]],
  [[56, 57, 58, 59, 60], [56, 53, 54, 55, 60], [56, 37, 38, 39, 60]],
  [[64, 65, 66, 67, 68], [64, 61, 62, 63, 68], [64, 45, 46, 47, 68]],
  [[79, 71, 74, 75, 79], [72, 73, 74, 75, 76], [72, 71, 74, 75, 76]],
];

export function seaTemplePieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('do3', 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, index = (x, y) => x + y * grid.w;
  const at = (x, y) => {
    const tile = grid.valid(x, y) && grid.tile(x, y, 2);
    return tile ? tile - base : -1;
  };
  function group(x, top, w, rows, high, pose, temple) {
    if (!grid.valid(x + w - 1, top + rows - 1)) return;
    const cells = [], feet = [], cols = [], end = top + rows - 1;
    // On deep alcoves the pillars occupy two rows. The other shrines
    // go directly against a masonry wall, leaving a one-tile apron.
    const wall = temple && isWallSide(grid.tile(x, end - 1, 0));
    let depth = temple ? wall ? 1 : 2 : 1;
    for (let i = 0; i < w; i++) {
      const a = x + i, column = [];
      if (temple && (isWallSide(grid.tile(a, end - 1, 0)) !== wall ||
          !isWallSide(grid.tile(a, end - 2, 0)))) return;
      for (let j = 0; j < rows; j++) {
        const b = end - j, k = at(a, b);
        if (occupied.has(index(a, b))) return;
        if (!temple && k !== pose + i + (rows - 1 - j) * 8) return;
        const cap = k === 0 || k === 16, lane = k === 66 || k >= 73 && k <= 75;
        if ((grid.flag(base + k) & (F.ALL | F.STAR)) !== (cap ? F.STAR : lane ? 0 : F.ALL)) return;
        if (lane && !grid.anyPassable(a, b)) return;
        const bed = grid.tile(a, b, 1) || grid.tile(a, b, 0);
        if (!j && (!bed || isWallSide(bed))) return;
        if (bed && !cap && !lane && (!temple || j < depth)) {
          feet.push([a, b]);
          if (!temple && j) depth = 2;
        }
        cells.push([a, b]);
        column.push(base + k);
      }
      cols.push(column);
    }
    for (const cell of cells) occupied.add(index(...cell));
    pieces.push({ model: 'scenery', style: temple ? 'seaTemple' : 'seaCoral',
      x: x + (w - 1) / 2, y: end - (depth - 1) / 2, w, depth, high, pose,
      cells, feet, cols, anchor: feet[0], radius: w === 1 ? 0.62 : 0.71,
      standKey: 'reef:' + cells[0], interior: true, seaTemple: true, preserveLane: true,
      fieldProp: !temple, keepBed: temple, foundation: true, flatBase: temple });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || k > 32 || occupied.has(index(x, y))) continue;
    if (k === 32) {
      const pattern = shrine.map((rows, j) => rows.findIndex(row =>
        row.every((v, i) => at(x + i, y + j) === v)));
      if (pattern.includes(-1) || pattern[3] !== pattern[4]) continue;
      if (pattern[3] === 0 && pattern[5] !== 0) continue;
      if (isWallSide(grid.tile(x, y + 4, 0)) !== (pattern[5] !== 0)) continue;
      // Encode the niche, damaged pediment, and west threshold block.
      const pose = 1 + pattern[3] + 4 * pattern[0] + 8 * pattern[2] + (pattern[5] === 1 ? 0 : 16);
      group(x, y, 5, 6, 5.46, pose, true);
    } else if (k === 6 && y === grid.h - 1) {
      group(x, y, 2, 1, 1.14, k, false);
    } else if (drawings.has(k)) {
      group(x, y, ...drawings.get(k), k, false);
    } else if (k === 24 && at(x, y - 1) !== 16 && at(x - 1, y) === 27) {
      group(x, y, 1, 1, 1.17, k, false);
    }
  }
}

export function seaTempleTargets(prop, piece) {
  if (piece.style !== 'seaTemple') return;
  const { x, y, depth, high, pose } = piece;
  const niche = (pose - 1) & 3;
  const back = y - (depth - 1) / 2;
  prop.targets = [];
  for (const [a, b] of piece.feet) {
    if (Math.abs(a - x) === 2) prop.targets.push([a, b, 0, high, 0.71]);
    else prop.targets.push([a, b, 0, b === back && depth === 2 ? niche ? 1.28 : 2.72 : 0.77, 0.67]);
  }
  for (let dx = -1; dx <= 1; dx++) prop.targets.push([x + dx, y, 2.76, high, 0.75]);
  if (niche === 2) prop.targets.push([x, back - 0.306, 1.07, 2.76, 0.26]);
  if (niche === 1 && depth === 1)
    for (let dx = -1; dx <= 1; dx++) prop.targets.push([x + dx, y - 0.38, 0, 1.21, 0.32]);
}

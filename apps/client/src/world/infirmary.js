import { F, isRoof, isWallType } from './tiles.js';

export const infirmary = 'FW_Horror_Tile-C';

// Match the whole picture before the shorter furniture patterns can take
// its right-hand columns. The keyboard and chair have narrow painted margins
// on both sides. The back row may be part of a wall or of the actual floor.
const drawings = new Map([
  [85, ['grandPiano', 3, 2, 2.2]], [101, ['grandPiano', 3, 2, 2.2]],
  [117, ['wardTable', 3, 2, 0.89]],
  [178, ['velvetSeat', 3, 2, 1.82]], [181, ['velvetSeat', 3, 2, 1.82]],
  [192, ['restraintSeat', 3, 2, 2.13]], [195, ['restraintSeat', 3, 2, 2.13]],
  [176, ['restraintSeat', 1, 2, 2.13]], [177, ['restraintSeat', 1, 2, 2.13]],
  [160, ['wardClock', 1, 2, 2.32]], [161, ['wardClock', 1, 2, 2.32]],
  [246, ['specimenTank', 1, 2, 2.04]],
]);

// Separate bays can be mixed, mirrored and clipped. In the dormitory the
// entire row is built into a wall, so those bays belong to the masonry.
const bays = new Set([51, 53, 54, 55, 66, 68, 69, 70, 71]);
const small = new Map([
  [104, ['wardStool', 0.52]], [105, ['wardStool', 0.52]], [106, ['wardStool', 0.52]],
  [142, ['looseChain', 0.12]], [143, ['looseChain', 0.12]],
  [149, ['redPail', 0.71]], [157, ['instrumentPan', 0.19]], [159, ['wardLamp', 0.77]],
  [174, ['wardVial', 0.34]], [175, ['rockingHorse', 0.88]], [206, ['shears', 0.08]],
  [208, ['instrumentPan', 0.19]], [210, ['brokenCup', 0.19]], [211, ['brokenCup', 0.19]],
  [213, ['wardVial', 0.36]], [214, ['wardVial', 0.42]], [215, ['wardVial', 0.32]],
  [220, ['testTubes', 0.74]], [221, ['microscope', 1.23]], [234, ['lostKnife', 0.14]],
  [231, ['organHeap', 0.47]], [239, ['organHeap', 0.47]], [247, ['organHeap', 0.47]], [255, ['organHeap', 0.47]],
  [243, ['floorSpikes', 0.16]],
]);
export function infirmaryPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(infirmary, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, at = (x, y) => x + grid.w * y;
  const frame = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(at(x, y))) return -1;
    const t = grid.tile(x, y, 2);
    return t && t >> 8 === slot - 5 ? t - base : -1;
  };
  const wall = (x, y) => isWallType(grid.tile(x, y, 0)) || isWallType(grid.tile(x, y, 1));
  function join(x, y, first, style, w, rows, high, bottom = first + 8 * (rows - 1)) {
    const cells = [], feet = [], cols = [];
    const ledge = style === 'shears' && isRoof(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
    const loose = ledge || rows === 1 && small.has(first) && grid.anyPassable(x, y);
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = rows - 1; j >= 0; j--) {
        const a = x + i, b = y + j, k = frame(a, b);
        if (k !== (j === rows - 1 ? bottom : first) + i) return;
        col.push(base + k);
        const foot = ledge || !wall(a, b) && (loose || (grid.flag(base + k) & (F.STAR | F.ALL)) === F.ALL);
        if (!foot && j === rows - 1) return;
        cells.push([a, b]);
        if (foot) feet.push([a, b]);
      }
      cols.push(col);
    }
    const depth = y + rows - Math.min(...feet.map(p => p[1]));
    for (const cell of cells) occupied.add(at(...cell));
    pieces.push({ style, pose: style === 'wardStove' ? bottom : first, model: 'scenery', interior: true, high, w, depth,
      x: x + (w - 1) / 2, y: y + rows - (depth + 1) / 2, anchor: feet[0], cells, feet, cols,
      preserveLane: true, foundation: !loose, flatBase: !loose, keepBed: loose, onLedge: loose });
    return true;
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0) continue;
    const shape = drawings.get(k);
    if (shape) join(x, y, k, ...shape);
    else if (bays.has(k)) {
      // Leave complete paired doors to the original wardrobe and cupboard.
      if ((k === 51 || k === 53) && frame(x - 1, y) === k - 1 && frame(x - 1, y + 1) === k + 7) continue;
      if ([54, 68, 70].includes(k) && join(x, y, k, 'wardCabinet', 2, 2, 2.18)) continue;
      join(x, y, k, 'wardCabinet', 1, 2, 2.18);
    } else if (k >= 128 && k <= 131) {
      const lower = frame(x, y + 1);
      if (lower >= 136 && lower <= 139) join(x, y, k, 'wardStove', 1, 2, 1.39, lower);
    } else if (k >= 112 && k <= 116 || k >= 120 && k <= 124)
      join(x, y, k, 'steelBench', 1, 1, 0.94);
    else if (k >= 136 && k <= 139) join(x, y, k, 'wardStove', 1, 1, 1.39);
    else if (small.has(k)) {
      const [style, high] = small.get(k);
      join(x, y, k, style, 1, 1, high);
    }
  }
}

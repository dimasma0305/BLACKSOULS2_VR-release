import { F } from './tiles.js';

export const ossuarySheet = 'abceaedff0431e3dab550f3d240f2fcd_4335c5fd7cf915cf898efade8aaf0564';

const singles = new Map([
  [96, ['rubble', 0.45]], [99, ['vaultPillar', 1.09]], [105, ['rubble', 0.45]],
  [108, ['rubble', 0.45]], [222, ['splitCrate', 0.88]], [223, ['splitPot', 0.8]],
  [224, ['goldHeap', 0.77]], [232, ['mineSpade', 0.23]], [233, ['minePick', 0.28]],
  [234, ['hempCoil', 0.27]], [235, ['coins', 0.3]], [236, ['looseBoards', 0.24]],
  [239, ['splitCask', 0.85]], [250, ['cryptBones', 0.91]],
]);
const ore = new Set([57, 58, 60, 61, 62, 63]);
const mask = F.ALL | F.STAR;

// Match complete drawings in whichever B–E slot the mapper chose. A
// blank in a pattern belongs to the room (including any event there).
export function vaultPieces(grid, pieces, occupied) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  if (!names.includes('Dungeon_B') && !names.includes('Dungeon_C') && !names.includes(ossuarySheet)) return;
  function place(x, y, style, high, rows, radius = 0.68) {
    const first = grid.tile(x, y, 2), offset = first & ~255;
    const width = rows[0].length;
    if (x + width > w || y + rows.length > h) return;
    const cells = [], feet = [], cols = [];
    let low = h, end = -1, ledge;
    for (let i = 0; i < width; i++) {
      const col = [];
      for (let j = rows.length - 1; j >= 0; j--) {
        const k = rows[j][i];
        if (k == null) continue;
        const a = x + i, b = y + j, t = offset + k;
        if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== t) return;
        const flag = grid.flag(t) & mask;
        if (flag !== F.ALL && flag !== F.STAR && flag !== 0) return;
        col.push(t);
        cells.push([a, b]);
        if (flag !== F.ALL) continue;
        const cover = grid.tile(a, b, 1);
        const base = cover && !(grid.flag(cover) & F.STAR) ? cover : grid.tile(a, b, 0);
        const raised = !!(grid.flag(base) & F.ALL);
        if (!base || (ledge != null && raised !== ledge)) return;
        ledge = raised;
        feet.push([a, b]);
        low = Math.min(low, b);
        end = Math.max(end, b);
      }
      cols.push(col);
    }
    if (style === 'cryptCoffin') {
      if (feet.length !== 2) return;
    } else if (style === 'inlaidColumn') {
      if (cells.some(([a, b]) => (grid.flag(grid.tile(a, b, 2)) & mask) || !grid.anyPassable(a, b))) return;
      feet.push(...cells);
      low = y;
      end = y + 1;
      ledge = true;
    } else if (rows.length > 1) {
      const arch = style === 'vaultArch';
      const rear = style === 'goldHeap' && (first & 255) !== 224;
      if (feet.length !== (arch ? 2 : width) || low !== end || end !== (rear ? y : y + rows.length - 1) ||
          arch && (feet[0][0] !== x || feet[1][0] !== x + 2)) return;
    }
    if (!feet.length) {
      feet.push(cells[0]);
      ledge = true;
      low = end = y;
    }
    for (const [a, b] of cells) occupied.add(a + b * w);
    pieces.push({ style, model: 'scenery', vault: true, pose: first & 255, high, radius,
      x: x + (width - 1) / 2, y: (low + end) / 2, w: width, depth: end - low + 1,
      cells, feet, cols, anchor: feet[0], foundation: true, preserveLane: true, onLedge: ledge, keepBed: ledge });
  }

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2), k = t & 255;
    if (!t || occupied.has(x + y * w)) continue;
    const sheet = names[5 + (t >> 8)];
    if (sheet === ossuarySheet) {
      // Includes cropped, inverted and bloodied heaps. Map authors also
      // use the empty corners as passage masks. Leave those cells alone.
      // Frame 15 has three faint fringe pixels, none above the hit threshold.
      if ([5, 6, 7, 13, 14, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 36, 37].includes(k))
        place(x, y, 'ossuary', 0.95, [[k]]);
    } else if (sheet === 'Dungeon_C') {
      if (k === 59) place(x, y, 'vaultArch', 3.36, [[59, 60, 61], [67, null, 67], [75, null, 75]], 0.56);
      if (k === 86 || k === 87) place(x, y, 'cryptCoffin', 0.87, [[k], [k + 8]]);
      if (k === 78 || k === 102) place(x, y, 'cryptCoffin', 0.87, [[k, k + 1]]);
      if (k === 31 || k === 48) place(x, y, 'rubble', 0.45, [[k]]);
    } else if (sheet === 'Dungeon_B') {
      if (k === 52) place(x, y, 'caveSprout', 0.31, [[k]], 0.46);
      if (k === 83) place(x, y, 'vaultPillar', 2.95, [[83], [91]], 0.55);
      // The hall uses the pillar art as a floor inlay. Only the
      // walkable pair qualifies. The usual star/solid pair stands up.
      if (k === 86 && !(grid.flag(t) & mask)) place(x, y, 'inlaidColumn', 0.094, [[86], [94]]);
      if (k >= 88 && k <= 90 && !(grid.flag(grid.tile(x, y, 0)) & F.ALL))
        place(x, y, 'vaultPillar', 2.95, [[k]], 0.55);
      if (k === 102) place(x, y, 'vaultPillar', 1.09, [[k]], 0.55);
      if (k >= 244 && k <= 247 && (grid.flag(t) & mask) === F.ALL &&
          (!grid.valid(x, y + 1) || grid.tile(x, y + 1, 2) !== t + 8)) {
        if (k === 244) place(x, y, 'ironPost', 1.54, [[k]], 0.38);
        else place(x, y, 'bars', 2.8, [[k]]);
      }
      if (k === 186 || k === 188 || k === 189) place(x, y, 'cryptGuardian', 2.63, [[k], [k + 8]]);
      if (k === 200 || k === 202 || k === 204)
        place(x, y, k === 200 ? 'bronzeHeap' : k === 202 ? 'silverOre' : 'goldHeap', 1.51,
          [[k, k + 1], [k + 8, k + 9]]);
      // A heap cut off at the edge or split across two elevations
      // rests separately on each surviving column.
      if (k === 204 || k === 205 || k === 200 || k === 201)
        place(x, y, k < 204 ? 'bronzeHeap' : 'goldHeap', 0.77, [[k], [k + 8]]);
      if (k >= 48 && k <= 54 && k !== 52) place(x, y, 'oreScatter', 0.22, [[k]], 0.52);
      if (ore.has(k)) place(x, y, 'oreVein', 1.1, [[k]]);
      if (k === 64 || k === 68) place(x, y, 'oreVein', 2.27, [[k], [k + 8]]);
      const spec = singles.get(k);
      if (spec) place(x, y, spec[0], spec[1], [[k]]);
    }
  }
}

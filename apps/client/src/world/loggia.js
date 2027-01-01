import { F, isA1 } from './tiles.js';

// Runs in the sheet measured from the leftmost foot and the first row.
// The empty space between springers can contain events and unrelated art.
const belfry = [
  [[3, 22, 23, 48]], [[2, 29, 30, 31, 56, 57]], [[1, 36, 37, 38, 39, 64, 65, 66]],
  [[1, 44, 45, 46], [5, 72, 73, 74]], [[2, 53], [6, 81]],
  [[0, 59, 60, 61, 62, 63, 88, 89, 90, 91]], [[0, 67, 68, 69, 70, 71, 96, 97, 98, 99]],
  [[0, 75, 76, 77, 78, 79, 104, 105, 106, 107]], [[-1, 82, 83, 84], [3, 86, 87, 112], [7, 114, 115, 116]],
  [[0, 85], [4, 95], [8, 113]], [[0, 55], [4, 113], [8, 113]], [[0, 93], [4, 121], [8, 121]],
];
const gallery = [
  [[0, 79, 76, 77, 78, 79, 104, 105, 106, 79]], [[0, 83, 84], [3, 86, 87, 112], [7, 114, 115]],
  [[0, 95], [4, 95], [8, 95]], [[0, 103], [4, 103], [8, 103]],
];
const gate = [
  [[1, 211, 212, 213]], [[0, 218, 219, 220, 221, 222]], [[0, 226, 227, 228, 229, 230, 231]],
  [[0, 234, 235], [3, 237, 238, 239]], [[0, 242], [4, 246]], [[0, 250], [4, 254]],
];
const harbor = [
  [[4, 21, 22, 23, 48, 49]], [[4, 29, 30, 31, 56, 57]], [[0, 48, 49, 50], [4, 37, 38, 39, 64, 65]],
  [[0, 56, 57, 58], [4, 45, 46, 47, 72, 73]], [[0, 64, 65, 66], [4, 53], [7, 80, 81]],
  [[0, 72, 73], [4, 53], [7, 80, 81]], [[0, 80, 81], [4, 53], [7, 80, 81]],
  [[0, 88, 89, 90, 59, 115], [6, 88, 88, 89]], [[0, 96, 97, 98], [4, 123], [6, 96, 96, 96]],
];

export function loggiaPieces(grid, pieces, occupied, boards) {
  const slot = grid.tileset.tileset_names.indexOf('地中海Tile_E', 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, at = (x, y) => y * grid.w + x;
  const matches = (x, y, k) => grid.valid(x, y) && !occupied.has(at(x, y)) && grid.tile(x, y, 2) === base + k;
  function arcade(x, y, style, pattern, supports, high, quay = false) {
    const cells = [], end = y + pattern.length - 1, w = supports.at(-1) + 1;
    for (const [j, runs] of pattern.entries()) for (const [offset, ...row] of runs)
      for (const [i, k] of row.entries()) {
        const u = x + offset + i, v = y + j;
        if (!matches(u, v, k)) return false;
        cells.push([u, v]);
      }
    const feet = supports.map(i => [x + i, end]);
    for (let i = 0; i < w; i++) {
      if (!supports.includes(i)) {
        if (!grid.anyPassable(x + i, end)) return false;
      } else {
        const flags = grid.flag(grid.tile(x + i, end, 2));
        if (quay ? !(flags & F.STAR) || grid.tile(x + i, end, 0) : (flags & (F.ALL | F.STAR)) !== F.ALL) return false;
      }
    }
    const anchor = quay ? [x + (w - 1) / 2, end + 1] : feet[0];
    if (quay && (!grid.valid(...anchor) || !grid.tile(...anchor, 0))) return false;
    const cols = feet.map(([a]) => cells.filter(([u]) => u === a).map(c => grid.tile(...c, 2)).reverse());
    for (const cell of cells) occupied.add(at(...cell));
    pieces.push({ style, model: 'scenery', interior: true, loggia: true, x: x + (w - 1) / 2, y: end,
      pose: 0, w, depth: 1, high, radius: 0.73, cells, feet, anchor, cols, onLedge: quay,
      preserveLane: true, keepBed: true, foundation: true, standKey: 'loggia:' + cells[0] });
    return true;
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = grid.tile(x, y, 2) - base;
    if (k === 22) arcade(x - 3, y, 'bellLoggia', belfry, [0, 4, 8], 12);
    if (k === 79) arcade(x, y, 'whiteArcade', gallery, [0, 4, 8], 5);
    if (k === 211) arcade(x - 1, y, 'seasideGate', gate, [0, 4], 6.3);
    if (k === 21 && arcade(x - 4, y, 'quayArch', harbor, [0, 1, 2, 4, 6, 7, 8], 8.4, true)) {
      // Only extend the curtain wall from a complete arcade. Its last
      // two feet have a real rooftop behind them instead of a painted cap.
      for (let u = x + 5; u < grid.w; u++) {
        const end = u === x + 5, upper = end ? 90 : 88, lower = end ? 98 : 96;
        const pair = matches(u, y + 7, upper);
        if (!pair && (end || grid.tile(u, y + 7, 2) || !grid.tile(u, y + 7, 0))) break;
        const rows = pair ? [[[0, upper]], [[0, lower]]] : [[[0, lower]]];
        if (!arcade(u, y + (pair ? 7 : 8), 'quayWall', rows, [0], 3, true)) break;
      }
    }
    // Keep the native surface tile in the view for the deck UVs. The
    // shore end is open across all three boards, including both edges.
    if (k === 24 && [0, 1, 2].every(i => matches(x + i, y, k + i) &&
        isA1(grid.tile(x + i, y, 0)) && !grid.tile(x + i, y, 1) && grid.anyPassable(x + i, y) &&
        grid.valid(x + i, y + 1) && grid.tile(x + i, y + 1, 2) === base + 32 + i))
      for (let i = 0; i < 3; i++) boards.set(at(x + i, y), slot);
    if (k === 129 && [0, 1, 2].every(j => matches(x, y + j, k + 8 * j) &&
        isA1(grid.tile(x, y + j, 0)) && isA1(grid.tile(x, y + j, 1)) &&
        grid.anyPassable(x, y + j) === (j === 1))) {
      boards.set(at(x, y + 1), slot);
      for (const j of [0, 2]) {
        const cell = [x, y + j];
        occupied.add(at(...cell));
        pieces.push({ style: 'crossJetty', model: 'scenery', loggia: true, interior: true, x, y: y + j,
          pose: 1 - j, w: 1, depth: 1, cells: [cell], feet: [cell], anchor: [x, y + 1],
          cols: [[base + k + 8 * j]], high: 1.09, radius: 0.42, preserveLane: true, keepBed: true,
          foundation: true, standKey: 'jetty:' + cell });
      }
    }
  }
}

// The harbor terrace ends between the last two piers. Extend only the
// lower courses on that side to the waterline, leaving the passage clear.
export function fitQuay(piece, supportAt, T) {
  const rise = (supportAt(...piece.anchor) - supportAt(piece.x + 4, piece.y + 1)) * T;
  return { ...piece, pose: Math.max(0, rise) };
}

export function loggiaTargets(prop, { x, y, style, high, pose, feet }) {
  if (style === 'crossJetty') {
    prop.targets = [-0.24, 0.24].map(d => [x + d, y + pose * 0.13, -0.07, high, 0.417]);
    prop.supports = [[x, y + pose]];
    return;
  }
  if (style === 'quayWall' || style === 'quayArch') prop.supports = feet.map(([a, b]) => [a, b + 1]);
  if (style === 'quayWall') return;
  const bell = style === 'bellLoggia', quay = style === 'quayArch', gate = style === 'seasideGate';
  const top = bell ? 6.3 : high;
  prop.targets = feet.map(([a]) =>
    [a, y, quay && a >= x + 3 ? -pose : 0, quay && (a - x) % 4 ? 3 : top, 0.73]);
  for (const center of gate ? [0] : [-2, 2]) for (const dx of [-1, 0, 1]) {
    const d = dx + center;
    if (quay && d !== -1 && d !== 1) continue;
    prop.targets.push([x + d, y, top - (dx ? 2.07 : 1.5), top, 0.75]);
  }
  if (gate) prop.carillon = [[x, y, 5.24]];
  if (bell) {
    for (const dx of [-2, 2]) prop.targets.push([x + dx, y, top, high, 0.71]);
    for (const dx of [-1, 0, 1]) prop.targets.push([x + dx, y, dx ? 9.94 : 10.5, high, 0.75]);
    // Source coordinates stay in the event table. Each hook is relative
    // to the single destructible stand used by both levels of the tower.
    prop.carillon = [[x, y - 6, 10.94], [x - 2, y - 1, 5.24], [x + 2, y - 1, 5.24], [x + 3, y - 6, top, true]];
  }
  if (prop.carillon) for (const [u, , bar, perch] of prop.carillon)
    if (!perch) prop.targets.push([u, y, bar - 3.12, bar - 0.33, 0.96]);
}

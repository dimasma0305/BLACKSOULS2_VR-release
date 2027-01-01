import { F, isWallType, autotileKind, wallMiddleTile } from './tiles.js';

export const quadSheet = 'TileD_exterior1';

// The two stone balconies at the dungeon edge have no ground layer.
// Keep their wall volumes, including the return above the void. The
// first crest is clipped by another tile. It cannot claim that tile.
export function galleryCourse(grid, x, y, tile) {
  if (grid.tileset.tileset_names[5 + (tile >> 8)] !== quadSheet) return false;
  const k = tile & 255;
  if (k < 216 || k > 242 || k % 8 > 2) return false;
  const row = (k - 216) >> 3, top = y - row;
  return [1, 2, 3].every(j => grid.valid(x, top + j) &&
    grid.tile(x, top + j, 2) === tile + 8 * (j - row) && !grid.anyPassable(x, top + j));
}

// The university eave turns into a narrow side wing. The two tower
// drawings end at the map boundary. Only cap existing solid columns,
// never extend their footprint over an entry or a transfer.
const roofs = [
  { rows: [[null, 1, 2, 3, null], [8, 9, 10, 11, 12], [16, 17, 18, 19, 20],
    [24, 25, 26, 27, 7], [32, 33, 34, 35, 15], [40, 41, 0, 43, 44]], start: 3, tip: 2 },
  { rows: [[2, 2, 2], [10, 10, 10], [26, 26, 26]], start: 2, tip: 1, east: true },
  { rows: [[24, 25, 33, 0, 0, 35, 27, 28], [32, 33, 41, 0, 0, 43, 35, 36],
    [40, 41, 0, 0, 0, 0, 43, 44]], start: 0, tip: 3.5, north: true },
  { rows: [[5, 6, 7], [13, 14, 15], [21, 22, 23], [29, 30, 31]], start: 0, tip: 1, north: true },
];

export function quadRoofs(grid, panels, eligible) {
  const layer = grid.tileset.tileset_names.indexOf(quadSheet, 5), tips = new Set();
  if (layer < 5) return tips;
  const base = (layer - 5) * 256, { w, h } = grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tile = grid.tile(x, y, 2);
    if (!tile || ![1, 2, 24, 5].includes(tile - base)) continue;
    for (const { rows, start, tip, east, north } of roofs) {
      const left = x - (rows[0][0] === null ? 1 : 0), width = rows[0].length;
      if (north && y || east && left + width !== w || left < 0 || left + width > w || y + rows.length > h) continue;
      const art = new Set(), cells = [], caps = [];
      if (!rows.every((row, j) => row.every((frame, col) => {
        if (frame === null) return true;
        const a = left + col, b = y + j, i = a + b * w;
        if (grid.tile(a, b, 2) !== (frame ? frame + base : 0) || panels.has(i)) return false;
        if (frame) art.add(i);
        if (j < start) caps.push(i);
        else if (isWallType(grid.tile(a, b, 0)) && eligible(i)) cells.push(i);
        else return false;
        return true;
      }))) continue;
      const side = wallMiddleTile(autotileKind(grid.tile(left, y + start, 0)));
      const run = { cells, art, layer, side, quadRoof: true, paired: true };
      for (const i of cells) {
        const middle = left + tip + 0.5 - i % w;
        const rise = t => 0.127 + (width / 2 - Math.abs(t - middle)) * 0.73;
        panels.set(i, { run, middle, rise, along: false });
      }
      for (const i of caps) tips.add(i);
    }
  }
  return tips;
}

// Only the feet carry the structure. In particular, the middle of an
// arch isn't an invisible wall, even when its lintel is painted there.
const patterns = new Map([
  [56, ['quadGrille', 4, 4, 5.67]],
  [131, ['quadArch', 3, 3, 3.92]],
  [177, ['quadSpire', 3, 5, 6.52]],
  [47, ['quadLamp', 1, 3, 3.37]],
  [77, ['quadBanner', 1, 3, 3.36]],
  [78, ['quadBanner', 1, 3, 3.36]],
  [155, ['quadPost', 1, 2, 2.34]],
  [171, ['quadShrine', 2, 2, 2.36]],
  [187, ['quadBoard', 2, 2, 2.13]],
  [173, ['quadTablet', 1, 1, 1.54]],
  [181, ['quadTablet', 1, 1, 1.54]],
  [182, ['quadCross', 1, 1, 1.34]],
  [198, ['quadFoot', 1, 1, 1.07]],
  [199, ['quadFoot', 1, 1, 1.07]],
  [248, ['quadFoot', 1, 1, 1.07]],
  [249, ['quadFoot', 1, 1, 1.07]],
  [250, ['quadFoot', 1, 1, 1.07]],
  [254, ['quadPlinth', 2, 1, 1.16]],
  [92, ['quadCover', 1, 1, 0.19]],
  [90, ['quadBell', 2, 3, 3.57]],
  [45, ['quadStocks', 2, 2, 1.64]],
  [88, ['quadGallows', 5, 4, 4.36]],
]);
const gallows = [[88, 42, 42, 42, 89], [96, 50, 50, 50, 97], [104, 112, 112, 113, 105], [null, 120, 120, 121, null]];
const passage = [[60, 60, 59, 60, 60], [60, 60, 59, 60, 60], [60, 60, 59, 60, 60],
  [76, 76, 68, 76, 76], [61, 62, 68, 61, 62], [69, 70, 68, 69, 70]];

export function quadPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(quadSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, key = (x, y) => x + y * grid.w;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) ? grid.tile(x, y, 2) - base : -1;
  const blocked = (x, y) => (grid.flag(grid.tile(x, y, 2)) & (F.ALL | F.STAR)) === F.ALL;
  function add(style, pose, high, cells, feet, x, y, w, depth, ledge = false) {
    const cols = Array.from({ length: w }, () => []);
    for (const [a, b] of cells) {
      occupied.add(key(a, b));
      cols[a - x + (w - 1) / 2].unshift(grid.tile(a, b, 2));
    }
    pieces.push({ style, pose, high, model: 'scenery', quad: true, interior: true, foundation: true,
      anchor: feet[0], x, y, w, depth, cells, feet, cols, preserveLane: true, onLedge: ledge,
      flatBase: !ledge, keepBed: ledge, standKey: 'quad:' + feet[0] });
  }

  function match(x, y, k, style, w, h, high) {
    const cells = [], feet = [], arch = k === 56 || k === 131 || k === 177;
    const last = y + h - 1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, side = i === 0 || i === w - 1;
      if (k === 177 && (!j && side || j >= 2 && !side)) continue;
      const frame = k === 88 ? gallows[j][i] : (k === 177 ? 176 : k) + 8 * j + i;
      if (frame === null) continue;
      if (at(a, b) !== frame) return;
      if (arch && !side && j >= h - 2 && !grid.anyPassable(a, b)) return;
      if (k === 88 ? j >= 2 : j === h - 1 && (!arch || side)) {
        if (!blocked(a, b)) return;
        feet.push([a, b]);
      }
      cells.push([a, b]);
    }
    // The chapel bell and dungeon memorials sit on raised masonry.
    // Don't turn an actual wall into an extra walkable square.
    const landing = (k === 248 || k === 249) && grid.tile(x, y, 0) === 4064 &&
      at(x, y + 1) === (k === 248 ? 227 : 229) && grid.anyPassable(x, y + 1);
    const ledge = landing || feet.some(([a, b]) => isWallType(grid.tile(a, b, 0)) || !grid.tile(a, b, 0));
    if (k === 88 && ledge || (k === 181 || k === 182) && !ledge) return;
    if (k === 90 && feet.every(([a, b]) => !grid.tile(a, b, 0))) {
      if (!feet.every(([a, b]) => isWallType(grid.tile(a, b + 1, 0)))) return;
      for (const foot of feet) foot[1]++;
    }
    add(style, k, high, cells, feet, x + (w - 1) / 2, k === 88 ? last - 1 : feet[0][1], w, k === 88 ? 2 : 1, ledge);
    if (landing) pieces.at(-1).landing = true;
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (patterns.has(k)) match(k === 177 ? x - 1 : x, y, k, ...patterns.get(k));
    if (k === 60 && [60, 68, 76, 84].every((v, i) => at(x, y + i) === v &&
        blocked(x, y + i) === (i >= 2))) {
      const cells = [0, 1, 2, 3].map(i => [x, y + i]);
      add('quadPier', 0, 5.75, cells, cells.slice(2), x, y + 2.5, 1, 2);
    }
    if (k === 71 && at(x, y + 1) === 79 && isWallType(grid.tile(x, y + 1, 0))) {
      const foot = [x, y + 1];
      add('quadSconce', 0, 1.53, [[x, y], foot], [foot], x, y + 1, 1, 1, true);
    }
    if (k === 42 && at(x, y + 1) === 50 && isWallType(grid.tile(x, y, 0)) && !grid.tile(x, y + 1, 0))
      add('quadRope', k, 2.81, [[x, y], [x, y + 1]], [[x, y]], x, y, 1, 1, true);
    // The dungeon uses just the two arch halves across a through path.
    // Keep the threshold open even after an adjoining wall is destroyed.
    if (k === 61 && [61, 62, 69, 70].every((v, i) =>
      at(x + i % 2, y + (i >> 1)) === v && grid.anyPassable(x + i % 2, y + (i >> 1))) &&
      isWallType(grid.tile(x - 1, y + 1, 0)) && isWallType(grid.tile(x + 2, y + 1, 0))) {
      add('quadLintel', k, 4.31, [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]],
        [[x, y + 1], [x + 1, y + 1]], x + 0.5, y + 1, 2, 1, true);
    }
    if (k === 152 && at(x, y + 1) === 166 && at(x, y + 2) === 174 && blocked(x, y + 2))
      add('quadTurn', 0, 3.36, [[x, y], [x, y + 1], [x, y + 2]], [[x, y + 2]], x, y + 2, 1, 1);
    if (k === 152 && [152, 156, 164, 158, 166, 174].every((v, i) => at(x, y + i) === v)) {
      for (let i = 1; i <= 5; i++) {
        const foot = [x, y + i];
        add(i === 1 || i === 5 ? 'quadTurn' : 'quadRail', i, i === 1 || i === 5 ? 3.36 : 2.19,
          i === 1 ? [[x, y], foot] : [foot], [foot], x, y + i, 1, 1);
      }
    }
    if (k === 134 && at(x, y + 1) === 142 && blocked(x, y + 1)) {
      const cells = [[x, y], [x, y + 1]];
      if (at(x, y - 1) === 152) cells.unshift([x, y - 1]);
      add('quadTurn', 1, 3.36, cells, [[x, y + 1]], x, y + 1, 1, 1);
      for (let b = y + 2; at(x, b) === 150 && blocked(x, b); b++)
        add('quadRail', 1, 2.19, [[x, b]], [[x, b]], x, b, 1, 1);
    }
    // Two playable tunnels at Hanover share one central spine. The
    // repeated roof rows used to stretch upwards as two separate towers.
    if (k === 60 && passage.every((row, j) => row.every((v, i) =>
      at(x + i, y + j) === v && grid.anyPassable(x + i, y + j) === (i !== 2) &&
      !isWallType(grid.tile(x + i, y + j, 0))))) {
      for (let j = 0; j < passage.length; j++) {
        const cells = passage[j].map((_, i) => [x + i, y + j]);
        add('quadVault', j === 0 || j === 5 ? 1 : 0, 4.51, cells, [cells[2]], x + 2, y + j, 5, 1);
      }
    }
  }
}

// The two sockets of the dungeon stocks are on different ledges. Use
// the lower one as the origin and extend the lower upright to the beam.
export function fitStocks(piece, supportAt, size) {
  const [a, b] = piece.feet;
  const step = (supportAt(...a) - supportAt(...b)) * size;
  return { ...piece, pose: step, high: 1.64 + Math.abs(step), anchor: step > 0 ? b : a };
}

export function quadTargets(prop, piece) {
  const { style, x, y, high, feet } = piece;
  if (style === 'quadVault' || style === 'quadGrille' || style === 'quadArch' || style === 'quadSpire') {
    const vault = style === 'quadVault', spire = style === 'quadSpire';
    const opening = spire ? 3.64 : style === 'quadGrille' ? 3.12 : 2.32;
    prop.targets = feet.map(([a, b]) => [a, b, 0, opening, spire ? 0.48 : 0.73]);
    const span = vault ? 2 : (piece.w - 1) / 2;
    for (let i = -span; i <= span; i++) prop.targets.push([x + i, y, opening, high, 0.83]);
  } else if (style === 'quadGallows') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, Math.abs(a - x) === 2 ? high : 0.32]);
    for (let i = -1; i <= 1; i++) prop.targets.push([x + i, y, 3.99, high], [x + i, y, 1.94, 4, 0.14]);
  } else if (style === 'quadLintel') {
    prop.targets = feet.map(([a, b]) => [a, b, 2.43, high, 0.79]);
    prop.supports = [[x - 1.5, y], [x + 1.5, y]];
  } else if (style === 'quadStocks') {
    prop.targets = feet.map(([a, b], i) => [a, b, Math.max(0, i ? -piece.pose : piece.pose), high, 0.59]);
  } else if (style === 'quadFoot' && piece.landing) {
    prop.targets = [[x, prop.y, 0, high, 0.37]];
  } else if (style === 'quadLamp') {
    prop.targets = [[x, y, 0, 0.32, 0.54], [x, y, 0.32, 2.29, 0.18], [x, y, 2.29, high, 0.39]];
  } else if (style === 'quadPost') prop.targets = [[x, y, 0, high, 0.47]];
}

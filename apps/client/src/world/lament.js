import { F, isWater } from './tiles.js';

export const lamentSheet = '嘆き';

// The drawing continues beyond the south map edge. These loose crowns
// have no visible trunk, collision or support in the playable map.
export function lamentMargin(grid, x, y, tile) {
  if (y !== grid.h - 1 || !(grid.flag(tile) & F.STAR) ||
      grid.tileset.tileset_names[5 + (tile >> 8)] !== lamentSheet) return null;
  return [6, 7, 21].includes(tile & 255) ? 'cropped southern crown' : null;
}

const ground = new Map([
  [22, ['lamentSeedling', 0.29, 0.41]], [23, ['lamentGrass', 0.34, 0.44]],
  [30, ['lamentBlooms', 0.36, 0.3]], [31, ['lamentBlooms', 0.58, 0.58]],
  [36, ['lamentGrass', 0.51, 0.59]], [37, ['lamentShingle', 0.104, 0.47]],
  [39, ['lamentBlooms', 0.46, 0.48]],
]);

export function lamentPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(lamentSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const key = (x, y) => x + y * grid.w;
  const frame = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) ? grid.tile(x, y, 2) - base : -1;

  // Validate every frame and its flag before taking any cell. A sapling
  // has one foot, a boat has two rows, and gravel under a character has
  // no effect on movement or the character's event.
  function draw(x, y, pose, style, high, radius, w = 1, depth = 1, crown = false) {
    const first = y - Number(crown), boat = style === 'lamentSkiff', low = ground.has(pose);
    const cells = [], dry = [], wet = [], cols = Array.from({ length: w }, () => []);
    for (let b = first; b < y + depth; b++) for (let a = x; a < x + w; a++) {
      const k = pose + a - x + 8 * (b - y);
      if (frame(a, b) !== k || (grid.flag(base + k) & (F.STAR | F.ALL)) !==
          (b < y ? F.STAR : low ? 0 : F.ALL)) return;
      cells.push([a, b]);
      cols[a - x].unshift(base + k);
      if (b < y) continue;
      const bed = grid.tile(a, b, 1) || grid.tile(a, b, 0);
      if (!bed) return;
      if (boat && isWater(bed)) wet.push([a, b]);
      else if (low || !(grid.flag(bed) & F.ALL)) dry.push([a, b]);
      else return;
    }
    const feet = dry.length ? dry : wet;
    for (const [a, b] of cells) occupied.add(key(a, b));
    pieces.push({ style, model: 'scenery', interior: true, lament: true, pose, high, radius, w, depth,
      x: x + (w - 1) / 2, y: y + (depth - 1) / 2, anchor: feet[0], cells, feet, cols,
      standKey: 'lament:' + cells[0], preserveLane: true, onLedge: low || !dry.length,
      keepBed: low || !dry.length, foundation: !low && !!dry.length });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (ground.has(k)) draw(x, y, k, ...ground.get(k));
    else if (k === 40 || k === 43) draw(x, y, k, 'lamentSkiff', 1.17, 0.72, 3, 2);
    else if (k === 4) draw(x, y, k, 'lamentDriftwood', 0.45, 0.57, x === grid.w - 1 ? 1 : 2);
    else if (k === 12 || k === 13) draw(x, y, k, 'lamentStone', k === 12 ? 0.57 : 0.83, 0.6);
    else if (k === 14 || k === 15) draw(x, y, k, 'lamentMangrove', k === 14 ? 1.95 : 2.32, 0.53, 1, 1, y !== 0);
    else if (k === 28 || k === 29) draw(x, y, k, 'lamentStone', k === 28 ? 1.98 : 2.26, 0.58, 1, 1, true);
  }
}

export function lamentTargets(prop, piece) {
  // The bow on map 26 reaches over water. A cut can hit it there, but
  // removing the boat can only open the tiles on shore.
  if (piece.style === 'lamentSkiff')
    prop.targets = piece.cells.map(([x, y]) => [x, y, 0, piece.high, piece.radius]);
}

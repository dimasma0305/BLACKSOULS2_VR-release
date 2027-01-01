import { F, TILE } from './tiles.js';

const sheet = '地中海Tile_E';
const flights = [
  { lower: [16, 17, 18, 19, 20], upper: [8, 9, 10, 11, 12], crest: 4, highEnd: 4,
    bed: [43, 44, 45, 46, 47], treads: [30, 31, 37, 38, 39], landing: 31 },
  { lower: [148, 148, 149, 150, 151], upper: [139, 140, 141, 142, 143], crest: 131, highEnd: 0,
    bed: [19, 20, 21, 22, 23], treads: [11, 12, 13, 3, 4], landing: 3 },
];

// The stair drawing extends over one row of real treads. At the bend
// only the outside column has a second solid foot. Check both layers and
// the turning lane before claiming even one section of the plasterwork.
export function terracePieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (layer < 5) return;
  const offset = 256 * (layer - 5), key = (x, y) => x + grid.w * y;
  const matches = (x, y, frame, floor, blocked, flag) => {
    const t = offset + frame;
    return grid.tile(x, y, 2) === t && (grid.flag(t) & (F.ALL | F.STAR)) === flag &&
      !grid.tile(x, y, 1) && grid.tile(x, y, 0) === TILE.A5 + floor &&
      grid.anyPassable(x, y) !== blocked && !occupied.has(key(x, y));
  };
  for (let y = 2; y < grid.h; y++) for (let x = 0; x + 4 < grid.w; x++) {
    const head = grid.tile(x, y, 2) - offset;
    const shape = head === 16 ? flights[0] : head === 148 ? flights[1] : null;
    if (!shape) continue;
    const { lower, upper, highEnd, crest, bed, treads, landing } = shape;
    if (!matches(x + highEnd, y - 2, crest, landing, false, F.STAR) ||
        !lower.every((k, i) => matches(x + i, y, k, bed[i], true, F.ALL) &&
          matches(x + i, y - 1, upper[i], treads[i], i === highEnd, F.STAR))) continue;
    for (let i = 0; i < 5; i++) {
      const a = x + i, corner = i === highEnd;
      const cells = [[a, y], [a, y - 1]];
      if (corner) cells.push([a, y - 2]);
      const feet = cells.slice(0, corner ? 2 : 1);
      for (const [u, v] of cells) occupied.add(key(u, v));
      pieces.push({ style: 'terraceParapet', model: 'scenery', interior: true,
        terrace: { left: x, column: i, highEnd, row: y }, standKey: 'terrace:' + cells[0],
        w: 1, depth: feet.length, x: a, y: corner ? y - 0.5 : y,
        cells, feet, cols: [cells.map(([u, v]) => grid.tile(u, v, 2))], anchor: feet[0],
        preserveLane: true, keepBed: true, flatBase: true, foundation: true, fieldProp: true });
    }
  }
}

// The map solves terrace elevations at load time. Fit the two adjoining
// sections to a single shared cap height, including a level corner at the
// return. Model cache keys need both end heights in local coordinates.
export function fitTerrace(source, floorAt, supportAt, T) {
  const { left, row, column, highEnd } = source.terrace;
  const foot = i => supportAt(left + i, row);
  const tread = i => floorAt(left + i, row - (i === highEnd ? 2 : 1));
  const anchor = source.feet.reduce((a, b) => supportAt(...b) < supportAt(...a) ? b : a);
  const base = supportAt(...anchor);
  const seam = i => {
    const a = Math.max(0, i - 1), b = Math.min(4, i);
    const top = (tread(a) + tread(b)) * 0.5 * T + 1.16;
    const min = Math.max(foot(a), foot(b)) * T + 0.51;
    return Math.max(1, Math.round(1000 * (Math.max(top, min) - base * T)));
  };
  const l = seam(column), r = seam(column + 1);
  const pose = l * 100000 + r;
  return { ...source, anchor, pose, high: Math.max(l, r) / 1000, west: l / 1000, east: r / 1000 };
}

export function terraceTargets(prop, piece) {
  const { west, east, feet } = piece;
  prop.targets = [];
  for (const [x, y] of feet) for (const i of [-1, 0, 1]) {
    const h = (west + east) * 0.5 + i * (east - west) / 3 + Math.abs(east - west) / 6;
    for (const z of [-0.25, 0.19]) prop.targets.push([x + i / 3, y + z, 0, h, 0.37]);
  }
}

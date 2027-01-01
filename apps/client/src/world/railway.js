import { F, isWallSide } from './tiles.js';

export const stationSheet = '廃駅';

// Rails and sleepers are low relief on the original floor, including the
// turntable. Events on the platform and the bench keep the floor they use.
export function railwaySurface(grid, x, y, tile) {
  if (!tile || grid.tileset.tileset_names[5 + (tile >> 8)] !== stationSheet) return null;
  const k = tile & 255;
  if (k === 184 && !grid.tile(x, y, 1) && grid.tile(x, y, 0) === 1544) return 'transparent train margin';
  if (grid.flag(tile) & (F.ALL | F.STAR)) return null;
  if (k >= 168 && k <= 170) return 'station platform';
  if (k <= 29 && k % 8 >= 2 && k % 8 <= 5) {
    const left = x - k % 8 + 2, top = y - (k >> 3);
    if (!grid.valid(left, top) || !grid.valid(left + 3, top + 3)) return null;
    for (let i = 0; i < 16; i++) {
      const t = grid.tile(left + i % 4, top + (i >> 2), 2);
      if (t !== tile - k + 2 + i % 4 + (i >> 2) * 8 || grid.flag(t) & (F.STAR | F.ALL)) return null;
    }
    return 'turntable';
  }
  if ([8, 9, 16, 17, 24, 25, 32, 33, 34, 40, 41, 42, 48].includes(k)) return 'track';
  return null;
}

// One connected body per vehicle and a separate coupling between cars.
// Each entry lists the starting frame, width, height in rows, footprint
// depth, and physical height. Cropped rolling stock uses its own outline.
const drawings = [
  ['railEngine', 184, 8, 4, 2, 4.67],
  ['railCab', 216, 3, 5, 2, 3.73],
  ['railCoach', 88, 8, 5, 2, 3.98],
  ['railCoach', 128, 8, 5, 2, 3.98],
  ['railCoupling', 35, 1, 3, 2, 3.09],
  ['railHopper', 36, 4, 3, 2, 2.78],
  ['railFreight', 67, 5, 3, 2, 3.1],
  ['railBooth', 171, 2, 2, 1, 2.22],
  ['railStop', 6, 1, 3, 3, 0.32],
  ['railSign', 74, 1, 2, 1, 1.82],
  ['railCrate', 66, 1, 1, 1, 1.12],
  ['railPost', 73, 1, 1, 1, 1.35],
  ['railBag', 30, 1, 1, 1, 0.54],
  ['railBag', 31, 1, 1, 1, 0.54],
  ['railPlate', 173, 1, 1, 1, 0.46],
  ['railPlate', 174, 1, 1, 1, 0.46],
];
const stamps = new Map(drawings.map(d => [d[1], d]));

export function railwayPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(stationSheet, 5);
  if (slot < 5) return;
  const offset = 256 * (slot - 5), index = (x, y) => x + grid.w * y;
  scan: for (let n = 0; n < grid.w * grid.h; n++) {
    const x = n % grid.w, y = (n - x) / grid.w;
    const tile = grid.tile(x, y, 2), shape = stamps.get(tile - offset);
    if (!shape || occupied.has(n)) continue;
    const [style, first, w, rows, depth, high] = shape;
    if (!grid.valid(x + w - 1, y + rows - 1)) continue;
    const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
    const wall = style === 'railPlate', end = y + rows - 1;
    const open = first === 88 && grid.anyPassable(x, end);
    if (wall && (!grid.valid(x, end + 1) || !isWallSide(grid.tile(x, end, 0)))) continue;
    for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
      const u = x + i, v = y + j, t = tile + j * 8 + i;
      if (grid.tile(u, v, 2) !== t || occupied.has(index(u, v))) continue scan;
      if (j >= rows - depth) {
        const door = open && i === 0;
        if (grid.anyPassable(u, v) !== (door || style === 'railStop')) continue scan;
        if (!door) feet.push([u, v]);
      }
      cells.push([u, v]);
      cols[i].unshift(t);
    }
    // The locomotive chimney projects onto the smoke event. Own its
    // fixed tiles only. Event pages, sprites and switches stay independent.
    if (first === 184 && y > 0) for (let i = 5; i < 8; i++) {
      const t = tile - 8 + i;
      if (grid.tile(x + i, y - 1, 2) !== t || occupied.has(index(x + i, y - 1))) continue scan;
      cells.push([x + i, y - 1]);
      cols[i].push(t);
    }
    let face = end;
    if (wall) {
      while (face + 1 < grid.h && isWallSide(grid.tile(x, face + 1, 0))) face++;
      if (face + 1 >= grid.h) continue;
    }
    for (const cell of cells) occupied.add(index(...cell));
    const anchor = wall ? [x, face + 1] : [x + (w >> 1), end];
    pieces.push({ style, x: x + (w - 1) / 2, y: face - (depth - 1) / 2 + (wall ? 0.54 : 0),
      w, depth, pose: open ? first + 256 : first, high, radius: 0.72, cells, feet, cols, anchor,
      model: 'scenery', interior: true, railway: true, foundation: true, preserveLane: true,
      flatBase: !wall, onLedge: wall || style === 'railStop', keepBed: wall, mount: wall && [x, face],
      standKey: 'rail:' + cells[0] });
  }
}

export function railwayTargets(prop, piece) {
  const { x, y, style, high } = piece;
  if (style === 'railPlate') prop.targets = [[x, y, 0, high, 0.36]];
  if (style === 'railBag' || style === 'railPost' || style === 'railSign') prop.targets = [[x, y, 0, high, 0.5]];
  if (style === 'railStop') prop.clearBelow = true;
  if (style === 'railCoach' && piece.pose > 255) {
    for (const dz of [-0.5, 0.5]) prop.targets.push([x - 3.5, y + dz, 3.13, high, 0.74]);
  }
}

import { F, isWallType } from './tiles.js';

export const riponSheet = 'リポン２';

// Width, drawing rows, height and radius. A fifth number mounts a
// relief on the exposed wall face, in metres above the room floor.
const patterns = {
  0: ['riponAltar', 3, 4, 4.27, 0.72],
  3: ['riponCandle', 1, 2, 1.93, 0.32],
  4: ['riponOrb', 1, 2, 1.74, 0.39],
  5: ['riponCrest', 1, 1, 1.08, 0.53, 1.64],
  6: ['riponTablet', 1, 2, 1.94, 0.55, 0.41],
  7: ['riponColumn', 1, 3, 3.56, 0.57],
  13: ['riponSconce', 1, 1, 0.88, 0.26, 1.66],
  19: ['riponPew', 3, 2, 1.14, 0.67],
  22: ['riponGlass', 1, 1, 1.61, 0.59, 0.86],
  31: ['riponVase', 1, 1, 1.16, 0.4],
  32: ['riponAngel', 1, 3, 2.96, 0.66, 0],
  33: ['riponAngel', 1, 3, 2.96, 0.66, 0],
  34: ['riponStaff', 2, 1, 0.54, 0.53, 2.03],
  36: ['riponBook', 1, 1, 0.8, 0.32, 1.13],
  37: ['riponOrgan', 3, 2, 3.18, 0.68],
  44: ['riponTopiary', 1, 2, 1.97, 0.46],
  64: ['riponBooks', 2, 3, 2.91, 0.66],
};
const painting = ['riponFrame', 1, 1, 1.19, 0.55, 1.43];

export function riponPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(riponSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, index = (x, y) => x + y * grid.w;
  const wall = (x, y) => isWallType(grid.tile(x, y, 0));
  function add(x, y, pose, [style, w, rows, high, radius, courtMount]) {
    const cells = [], cols = [], feet = [], mounted = courtMount != null;
    const bottom = y + rows - 1, depth = pose === 0 ? 2 : 1;
    let face = bottom;
    // The angel pair over the west gallery is drawn four courses
    // behind its face. Bind it to the wall, never the floor in front.
    if (mounted) {
      while (face + 1 < grid.h && wall(x, face + 1)) face++;
      if (!grid.valid(x, face + 1)) return;
    }
    for (let i = 0; i < w; i++) {
      const a = x + i, col = [];
      for (let j = 0; j < rows; j++) {
        const b = y + j, t = base + pose + j * 8 + i;
        if (!grid.valid(a, b) || grid.tile(a, b, 2) !== t || occupied.has(index(a, b)) || !grid.tile(a, b, 0)) return;
        const drawing = j < rows - depth;
        const flag = grid.flag(t) & (F.ALL | F.STAR);
        if (mounted) {
          if (!wall(a, b) || flag !== F.ALL) return;
        } else if (!drawing) {
          if (flag !== F.ALL || wall(a, b)) return;
        } else if (pose === 37 || pose === 44 || pose === 64) {
          if (!wall(a, b) || flag !== (pose === 64 && j === 0 ? 0 : F.ALL)) return;
        } else if (flag !== F.STAR) return;
        cells.push([a, b]);
        col.unshift(t);
      }
      if (mounted && (!wall(a, face) || wall(a, face + 1))) return;
      cols.push(col);
      for (let j = 0; j < depth; j++) feet.push([a, face - j]);
    }
    const anchor = [x + Math.floor(w / 2), mounted ? face + 1 : bottom];
    for (const cell of cells) occupied.add(index(...cell));
    pieces.push({ model: 'scenery', interior: true, ripon: true, pose, style, w, depth, high, radius,
      x: x + (w - 1) / 2, y: mounted ? face + 0.5 : bottom - (depth - 1) / 2,
      cells, cols, feet, anchor, courtMount, standKey: 'ripon:' + cells[0], preserveLane: true,
      flatBase: !mounted, foundation: true, onLedge: mounted, keepBed: mounted });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || t < base || t >= base + 256 || occupied.has(index(x, y))) continue;
    const pose = t - base, pattern = pose >= 56 && pose <= 59 ? painting : patterns[pose];
    if (pattern) add(x, y, pose, pattern);
  }
}

export function riponTargets(prop, piece) {
  const { style, x, y, high, radius, courtMount } = piece;
  if (courtMount != null) {
    const offset = style === 'riponSconce' || style === 'riponAngel' ? 0.19 : 0.08;
    prop.targets = [[x, y + offset, 0, high, radius]];
    if (style === 'riponStaff') for (const sign of [-1, 1])
      prop.targets.push([x + sign * 0.58, y + offset, 0, high, radius]);
  }
  if (style === 'riponPew') prop.seatHeight = 0.55;
  if (style === 'riponCandle') prop.targets.push([x, y, 1.14, high, 0.55]);
  if (style === 'riponAltar') {
    // The broad altar table stops at the lip. Only the retable, statue
    // and back columns extend to the top of the pointed canopy.
    prop.targets = piece.feet.map(([a, b]) => [a, b, 0, b > y ? 1.08 : high, radius]);
  }
}

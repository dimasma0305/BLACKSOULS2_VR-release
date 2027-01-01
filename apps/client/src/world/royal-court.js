import { F, isWallType } from './tiles.js';

export const courtSheet = 'RoyalTileset-TileB';

// These tiles are the walking surface itself. The two-wide staircase
// replaces six courses of wall on the approach to the throne room.
export function courtSurface(grid, x, y, t) {
  if (!(t > 0 && t < 1024) || grid.tileset.tileset_names[5 + (t >> 8)] !== courtSheet ||
      grid.flag(t) & (F.ALL | F.STAR)) return false;
  const k = t & 255, base = t - k;
  if (k === 216 || k === 218) {
    if (grid.tile(x, y - 1, 2) === t || grid.tile(x, y + 1, 2) === t) return 'stair tread';
  } else if (k >= 176 && k <= 209 && k % 8 < 2) {
    const side = k % 2 ? -1 : 1;
    if (grid.tile(x + side, y, 2) === t + side && !(grid.flag(t + side) & (F.ALL | F.STAR))) return 'stair tread';
  } else if (k >= 77 && k <= 87 && k % 8 >= 5) {
    // The open doorway is a dark inset beneath a scripted scene.
    const a = x - (k % 8 - 5), b = y - Number(k >= 85);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const tile = base + 77 + j * 8 + i;
      if (grid.tile(a + i, b + j, 2) !== tile || grid.flag(tile) & (F.ALL | F.STAR)) return false;
    }
    return 'dark threshold';
  }
  return false;
}

// Standing models: width, drawing rows, row carrying the weight, height and radius.
const standing = {
  45: ['courtGate', 3, 4, 2, 4.36, 0.74],
  82: ['courtRack', 2, 2, 1, 2.04, 0.68],
  93: ['courtGuardian', 1, 3, 2, 2.86, 0.59],
  94: ['courtGuardian', 1, 3, 2, 2.86, 0.59],
  95: ['courtGuardian', 1, 3, 2, 2.86, 0.59],
  98: ['courtRack', 2, 2, 1, 2.04, 0.68],
  188: ['courtCandelabrum', 1, 3, 1, 1.46, 0.34],
  212: ['courtStand', 1, 2, 1, 1.34, 0.51],
  214: ['courtStand', 1, 2, 1, 1.45, 0.51],
  224: ['courtSofa', 3, 2, 1, 1.53, 0.64],
};

// Wall fittings: rows, height, radius, height above the room floor.
const mounted = {
  35: ['courtTorch', 2, 1.22, 0.25, 1.32],
  123: ['courtSword', 1, 0.54, 0.51, 2.35],
  189: ['courtWindow', 2, 2.43, 0.62, 0.43],
  190: ['courtDrape', 2, 2.82, 0.69, 0.04],
  191: ['courtCrest', 1, 0.88, 0.4, 1.76],
  205: ['courtPortrait', 1, 1.13, 0.54, 1.62],
  206: ['courtPortrait', 1, 1.13, 0.54, 1.62],
  207: ['courtPortrait', 1, 1.13, 0.54, 1.46],
  231: ['courtHart', 2, 1.58, 0.64, 1.26],
  247: ['courtClock', 2, 2.75, 0.44, 0],
};

export function courtPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(courtSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, index = (x, y) => x + y * grid.w;
  const wall = (x, y) => isWallType(grid.tile(x, y, 0));
  const at = (x, y) => grid.tile(x, y, 2) - base;
  const flag = k => grid.flag(base + k) & (F.ALL | F.STAR);
  const put = (piece, x, y, pose, w, rows, foot, last = pose + (rows - 1) * 8) => {
    const cells = [], feet = [], cols = [];
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = 0; j < rows; j++) {
        const a = x + i, b = y + j, frame = i + (j === rows - 1 ? last : pose + j * 8);
        if (!grid.valid(a, b) || at(a, b) !== frame || occupied.has(index(a, b)) || !grid.tile(a, b, 0)) return;
        if (piece.courtMount != null) {
          if (!wall(a, b)) return;
        } else if (j === foot) {
          if (flag(frame) !== F.ALL || wall(a, b) !== (pose === 212) || pose === 188 && !grid.isTableTop(a, b)) return;
        } else if (pose === 94 || pose === 95 || j > foot && pose === 188) {
          if (flag(frame) !== F.STAR) return;
        } else if (pose === 45 && j > foot) {
          if (flag(frame) || !grid.anyPassable(a, b)) return;
        } else if (pose === 93 || pose === 212) {
          if (!wall(a, b) || flag(frame) !== F.ALL) return;
        } else if (flag(frame) !== F.ALL && !(pose === 214 && wall(a, b) && !flag(frame)) &&
            !(pose === 224 && flag(frame) === F.STAR)) return;
        col.unshift(frame + base);
        cells.push([a, b]);
      }
      cols.push(col);
      feet.push([x + i, y + foot]);
    }
    const anchor = piece.anchor || feet[Math.floor(w / 2)];
    const raised = piece.courtMount != null || grid.isTableTop(...anchor) || wall(...anchor);
    for (const cell of cells) occupied.add(index(...cell));
    pieces.push({ model: 'scenery', interior: true, court: true, pose, w, depth: 1,
      x: x + (w - 1) / 2, y: y + foot, cols, cells, feet, anchor,
      preserveLane: true, flatBase: !raised, foundation: true, onLedge: raised, keepBed: raised && pose !== 188,
      standKey: 'court:' + cells[0], ...piece });
  };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (occupied.has(index(x, y))) continue;
    if (standing[k]) {
      const [style, w, rows, foot, high, radius] = standing[k];
      put({ style, high, radius }, x, y, k, w, rows, foot);
      continue;
    }
    // The mural gallery uses full-height alternating piers and sconces,
    // and two half panels below a weapon. The west wing shares one plinth.
    if (k >= 128 && k <= 133 || (k === 144 || k === 145) && at(x, y - 1) !== k - 8) {
      const rows = k < 144 ? 4 : 2, bottom = y + rows - 1;
      const plinth = k < 130 && at(x, bottom) === 157 ? 157 : k + (rows - 1) * 8;
      if (!grid.valid(x, bottom + 1) || wall(x, bottom + 1)) continue;
      put({ style: 'courtPanel', high: rows === 4 ? 4.34 : 2.17, radius: 0.68, courtMount: 0,
        y: bottom + 0.5, anchor: [x, bottom + 1], pose: k + (plinth === 157 && k < 130 ? 256 : 0) },
      x, y, k, 1, rows, rows - 1, plinth);
      continue;
    }
    if (!mounted[k]) continue;
    const [style, rows, high, radius, mount] = mounted[k];
    // Several portraits and clocks are printed one or two courses
    // above the exposed wall face. Follow that face down to its room.
    let face = y + rows - 1;
    while (face < y + rows + 1 && wall(x, face + 1)) face++;
    if (!grid.valid(x, face + 1) || wall(x, face + 1)) continue;
    const paired = k === 207 && (at(x, y + 1) === k || at(x, y - 1) === k);
    const courtMount = paired ? (at(x, y + 1) === k ? 2.43 : 1.21) : mount;
    put({ style, high, radius, courtMount, y: face + 0.5, anchor: [x, face + 1] },
      x, y, k, 1, rows, face - y);
  }
}

export function courtTargets(prop, piece) {
  const { style, x, y, high, radius, courtMount } = piece;
  if (style === 'courtSofa') prop.seatHeight = 0.58;
  if (courtMount != null) prop.targets = [[x, y + (style === 'courtClock' ? 0.15 : 0.075), 0, high, radius]];
  if (style === 'courtRack') prop.targets.push([x, y, 0, high, 0.51]);
  if (style === 'courtCandelabrum') prop.targets.push([x, y, 0.65, high, 0.56]);
}

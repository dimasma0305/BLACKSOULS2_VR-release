import { F, isWallSide, isWallTop } from './tiles.js';
import { officeSheet } from './office.js';

export const fittingSheet = 'クリミア (6)';

// The same drawing crosses empty space, a roof and real floors. A complete
// row is enough for a stair, but the balcony door has a single board sill.
export function wardFloor(grid, x, y, tile) {
  if (!(tile > 0 && tile < 1024) || grid.tileset.tileset_names[5 + (tile >> 8)] !== officeSheet ||
      grid.flag(tile) & (F.STAR | F.ALL)) return null;
  const k = tile & 255, board = k >= 24 && k <= 34 && k % 8 < 3;
  if (!board && !(k < 23 && k % 8 >= 4 && k % 8 <= 6)) return null;
  const col = k % 8 - (board ? 0 : 4), left = x - col, start = tile - col;
  if (!grid.valid(left, y) || !grid.valid(left + 2, y)) return null;
  if (k === 25 && grid.valid(x, y + 1) && !grid.tile(x, y, 0) && !grid.tile(x, y, 1) &&
      !grid.tile(left, y, 2) && !grid.tile(left + 2, y, 2) &&
      grid.tile(x, y + 1, 2) === tile && wardFloor(grid, left, y + 1, start)) return 'balcony sill';
  for (let j = 0; j < 3; j++) {
    if (grid.tile(left + j, y, 2) !== start + j || grid.flag(start + j) & (F.STAR | F.ALL)) return null;
  }
  return board ? 'balcony planks' : 'ward stairs';
}

// Paint and rubbish are not freestanding props. Leave the former on the
// native wall composite and the latter on the floor that carries the stain.
export function wardArt(grid, x, y, tile) {
  if (!tile || grid.tileset.tileset_names[5 + (tile >> 8)] !== fittingSheet) return null;
  const k = tile & 255, base = grid.tile(x, y, 0);
  if (k >= 48 && k <= 51 && base === 1567) return 'street litter';
  if (isWallSide(base) && (k >= 212 && k <= 215 || k >= 220 && k <= 223 ||
      [227, 228, 233, 234, 235, 236, 243, 244, 251, 252].includes(k))) return 'wall stencil';
  return null;
}

// A projection belongs to the exposed wall, never to a phantom prop on
// the empty upper row. Require the entire drawing and its actual support.
export function wardProjections(grid, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(fittingSheet, 5);
  if (slot < 5) return null;
  const offset = (slot - 5) * 256, hidden = new Map(), fronts = new Map();
  const at = (x, y) => x + grid.w * y;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const first = grid.tile(x, y, 2), k = first - offset;
    if (!first || ![0, 132, 56, 218, 183].includes(k)) continue;
    const w = k === 0 ? 6 : k === 132 ? 2 : k === 56 ? 3 : 1;
    const h = k === 132 ? 4 : 2;
    if (!grid.valid(x + w - 1, y + h - 1)) continue;
    const cells = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = at(x + i, y + j);
      if (!occupied.has(p) && grid.tile(x + i, y + j, 2) === first + i + 8 * j &&
          !grid.tile(x + i, y + j, 1)) cells.push(p);
    }
    if (cells.length !== w * h) continue;
    const base = (i, j) => grid.tile(x + i, y + j, 0);
    // Two complete offstage source drawings in the sickroom. They sit
    // outside the room with no floor or event. Do not invent a wall here.
    if (k === 132 && cells.every(i => !grid.tile(i % grid.w, Math.floor(i / grid.w), 0)) ||
        k === 56 && base(0, 1) === 7653 && !base(1, 1) && !base(2, 1) && !base(0, 0) && !base(1, 0) && !base(2, 0)) {
      for (const i of cells) hidden.set(i, 'offstage ward drawing');
      continue;
    }
    const foot = k === 183 ? y : y + 4;
    if (k === 56 || !grid.valid(x, foot) || k === 183 && base(0, 1) !== 1611) continue;
    let supported = true;
    for (let i = 0; i < w; i++) {
      if (!isWallSide(base(i, foot - y))) supported = false;
      if (k !== 183 && (!isWallTop(base(i, 1)) || !isWallSide(base(i, 2)) || !isWallSide(base(i, 3)))) supported = false;
    }
    if (!supported) continue;
    const kind = k === 0 ? 'coffee awning' : k === 132 ? 'ward drapes' : k === 218 ? 'pendulum clock' : 'ward switch';
    for (const i of cells) hidden.set(i, kind);
    for (let i = 0; i < w; i++) fronts.set(at(x + i, foot), { kind, tile: first + i });
  }
  return { hidden, fronts };
}

// Use the original painted sign, scallops and fabric. Piecewise panels
// share a wall's index range, including the brackets under the canopy.
export function wardProjection({ kind, tile }, corners, emit, color, art) {
  const [x, y, z] = corners[0], size = corners[3][0] - x;
  const p = (u, v, d) => [x + u * size, y - v * size, z + d * size];
  function panel(mat, a, b, c, d, left = 0, right = 1) {
    const length = Math.hypot(d - b, c - a);
    emit(mat, [p(left, a, b), p(left, c, d), p(right, c, d), p(right, a, b)],
      [1, 0.77, 0.77, 1], [0, (d - b) / length, (c - a) / length]);
  }
  if (kind === 'coffee awning') {
    const green = color(37, 73, 51), iron = color(70, 69, 59);
    // The sixth tile contains a partial return. Keep the underside and
    // cantilevers inside the painted cloth when seen from street level.
    const end = (tile & 255) === 5 ? 0.34 : 1;
    panel(green, -0.26, 0, -0.26, 0.083, 0, end);
    panel(art(tile), -0.26, 0.083, 0.17, 0.083);
    panel(art(tile + 8), 0.17, 0.083, 0.55, 0.84);
    panel(green, 0.57, 0.84, 0.18, 0.083, 0, end);
    panel(green, 0.54, 0.84, 0.62, 0.84, 0, end);
    for (const s of end < 1 ? [0.045] : [0.045, 0.92]) {
      panel(iron, 0.82, 0.006, 0.54, 0.74, s, s + 0.034);
      panel(iron, 0.54, 0.74, 0.84, 0.006, s, s + 0.034);
    }
  } else if (kind === 'ward drapes') {
    const rod = color(116, 88, 54);
    for (let j = 0; j < 4; j++) panel(art(tile + 8 * j), 0.06 + j * 0.65, 0.055, 0.71 + j * 0.65, 0.055);
    panel(rod, 0.1, 0, 0.1, 0.13);
    panel(rod, 0.1, 0.13, 0.166, 0.13);
    for (const s of [0.08, 0.88]) panel(rod, 0.1, 0.099, 0.27, 0.099, s, s + 0.04);
  } else {
    const top = kind === 'ward switch' ? 0.07 : -0.09;
    panel(art(tile), top, 0.045, top + 0.45, 0.057);
    panel(art(tile + 8), top + 0.45, 0.057, top + 0.9, 0.045);
  }
}

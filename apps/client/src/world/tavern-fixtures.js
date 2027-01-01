import { isWallSide } from './tiles.js';
import { studySheet } from './regal.js';

export function tavernFixture(sheet, k) {
  if (sheet !== studySheet) return null;
  if ([222, 223, 230, 231].includes(k)) return 'tavern range';
  if ([88, 89, 104, 105].includes(k)) return 'tavern hood';
  if ([6, 7, 14, 15, 23, 31].includes(k)) return 'tavern shelves';
  if (k === 38 || k === 39) return 'tavern cookware';
  if (k === 101 || k === 106 || k === 107) return 'tavern slate';
  if (k >= 108 && k <= 111) return 'tavern stores';
  if ([184, 185, 186, 192, 193, 194, 197, 200, 201, 202, 205].includes(k)) return 'tavern study';
  if ([131, 139, 236, 244].includes(k)) return 'tavern seat';
  if (k === 243) return 'tavern planter';
  return null;
}

// Two paintings cross a walkable course. Keep their art with the nearest
// solid wall instead of leaving part of the stove or provisions in mid-air.
export function tavernMounts(grid, occupied, hidden, mounts) {
  const slot = grid.tileset.tileset_names.indexOf(studySheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const art = grid.tile(x, y, 2), k = art - base;
    const stove = k === 230 || k === 231;
    if (!stove && k !== 110 && k !== 111) continue;
    const b = y + (stove ? -1 : 1), i = x + y * grid.w, support = x + b * grid.w;
    if (!grid.valid(x, b) || occupied.has(i) || hidden.has(i) || hidden.has(support) || mounts.has(support) ||
        !grid.anyPassable(x, y) || grid.anyPassable(x, b) || !isWallSide(grid.tile(x, y, 0)) ||
        !isWallSide(grid.tile(x, b, 0))) continue;
    const neighbour = grid.tile(x, b, 2);
    if (stove) {
      if (neighbour !== art - 8 || occupied.has(support)) continue;
      mounts.set(support, { sheet: studySheet, tiles: [neighbour, art] });
      hidden.add(support);
    } else {
      // A pantry's upper tile may have been lifted into a freestanding
      // cabinet. The masonry behind it still holds the hanging food.
      if (neighbour && !occupied.has(support)) continue;
      mounts.set(support, { sheet: studySheet, tiles: [art], bottom: 1 });
    }
    hidden.add(i);
  }
}

export function fitTavern(kind, k, color, original, bar, loop) {
  const walnut = color(68, 39, 21), oak = color(124, 84, 44), gold = color(188, 136, 71);
  const stone = color(102, 93, 77), iron = color(52, 48, 43);
  if (kind === 'tavern range' || kind === 'tavern hood') {
    const left = k % 2 === 0, first = left ? 0.097 : 0, last = left ? 1 : 0.903;
    const top = k === 88 || k === 89 || k === 222 || k === 223;
    const edge = left ? first : last;
    original([0.054, 0.121, 0.054]);
    bar(stone, edge, 0, edge, 1, 0.077, 0, 0.182);
    bar(iron, first, top ? 0.189 : 0.841, last, top ? 0.189 : 0.841, 0.052, 0.074, 0.197);
    if (!top) {
      bar(stone, first, 0.071, last, 0.071, 0.063, 0, 0.203);
      loop(iron, left ? 0.753 : 0.247, 0.511, 0.099, 0.109, 0.027, 0.158, 8);
    }
  } else if (kind === 'tavern cookware' || kind === 'tavern stores') {
    const food = kind === 'tavern stores';
    original([0.047, 0.09, 0.067, 0.114, 0.045]);
    bar(oak, 0, 0.102, 1, 0.102, 0.049, 0, 0.139);
    for (const x of [0.242, 0.736]) {
      bar(iron, x, 0.121, x, food ? 0.272 : 0.423, 0.019, 0.068, 0.147);
      if (food) {
        const rind = k <= 109 ? color(110, 128, 55) : color(150, 69, 39);
        bar(rind, x, 0.251, x - 0.073, 0.664, 0.069, 0.044, 0.128, 0.013);
      } else loop(iron, x, 0.617, 0.157, 0.168, 0.023, 0.138, 10);
    }
  } else if (kind === 'tavern planter') {
    original([0.025, 0.112, 0.068, 0.041]);
    for (const d of [-1, 1]) {
      bar(color(74, 99, 35), 0.493, 0.706, 0.5 + 0.283 * d, 0.254, 0.052, 0.032, 0.126, 0.011);
      bar(iron, 0.459, 0.927, 0.5 + 0.157 * d, 0.782, 0.034, 0, 0.161);
    }
    bar(oak, 0.251, 0.768, 0.749, 0.768, 0.043, 0, 0.172);
  } else if (kind === 'tavern seat') {
    const top = k === 131 || k === 236;
    original([0.042, 0.109, 0.045]);
    for (const x of [0.291, 0.704]) bar(walnut, x, top ? 0.567 : 0, x, top ? 1 : 0.716, 0.039, 0, 0.139);
    const y = top ? 0.611 : 0.387;
    bar(top ? oak : walnut, 0.241, y, 0.754, y, 0.059, 0.059, top ? 0.145 : 0.229);
  } else {
    const board = kind === 'tavern slate';
    original(board ? [0.042, 0.056, 0.042] : [0.055, 0.098, 0.116, 0.067]);
    for (const x of [0.054, 0.946]) bar(walnut, x, 0, x, 1, 0.039, 0, 0.124);
    bar(board ? gold : oak, 0, 0.921, 1, 0.921, 0.043, 0, board ? 0.102 : 0.206);
    if (board) bar(oak, 0, 0.077, 1, 0.077, 0.031, 0, 0.083);
    else for (const x of [0.172, 0.828])
      bar(walnut, x, 0.969, x, 1, 0.052, 0, 0.158, 0.016);
  }
}

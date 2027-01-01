import { isWallSide, isWallTop } from './tiles.js';
import { oysterSheet } from './oyster.js';

export function oysterFixture(k) {
  if (k >= 1 && k <= 4) return 'sea grass';
  if (k >= 12 && k <= 15 || k >= 20 && k <= 23) return 'reef fissure';
  if (k >= 25 && k <= 39 && k % 2) return 'shell window';
  if ([64, 72, 99, 100, 101, 107, 109].includes(k)) return 'tide portal';
  if (k >= 112 && k <= 117 || k >= 120 && k <= 125) return 'tide calendar';
  if (k === 147) return 'pearl lamp';
  return null;
}

// Each eclipse is six paintings across three breakable courses. In the
// long hall the paintings face the west aisle. Distribute them along its
// exposed side instead of repeating the last one over a seventeen-row wall.
export function oysterMounts(grid, occupied, hidden, mounts) {
  const layer = grid.tileset.tileset_names.indexOf(oysterSheet, 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256, key = (x, y) => y * grid.w + x;
  const free = (x, y) => grid.valid(x, y) && !hidden.has(key(x, y)) && !occupied.has(key(x, y));
  const wall = (x, y) => free(x, y) && isWallSide(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
  const art = (x, y) => grid.tile(x, y, 2) - base;
  function recess(x, y, a, b, side, bottom) {
    // Only the paintings move. The grouted face can also support a
    // separate coffer or temple without tying that prop to this bank.
    if (!grid.valid(a, b) || mounts.has(key(a, b)) || grid.anyPassable(a, b) ||
        !wall(x, y + 1) || art(x, y + 1) !== art(x, y) + 8) return;
    const tile = grid.tile(x, y, 2);
    mounts.set(key(a, b), { sheet: oysterSheet, side, bottom, tiles: [tile, tile + 8] });
    hidden.add(key(x, y));
    hidden.add(key(x, y + 1));
  }
  function calendar(x, y, k) {
    if (!grid.valid(x - 2, y) || !grid.valid(x + 2, y + 2)) return;
    const group = [];
    for (let i = 0; i < 3; i++) {
      const a = x + i, b = y + i, id = key(x - 1, b);
      if (!wall(a, y) || !wall(a, y + 1) || art(a, y) !== k + i ||
          art(a, y + 1) !== k + i + 8 || !wall(x - 1, b) || grid.anyPassable(x - 1, b) ||
          grid.tile(x - 1, b, 2) || !grid.anyPassable(x - 2, b) || mounts.has(id)) return;
      group.push([id, { sheet: oysterSheet, side: 'W', tiles: [base + k + i, base + k + i + 8], bottom: 0.54 }]);
    }
    for (const [id, light] of group) mounts.set(id, light);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) hidden.add(key(x + i, y + j));
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = art(x, y);
    if (!free(x, y)) continue;
    if (k === 112 || k === 115) calendar(x, y, k);
    if (k === 31 && wall(x, y) && wall(x, y + 1) && grid.anyPassable(x, y + 1)) {
      // A passable sash splits two walls. The second room already
      // has a lamp on its south face, so use the western return.
      if (wall(x, y + 2) && !grid.tile(x, y + 2, 2))
        recess(x, y, x, y + 2, 'S', 0);
      else if (wall(x, y + 2) && art(x, y + 2) === 147 && wall(x - 1, y + 1) &&
          !grid.tile(x - 1, y + 1, 2) && grid.valid(x - 2, y + 1) && grid.anyPassable(x - 2, y + 1))
        recess(x, y, x - 1, y + 1, 'W', 0.55);
    }
    if (k === 13 && wall(x, y) && grid.valid(x, y + 2) && isWallTop(grid.tile(x, y + 2, 0)) &&
        art(x, y + 2) === 134 && occupied.has(key(x, y + 2)))
      recess(x, y, x, y + 2, 'S', 0);
    if (k === 27 && wall(x, y) && grid.valid(x, y + 4) && [2, 3, 4].every(j => {
      const tile = grid.tile(x, y + j, 2);
      return grid.tileset.tileset_names[5 + (tile >> 8)] === 'do3' &&
        (tile & 255) === 18 + j * 8 && (j === 3 ? isWallTop : isWallSide)(grid.tile(x, y + j, 0));
    })) recess(x, y, x, y + 4, 'S', 2);
    // Keep frame 100 in the lintel composite above the open centre.
    // Projecting it onto the deeper wall would expose a strip of rock.
    if (k === 20 && isWallTop(grid.tile(x, y, 0)) && !grid.anyPassable(x, y) && !mounts.has(key(x, y))) {
      hidden.add(key(x, y));
      mounts.set(key(x, y), { sheet: oysterSheet, side: 'top', tiles: [base + k] });
    }
  }
}

export function fitOyster(kind, k, color, original, bar, loop) {
  const shell = color(169, 166, 161), dark = color(62, 61, 67), gold = color(170, 133, 74);
  if (kind === 'sea grass') {
    original([0.014, 0.039, 0.017, 0.071, 0.023]);
    for (let j = 0; j < 5; j++) {
      const x = 0.12 + 0.18 * j, d = 0.068 * Math.sin(j + k * 2);
      const green = j % 2 ? color(34, 85, 37) : color(45, 104, 41);
      bar(green, x, 0.947, x + d, 0.716, 0.024, 0, 0.109);
      bar(green, x + d, 0.716, x - d, 0.34 + 0.073 * ((j + k) % 3), 0.024, 0.087, 0.112, 0.006);
    }
  } else if (kind === 'reef fissure') {
    original([0.008, 0.014, 0.027, 0.011, 0.01]);
    const x = 0.362 + (k % 4) * 0.073;
    bar(dark, 0.5, 0.021, x, 0.472, 0.014, 0, 0.035, 0.031);
    bar(dark, x, 0.472, 0.5, 0.984, 0.031, 0, 0.039, 0.012);
    bar(dark, x, 0.472, k % 2 ? 0.79 : 0.197, 0.297, 0.022, 0, 0.032, 0.007);
  } else if (kind === 'shell window') {
    const upper = k < 32, arch = k % 8 > 3, rim = k % 4 === 3 ? gold : shell;
    original([0.018, 0.018]);
    for (const x of [0.179, 0.821])
      bar(rim, x, upper ? arch ? 0.682 : 0.306 : 0, x, upper ? 1 : 0.94, 0.034, 0, 0.104);
    if (upper && arch) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 8, b = a + Math.PI / 8;
        bar(rim, 0.5 + 0.321 * Math.cos(a), 0.682 - 0.409 * Math.sin(a),
          0.5 + 0.321 * Math.cos(b), 0.682 - 0.409 * Math.sin(b), 0.035, 0, 0.107);
      }
    } else bar(rim, 0.115, upper ? 0.316 : 0.932, 0.885, upper ? 0.316 : 0.932, 0.044, 0, 0.163);
  } else if (kind === 'tide portal') {
    // Frame 108 is the open centre. Neither the arch nor its low
    // jambs may project into the passable tile below the lintel.
    original?.([0.021, 0.062, 0.021]);
    const flank = k === 64 || k === 72, upper = k === 64 || k >= 99 && k <= 101;
    if (k !== 100) {
      const x = flank ? 0.089 : k === 99 || k === 107 ? 0.182 : 0.818;
      bar(shell, x, 0, x, 1, 0.071, 0, 0.166);
      if (flank) bar(shell, 1 - x, 0, 1 - x, 1, 0.071, 0, 0.156);
    }
    if (upper || flank) bar(shell, 0, upper ? 0.093 : 0.907, 1, upper ? 0.093 : 0.907, 0.081, 0, 0.204);
  } else if (kind === 'tide calendar') {
    original([0.011, 0.024, 0.011]);
    const row = k >= 120 ? 1 : 0, col = (k % 8) % 3, sun = k % 8 < 3;
    const trim = sun ? gold : shell;
    if (col === 1) {
      const phi = row ? 1 : -1;
      for (let j = 0; j < 8; j++) {
        const a = Math.PI * j / 8, b = a + Math.PI / 8;
        const v = t => (row ? 0.022 : 0.978) + phi * 0.411 * Math.sin(t);
        bar(trim, 0.5 + 0.411 * Math.cos(a), v(a), 0.5 + 0.411 * Math.cos(b), v(b), 0.019, 0, 0.089);
      }
    } else if (sun) {
      const left = col === 0;
      bar(trim, left ? 0.91 : 0.09, row ? 0.193 : 0.807, left ? 0.224 : 0.776, row ? 0.488 : 0.512,
        0.063, 0, 0.108, 0.029);
    } else loop(trim, col === 0 ? 0.56 : 0.44, row ? 0.27 : 0.73, 0.142, 0.149, 0.031, 0.059, 10);
  } else if (kind === 'pearl lamp') {
    original([0.012, 0.054, 0.086, 0.054, 0.012]);
    bar(gold, 0.5, 0.71, 0.5, 0.914, 0.041, 0, 0.156);
    loop(gold, 0.5, 0.51, 0.25, 0.25, 0.047, 0.094);
  }
}

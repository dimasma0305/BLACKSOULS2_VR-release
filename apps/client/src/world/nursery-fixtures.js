import { isWallSide, isWallTop } from './tiles.js';

const manor = 'B_おばけ改変②';

export function nurseryFixture(sheet, k) {
  if (sheet === '子供部屋 (2)' && (k === 24 || k === 25)) return 'nursery sketch';
  if (sheet !== manor) return null;
  if ([106, 107, 111, 114, 115, 119, 120, 127, 42, 43, 50, 51, 58, 59, 191].includes(k)) return 'nursery shelves';
  if ([131, 139].includes(k)) return 'nursery curtains';
  if ([144, 145, 165, 173, 174].includes(k)) return 'nursery painting';
  if ([163, 164, 171, 172].includes(k)) return 'nursery creeper';
  if ([200, 201, 202, 208, 209, 210, 216, 217, 218].includes(k)) return 'nursery hearth';
  if (k === 237 || k === 245) return 'nursery window';
  return null;
}

export function nurseryMounts(grid, occupied, hidden, mounts) {
  const slot = grid.tileset.tileset_names.indexOf(manor, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0));
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const art = grid.tile(x, y, 2), k = art - base, i = x + y * grid.w;
    if (occupied.has(i) || hidden.has(i) || mounts.has(i) || !isWallTop(grid.tile(x, y, 0))) continue;
    if (k === 42 || k === 43) {
      // These two tops are cut off by a different room below.
      if (grid.anyPassable(x, y)) continue;
      mounts.set(i, { sheet: manor, side: 'top', tiles: [art] });
      hidden.add(i);
    }
    if (![106, 107, 111].includes(k) || !wall(x, y + 1) || grid.tile(x, y + 1, 2) !== art + 8 ||
        occupied.has(i + grid.w) || hidden.has(i + grid.w)) continue;
    // Do not stand the upper rim up in the walking lane. Place it with
    // its own lower half on the nearest exposed course behind the counter.
    const front = wall(x, y + 2) && (!grid.tile(x, y + 2, 2) || occupied.has(i + 2 * grid.w));
    const key = i + grid.w * (front ? 2 : 1);
    if (mounts.has(key)) continue;
    mounts.set(key, { sheet: manor, tiles: [art, art + 8] });
    hidden.add(i);
    hidden.add(i + grid.w);
  }
}

export function fitNursery(kind, k, color, original, bar) {
  const oak = color(108, 68, 37), maple = color(159, 109, 58), gilt = color(187, 144, 66);
  const green = color(47, 76, 28), leaf = color(110, 133, 63), stone = color(111, 107, 98);
  if (kind === 'nursery sketch' || kind === 'nursery painting') {
    const paper = kind === 'nursery sketch', rim = paper ? maple : gilt;
    const left = k === 145 ? 0 : 0.084, right = k === 144 ? 1 : 0.916;
    original([0.051, 0.061, 0.051]);
    for (const y of [0.108, 0.891]) bar(rim, left, y, right, y, 0.034, 0, 0.093);
    for (const x of [left, right]) if (x && x < 1) bar(oak, x, 0.081, x, 0.918, 0.031, 0, 0.093);
  } else if (kind === 'nursery creeper') {
    original([0.029, 0.071, 0.044, 0.093, 0.034]);
    const flip = k === 163 || k === 171 ? -1 : 1;
    bar(green, 0.5 - 0.113 * flip, 0.009, 0.5 + 0.113 * flip, 0.991, 0.028, 0, 0.108);
    for (let i = 1; i < 5; i++) {
      const x = 0.5 + (i - 2.5) * flip * 0.043;
      bar(leaf, x, i / 5, x + (i % 2 ? 0.214 : -0.214), i / 5 + 0.08, 0.057, 0.052, 0.137, 0.009);
    }
  } else if (kind === 'nursery hearth') {
    const col = k % 8;
    original([0.041, 0.131, 0.124, 0.042]);
    if (k >= 208 && col !== 1) {
      const x = col ? 0.293 : 0.707;
      bar(stone, x, 0, x, 1, 0.112, 0, 0.191);
      bar(maple, x, 0.801, x, 0.911, 0.132, 0.098, 0.211);
    }
    const y = k < 208 ? 0.931 : k < 216 ? 0.207 : 0.853;
    bar(k < 216 ? oak : stone, 0, y, 1, y, 0.061, 0, 0.194);
  } else if (kind === 'nursery window') {
    const top = k === 237;
    original([0.067, 0.049, 0.067]);
    for (const x of [0.102, 0.51, 0.898])
      bar(oak, x, top ? 0.636 : 0, x, top ? 1 : 0.913, 0.036, 0, 0.114);
    const y = top ? 0.639 : 0.909;
    bar(maple, 0.021, y, 0.979, y, 0.044, 0, top ? 0.135 : 0.177);
  } else if (kind === 'nursery curtains') {
    original([0.029, 0.141, 0.034, 0.127, 0.039]);
    const y = k === 131 ? 0.082 : 0.807;
    bar(gilt, 0.036, y, 0.966, y, 0.033, 0, 0.153);
  } else {
    const top = [50, 51, 106, 107, 111].includes(k);
    original([0.046, 0.088, 0.091, 0.067]);
    const y = top ? 0.91 : 0.368;
    bar(maple, 0, y, 1, y, 0.067, 0, 0.172);
    if (!top) for (const x of [0.093, 0.901]) bar(oak, x, y, x, 1, 0.037, 0, 0.121);
  }
}

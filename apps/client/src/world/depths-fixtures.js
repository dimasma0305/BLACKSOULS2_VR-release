import { isWallSide } from './tiles.js';

const ocean = '海底';
export function depthsFixture(sheet, k) {
  if (sheet !== ocean) return null;
  if (k === 8 || k === 16) return 'depths door';
  if (k >= 9 && k <= 15 || k >= 17 && k <= 23 || k >= 48 && k <= 50 || k >= 56 && k <= 58)
    return 'depths glass';
  return null;
}

export function depthsMounts(grid, occupied, hidden, mounts) {
  const slot = grid.tileset.tileset_names.indexOf(ocean, 5);
  if (slot < 5) return;
  const offset = 256 * (slot - 5), key = (x, y) => x + y * grid.w;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) &&
    !grid.tile(x, y, 1) && !occupied.has(key(x, y)) && !hidden.has(key(x, y));
  for (let y = 0; y + 2 < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), k = t - offset;
    if (k < 8 || k > 15 && (k < 48 || k > 50) || grid.tile(x, y + 1, 2) !== t + 8 ||
        !wall(x, y) || !wall(x, y + 1) || !wall(x, y + 2)) continue;
    const i = key(x, y + 2);
    if (grid.tile(x, y + 2, 2) || mounts.has(i) || grid.anyPassable(x, y + 2)) continue;
    hidden.add(key(x, y));
    hidden.add(key(x, y + 1));
    mounts.set(i, { sheet: ocean, bottom: k === 8 ? 0 : 0.61, tiles: [t, t + 8] });
  }
}

export function fitDepths(kind, k, color, original, bar) {
  const stone = color(73, 104, 139), pearl = color(174, 198, 210);
  original([0.049]);
  const top = k >= 48 ? k < 56 : k < 16;
  if (kind === 'depths door') {
    for (const d of [0.07, 0.93]) bar(stone, d, top ? 0.422 : 0, d, 1, 0.058, 0, 0.147);
    if (top) for (let i = 0; i < 8; i++) {
      const p = a => [0.5 - Math.cos(a * Math.PI / 8) * 0.431, 0.423 - Math.sin(a * Math.PI / 8) * 0.35];
      bar(i % 2 ? stone : pearl, ...p(i), ...p(i + 1), 0.061, 0, 0.168);
    }
    return;
  }
  const y = top ? 0.024 : 0.981;
  bar(stone, 0, y, 1, y, 0.036, 0, 0.097);
  if (k === 9 || k === 17 || k === 48 || k === 56 || k === 12 || k === 20)
    bar(pearl, 0.032, 0, 0.032, 1, 0.035, 0, 0.107);
  if (k === 11 || k === 19 || k === 50 || k === 58 || k === 15 || k === 23)
    bar(pearl, 0.968, 0, 0.968, 1, 0.035, 0, 0.107);
}

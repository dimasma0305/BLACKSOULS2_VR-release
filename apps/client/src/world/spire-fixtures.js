import { isWallSide } from './tiles.js';

const dial = '時計塔';
const tile = (x, y) => y * 8 + (x < 8 ? x : x + 120);

// The clock is drawn over the entire depth of the masonry, including
// blank padding and a shortened bottom course. Remount the complete
// image on its exposed face with one damage range per supporting column.
export function spireMounts(grid, occupied, hidden, mounts) {
  const layer = grid.tileset.tileset_names.indexOf(dial, 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256, id = (x, y) => x + y * grid.w;
  const free = (x, y) => grid.valid(x, y) && !occupied.has(id(x, y)) &&
    !hidden.has(id(x, y)) && !mounts.has(id(x, y)) && isWallSide(grid.tile(x, y, 0));
  function hang(x, y) {
    const art = [], strips = [];
    for (let i = 0; i < 10; i++) {
      const a = x + i, b = y + 11;
      if (!free(a, b) || grid.anyPassable(a, b) || grid.tile(a, b, 2)) return;
      const tiles = [];
      for (let j = 0; j < (i < 8 ? 11 : 10); j++) {
        const t = base + tile(i, j);
        if (!free(a, y + j) || grid.tile(a, y + j, 2) !== t) return;
        art.push(id(a, y + j));
        tiles.push(t);
      }
      strips.push([id(a, b), { sheet: dial, tiles, bottom: 12 - tiles.length, lightHeight: 12 }]);
    }
    // Only the narrow rim extends over the open maintenance slot on
    // the right. Its support is the last full wall, never the slot.
    const edge = Array.from({ length: 10 }, (_, j) => base + tile(10, j));
    if (edge.every((t, j) => free(x + 10, y + j) && grid.tile(x + 10, y + j, 2) === t)) {
      const last = strips.at(-1);
      last[1] = { columns: [last[1], { sheet: dial, tiles: edge, bottom: 2, left: 1, right: 2, lightHeight: 12 }] };
      edge.forEach((_, j) => art.push(id(x + 10, y + j)));
    }
    for (const i of art) hidden.add(i);
    for (const [key, strip] of strips) mounts.set(key, strip);
    for (let j = -2; j < 10; j++) for (let i = -1; i <= 10; i++) {
      if (j >= 0 && i >= 0 && i < 10 || !free(x + i, y + j)) continue;
      const k = grid.tile(x + i, y + j, 2) - base;
      if ([0, 1, 8, 72, 129, 130].includes(k)) hidden.add(id(x + i, y + j));
    }
  }
  for (let y = 0; y + 11 < grid.h; y++) for (let x = 0; x + 9 < grid.w; x++)
    if (grid.tile(x, y, 2) === base && grid.tile(x + 1, y, 2) === base + 1) hang(x, y);
}

export function spireFixture(sheet) {
  return sheet === dial ? 'spire dial' : null;
}

export function fitSpire(kind, k, color, original, bar) {
  const x = (k & 7) + (k >= 128 ? 8 : 0), y = (k & 127) >> 3;
  const brass = color(139, 98, 51), bronze = color(69, 43, 28), gold = color(213, 170, 88);
  original([0.028]);
  // Clip the raised rim to each owner's square. A missing segment leaves
  // no connecting strip across an opening, even at diagonal joins.
  const cx = 5.19 - x, cy = 5.31 - y;
  const arc = a => [cx + 4.71 * Math.cos(a), cy + 5.18 * Math.sin(a)];
  for (let i = 0; i < 96; i++) {
    const [u, v] = arc(i * Math.PI / 48), [a, b] = arc((i + 1) * Math.PI / 48);
    const du = a - u, dv = b - v;
    const t = Math.max(0, ((du > 0 ? 0 : 1) - u) / du, ((dv > 0 ? 0 : 1) - v) / dv);
    const end = Math.min(1, ((du > 0 ? 1 : 0) - u) / du, ((dv > 0 ? 1 : 0) - v) / dv);
    if (end - t < 0.001) continue;
    const line = [u + du * t, v + dv * t, u + du * end, v + dv * end];
    bar(bronze, ...line, 0.082, 0, 0.088);
    bar(i % 8 ? brass : gold, ...line, 0.046, 0.086, 0.122);
  }
  if (cx <= 0 || cx >= 1 || cy <= 0 || cy >= 4.4) return;
  bar(bronze, cx, Math.max(0, cy - 3.4), cx, Math.min(cy, 1), 0.044, 0.029, 0.128);
  if (cy <= 1) bar(gold, cx, cy - 0.038, cx, cy + 0.038, 0.139, 0.12, 0.182);
}

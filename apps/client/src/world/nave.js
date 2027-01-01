import { isWallSide } from './tiles.js';

export const naveSheet = 'フリッセル';

// Each column keeps its own damage owner, even inside the rose and
// the double arches. A second light can sit above the lower one.
const panels = new Map();
function panel(first, width, rows, kind) {
  for (let x = 0; x < width; x++) for (let y = 0; y < rows; y++)
    panels.set(first + x + y * 8, { first, width, rows, kind, x, y });
}
for (const first of [6, 28, 30, 31, 128, 129]) panel(first, 1, 3, 'lancet');
for (const first of [133, 205]) panel(first, 3, 3, 'rose');
for (const first of [68, 98, 100]) panel(first, 2, 4, 'arched light');

export function naveFixture(k) {
  return panels.get(k)?.kind || null;
}

export function naveMounts(grid, occupied, hidden, mounts) {
  const layer = grid.tileset.tileset_names.indexOf(naveSheet, 5);
  if (layer < 5) return;
  const offset = (layer - 5) * 256, key = (x, y) => y * grid.w + x;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) &&
    !grid.tile(x, y, 1);
  function place(x, y, { first, width, rows, kind }) {
    let end = y + rows - 1;
    if (!grid.valid(x + width - 1, end)) return;
    while (wall(x, end + 1)) end++;
    const gap = end - y - rows + 1;
    // Shorter masonry in the restored throne room has room for six
    // courses. Set the upper stained glass above its matching lower arch.
    const bottom = first === 128 ? 3 : kind === 'rose' ? Math.min(first === 205 ? 3 : 4, gap) : gap;
    const group = [];
    for (let c = 0; c < width; c++) {
      const a = x + c, id = key(a, end), tiles = [];
      if (wall(a, end + 1) || grid.anyPassable(a, end)) return;
      for (let b = y; b <= end; b++) {
        if (!wall(a, b)) return;
        if (b >= y + rows) continue;
        const t = offset + first + c + 8 * (b - y);
        if (grid.tile(a, b, 2) !== t || hidden.has(key(a, b)) || occupied.has(key(a, b))) return;
        tiles.push(t);
      }
      group.push({ id, tiles });
    }
    for (const { id, tiles } of group) {
      const bank = { sheet: naveSheet, tiles, bottom };
      const previous = mounts.get(id);
      if (previous) mounts.set(id, [previous, bank]);
      else mounts.set(id, bank);
    }
    for (let i = 0; i < width; i++) for (let j = 0; j < rows; j++) hidden.add(key(x + i, y + j));
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const entry = panels.get(grid.tile(x, y, 2) - offset);
    if (entry && !entry.x && !entry.y) place(x, y, entry);
  }
}

// Draw a continuous arc, clipped to the damage column and course.
// The rib has two closed ends at a cut, so breaking a neighbour never
// exposes an open cross section.
function arc(bar, paint, x, y, radius, angle, sweep, count, thickness) {
  for (let j = 0; j < count; j++) {
    const a = angle + sweep * j / count, b = a + sweep / count;
    const u = x + Math.cos(a) * radius, v = y + Math.sin(a) * radius;
    const dx = Math.cos(b) * radius + x - u, dy = Math.sin(b) * radius + y - v;
    let start = 0, end = 1;
    for (const [q, d] of [[u, dx], [v, dy]]) {
      if (Math.abs(d) < 1e-8) {
        if (q < 0 || q > 1) end = -1;
        continue;
      }
      const l = (thickness - q) / d, h = (1 - thickness - q) / d;
      start = Math.max(start, Math.min(l, h));
      end = Math.min(end, Math.max(l, h));
    }
    if (end - start > 0.001)
      bar(paint, u + dx * start, v + dy * start, u + dx * end, v + dy * end, thickness, 0.012, 0.109);
  }
}

export function fitNave(k, color, original, bar, loop) {
  const { first, x, y, rows, kind } = panels.get(k);
  const lead = color(53, 56, 69), stone = color(102, 99, 106), brass = color(170, 128, 69);
  original([0.018, 0.018]);
  if (kind === 'rose') {
    const trim = first === 205 ? brass : stone;
    arc(bar, trim, 1.5 - x, 1.5 - y, 1.37, 0, 2 * Math.PI, 36, 0.043);
    arc(bar, lead, 1.5 - x, 1.5 - y, 1.2, 0, 2 * Math.PI, 32, 0.023);
    if (x === 1 && y === 1) loop(trim, 0.5, 0.5, 0.45, 0.45, 0.046, 0.064, 16);
    return;
  }
  const twin = kind === 'arched light', r = twin ? 0.94 : 0.453;
  if (!y) arc(bar, lead, (twin ? 1 : 0.5) - x, r + 0.041, r, Math.PI, Math.PI, twin ? 20 : 12, 0.036);
  for (const edge of [0.049, 0.951]) {
    if (twin && x !== Math.floor(edge * 2)) continue;
    if (y || !twin) bar(stone, edge, y ? 0 : r + 0.033, edge, 1, 0.038, 0, 0.13);
  }
  if (twin && y) {
    for (const u of [0.25, 0.5, 0.75]) bar(lead, u, 0, u, 1, 0.011, 0.015, 0.05);
    bar(lead, 0, 0.509, 1, 0.509, 0.013, 0.014, 0.052);
  } else if (!twin && !y && first !== 6 && first !== 129) {
    loop(first === 28 ? lead : brass, 0.5, 0.52, 0.355, 0.359, 0.03, 0.054);
  }
  if (y === rows - 1) bar(stone, 0, 0.951, 1, 0.951, 0.049, 0, 0.176);
}

import { isWallSide } from './tiles.js';
import { expressSheet, palaceSheet } from './express.js';

export function expressFixture(sheet, k) {
  if (sheet === palaceSheet) {
    if ([1, 2, 9, 10].includes(k)) return 'royal crest';
    if (k === 4 || k === 12) return 'royal pennant';
    if ([26, 27, 34, 35].includes(k)) return 'royal curtain';
  }
  if (sheet === expressSheet) {
    if (k === 231 || k === 239) return 'carriage clock';
    if ([206, 207, 214, 215].includes(k)) return 'station dial';
    if (k === 132 || k === 133) return 'station grille';
    if ([129, 201, 213].includes(k)) return 'station pinion';
  }
  return null;
}

// Project the complete decoration onto an exposed course. The projecting
// source rows need not be solid and never own the damage to the wall.
export function expressMounts(grid, occupied, hidden, mounts) {
  const key = (x, y) => x + y * grid.w;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0)) && !grid.tile(x, y, 1);
  const free = id => !occupied.has(id) && !hidden.has(id) && !mounts.has(id);
  const tile = (x, y) => grid.tile(x, y, 2);
  for (const sheet of [palaceSheet, expressSheet]) {
    if (!grid.tileset.tileset_names.includes(sheet, 5)) continue;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const t = tile(x, y), k = t & 255;
      if (!t || grid.tileset.tileset_names[5 + (t >> 8)] !== sheet || !wall(x, y) || !free(key(x, y))) continue;
      const kind = expressFixture(sheet, k);
      if (!kind || kind === 'station grille') continue;
      // The pinions face the track. The ticket booth occupies the other
      // side of this wall and must retain its own original artwork.
      const step = kind === 'station pinion' ? -1 : 1;
      const group = [], cover = [];
      let b = y, bottom = 0;
      for (; wall(x, b); b += step) {
        const id = key(x, b), u = tile(x, b);
        if (!free(id)) break;
        if (!u) continue;
        if (u === t && step < 0) {
          group.push({ sheet, side: 'N', tiles: [u], bottom: 0.55 });
          cover.push(id);
        } else if (u === t && wall(x, b + 1) && tile(x, b + 1) === u + 8 &&
                   expressFixture(sheet, k + 8) === kind && free(key(x, b + 1))) {
          group.unshift({ sheet, tiles: [u, u + 8], bottom: 0 });
          cover.push(id, key(x, ++b));
        } else if (kind === 'station dial' && u === t - 74) {
          group.unshift({ sheet, tiles: [u], bottom: 0 });
          cover.push(id);
        } else break;
      }
      if (!cover.includes(key(x, y)) || wall(x, b) || !grid.valid(x, b) || grid.anyPassable(x, b - step)) continue;
      for (const p of group) {
        p.bottom += bottom;
        bottom += p.tiles.length;
      }
      mounts.set(key(x, b - step), group);
      for (const id of cover) hidden.add(id);
    }
  }
}

export function fitExpress(kind, k, color, original, bar, loop) {
  const brass = color(184, 133, 62), iron = color(63, 58, 60), edge = color(138, 141, 154);
  original([0.038, 0.038]);
  if (kind === 'royal pennant') {
    if (k === 4) bar(brass, 0.17, 0.09, 0.86, 0.09, 0.034, 0, 0.123);
    for (const x of [0.29, 0.77]) bar(brass, x, k === 4 ? 0.1 : 0, x, k === 4 ? 1 : 0.39, 0.019, 0, 0.078);
    if (k === 12) for (const x of [0.29, 0.77])
      bar(brass, x, 0.39, 0.53, 0.67, 0.018, 0, 0.078);
  } else if (kind === 'royal crest' || kind === 'royal curtain') {
    const curtain = kind === 'royal curtain', top = k < (curtain ? 30 : 8);
    const left = k % 2 === (curtain ? 0 : 1), x = left ? 0.14 : 0.86;
    if (top || curtain) {
      const y = top ? 0.087 : 0.94;
      bar(top ? brass : iron, left ? 0.07 : 0, y, left ? 1 : 0.93, y, 0.039, 0, 0.131);
    }
    bar(brass, x, top ? 0.09 : 0, x, top ? 1 : curtain ? 0.9 : 0.3, 0.024, 0, 0.1);
    if (curtain) {
      const v = left ? 0.24 : 0.76;
      bar(color(115, 28, 30), x, top ? 1 : 0, v, top ? 0.14 : 0.91, 0.044, 0, 0.143, 0.058, true);
    }
  } else if (kind === 'carriage clock') {
    for (const x of [0.283, 0.719]) bar(iron, x, k === 231 ? 0.53 : 0, x, k === 231 ? 1 : 0.44, 0.034, 0, 0.098);
    if (k === 231) loop(brass, 0.5, 0.741, 0.201, 0.201, 0.029, 0.14);
    else {
      bar(brass, 0.5, 0, 0.5, 0.36, 0.02, 0.03, 0.086);
      loop(brass, 0.5, 0.361, 0.101, 0.101, 0.075, 0.112);
    }
  } else if (kind === 'station grille') {
    for (const y of [0.12, 0.86]) bar(iron, 0, y, 1, y, 0.045, 0, 0.118);
    for (let i = 0; i < 7; i++) {
      const x = (i + 0.5) / 7;
      bar(edge, x, 0.17, x, 0.81, 0.023, 0, 0.077);
    }
  } else if (kind === 'station dial') {
    const x = k % 2 ? 0 : 1, y = k > 210 ? 0 : 1;
    const at = i => [x + (1 - 2 * x) * Math.max(0.006, 0.865 * Math.sin(i * Math.PI / 16)),
      y + (1 - 2 * y) * Math.max(0.006, 0.865 * Math.cos(i * Math.PI / 16))];
    for (let i = 0; i < 8; i++) {
      const a = at(i), b = at(i + 1);
      // Flat ends at the seams keep each quarter in its wall column.
      bar(edge, ...a, ...b, 0.05, 0, 0.115);
    }
  } else if (kind === 'station pinion') {
    const metal = k === 201 ? edge : brass;
    loop(metal, 0.5, 0.5, 0.412, 0.412, 0.069, 0.123);
    loop(iron, 0.5, 0.5, 0.129, 0.129, 0.074, 0.167);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, at = r => [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
      bar(metal, ...at(0.397), ...at(0.48), 0.057, 0, 0.122, 0.038);
      if (i % 2 === 0) bar(iron, ...at(0.089), ...at(0.369), 0.027, 0, 0.09);
    }
  }
}

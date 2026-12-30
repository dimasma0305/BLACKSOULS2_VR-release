import { F } from './tiles.js';

// do5 is used as both the A5 substrate and a sheet of upper drawings.
// The last row of an egg sometimes lies beyond the edge of the map.
export function nightmarePieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('do5', 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256;
  const index = (x, y) => y * grid.w + x;
  function claim(x, y, k, w, h, depth, style, high, cropped = false) {
    if (x + w > grid.w || y + h > grid.h) return;
    const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, t = grid.tile(a, b, 2);
      const expected = j === 2 && k === 172 ? 184 : k + 8 * j;
      const foot = j >= h - depth, bed = grid.tile(a, b, 0);
      if (t !== offset + expected + i || occupied.has(index(a, b)) || !bed || grid.tile(a, b, 1) ||
          (grid.flag(t) & (F.ALL | F.STAR)) !== (foot && !cropped ? F.ALL : F.STAR)) return;
      // One corner of the crystal continues into a blocked rock face.
      // Never exchange that cell's original collision for a breakable foot.
      if (foot && !(grid.flag(bed) & F.ALL)) feet.push([a, b]);
      else if (foot && !(k === 133 && i === 2 && j === 3)) return;
      cells.push([a, b]);
      cols[i].unshift(t);
    }
    for (const p of cells) occupied.add(index(...p));
    pieces.push({ model: 'scenery', style, cells, feet, cols, anchor: feet[0], w, depth, high,
      interior: true, foundation: true, preserveLane: true, onLedge: cropped, keepBed: cropped,
      x: x + (w - 1) / 2, y: y + h - (depth + 1) / 2 });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = grid.tile(x, y, 2) - offset;
    if (k === 133) claim(x, y, k, 3, 5, 2, 'amberHeart', 6.66);
    if (k === 174) claim(x, y, k, 2, 2, 1, 'sealTable', 1.23);
    if (k === 172 && x === grid.w - 1) claim(x, y, k, 1, 3, 1, 'pod', 2.8);
    if (k === 168 && grid.h - y < 3) claim(x, y, k, 2, grid.h - y, 1, 'pod', 2.8, true);
  }
}

export function webTread(grid, x, y, tile) {
  const k = tile & 255;
  if (k < 5 || k > 23 || k % 8 < 5 || grid.tileset.tileset_names[5 + (tile >> 8)] !== 'do5') return false;
  const left = x - (k % 8 - 5), top = y - (k >> 3);
  if (left < 0 || top < 0 || left + 3 > grid.w || top + 3 > grid.h) return false;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    if (grid.tile(left + i, top + j, 2) !== tile - k + 5 + j * 8 + i ||
        !grid.anyPassable(left + i, top + j)) return false;
  }
  return true;
}

// The web lies across a level passage. Raise the strands a few centimetres
// while leaving the seams at floor level and the original walking plane intact.
export function webFloor(buf, [u, v, right, end], shade, x, z, size, y) {
  const heights = [0, 0.052, 0.021, 0.075, 0.029, 0.049, 0];
  for (let j = 0; j < heights.length - 1; j++) {
    const a = j / 6, b = (j + 1) / 6, lo = y + heights[j], hi = y + heights[j + 1];
    const slope = (lo - hi) * 6 / size, len = Math.hypot(1, slope);
    const light = t => [shade[0] + (shade[1] - shade[0]) * t, shade[3] + (shade[2] - shade[3]) * t];
    const [nw, ne] = light(a), [sw, se] = light(b);
    buf.quad([[x, lo, z + a * size], [x, hi, z + b * size], [x + size, hi, z + b * size], [x + size, lo, z + a * size]],
      [u, v + a * (end - v), right, v + b * (end - v)], [nw, sw, se, ne], [0, 1 / len, slope / len]);
  }
}

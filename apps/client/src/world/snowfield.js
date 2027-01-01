import { F, isWallType, isWater } from './tiles.js';

export const snowfield = 'ウィンターベル (6)';

// The same source edges are also used for cliff walls and directional
// barriers. Only the unblocked snow cover belongs on the walking surface.
export function snowCover(sheet, tile, flags) {
  if (sheet !== snowfield || flags & (F.ALL | F.STAR)) return false;
  const k = tile & 255;
  return k >= 128 && k <= 164 && k % 8 < 5;
}

const small = new Map([
  [44, ['winterShrub', 0.78]], [126, ['iceGrass', 0.38]], [127, ['iceGrass', 0.27]],
  [168, ['frostTor', 1.48]], [169, ['frostTor', 1.86]], [181, ['frostTor', 1.19]],
  [182, ['frostTor', 0.94]], [190, ['frostTor', 0.89]], [235, ['snowCub', 1.18]],
  [240, ['frostTor', 0.6]], [241, ['frostTor', 0.89]], [242, ['frostTor', 0.89]],
]);

export function torHeight(k) {
  return k === 166 ? 2.17 : k === 183 ? 1.94 : small.get(k)[1];
}

export function snowfieldPieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(snowfield, 5);
  if (layer < 5) return;
  const offset = (layer - 5) * 256;
  const frame = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(x + grid.w * y)) return -1;
    const t = grid.tile(x, y, 2);
    return t && t >> 8 === layer - 5 ? t - offset : -1;
  };

  // Only the painted foot owns collision. An upper row can be drawn
  // across the water, another ledge or a passage in front of the trunk.
  function place(x, y, style, high, rows, first, last = first, pose = rows[0][0]) {
    const w = rows[0].length, cells = [], feet = [], cols = rows[0].map(() => []);
    const cave = style === 'iceCave', arch = cave || style === 'glacierArch';
    let raised = false;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const k = rows[j][i], a = x + i, b = y + j;
      if (k === null) continue;
      if (frame(a, b) !== k) return false;
      const foot = j >= first && j <= last && (!arch || i === 0 || i === w - 1);
      const t = offset + k, flags = grid.flag(t) & (F.STAR | F.ALL);
      if (foot) {
        const loose = style === 'iceGrass';
        if (loose ? flags || !grid.anyPassable(a, b) : flags !== F.ALL) return false;
        const lower = grid.tile(a, b, 1) || grid.tile(a, b, 0);
        if (isWallType(lower)) return false;
        raised ||= loose || isWater(lower) || !lower;
        feet.push([a, b]);
      } else if (cave && j === 0) {
        // The rock behind the transfer is a blocked map edge, not another lane.
        if (flags !== F.ALL) return false;
      } else if (arch && i > 0 && i < w - 1 && flags !== F.STAR && (flags || !grid.anyPassable(a, b))) return false;
      cells.push([a, b]);
      cols[i].unshift(t);
    }
    for (const [a, b] of cells) occupied.add(a + grid.w * b);
    pieces.push({ style, pose, model: 'scenery', interior: true, high, w, depth: last - first + 1,
      x: x + (w - 1) / 2, y: y + (first + last) / 2, anchor: feet[0], cells, feet, cols,
      preserveLane: true, flatBase: !raised, foundation: !raised, keepBed: cave || raised, onLedge: raised });
    return true;
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0) continue;
    if (k === 177) place(x - 1, y, 'glacierArch', 5.86, [
      [null, 177, 178, 179, 180], [184, 185, 186, 187, 188], [192, 193, 194, 195, 196],
      [200, 201, 202, 203, 204], [208, 209, 210, 211, 212],
    ], 1, 4, k);
    else if (k === 66) place(x, y, 'rimeStump', 1.96, [[66], [74], [82], [90]], 3);
    else if (k === 98) place(x, y, 'rimeStump', 3.52, [[98], [106], [114], [82], [90]], 4);
    else if (k === 220) place(x, y, 'rockWindow', 4.59, [
      [220, 221, 222], [228, 229, 230], [236, 237, 238], [244, 245, 246],
    ], 3);
    else if (k === 216) {
      if (!place(x, y, 'serac', 3.8, [[216, 217], [224, 225], [232, 233]], 0, 2) &&
          y === grid.h - 1) place(x, y, 'serac', 1.6, [[216, 217]], 0, 0, 217);
    } else if (k === 218) place(x, y, 'serac', 2.49, [[218, 219], [226, 227]], 1);
    else if (k === 243) place(x, y, 'snowHat', 3.23, [[243], [251]], 1);
    else if (k === 166) place(x, y, 'frostTor', torHeight(k), [[166, 167], [174, 175]], 1);
    else if (k === 183) place(x, y, 'frostTor', torHeight(k), [[183], [191]], 1);
    else if (k === 205) place(x - 1, y, 'iceCave', 4.42, [[153, 205, 153], [161, 213, 161]], 1, 1, k);
    else if (small.has(k)) place(x, y, ...small.get(k), [[k]], 0);
  }
}

import { F, isA2, isWallSide, isWater } from './tiles.js';

// Both sheets contain markers, but only the second has single-tile
// bouquets. Keep the original sheet IDs independent of the B–E slot.
export const carved = '7bfeb8dd28879fdd8390d864b296480b_ae32b1ea7fe24e2e707a3c418333fbae';
const flowers = '835ec206312dc739d38b7f855ed385f7_543d8933d1ddd4e0e18f0a5695d36036';
const dream = '少女の悪夢';
export const memorialSheet = name => name === carved || name === flowers || name === dream;
const mask = F.ALL | F.STAR;
const floral = new Set([0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 16, 17, 18]);

// A drawing can extend above another floor or an existing wall. Only
// the lower blocked rows participate in passage and ground support.
export function memorialPieces(grid, pieces, occupied) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  if (!names.some(memorialSheet)) return;
  function place(x, y, style, width, height, depth, sheet) {
    if (x + width > w || y + height > h) return;
    const top = grid.tile(x, y, 2), cells = [], feet = [], cols = [];
    for (let i = 0; i < width; i++) {
      const col = [];
      for (let j = height - 1; j >= 0; j--) {
        const a = x + i, b = y + j, t = top + i + j * 8;
        const foot = j >= height - depth, bed = grid.tile(a, b, 0);
        const inset = sheet === dream && !foot && (bed === 1569 || isWallSide(bed)) &&
          (grid.flag(bed) & mask) === F.ALL && (grid.flag(t) & mask) === F.ALL;
        if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== t ||
            (!inset && (grid.flag(t) & mask) !== (foot ? F.ALL : F.STAR)) || grid.tile(a, b, 1)) return;
        if (style === 'frostPane') {
          if (!isWater(bed) && !isA2(bed)) return;
        } else if (sheet === dream ? !bed || foot && (grid.flag(bed) & mask) : !isA2(bed)) return;
        const cell = [a, b];
        cells.push(cell);
        if (foot) feet.push(cell);
        col.push(t);
      }
      cols.push(col);
    }
    for (const [a, b] of cells) occupied.add(a + b * w);
    pieces.push({ style, model: 'scenery', w: width, depth, pose: top & 255,
      x: x + (width - 1) / 2, y: y + height - (depth + 1) / 2,
      feet, anchor: feet[0], cells, cols, foundation: true, preserveLane: true, memorial: true });
  }
  // The gallows drawing has a passable lower half cut into a blocked
  // platform. Mount its frame on the lip, keeping that opening clear.
  function ledge(x, y, t, style, height) {
    if (y + height > h) return;
    const cells = [];
    for (let j = 0; j < height; j++) {
      const row = y + j, tile = t + j * 8, bed = grid.tile(x, row, 0);
      if (occupied.has(x + row * w) || grid.tile(x, row, 2) !== tile ||
          grid.tile(x, row, 1) || (grid.flag(tile) & mask) !== (j ? 0 : F.ALL) ||
          bed !== (height === 1 ? 1561 : 1545) || (grid.flag(bed) & mask) !== F.ALL) return;
      cells.push([x, row]);
    }
    for (const [a, b] of cells) occupied.add(a + b * w);
    pieces.push({ style, model: 'scenery', x, y, w: 1, depth: 1, pose: t & 255,
      feet: [cells[0]], anchor: cells[0], cells, cols: [height === 1 ? [t] : [t + 8, t]],
      onLedge: true, keepBed: true, preserveLane: true, memorial: true });
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || occupied.has(x + y * w)) continue;
    const sheet = names[5 + (t >> 8)], k = t & 255;
    if (sheet === carved) {
      // One graveyard uses star caps, the other blocks both cells.
      // Never synthesize a monument from the blank side of this 10×8 sheet.
      if (k === 23) place(x, y, 'votiveStone', 1, 1, 1, sheet);
      else if (k < 64 && k % 16 < 8 || [128, 129, 176, 177].includes(k))
        place(x, y, 'carvedMarker', 1, 2, grid.flag(t) & F.STAR ? 1 : 2, sheet);
      else if (k === 144 || k === 169) place(x, y, 'chippedMarker', 1, 1, 1, sheet);
    } else if (sheet === flowers) {
      if (k === 13) place(x, y, 'timberCross', 1, 3, 1, sheet);
      if (floral.has(k)) place(x, y, [3, 4, 5, 11].includes(k) ? 'timberCross' : 'flowerMarker', 1, 1, 1, sheet);
    } else if (sheet === dream) {
      if (k === 20) place(x, y, 'skullHeap', 1, 1, 1, sheet);
      if (k === 28) place(x, y, 'boneHeap', 1, 2, grid.flag(grid.tile(x, y, 0)) & mask ? 1 : 2, sheet);
      if (k === 78 || k === 79) place(x, y, 'sinewPillar', 1, 2, 1, sheet);
      if (k === 118) place(x, y, 'heartMass', 1, 2, 2, sheet);
      if (k === 94) ledge(x, y, t, 'boundBook', 1);
      if (k === 128 || k === 130) ledge(x, y, t, 'gallowsFrame', 2);
      if (k >= 146 && k <= 148) place(x, y, 'frostPane', 1, 2, 2, sheet);
      if ([165, 179, 180, 181].includes(k)) place(x, y, 'maskPillar', 1, 2, 1, sheet);
      if (k === 212) place(x, y, 'labConsole', 2, 2, 1, sheet);
      if (k === 224) place(x, y, 'rootNest', 4, 4, 2, sheet);
      if (k === 244) place(x, y, 'rootMat', 4, 2, 1, sheet);
    }
  }
}

import { F } from './tiles.js';

// Original elevations, north to south. A number starts a continuous
// course. Explicit rows have repeated bays or gaps for another drawing.
const windows = [176, 177, 178, 179, 180, 181, 178, 179, 180, 181, 178, 179, 180, 181, 180, 181, 182, 183];
const elevations = [
  ['B', 5, [195, 203, 211, 219, 227, 235, 243, 251], 2],
  ['B', 9, [...Array.from({ length: 6 }, (_, j) =>
    Array.from({ length: 9 }, (_, k) => (k === 8 ? 184 : 128 + k) + j * 8)),
  [176, 177, 178, 179, 180, 181, 182, 177, 177], [null, 185, 186, 187, 188, 189, 190, null, null]], 3],
  ['C', 4, [84, 92, 100, 108, 116, 124], 2, 'log'],
  ['C', 6, [[48, 49, 50, 51, null, null], 56, 64, 72], 2, 'log'],
  ['C', 4, [80, 88, 96, 104, 112], 2],
  ['C', 5, [232, 240, 248], 2],
  ['C', 5, [168, 176, 184, 192, 200, 208, 216, 224], 3, 'log'],
  ['C', 3, [181, 189, 197, 205, [229, 153, 231], [237, 161, 239]], 3, 'log'],
  ['C', 6, [0, 8, 16, 24, 32, 40], 2],
  ['C', 8, [128, 136, 144, 152, 160, [null, null, null, null, null, 173, 174, 175]], 2, 'log'],
  ['C', 8, [128, 136, 144, 152, 160], 2, 'log'],
  ['D', 4, [128, 136, 144, 152, 160], 2, 'thatch'],
  ['D', 4, [208, 216, 224, 232, 240], 2, 'thatch'],
  ['D', 4, [212, 220, 228, 236, 244, 252], 3, 'thatch'],
  ['D', 6, [48, 56, 64, 72, 80], 2],
  ['D', 8, [88, 96, 104, 112, 120], 2],
  ['D', 18, [[168, 169, 170, 171, 172, 173, 170, 170, 170, 173, 170, 171, 172, 173, 172, 173, 174, 175],
    ...[0, 8, 16, 24].map(n => windows.map(k => k + n))], 2, 'thatch'],
];

export function villageRoofs(grid, panels, eligible) {
  const tips = new Set();
  const { w, h, tileset: { tileset_names: names } } = grid;
  const timber = names.indexOf('Rural_TileC', 5);
  if (timber < 5) return tips;
  for (const [sheet, width, rows, wallRows, roof = 'shingle'] of elevations) {
    const layer = names.indexOf('Rural_Tile' + sheet, 5);
    if (layer < 5) continue;
    const base = (layer - 5) * 256;
    const tile = (j, col) => Array.isArray(rows[j]) ? rows[j][col] : rows[j] + col;
    for (let y = 0; y < h; y++) next: for (let x = 0; x + width <= w; x++) {
      if (grid.tile(x, y, 2) !== base + tile(0, 0)) continue;
      // One cottage stops at the south cliff, just above the door.
      const height = sheet === 'D' && rows[0] === 128 && y + 3 < h &&
        Array.from({ length: width }, (_, u) => x + u).every(a =>
          !grid.tile(a, y + 3, 2) && grid.tile(a, y + 3, 0) >= 5888) ? 3 : rows.length;
      if (y + height > h) continue;
      const cells = [], overhang = [], front = [];
      let north = h, south = 0;
      for (let col = 0; col < width; col++) for (let j = 0; j < height; j++) {
        const k = tile(j, col);
        if (k === null) continue;
        const a = x + col, b = y + j, i = b * w + a;
        if (grid.tile(a, b, 2) !== base + k || panels.has(i)) continue next;
        // Keep the actual walking lanes, even the one-tile door recess.
        if (grid.flag(base + k) & F.STAR || grid.anyPassable(a, b)) overhang.push(i);
        else {
          if (!eligible(i)) continue next;
          cells.push(i);
          north = Math.min(north, b);
          south = Math.max(south, b);
          front[col] = i;
        }
      }
      if (!cells.length) continue;
      for (const i of overhang) tips.add(i);
      const run = { rural: roof, layer, timber, cells, art: new Set(cells), wallRows, side: (timber - 5) * 256 + 192 };
      const along = width >= 6, span = (along ? south - north + 1 : width) / 2;
      for (const i of cells) {
        const col = i % w - x;
        const middle = span - (along ? Math.floor(i / w) - north : col);
        const rise = t => 0.12 + (span - Math.abs(t - middle)) * Math.min(1.06, 2.85 / span);
        let last = rows.length - 1;
        while (last && tile(last, col) === null) last--;
        // Keep the steps flat on the ground in front of the hall.
        if (sheet === 'B' && width === 9) last = 6;
        if (sheet === 'C' && width === 8) last = 4;
        const faces = Array.from({ length: wallRows }, (_, j) => base + tile(last - j, col));
        panels.set(i, { run, middle, rise, along, front: front[col], faces });
      }
    }
  }
  return tips;
}

const stands = [
  ['smithStand', 53, 3, 4], ['fruitStand', 48, 3, 4], ['bakerStand', 51, 2, 4],
  ['vineRack', 80, 1, 3], ['vineRack', 81, 1, 3], ['vineRack', 82, 1, 3], ['vineRack', 83, 1, 3],
  ['strawRack', 84, 1, 3], ['strawRack', 85, 1, 3], ['strawRack', 86, 1, 3], ['strawRack', 87, 1, 3],
  ['holdCask', 104, 1, 3], ['holdCask', 105, 1, 3], ['holdCask', 106, 1, 3],
  ['vineRack', 107, 2, 3],
];

export function villageMarket(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  const fence = names.indexOf('Rural_TileC', 5);
  const sign = names.indexOf('Rural_TileD', 5);
  if (fence >= 5 || sign >= 5) for (let y = 0; y < grid.h; y++) next: for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), i = x + grid.w * y;
    if (!t || occupied.has(i)) continue;
    if (fence === 5 + (t >> 8) && [52, 53].includes(t & 255) && !grid.anyPassable(x, y)) {
      occupied.add(i);
      const cells = [[x, y]];
      pieces.push({ style: 'pastureRail', model: 'scenery', x, y, w: 1, depth: 1,
        cells, feet: cells, cols: [[t]], foundation: true, village: true });
    }
    if (sign !== 5 + (t >> 8) || (t & 255) !== 150 || x + 2 > grid.w || y + 3 > grid.h) continue;
    const cells = [], cols = [[], []];
    for (let u = 0; u < 2; u++) for (let j = 0; j < 3; j++) {
      const a = x + u, b = y + j, k = grid.tile(a, b, 2);
      if (k !== t + u + j * 8 || !(grid.flag(k) & F.STAR) || occupied.has(a + b * grid.w)) continue next;
      cols[u].push(k);
      cells.push([a, b]);
    }
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style: 'waysideCross', model: 'scenery', x: x + 0.5, y: y + 2, w: 2, depth: 1,
      cells, feet: [[x, y + 2]], cols, preserveLane: true, keepBed: true, onLedge: true });
  }
  const slot = names.indexOf('Rural_TileB', 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  for (const [style, first, w, h] of stands) {
    for (let y = 0; y + h <= grid.h; y++) next: for (let x = 0; x + w <= grid.w; x++) {
      if (grid.tile(x, y, 2) !== base + first) continue;
      const cells = [], feet = [], cols = [];
      const booth = h === 4;
      for (let u = 0; u < w; u++) {
        const col = [];
        for (let v = 0; v < h; v++) {
          const a = x + u, b = y + v, t = grid.tile(a, b, 2);
          if (t !== base + first + u + v * 8 || occupied.has(a + b * grid.w)) continue next;
          const foot = !booth || v >= 2;
          if (foot && (grid.anyPassable(a, b) || grid.flag(t) & F.STAR)) continue next;
          cells.push([a, b]);
          if (foot) feet.push([a, b]);
          col.push(t);
        }
        cols.push(col);
      }
      for (const [a, b] of cells) occupied.add(a + b * grid.w);
      const depth = booth ? 2 : h;
      pieces.push({ style, model: booth ? undefined : 'scenery', cells, cols, feet, w, depth,
        x: x + (w - 1) / 2, y: y + h - (depth + 1) / 2, pose: first, preserveLane: true,
        foundation: true, village: true });
    }
  }
}

// The painted canopy often crosses an unrelated higher terrace.
// Only the socket and the furniture at its foot belong to this prop.
export function beachParasols(grid, offset, pieces, occupied) {
  for (let y = 0; y + 4 <= grid.h; y++) next: for (let x = 0; x + 3 <= grid.w; x++) {
    if (grid.tile(x, y, 2) !== offset + 131) continue;
    const pose = grid.tile(x, y + 2, 2) - offset;
    const skirt = pose === 151 ? [151, 148, 147] : pose === 150 ? [150, 148, 150] : [null, 148, null];
    const pattern = [[131, 132, 133], [139, 140, 141], skirt, skirt[0] ? [142, 134, 135] : [null, 147, null]];
    const cells = [], cols = [[], [], []];
    for (let j = 0; j < 4; j++) for (let u = 0; u < 3; u++) {
      const a = x + u, b = y + j, t = grid.tile(a, b, 2), k = pattern[j][u];
      if (k === null) continue;
      if (t !== offset + k || occupied.has(a + b * grid.w)) continue next;
      cells.push([a, b]);
      cols[u].push(t);
    }
    const anchor = [x + 1, y + 3];
    const ledge = grid.tile(...anchor, 0) >= 5888;
    const open = grid.anyPassable(...anchor);
    const feet = [anchor];
    if (pose === 151 && !grid.anyPassable(x + 2, y + 2)) feet.push([x + 2, y + 2]);
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style: 'beachParasol', model: 'scenery', cells, cols, feet, anchor, w: 3, depth: 1,
      x: x + 1, y: y + 3, preserveLane: true, keepBed: ledge, onLedge: ledge, openEnd: open, foundation: true,
      pose: skirt[0] || 147 });
  }
}

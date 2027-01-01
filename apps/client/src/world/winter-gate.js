import { isWallSide, wallMiddleTile, autotileKind } from './tiles.js';

// Four columns between the towers are passable. The upper portion of the
// ornament and the painted shadow are assembled from through events.
// A different page (including a sealed entrance) still owns its art.
const hanging = [19, 20, 21, 22, 27, 28, 29, 30, 35, 36, 37, 38, 43, 44, 45, 46, 52, 53, 60, 61];
const painted = [12, 13, 20, 21, 54, 59, 60, 62];
export const bellFrame = t => hanging.includes(t & 255);
const shadow = [67, 68, 69, 70, 75, 76, 77, 78, 84, 85];
export const bellShadow = t => shadow.includes(t & 255);

export function rampartBlock(sheet, tile) {
  if (sheet === 'ウィンターベル (7)') {
    // Unpaired buttresses and partial shafts between complete turrets.
    // A fitted crown takes priority and keeps its own roof and trim.
    return [176, 184, 192, 200, 208, 237, 238, 240, 241, 248, 249].includes(tile & 255);
  }
  if (sheet === '雪国 (1)') {
    // The masonry strips also appear without a matching turret. A
    // complete turret gets its own windows and roof before this pass.
    return [41, 49, 57, 64, 65, 72, 73, 80, 81, 165, 166, 172, 173, 174, 181, 182,
      184, 185, 189, 190, 192, 193, 197, 200, 201, 205, 221, 222, 229, 230, 238, 239].includes(tile & 255);
  }
  return sheet === 'ウィンターベル (1)' &&
    [56, 59, 60, 64, 67, 68, 72, 75, 76, 80, 83, 84].includes(tile & 255);
}

// The snow-covered booth has two rows of walls and a recessed entry.
// Keep the opening out of the panel set, even when the adjacent towers
// would otherwise combine with the booth into a single mass.
function gateBooths(grid, panels, eligible, layer) {
  const slot = grid.tileset.tileset_names.indexOf('ウィンターベル (7)', 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256, { w, h } = grid;
  for (let y = 0; y + 2 < h; y++) for (let x = 0; x + 2 < w; x++) {
    if (grid.tile(x, y, 2) !== offset + 128) continue;
    const cells = [];
    for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) {
      const i = x + u + (y + v) * w;
      if (grid.tile(x + u, y + v, 2) !== offset + 128 + v * 8 + u ||
          panels.has(i) || !eligible(i, false) || grid.anyPassable(x + u, y + v)) continue;
      cells.push(i);
    }
    if (cells.length !== 8 || grid.tile(x + 1, y + 2, 2) !== offset + 145 ||
        !grid.anyPassable(x + 1, y + 2)) continue;
    const run = { cells, snowHouse: true, booth: true, layer, side: offset + 131, art: new Set(cells), wallRows: 2 };
    for (const i of cells) {
      const middle = x + 1.5 - i % w;
      panels.set(i, { run, middle, rise: t => 0.16 + (1.5 - Math.abs(t - middle)) * 0.84, along: false });
    }
  }
}

// Repeated snow slopes can cross several kinds of wall on their way
// to the street. Start at the last row and require both original eaves,
// the intervening slope courses and the crest. The western map boundary
// clips two columns off one of the houses.
export function snowHouses(grid, panels, eligible) {
  const layer = grid.tileset.tileset_names.indexOf('ウィンターベル (1)', 5);
  const tips = new Set();
  if (layer < 5) return tips;
  gateBooths(grid, panels, eligible, layer);
  const base = (layer - 5) * 256, { w, h } = grid;
  const frame = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const idx = (x, y) => x + w * y;
  for (let y = 3; y + 2 < h; y++) for (let x = 0; x + 2 < w; x++) {
    if (frame(x, y) !== 26 || x === 1) continue;
    const columns = x ? [-2, -1, 0, 1, 2] : [0, 1, 2];
    const row = (r, middle, skip = false) => columns.every(d => skip && !d || frame(x + d, r) === middle + d);
    if (!row(y, 26) || !row(y + 1, 34, true) || !row(y + 2, 42, true)) continue;
    let back = y - 1;
    while (back > 2 && columns.every(d => frame(x + d, back) === (Math.abs(d) === 2 ? 26 : 18) + d ||
        !d && frame(x, back) === 10)) back--;
    if (!row(back, 18) || !row(back - 1, 10) ||
        !columns.every(d => Math.abs(d) === 2 || frame(x + d, back - 2) === 2 + d)) continue;
    const cells = [], caps = [], art = new Set();
    let side = 0;
    for (const d of columns) {
      const a = x + d;
      if (Math.abs(d) < 2) caps.push(idx(a, back - 2));
      for (let r = back - 1; r <= y + 2; r++) {
        const i = idx(a, r), tile = grid.tile(a, r, 0);
        if (isWallSide(tile)) side = wallMiddleTile(autotileKind(tile));
        if (r <= y || d || frame(a, r) === 34) art.add(i);
        if (r === back - 1 && Math.abs(d) === 2) caps.push(i);
        else if (!grid.anyPassable(a, r) || r > y && isWallSide(tile) && eligible(i, true)) cells.push(i);
      }
      // Keep the window, vine or tree in front of the wall. Its overlay
      // is independent of the original snow drawing.
      const end = grid.tile(a, y + 2, 0);
      for (let r = y + 3; r < h && isWallSide(end) && autotileKind(grid.tile(a, r, 0)) === autotileKind(end); r++) {
        const i = idx(a, r);
        if (panels.has(i) || !eligible(i, true)) break;
        cells.push(i);
      }
    }
    if (!side || cells.some(i => panels.has(i) || !eligible(i, false)) ||
        columns.some(d => !cells.includes(idx(x + d, y)))) continue;
    const run = { cells, snowHouse: true, layer, side, art, wallRows: 3 };
    for (const i of cells) {
      const middle = x + 0.5 - i % w;
      const rise = t => 0.16 + (2.5 - Math.abs(t - middle)) * 0.815;
      panels.set(i, { run, middle, rise, along: false });
    }
    for (const i of caps) tips.add(i);
  }
  return tips;
}

const figures = new Set([2, 3, 4, 5, 10, 11, 12, 13, 18, 19, 20, 21]);
export const snowFrame = (names, t) => names?.[5 + (t >> 8)] === '雪国 (4)' && figures.has(t & 255);

// Several figures stand in front of trees. All six parts are independent
// inert events, so never consume a map tile or clear the ground under one.
export function snowEvents(grid, events, pieces, overlays) {
  if (!events) return;
  for (const [corner, p] of events) {
    const first = p.tile & 255;
    if (!p.snow || first !== 2 && first !== 4) continue;
    const x = corner % grid.w, y = Math.floor(corner / grid.w);
    if (!grid.valid(x, y + 2)) continue;
    const w = x + 1 === grid.w ? 1 : 2;
    const cells = [], cols = [], pages = [];
    for (let i = 0; i < w; i++) {
      cols.push([]);
      for (let j = 2; j >= 0; j--) {
        const page = events.get(corner + i + j * grid.w);
        const tile = p.tile + i + j * 8;
        cols[i].push(tile);
        if (page?.snow && page.tile === tile) {
          cells.push([x + i, y + j]);
          pages.push({ ...page, x: x + i, y: y + j });
        }
      }
    }
    // One lower corner is covered by an authored tree. Require both
    // head rows and the other foot before allowing that specific crop.
    const cover = grid.tile(x + 1, y + 2, 2);
    const cropped = first === 4 && w === 2 && pages.length === 5 &&
      (cover & 255) === 17 && grid.tileset.tileset_names[5 + (cover >> 8)] === '雪国 (2)' &&
      !events.has(corner + 1 + 2 * grid.w) &&
      pages.every(page => page.tile !== p.tile + 17);
    if (!cropped && pages.length !== w * 3) continue;
    overlays.push(...pages);
    pieces.push({ style: first === 2 ? 'snowCap' : 'snowHat', model: 'scenery', w, depth: 2,
      x: x + (w - 1) / 2, y: y + 1.5, feet: cells.filter(([, b]) => b === y + 2), cells, cols, pages });
  }
}

export function winterBells(grid, offset, events, pieces, occupied, overlays) {
  if (!events?.size) return;
  for (const [corner, p] of events) {
    if (p.tile !== offset + 19 || !p.overhead) continue;
    const x = corner % grid.w, y = Math.floor(corner / grid.w) - 1;
    if (!grid.valid(x - 1, y) || !grid.valid(x + 4, y + 9)) continue;
    const cell = t => [x + t % 8 - 3, y + (t >> 3) - 1];
    const key = ([a, b]) => a + b * grid.w;
    const tiles = painted.map(cell);
    if (tiles.some(([a, b], i) => grid.tile(a, b, 2) !== offset + painted[i])) continue;
    const pages = hanging.map(t => events.get(key(cell(t))));
    if (pages.some((page, i) => !page?.overhead || page.tile !== offset + hanging[i])) continue;
    const row = y + 9;
    if (grid.tile(x - 1, row, 2) !== offset + 82 || grid.tile(x + 4, row, 2) !== offset + 87) continue;
    const feet = Array.from({ length: 4 }, (_, i) => [x + i, row]);
    if (!feet.every(([a, b]) => grid.anyPassable(a, b))) continue;
    // The black perspective shadow reads as a pit on the street. Replace
    // it only as a complete set, together with the matching bell.
    const lower = shadow.map(t => events.get(key(cell(t))));
    if (lower.every((page, i) => page?.shadow && page.tile === offset + shadow[i]) &&
        [83, 86].every(t => grid.tile(...cell(t), 2) === offset + t)) {
      overlays.push(...lower);
      tiles.push(cell(83), cell(86));
    }
    for (const point of tiles) occupied.add(key(point));
    overlays.push(...pages);
    // Damage sampling reads these original columns from bottom to top.
    const cols = feet.map((_, i) => Array.from({ length: 6 }, (_, j) => {
      const frame = 59 + i - 8 * j;
      return hanging.includes(frame) || painted.includes(frame) ? offset + frame : 0;
    }));
    pieces.push({ style: 'gateBell', model: 'scenery', w: 4, depth: 1, x: x + 1.5, y: row,
      cells: tiles, cols, feet, supports: [[x - 1, row], [x + 4, row]] });
  }
}

// Gatehouse turrets straddle the two halves of the sheet. Follow the
// original footprint and stop at any opening or hand-set elevation.
export function winterTowers(grid, panels, eligible) {
  const sheet = grid.tileset.tileset_names.indexOf('雪国 (1)', 5);
  if (sheet < 5) return;
  const offset = (sheet - 5) * 256, { w, h } = grid;
  for (let y = 7; y < h; y++) for (let x = 0; x + 2 < w; x++) {
    const first = grid.tile(x, y, 2) - offset;
    if (first !== 80 && first !== 87) continue;
    const foot = first === 80 ? [80, 81, 82] : [87, 208, 209];
    const cells = [];
    for (let j = 0; j < 8; j++) for (let u = 0; u < 3; u++) {
      const k = x + u + (y - j) * w;
      if (grid.tile(x + u, y - j, 2) === offset + foot[u] - 8 * j &&
          !panels.has(k) && eligible(k) && !grid.anyPassable(x + u, y - j)) cells.push(k);
    }
    if (cells.length !== 24) continue;
    const run = { cells, winter: true, wallRows: 6 };
    for (const k of cells) {
      const middle = 1.5 - (k % w - x);
      const rise = t => 0.15 + (1.5 - Math.abs(t - middle)) * 1.17;
      panels.set(k, { run, along: false, tile: offset + 17, side: offset + 57, middle, rise });
    }
  }
}

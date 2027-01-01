import { F, isWallSide, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const dome = 'オックス・ウォード', college = 'オックス・ウォード (2)', quad = 'オックス・ウォード (3)';
const shelves = '本棚', dormer = 'ラドウィッジ下層';

export function academySheet(sheet) {
  return sheet === dome || sheet === college || sheet === quad || sheet === shelves || sheet === dormer;
}

// The transparent centres of the arch and the empty space beside the
// inn signs are also painted on their own to mark walkable lanes.
export function academyMargin(grid, x, y, t) {
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if ((sheet === quad && k === 189 || sheet === dormer && k === 133) && grid.anyPassable(x, y))
    return 'transparent academy passage';
}

function rotunda(grid, pieces, occupied) {
  const { at, stamp } = tileDrawing(grid, pieces, occupied, dome, 'academy');
  // The last sliver is on the other half of the atlas. Below the drum
  // the map omits the corners, leaving two small runs of painted fringe.
  const pattern = Array.from({ length: 12 }, (_, j) => Array.from({ length: 9 }, (_, i) => {
    if (i === 8) return j && j < 10 ? 128 + j * 8 : null;
    if (j === 10 && !i || j === 11 && ![1, 2, 6, 7].includes(i)) return null;
    return j * 8 + i;
  }));
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (at(x, y) !== 0 || grid.anyPassable(x + 4, y + 6) ||
        isWallType(grid.tile(x + 4, y + 6, 0)) || !stamp(x, y, pattern, 'academyDome', 10.32, 0.71, { depth: 7 })) continue;
    const p = pieces.at(-1);
    // Rear courses are the street wall. Neither they nor the passable
    // corners of the drawing should become part of the drum's collision.
    p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b) && !isWallType(grid.tile(a, b, 0)));
    p.anchor = p.feet[0];
    p.x = x + 3.82;
    p.y = y + 6.14;
    p.flatBase = true;
  }
}

function gatehouse(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, college, 'academy');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 193) {
      // The bars really are closed across the whole last row.
      if (rect(x, y, k, 7, 8, 'academyGate', 10.46, 0.695)) pieces.at(-1).flatBase = true;
      continue;
    }
    const pier = k === 3;
    if (!pier && (k < 8 || k > 10)) continue;
    const w = pier ? 2 : 1, h = pier ? 3 : 2;
    const foot = y + h;
    if (at(x, foot) !== k + h * 8 || pier && at(x + 1, foot) !== 28 || grid.anyPassable(x, foot)) continue;
    if (!rect(x, y, k, w, h, pier ? 'academyCap' : 'academySpike',
      pier ? 1.48 : 1.42, 0.66, { onLedge: true })) continue;
    // The body is already a breakable district wall. Move the raised
    // detail to that wall and keep the star-tile lane below it clear.
    const p = pieces.at(-1);
    p.feet = p.feet.map(([a]) => [a, foot]);
    p.anchor = p.feet[0];
    p.y = foot;
  }
}

function courtyard(grid, pieces, occupied) {
  const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, quad, 'academy');
  const tower = [131, 139, 147, 163, 72, 80].map(k => [k, k + 1, k + 2, k + 3, k + 4]);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 131 && stamp(x, y, tower, 'academyTower', 10.73, 0.72, { depth: 4 }))
      pieces.at(-1).flatBase = true;
    if (k === 133 && rect(x, y, 133, 1, 5, 'academyColumn', 8.68, 0.68, { depth: 3 }))
      pieces.at(-1).flatBase = true;
    if (k === 171 && rect(x, y, 171, 5, 6, 'academyArch', 7.62, 0.63)) {
      const p = pieces.at(-1);
      p.feet = [p.feet[0], p.feet[4]];
      p.flatBase = true;
    }
  }
}

function library(grid, pieces, occupied, events, overlays) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, shelves, 'academy');
  const base = (grid.tileset.tileset_names.indexOf(shelves, 5) - 5) * 256;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 38 || k === 39) {
      const depth = isWallSide(grid.tile(x, y, 0)) ? 2 : 3;
      rect(x, y, k, 1, 3, 'academyCase', 3, 0.68, { depth });
    } else if (k === 6 || k === 7 || k === 23)
      rect(x, y, k, 1, 1, 'academyCase', 3, 0.68);
    else if ([0, 3, 4, 5, 16, 17, 18, 20, 21, 32, 48, 52, 53].includes(k)) {
      if (rect(x, y, k, 1, 2, 'academyCase', 3, 0.68)) continue;
      // In the archive, an active tile event supplies the lower shelves.
      // A missing or changed page must still draw and interact normally.
      if (![0, 16, 32, 48].includes(k) || !grid.valid(x, y + 1)) continue;
      const i = x + (y + 1) * grid.w, e = events?.get(i);
      if (!e || e.overhead || e.structure || e.shadow || e.snow || ![8, 24].includes(e.tile - base) ||
          occupied.has(i) || grid.tile(x, y + 1, 2)) continue;
      if (!rect(x, y, k, 1, 1, 'academyCase', 3, 0.68)) continue;
      const p = pieces.at(-1);
      p.y++;
      p.anchor = [x, p.y];
      p.feet = [p.anchor];
      p.cols[0].unshift(e.tile);
      p.pages = [{ ...e, x, y: p.y }];
      overlays.push(e);
    }
  }
}

function gables(grid, pieces, occupied, apron) {
  const { at, stamp } = tileDrawing(grid, pieces, occupied, dormer, 'academy');
  // In the town, a solid dormer sometimes supplies the only pixels over
  // a gap in the tiles below. Continue the same street or roof beneath
  // those cells so breaking the frame cannot punch through to the void.
  function foundation(p) {
    const under = p.feet.map(([x, y]) => grid.tile(x, y, 0));
    const floor = under.find(t => t && !isWallType(t));
    p.flatBase = !!floor;
    p.onLedge = p.keepBed = !floor;
    p.anchor = p.feet[Math.floor(p.w / 2) * p.depth];
    if (!under.includes(0)) return;
    const roof = [-1, 1].flatMap(d => p.feet.map(([x, y]) => grid.tile(x, y + d, 0)))
      .find(t => isWallType(t) && (grid.flag(t) & F.ALL));
    const support = floor || roof;
    if (!support) return;
    for (const [a, b] of p.feet) if (!grid.tile(a, b, 0) && !grid.tile(a, b, 1) && !grid.anyPassable(a, b))
      apron.set(a + b * grid.w, support);
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 96) {
      const last = at(x + 2, y) === 98;
      const a = at(x, y + 1), b = at(x + 1, y + 1);
      if (last && !(a === 104 && [105, 116, 124].includes(b) || a === 120 && b === 121)) continue;
      if (!last && !(a === 115 && b === 116)) continue;
      const pattern = last ? [[96, 97, 98], [a, b, a + 2]] : [[96, 97], [115, 116]];
      if (stamp(x, y, pattern, 'academyGable', 3.46, 0.69, { depth: 2, pose: b }))
        foundation(pieces.at(-1));
    } else if (k === 16) {
      const sign = at(x + 1, y + 2) === 85;
      const pattern = [
        [null, sign ? null : 1, 2, 3, null], [null, 9, 10, 11, null],
        [16, 17, 18, 19, 20], [24, 25, 26, 27, 28],
        sign ? [32, 85, 86, 87, 36] : [32, 37, 38, 39, 36],
        sign ? [40, 93, 94, 95, 44] : [40, 45, 46, 47, 44],
      ];
      if (stamp(x, y - 2, pattern, 'academyGable', 6.96, 0.7, { depth: 3, pose: sign ? 85 : 37 }))
        foundation(pieces.at(-1));
    }
  }
}

export function academyPieces(grid, pieces, occupied, events, overlays = [], apron = new Map()) {
  const names = grid.tileset.tileset_names;
  if (names.includes(dome, 5)) rotunda(grid, pieces, occupied);
  if (names.includes(college, 5)) gatehouse(grid, pieces, occupied);
  if (names.includes(quad, 5)) courtyard(grid, pieces, occupied);
  if (names.includes(shelves, 5)) library(grid, pieces, occupied, events, overlays);
  if (names.includes(dormer, 5)) gables(grid, pieces, occupied, apron);
}

export function academyTargets(prop, p) {
  const { x, y, style, feet, high, pages, w } = p;
  if (pages) {
    prop.eventTiles = pages;
    const [page] = pages;
    prop.eventKey = 'academy:' + [page.id, page.tile, page.pageIndex].join('/');
    prop.overheadOnly = true;
  }
  if (style === 'academyCap' || style === 'academySpike') prop.supports = feet;
  if (style === 'academyDome') {
    prop.targets = [[x, y, 0, 4.2, 5.78], [x, y, 4.2, 6.8, 5.41],
      [x, y, 6.8, 8.3, 4.18], [x, y, 8.3, 9.69, 2.63], [x, y, 9.69, high, 0.423]];
    // Floor blasts query target centres, so a short-range strike must
    // also be able to reach the masonry at the perimeter.
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      prop.targets.push([x + 3.61 * Math.sin(a), y + 3.61 * Math.cos(a), 0, 4.2, 0.38]);
    }
  }
  if (style === 'academyArch') {
    prop.supports = feet;
    for (let i = -1; i <= 1; i++) prop.targets.push([x + i, y, i ? 4.54 : 5.55, high, 0.73]);
  }
  if (style === 'academyGable') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, high - Math.abs(a - x) * (w > 3 ? 1.48 : 1.15), 0.72]);
    if (w === 2) prop.targets.push([x, y, high - 0.6, high, 0.44]);
  }
}

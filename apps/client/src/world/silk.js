import { F, isWallSide, isWallTop, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

export const silkSheet = '781c035dc5496cbcb657bcf6614820cd_7de2f85da276dda46891a8622757a406';
export const gardenSheet = 'B_おばけ改編③';

// Some spills are painted on top of a raised slab with directional or
// star flags. Use the supporting face without altering those flags.
export function silkStain(grid, x, y, t) {
  const k = t & 255;
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== silkSheet ||
      !(k > 0 && k <= 19 && k !== 8 || [131, 132, 133, 134, 135, 249, 250, 252, 253, 254, 255].includes(k))) return;
  if (isWallType(grid.tile(x, y, 0)) || isWallType(grid.tile(x, y, 1))) return 'wall stain';
  if (grid.anyPassable(x, y)) return 'blood pool decal';
}

export const silkArt = name => name === silkSheet || name === gardenSheet;
const mask = F.ALL | F.STAR;
const lilies = new Set([192, 193, 194, 200, 201, 202, 208, 209]);

export function silkTargets(prop, piece) {
  if (piece.ties) prop.supports = piece.ties;
  if (piece.hits) prop.targets = piece.hits;
}

// Only a connected drawing containing lilies is a pond. The very same
// black autotile is also used for dry holes in other dungeon rooms.
// Return the original blue bed or the matching A1 shore shape. Zero keeps
// the stone apron or dry pit art at ground level, out of the wall builder.
export function gardenBasins(grid) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const cells = new Map();
  if (!names.includes(gardenSheet)) return cells;
  const rim = names[1] === 'A2_おばけ改編①' && names[0] === 'Outside_A1';
  const blue = names[4] === 'A5_おばけ改変③';
  function surface(x, y) {
    const a = grid.tile(x, y, 0), b = grid.tile(x, y, 1);
    if (rim && b >= 3824 && b < 3872 && (grid.flag(b) & mask) === F.ALL) return 2048 + b - 3824;
    if (!blue || b || (grid.flag(a) & mask) !== F.ALL) return;
    if (a >= 1656 && a <= 1658) return a;
    if (a >= 1632 && a <= 1650 && (a & 7) <= 2) return 0;
  }
  const pending = [];
  function visit(x, y) {
    const i = x + y * w;
    if (x < 0 || y < 0 || x >= w || y >= h || cells.has(i)) return;
    const bed = surface(x, y);
    if (bed === undefined) return;
    cells.set(i, bed);
    pending.push(i);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2);
    if (lilies.has(t & 255) && names[5 + (t >> 8)] === gardenSheet) visit(x, y);
  }
  for (const i of pending) {
    const x = i % w, y = Math.floor(i / w);
    visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
  }
  if (rim) for (let i = 0; i < w * h; i++) {
    if (!cells.has(i) && surface(i % w, Math.floor(i / w)) >= 2048) cells.set(i, 0);
  }
  return cells;
}

// These sheets mix overhead fragments, wall paint, solid scenery and
// walkable drawings. An incomplete pattern keeps its original renderer.
export function silkPieces(grid, pieces, occupied) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  if (!names.some(silkArt)) return;
  function place(x, y, style, width, height, high, radius, mode) {
    if (x + width > w || y + height > h) return;
    const first = grid.tile(x, y, 2), cells = [], cols = [], feet = [];
    let raised;
    for (let i = 0; i < width; i++) {
      const col = [];
      for (let j = height - 1; j >= 0; j--) {
        const a = x + i, b = y + j, t = first + i + 8 * j;
        if (occupied.has(a + b * w) || grid.tile(a, b, 2) !== t) return;
        const flag = grid.flag(t) & mask, cap = j < height - 1;
        const expected = mode === 'ground' ? 0 : cap && mode === 'upright' ? F.STAR : F.ALL;
        if (flag !== expected) return;
        const cell = [a, b];
        col.push(t);
        cells.push(cell);
        if (cap && mode === 'upright') continue;
        const cover = grid.tile(a, b, 1);
        const bed = cover && !(grid.flag(cover) & F.STAR) ? cover : grid.tile(a, b, 0);
        if (!bed) return;
        const ledge = !!(grid.flag(bed) & F.ALL);
        if (style === 'floorWeb' && (ledge || isWallType(bed))) return;
        // Do not turn a projected painting on masonry into a floor rack.
        if (cap && style === 'hangingSack' && ledge) continue;
        if (mode === 'rack' && ledge || raised !== undefined && raised !== ledge) return;
        raised = ledge;
        feet.push(cell);
      }
      cols.push(col);
    }
    if (!feet.length) return;
    for (const [a, b] of cells) occupied.add(a + b * w);
    const depth = feet.length / width, onLedge = raised || mode === 'ground';
    pieces.push({ style, model: 'scenery', silk: true, onLedge, keepBed: onLedge,
      preserveLane: true, foundation: true, pose: first & 255, w: width, depth,
      x: x + (width - 1) / 2, y: y + height - (1 + depth) / 2, anchor: feet[0],
      high, radius, cols, cells, feet });
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid.tile(x, y, 2), k = t & 255;
    if (!t || occupied.has(x + y * w)) continue;
    const sheet = names[5 + (t >> 8)];
    if (sheet === silkSheet) {
      if (k === 152 || k === 156 || k === 198 || k === 214) {
        const size = k < 198 ? 4 : 2;
        place(x, y, 'floorWeb', size, size, 0.21, 0.73, 'ground');
      }
      if (k >= 216 && k <= 219) place(x, y, 'hangingSack', 1, 2, 2.86, 0.64, 'rack');
    } else if (sheet === gardenSheet) {
      if (k === 104) place(x, y, 'amethystLamp', 1, 3, 3.31, 0.47, 'upright');
      if (k === 177) place(x, y, 'fungusLog', 1, 2, 1.09, 0.6, 'upright');
      if (k === 52 || k === 148 || k === 184) place(x, y, 'caveSprout', 1, 1, 0.31, 0.45, 'ground');
      if (k === 176) place(x, y, 'hydrangea', 1, 1, 0.69, 0.56);
      if (k === 128) place(x, y, 'gardenCask', 1, 1, 1.05, 0.57);
      if (k === 7) place(x, y, 'gardenCask', 1, 3, 1.05, 0.57, 'rack');
      if (lilies.has(k))
        place(x, y, 'pondBloom', 1, 1, k < 200 ? 0.28 : 0.39, 0.59);
    }
  }
  if (names.includes(silkSheet)) silkFragments(grid, pieces, occupied);
}

// The remaining sheets use the same frames on wall courses, on flat
// paths and across stepped roofs. Only stitch a single mesh over a
// known level floor. A roof textile has one owner per supporting tile.
function silkFragments(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, silkSheet, 'silk');
  const lower = (x, y) => grid.tile(x, y, 0);
  const bits = (x, y) => grid.flag(grid.tile(x, y, 2)) & mask;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(lower(x, y));
  const cap = (x, y) => grid.valid(x, y) && isWallTop(lower(x, y));
  const ground = (x, y) => grid.valid(x, y) && lower(x, y) && !isWallType(lower(x, y));
  const lane = { onLedge: true };

  function cord(x, y) {
    const width = at(x + 2, y) === 191 ? 3 : 2;
    const mounted = wall(x, y);
    for (let i = 0; i < width; i++) {
      const a = x + i;
      if (at(a, y) !== 189 + i || bits(a, y) !== F.STAR ||
          (mounted ? !wall(a, y) || !wall(a, y + 1) : !ground(a, y))) return;
    }
    if (width === 2 && !cap(x + 2, y)) return;
    const end = x + width - 1;
    const back = mounted ? y + 1 : y, row = mounted ? y + 1.59 : y;
    const high = mounted ? 0.81 : 2.91;
    rect(x, y, 189, width, 1, 'silkLine', high, 0.66, { ...lane, pose: mounted ? 191 : 189 });
    const p = pieces.at(-1);
    p.ties = [[x, back], [end, back]];
    p.courtMount = mounted ? 2.1 : 0;
    p.y = row;
    p.hits = p.cells.map(([a]) => [a, row, mounted ? 0 : 2.1, high, 0.68]);
    if (!mounted) for (const a of [x - 0.39, end + 0.39]) p.hits.push([a, row, 0, high, 0.13]);
  }

  function drape(x, y, k) {
    // Transparent margins remain with the map. Only the thread running
    // down the wall and the two floor tips are part of this curtain.
    const right = k === 188, left = right ? x - 1 : x;
    if (!wall(x, y) || !wall(x, y + 1) || bits(x, y) !== F.STAR || bits(x, y + 1) !== F.STAR) return;
    const rows = right ? [[null, 188], [null, 196], [203, 204]] : [[185, null], [193, null], [201, 202]];
    if (right && at(left, y + 3) === 211) rows.push([211, 212]);
    for (let i = 0; i < 2; i++) for (let j = 2; j < rows.length; j++)
      if (!ground(left + i, y + j) || bits(left + i, y + j) !== F.STAR) return;
    const depth = rows.length - 2;
    if (!stamp(left, y, rows, 'silkDrape', 2.94, 0.64, { ...lane, pose: k, depth })) return;
    const p = pieces.at(-1);
    p.ties = [[x, y + 1], ...p.feet];
    p.hits = p.feet.map(([a, b]) => [a, b, 0, b === y + 2 ? a === x ? 2.94 : 1.42 : 0.81, 0.68]);
    p.hits.push([x, y + 1.61, 1.42, 2.94, 0.48]);
  }

  function carpet(x, y, k) {
    // A drawing cropped by a straight edge of the corridor. Match
    // both the edge and every frame, never a hole inside a full web.
    const width = k === 152 ? 3 : k === 158 ? 2 : 1;
    const depth = k === 230 ? 1 : k >= 198 ? 2 : 4;
    if (k === 230) {
      if (at(x + 1, y) !== 231 || y < 1 || (grid.tile(x, y - 1, 2) & 255) !== 222) return;
    } else {
      const edge = k === 158 || k === 199 ? x - 1 : x + width;
      for (let j = 0; j < depth; j++) if (!cap(edge, y + j)) return;
    }
    for (let i = 0; i < width; i++) for (let j = 0; j < depth; j++)
      if (!ground(x + i, y + j) || bits(x + i, y + j) !== 0) return;
    rect(x, y, k, width, depth, 'silkPatch', 0.18, 0.718, { ...lane, depth });
  }

  function stepped(x, y, k) {
    const size = k === 156 ? 4 : 2;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const a = x + i, b = y + j;
      if (at(a, b) !== k + j * 8 + i || bits(a, b) !== F.ALL ||
          !(cap(a, b) || wall(a, b) || size === 4 && lower(a, b) === 1536)) return;
    }
    // Keep the vertical portion in fitWall's existing cuttable course.
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++)
      if (!wall(x + i, y + j)) rect(x + i, y + j, k + j * 8 + i, 1, 1, 'silkCourse', 0.18, 0.71, lane);
  }

  function stones(x, y, k) {
    const width = k === 142 ? 2 : 3, depth = k === 142 ? 2 : 1;
    for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
      const a = x + i, b = y + j;
      if (at(a, b) !== k + j * 8 + i || bits(a, b) !== F.ALL || lower(a, b)) return;
    }
    // On solid stone each dark outcrop sits on its own ledge. Where
    // the outcrop was the only drawing, retain the old support just as
    // for the cove pebbles. Do not introduce a void under a broken rock.
    for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
      const a = x + i, b = y + j, pose = k + j * 8 + i;
      const rock = grid.tile(a, b, 1);
      rect(a, b, pose, 1, 1, 'silkShale', 0.67 + 0.148 * (pose % 4), 0.715, lane);
      if (!rock) pieces.at(-1).parallaxFloor = true;
      if (!rock && k === 147) {
        pieces.at(-1).flatBase = true;
        pieces.at(-1).onLedge = false;
      }
    }
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 189) cord(x, y);
    else if (k === 185 || k === 188) drape(x, y, k);
    else if (k === 139 || k === 142 || k === 147) stones(x, y, k);
    else if ((k === 156 || k === 198 || k === 214) && bits(x, y) === F.ALL) stepped(x, y, k);
    else if (k === 152 || k === 158 || k === 198 || k === 199 || k === 230) carpet(x, y, k);
    else if (k >= 216 && k <= 219 && cap(x, y) && cap(x, y + 1) &&
        [F.STAR, F.ALL].includes(bits(x, y)) && [F.STAR, F.ALL].includes(bits(x, y + 1)) &&
        rect(x, y, k, 1, 2, 'hangingSack', 2.865, 0.64, lane)) {
      // The narrow cap can be below either half. A rack has one pair
      // of feet here, unlike the freestanding two-deep floor variant.
      const p = pieces.at(-1);
      if (bits(x, y) === F.ALL) {
        p.anchor = [x, y];
        p.feet = [p.anchor];
        p.y = y;
      }
    }
  }
}

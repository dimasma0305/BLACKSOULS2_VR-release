import { F, isWallSide, isWallType } from './tiles.js';

export const outskirtsSheet = 'TileE_exterior';

export function outskirtsArt(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== outskirtsSheet) return null;
  const k = t & 255, bed = grid.tile(x, y, 0);
  if (k === 111 && isWallType(bed) && (grid.flag(t) & F.ALL) === F.ALL) return 'transparent wall mask';
  if (k === 121 && isWallSide(bed) && grid.anyPassable(x, y)) return 'transparent landing margin';
  if (k === 110 && grid.anyPassable(x, y) && grid.tile(x, y, 1)) return 'clock tower floor crack';
  if (k === 118 && grid.anyPassable(x, y) && y === grid.h - 1) return 'threshold glow';
  return null;
}

const cargo = new Map([
  [96, ['towerLocker', 1.51]], [97, ['towerChest', 1.27]], [98, ['towerJar', 1.29]],
  [99, ['towerChest', 1.08]], [100, ['towerCask', 0.92]], [103, ['towerJar', 0.87]],
]);

export function outskirtsPieces(grid, pieces, occupied, apron = new Map()) {
  const slot = grid.tileset.tileset_names.indexOf(outskirtsSheet, 5);
  if (slot < 5) return;
  const base = 256 * (slot - 5), index = (x, y) => x + y * grid.w;
  const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const flags = k => grid.flag(base + k) & (F.ALL | F.STAR);
  const solid = k => flags(k) === F.ALL;
  const vacant = (x, y) => !occupied.has(index(x, y));

  function add(style, pose, high, cells, feet, options = {}) {
    if (!feet.length || !cells.length || !cells.every(c => vacant(...c))) return;
    const columns = new Map();
    for (const [x, y] of cells) {
      if (!columns.has(x)) columns.set(x, []);
      columns.get(x).push(y);
    }
    const cols = [...columns].sort(([a], [b]) => a - b)
      .map(([x, ys]) => ys.sort((a, b) => b - a).map(y => grid.tile(x, y, 2)));
    const anchor = feet[0];
    for (const c of cells) occupied.add(index(...c));
    pieces.push({ style, pose, high, cells, feet, cols, model: 'scenery', interior: true, outskirts: true,
      x: anchor[0], y: anchor[1], anchor, radius: 0.62, w: columns.size, depth: 1, preserveLane: true,
      standKey: 'outskirts:' + style + ':' + anchor, ...options });
  }
  function drawing(x, y, first, w, h) {
    const cells = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (at(x + i, y + j) !== first + i + j * 8 || !vacant(x + i, y + j)) return null;
      cells.push([x + i, y + j]);
    }
    return cells;
  }

  // Three courses share one drawing, but only the two stone strips
  // between the rails are a path. In the Clock Tower sky these are the
  // *only* visible tiles. Masking them as ordinary props makes a pit.
  // Reuse the adjoining landing's material in the render grid. Native
  // passage, including the one-way edges of the carpet, stays untouched.
  function flight(x, y, k) {
    const red = k === 156, dir = k === 130 ? 1 : -1;
    const cells = [], feet = [], lane = [], w = Math.min(2, grid.w - x);
    const mask = red ? [8, 8, 0, 0, 1, 15] : dir > 0 ? [0, 15, 15, 0, 16, 15] : [15, 0, 0, 15, 15, 16];
    for (let j = Math.max(0, -y); j < 3; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, frame = k + i + 8 * j;
      if (at(a, b) !== frame || !vacant(a, b) || flags(frame) !== mask[i + j * 2]) return;
      if (bed(a, b) && !red && !grid.tile(a, b, 1)) return;
      cells.push([a, b]);
      if (grid.anyPassable(a, b)) lane.push([a, b]);
      else feet.push([a, b]);
    }
    if (y < 0 && at(x + 2 * dir, 0) !== k + (-y - 1) * 8) return;
    if (w === 1 && at(x - 2, y - dir) !== k) return;
    for (const c of lane) if (!bed(...c)) apron.set(index(...c), 3920);
    const last = !lane.length;
    const anchor = lane[0] || [x + (dir > 0 ? 3 : -2), 0];
    add(last ? 'towerCrook' : 'towerStair', k, last ? 1.07 : 1.14, cells, feet, {
      x: x + (w - 1) / 2, y: Math.max(0, y + (w === 1 ? 0 : 0.5)), anchor,
      keepBed: true, onLedge: true, lane, dir, radius: 0.15,
    });
  }

  // The entrance hall uses the same grey artwork on a tall wall, over
  // several independent containers. The last bay is cut off by a return.
  function wallFlight(x, y) {
    const cells = [], feet = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      const a = x + i, b = y + j - (i >> 1), k = 132 + i % 2 + j * 8;
      if (at(a, b) !== k || (b <= y) !== isWallSide(bed(a, b))) return;
      cells.push([a, b]);
      if (b > y && solid(k)) feet.push([a, b]);
    }
    add('galleryStair', 132, 6.27, cells, feet, {
      x: x + 4, y: y + 1, anchor: [x, y + 1], foundation: true, flatBase: true,
    });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (!vacant(x, y)) continue;
    const k = at(x, y);
    if (k < 0 || k > 255) continue;
    if (k === 132 && isWallSide(bed(x, y))) {
      if (!isWallSide(bed(x, y + 1))) wallFlight(x, y);
    } else if (k === 156 && at(x + 2, y) === 154) {
      const a = drawing(x, y, k, 2, 3), b = drawing(x + 2, y, 154, 2, 3);
      if (!a || !b || !isWallType(bed(x + 1, y)) || !isWallType(bed(x + 2, y))) continue;
      const cells = a.concat(b), feet = cells.filter(c => solid(at(...c)));
      add('galleryStair', k, 1.46, cells, feet, { x: x + 1.5, y: y + 1, anchor: [x, y + 1], keepBed: true });
    } else if (k === 130 || k === 132 || k === 156) flight(x, y, k);
    else if (y === 0 && [138, 146, 164, 172].includes(k)) {
      const first = k >= 164 ? 156 : 130;
      flight(x, (first - k) / 8, first);
    } else if (k === 21 && !y && at(x, 1) === 29 && bed(x, 1) === 1616 && !flags(k) && !flags(29) && vacant(x, 1)) {
      if (!bed(x, 0)) apron.set(index(x, 0), 1616);
      add('towerPane', k, 2.94, [[x, y], [x, 1]], [[x, 0]], { y: -0.396, anchor: [x, 1],
        keepBed: true, onLedge: true, radius: 0.18 });
    } else if (k === 67 && !bed(x, y)) {
      const cells = drawing(x, y, k, 2, 4);
      if (!cells || !cells.every(c => !bed(...c)) || !bed(x, y + 4) || !bed(x + 1, y + 4)) continue;
      add('towerArch', k, 5.03, cells, cells.slice(-2), { x: x + 0.5, y: y + 3.46, anchor: [x, y + 4],
        keepBed: true, onLedge: true, radius: 0.69 });
    } else if (k === 230 && isWallType(bed(x, y))) {
      const cells = drawing(x, y, k, 2, 3);
      if (!cells || !solid(246) || !solid(247)) continue;
      add('towerGatePier', k, 4.02, cells, cells.slice(-2), { x: x + 0.5, foundation: true });
    } else if ((k === 232 || k === 233) && flags(k) === F.STAR && solid(k + 8)) {
      const cells = drawing(x, y, k, 1, 2);
      if (cells && bed(x, y + 1)) add('towerTwins', k, 1.87, cells, [cells[1]], { foundation: true });
    } else if (k === 242 && flags(k) === F.STAR && at(x, y + 1) === k && at(x, y - 1) === k &&
        at(x, y + 2) === k && isWallSide(bed(x, y - 1)) && isWallSide(bed(x, y + 2)) &&
        grid.anyPassable(x, y) && grid.anyPassable(x, y + 1)) {
      const cells = [[x, y], [x, y + 1]];
      add('towerCrossing', k, 3.58, cells, cells, { y: y + 0.5, depth: 2, onLedge: true, keepBed: true });
    } else if (cargo.has(k) && solid(k) && bed(x, y) && !isWallType(bed(x, y))) {
      const [style, high] = cargo.get(k);
      add(style, k, high, [[x, y]], [[x, y]], { foundation: true, flatBase: true });
    } else if ((k === 101 || k === 109) && solid(k) && bed(x, y) && !isWallType(bed(x, y))) {
      const pair = k === 101;
      const cells = drawing(x, y, k, pair ? 2 : 1, pair ? 1 : 2);
      if (!cells || !solid(at(...cells[1]))) continue;
      add('towerBreak', k, pair ? 0.69 : 1.67, cells, cells, {
        x: x + (pair ? 0.5 : 0), y: y + (pair ? 0 : 0.5), depth: pair ? 1 : 2,
        foundation: true, flatBase: true,
      });
    }
  }
}

export function outskirtsTargets(prop, piece) {
  const { x, y, style, pose, high, w, feet } = piece;
  if (style === 'galleryStair' && pose === 132) {
    prop.targets = Array.from({ length: w }, (_, i) => [x + i - 4, y, Math.max(0, i * 0.57 - 0.31), i * 0.57 + 1.63, 0.73]);
  } else if (style === 'galleryStair') {
    prop.targets = [];
    for (let i = 0; i < w; i++) {
      const u = x + i - 1.5;
      prop.targets.push([u, y, 0, 0.47, 0.716]);
      for (const d of [-1, 1]) prop.targets.push([u, y + d * 0.45, 0.16, high, 0.136]);
    }
  } else if (style === 'towerStair' || style === 'towerCrook') {
    prop.targets = [];
    for (let i = 0; i < w; i++) {
      const u = i - (w - 1) / 2, v = y + u * piece.dir * 0.5;
      prop.targets.push([x + u, v, 0, 0.19, 0.71]);
      for (const d of [-1, 1]) prop.targets.push([x + u, v + d * 0.6, 0.09, high, 0.19]);
    }
    if (piece.lane.length) prop.supports = piece.lane;
  } else if (style === 'towerCrossing') {
    prop.supports = [[x, y - 1.5], [x, y + 1.5]];
    prop.targets = feet.map(([a, b]) => [a, b, 2.68, high, 0.74]);
    for (const d of [-1, 1]) prop.targets.push([x, y + d, 0, 2.72, 0.141]);
  } else if (style === 'towerPane' || style === 'towerArch') {
    prop.targets = feet.map(([a]) => [a, y, 0, high, 0.47]);
    prop.supports = feet.map(([a]) => [a, piece.anchor[1]]);
  }
}

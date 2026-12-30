import { F, isWallType, isWater } from './tiles.js';

const mask = F.ALL | F.STAR;
const planks = new Set([138, 139, 140, 141, 145, 146, 147, 148, 149, 150, 154, 155,
  158, 164, 202, 203, 204, 210, 217, 220, 226]);
const sides = new Set([129, 134, 136, 143, 144, 151, 152, 160, 175, 208, 213, 216, 221, 229, 237]);
const corners = new Set([216, 221, 224, 232]);

// Complete ships and market stalls have first refusal. What is left on
// mapc_01 includes partial drawings at the edges of the sea, and the
// same fragments embedded in solid buildings on other maps.
export function quayPieces(grid, layer, pieces, occupied, boards, apron, projection, lifted) {
  const { w, h } = grid, base = (layer - 5) * 256;
  const at = (x, y) => grid.valid(x, y) && grid.tile(x, y, 2) ? grid.tile(x, y, 2) - base : -1;
  const index = (x, y) => x + w * y;
  const flags = k => grid.flag(base + k) & mask;
  const voidAt = (x, y) => !grid.tile(x, y, 0) && !grid.tile(x, y, 1);
  // Rows describe the exact drawing. The footprint can be a subset,
  // particularly for a yardarm over a walkway or a post over the sea.
  function place(x, y, rows, style, high, options = {}) {
    const width = rows[0].length, cells = [], feet = [];
    const cols = Array.from({ length: width }, () => []);
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < width; i++) {
      const k = rows[j][i], a = x + i, b = y + j;
      if (k === null) { cols[i].unshift(0); continue; }
      if (at(a, b) !== k || occupied.has(index(a, b))) return;
      cells.push([a, b]);
      cols[i].unshift(base + k);
      if (options.treads || (options.row !== undefined ? j === options.row : flags(k) === F.ALL)) feet.push([a, b]);
    }
    if (!feet.length) return;
    const first = feet[0], last = feet.at(-1);
    const hung = options.hung || feet.every(([a, b]) => {
      const bed = grid.tile(a, b, 1) || grid.tile(a, b, 0);
      return !bed || (grid.flag(bed) & mask) === F.ALL;
    });
    for (const [a, b] of cells) {
      occupied.add(index(a, b));
      if (options.treads && voidAt(a, b)) apron.set(index(a, b), 1556);
    }
    pieces.push({ style, model: options.cargo ? undefined : 'scenery', quay: true,
      x: x + (width - 1) / 2, y: (first[1] + last[1]) / 2, w: width, depth: last[1] - first[1] + 1,
      feet, cells, cols, anchor: first, high, pose: options.pose || 0,
      onLedge: hung, preserveLane: true, foundation: true });
  }

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = at(x, y), cell = index(x, y);
    if (k < 0 || k > 255 || occupied.has(cell)) continue;
    const bed = grid.tile(x, y, 0), wall = isWallType(bed), f = flags(k);
    const below = at(x, y + 1);
    if (planks.has(k) && !f && !wall && !grid.tile(x, y, 1) && grid.anyPassable(x, y)) {
      boards.set(cell, layer);
      continue;
    }
    if (k === 65 && at(x + 1, y) === 66 && below === 73 && at(x + 1, y + 1) === 74 &&
        f === F.STAR && flags(66) === F.STAR && flags(73) === F.ALL && flags(74) === F.ALL) {
      // Short rig with the triangular prow, a cropped spar, or the
      // repeated pair of rope courses against the dungeon partition.
      if (at(x, y + 2) === 81 && !bed && voidAt(x, y + 2)) {
        place(x - 1, y, [[null, 65, 66, null], [null, 73, 74, null], [null, 81, 82, null],
          [88, 89, 90, 91], [96, 97, 98, 99]], 'foreRig', 5.32, { row: 4 });
      } else if (at(x, y + 2) !== 81) {
        const rows = [[65, 66], [73, 74]];
        while (at(x, y + rows.length) === 73 && at(x + 1, y + rows.length) === 74) rows.push([73, 74]);
        place(x, y, rows, 'foreRig', 5.32, { pose: 1 });
      }
    } else if (k === 69 && f === F.STAR && at(x, y + 1) === 77 && flags(92) === F.ALL &&
        isWallType(grid.tile(x, y + 5, 0)) && !(grid.flag(grid.tile(x, y + 5, 0)) & mask)) {
      const rows = [[null, 69, 70, null], [null, 77, 78, null], [84, 85, 86, 87],
        [92, 93, 94, 95], [100, 101, 102, 103], [108, 109, 110, 111]];
      place(x - 1, y, rows, 'watchBasket', 5.7, { row: 5, hung: true });
    } else if (k >= 184 && k <= 191 && f === F.STAR && (wall || !bed)) {
      // Some edge sails repeat their centre or stop above an existing
      // solid wall. Never borrow planks from the row below that sail.
      const top = [], bottom = [];
      for (let a = x; a < w; a++) {
        const u = at(a, y), v = at(a, y + 1);
        if (u < 184 || u > 191 || flags(u) !== F.STAR || occupied.has(index(a, y)) ||
            a > x && u !== top.at(-1) + 1 && !(u === 188 && top.at(-1) === 188)) break;
        top.push(u);
        bottom.push(v === u + 8 && flags(v) === F.STAR ? v : null);
      }
      if (top.length >= 2 && bottom.some(Boolean)) place(x, y, [top, bottom], 'furledSail', 3.73,
        { row: 0, hung: true, pose: bottom.filter(Boolean).length });
    } else if (k === 163 && !x && !f && below === 171) {
      const rows = [[163]];
      while (at(x, y + rows.length) === 171) rows.push([171]);
      if (at(x, y + rows.length) === 181 && flags(181) === F.ALL)
        place(x, y, [...rows, [181]], 'boundSpar', 5.25);
    } else if (k === 180 && !y && !wall && flags(181) === F.ALL) {
      place(x, y, [[180, 181]], 'boundSpar', 5.25);
    } else if (k === 31 && !x && below === 39 && isWater(bed) && f === F.ALL && flags(39) === F.ALL) {
      place(x, y, [[31], [39]], 'mooredSkiff', 0.95);
    } else if (k === 207 && below === 215 && (f === F.ALL || f === F.STAR) && flags(215) === F.ALL && !wall) {
      place(x, y, [[207], [215]], 'helmStand', 1.93, { row: isWallType(grid.tile(x, y + 1, 0)) ? 0 : 1 });
    } else if (k === 245 && !wall && f === F.ALL && !flags(246) && flags(247) === F.ALL &&
        [253, 254, 255].every(v => flags(v) === F.ALL)) {
      place(x, y, [[245, 246, 247], [253, 254, 255]], 'cargoHatch', 1.21, { row: 1 });
    } else if (k === 157 && below === 165 && !wall && f === F.ALL && flags(165) === F.ALL) {
      place(x, y, [[157], [165]], 'deckWall', 1.91, { cargo: true });
    } else if ((k === 52 || k === 54) && below === k + 8 && !wall && flags(k + 8) === F.ALL && !(f & F.STAR)) {
      place(x, y, [[k], [k + 8]], 'quayBanister', 1.47, { pose: k });
    } else if (k === 53 && below === 61 && !wall && !f && !flags(61)) {
      place(x, y, [[53], [61]], 'quaySteps', 0.24, { hung: true, treads: true });
    } else if (k === 153 && below === 161 && !wall && f === 0 && flags(161) === 0 && flags(169) === 0 &&
        at(x, y + 2) === 169) {
      place(x, y, [[153], [161], [169]], 'quaySteps', 0.24, { hung: true, treads: true });
    } else if (k === 161 && below === 169 && f === 0 && !flags(169) && !wall) {
      place(x, y, [[161], [169]], 'quaySteps', 0.24, { hung: true, treads: true });
    } else if (k === 153 && !wall && below === 161) {
      // The landing is only the top of the ladder drawing. A closed
      // landing at a broken hull has an independent timber stop.
      if (!f && occupied.has(index(x, y + 1))) boards.set(cell, layer);
      else if (f === F.ALL && !bed) place(x, y, [[k]], 'deckWall', 1.14, { cargo: true });
    } else if (k === 206 && f === F.STAR && below === 206 && at(x, y + 2) === 214) {
      const stack = pieces.find(p => p.style === 'crate' && p.cells.some(([a, b]) => a === x && b === y + 1));
      if (stack) {
        stack.style = 'crateStack';
        stack.cells.push([x, y]);
        stack.cols[0].push(base + k);
        occupied.add(cell);
      }
    } else if (k === 219 && f === F.STAR && below === 227 && !wall) {
      const section = pieces.find(p => p.style === 'wreckRail' && p.cells.some(([a, b]) => a === x && b === y + 1));
      if (section) {
        section.cells.push([x, y]);
        section.cols[0].push(base + k);
        occupied.add(cell);
      } else if (flags(227) === F.ALL) place(x, y, [[219], [227]], 'sternRail', 1.65, { cargo: true });
    } else if (k === 5 || k === 6) {
      if (!wall && (f === F.ALL || f === F.STAR && (!bed || grid.anyPassable(x, y))))
        place(x, y, [[k]], 'quayLight', 2.66, { row: 0, hung: f === F.STAR, pose: k });
    } else if (k === 231 && !wall && f === F.ALL) {
      place(x, y, [[k]], 'bronzeVent', 1.06);
    } else if (k === 229 && below === 237 && !f && !flags(237) && isWater(bed)) {
      place(x, y, [[229], [237]], 'sternTip', 1.09, { hung: true, treads: true });
    } else if ((!bed || bed === 1556) && f === F.STAR && [223, 225, 226, 228].includes(k)) {
      place(x, y, [[k]], 'railCap', 1.15, { row: 0, hung: true });
    } else if (f === F.ALL && !wall && !grid.tile(x, y, 1)) {
      if (k >= 201 && k <= 204) place(x, y, [[k]], 'deckWall', 1.14, { cargo: true });
      else if (k === 3 || k === 63) place(x, y, [[k]], 'timber', 2.72, { cargo: true });
      else if (k === 141 || k === 150 || k === 124 || k === 125 || k === 200 || k === 217)
        place(x, y, [[k]], 'gunwale', 1.09, { cargo: true });
      else if (sides.has(k) || corners.has(k)) place(x, y, [[k]], 'bulwark', 1.15, { cargo: true });
      else if (k === 249 || k === 252) place(x, y, [[k]], 'hull', 1.84, { cargo: true });
    } else if ((k === 208 || k === 213) && f === F.STAR && isWater(bed)) {
      place(x, y, [[k]], 'bulwark', 1.15, { cargo: true, row: 0, hung: true });
    }
  }

  // Empty margins (128 and 135 have one opaque pixel each) can still
  // carry passage bits. Hide only the paint after matching complete rigs.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = at(x, y);
    if ([79, 88, 91, 126, 128, 135, 240, 248].includes(k) && !occupied.has(index(x, y)) &&
        !isWallType(grid.tile(x, y, 0))) projection.add(index(x, y));
  }

  // Join matching neighbours at the shared edge. Each segment keeps
  // its own damage key so cutting the bend leaves two capped ends.
  const rails = new Map();
  for (const p of pieces) if (p.style === 'gunwale' && p.w === 1 && p.depth === 1 &&
      (p.cols[0][0] >> 8) + 5 === layer) rails.set(index(p.x, p.y), p);
  for (const p of rails.values()) {
    let links = 0;
    for (const [dx, dy, bit] of [[-1, 0, 1], [1, 0, 2], [0, -1, 4], [0, 1, 8]]) {
      const x = p.x + dx, y = p.y + dy;
      if (grid.valid(x, y) && (rails.has(index(x, y)) || dy && [152, 159].includes(at(x, y)))) links |= bit;
    }
    if (links & 12) p.pose = links;
  }

  // A repeated spar on the market counter has a blocked A2 tabletop
  // beneath it. Resolve the entire support before removing any paint.
  // True event counters (flag 128), marked regions and other beds stay.
  if (grid.tileset.tileset_names[1] === 'VXTileA2') {
    for (const rig of pieces.filter(p => p.style === 'foreRig' && p.pose && p.depth === 3)) {
      const x = rig.x - 0.5, y = rig.y - 2;
      const bed = grid.tile(x, y, 0);
      const table = (a, b) => {
        const t = grid.tile(a, b, 1);
        return t >= 4304 && t < 4352 && (grid.flag(t) & (mask | F.COUNTER)) === F.ALL &&
          !grid.region(a, b) && grid.tile(a, b, 0) === bed;
      };
      const pattern = [[4338, 4324, 4324, 4340], [4320, 4304, 4304, 4328], [null, 4304, 4304, null],
        [null, 4304, 4304, null], [null, 4332, 4332, null]];
      if (!bed || grid.flag(bed) & mask || !pattern.every((row, j) => row.every((k, col) => {
        if (k === null) return true;
        const a = x - 1 + col, b = y + j;
        return table(a, b) && grid.tile(a, b, 1) === k &&
          (col > 0 && col < 3 && j < 4 || !grid.tile(a, b, 2) && !occupied.has(index(a, b)));
      }))) continue;
      for (const [a, b] of rig.cells) lifted.add(index(a, b));
      rig.onLedge = false;
      rig.pose = 2;
      rig.feet = rig.cells;
      rig.y = y + 1.5;
      rig.depth = 4;
      rig.anchor = rig.feet[0];
      for (const [left, top, width, depth] of [[x - 1, y, 1, 2], [x + 2, y, 1, 2], [x, y + 4, 2, 1]]) {
        const cells = [], cols = Array.from({ length: width }, () => []);
        for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
          const a = left + i, b = top + j;
          lifted.add(index(a, b));
          occupied.add(index(a, b));
          cells.push([a, b]);
          cols[i].unshift(grid.tile(a, b, 1));
        }
        pieces.push({ style: 'quayCounter', model: 'scenery', quay: true, foundation: true,
          x: left + (width - 1) / 2, y: top + (depth - 1) / 2, w: width, depth,
          cells, cols, feet: cells, anchor: cells[0], high: 1.01 });
      }
    }
  }

  // The wreck sea has fish banks painted on layer 1 with no ground.
  // A bare stack of these blocked autotiles otherwise becomes a vertical
  // mass. The same art is walkable floor paint inside the passenger ship.
  if (grid.tileset.tileset_names[1] !== 'オイスターＡ２' || !pieces.some(p => p.style === 'deckLookout')) return;
  function shoal(x, y) {
    const t = grid.tile(x, y, 1);
    return t >= 3008 && t < 3056 && (grid.flag(t) & mask) === F.ALL;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!shoal(x, y)) continue;
    const i = index(x, y);
    // A mast already owns this footprint. Leave its model and hits alone.
    if (occupied.has(i)) { lifted.add(i); continue; }
    if (grid.tile(x, y, 2)) continue;
    const bed = grid.tile(x, y, 0);
    if (bed && !isWallType(bed)) continue;
    const cells = [], cols = [];
    for (let a = x; a < w && a < x + 3 && shoal(a, y); a++) {
      if (grid.tile(a, y, 2) || grid.tile(a, y, 0) !== bed || occupied.has(index(a, y))) break;
      occupied.add(index(a, y));
      lifted.add(index(a, y));
      cells.push([a, y]);
      cols.push([grid.tile(a, y, 1)]);
    }
    const n = cells.length;
    pieces.push({ style: 'fishBank', model: 'scenery', quay: true, keepBed: true, onLedge: true,
      x: x + (n - 1) / 2, y, w: n, depth: 1, high: 0.45, pose: (x + 2 * y) % 3,
      anchor: cells[0], feet: cells, cells, cols });
    x += n - 1;
  }
}

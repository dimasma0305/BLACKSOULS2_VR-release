import { F, isWallType } from './tiles.js';

const sheet = 'City_TileE';

// The source uses transparent cells as passage flags (including the
// invisible footprint under the animated fountain). Leave these in place.
export function cityMask(name, t) {
  if (name === 'City_TileC') {
    if ((t & 255) === 80) return 'empty street marker';
    if ([139, 147].includes(t & 255)) return 'transparent dormer margin';
  }
  if (name !== sheet) return null;
  const k = t & 255;
  return k === 255 ? 'fountain collision mask' :
    k < 24 && ![4, 11, 12, 13, 18, 19, 20, 21, 22].includes(k) ? 'sky margin' : null;
}

// The blank footprint around wagon events and the transparent corners
// above a dormer are VX passage instructions. Do not build a second
// obstacle on them. The inn staircase uses the same blank first tile.
export function cityMargin(grid, x, y, tile) {
  if (!tile || tile >= 1024 || grid.tileset.tileset_names[5 + (tile >> 8)] !== 'City_TileC') return false;
  const k = tile & 255;
  if (k === 80) return grid.tile(x, y + 1, 2) !== tile + 8;
  return (k === 139 || k === 147) && grid.tile(x - 1, y, 2) === tile - 1;
}

// The raised grate has a lane down the middle and six solid jambs.
// Only replace the artwork above the lane. Keep damage to the stone
// columns independent and leave a missing threshold to the transfer.
export function cityPassages(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256;
  const house = grid.tileset.tileset_names.indexOf('City_TileC', 5);
  if (house >= 5) {
    // The lantern porch is painted in perspective over five rows.
    // Only the two nearest its supporting wall are under the canopy.
    const porch = (house - 5) * 256;
    for (let y = 1; y + 4 < grid.h; y++) next: for (let x = 0; x + 1 < grid.w; x++) {
      if (grid.tile(x, y, 2) !== porch || grid.tile(x + 1, y, 2) !== porch + 1) continue;
      const cells = [], cols = [[], []], supports = [];
      for (let i = 0; i < 2; i++) {
        const a = x + i, wall = grid.tile(a, y - 1, 2);
        if (grid.anyPassable(a, y - 1) || (wall !== base + 172 &&
            !(grid.tileset.tileset_names[5 + (wall >> 8)] === 'City_TileB' && (wall & 255) === 44 + i))) continue next;
        supports.push([a, y - 1]);
        for (let j = 0; j < 5; j++) {
          const b = y + j, t = grid.tile(a, b, 2);
          if (occupied.has(a + b * grid.w) || t !== porch + i + 8 * j ||
              !(grid.flag(t) & F.STAR) || !grid.anyPassable(a, b)) continue next;
          cells.push([a, b]);
          cols[i].unshift(t);
        }
      }
      for (const [a, b] of cells) occupied.add(a + b * grid.w);
      pieces.push({ style: 'cityPorch', model: 'scenery', x: x + 0.5, y: y + 0.5, w: 2, depth: 2,
        cells, cols, anchor: [x, y], feet: cells.filter(([, b]) => b <= y + 1), supports, preserveLane: true, keepBed: true });
    }
  }
  for (let y = 0; y + 2 < grid.h; y++) next: for (let x = 1; x + 1 < grid.w; x++) {
    // A lean-to across the alley has one solid supporting side. Its
    // diagonal fascia is part of the roof, never a pillar on the path.
    if (grid.tile(x, y, 2) === base + 227 && y + 4 < grid.h) {
      const cells = [], supports = [], cols = [[], []];
      for (let j = 0; j <= 4; j++) {
        if (j < 4) {
          if (grid.anyPassable(x - 1, y + j)) continue next;
          supports.push([x - 1, y + j]);
        }
        for (let i = 0; i < (j === 4 ? 1 : 2); i++) {
          const t = grid.tile(x + i, y + j, 2);
          if (t !== base + (j === 4 ? 228 : (i ? 180 : 227) + j * 8) ||
              !(grid.flag(t) & F.STAR) || occupied.has(x + i + (y + j) * grid.w)) continue next;
          cells.push([x + i, y + j]);
          cols[i].unshift(t);
        }
      }
      // A third painted skirt on the canal variant repeats the outer
      // slope. Fold it into the same roof without widening its hit area.
      if (house >= 5 && x + 2 < grid.w && [0, 1, 2, 3].every(j => {
        const t = grid.tile(x + 2, y + j, 2);
        return t === (house - 5) * 256 + 155 + 8 * j && grid.flag(t) & F.STAR &&
          !occupied.has(x + 2 + (y + j) * grid.w);
      })) for (let j = 0; j < 4; j++) cells.push([x + 2, y + j]);
      for (const [a, b] of cells) occupied.add(a + b * grid.w);
      pieces.push({ style: 'tiledAwning', model: 'scenery', x: x + 0.5, y: y + 1.5, w: 2, depth: 4,
        cells, cols, anchor: [x, y + 3], feet: cells.slice(0, 8), supports, preserveLane: true, keepBed: true });
      continue;
    }
    if (grid.tile(x, y, 2) !== base + 230) continue;
    const cells = [], supports = [], column = [];
    for (let j = 0; j <= 2; j++) for (let i = -1; i <= 1; i++) {
      const a = x + i, b = y + j, t = grid.tile(a, b, 2);
      if (occupied.has(a + b * grid.w)) continue next;
      if (!t && !i && j === 2) continue;
      if (t !== base + 230 + j * 8 + i) continue next;
      if (i) {
        if (grid.anyPassable(a, b)) continue next;
        supports.push([a, b]);
      } else {
        if (j < 2 && !(grid.flag(t) & F.STAR)) continue next;
        cells.push([x, b]);
        column.unshift(t);
      }
    }
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style: 'castleGrate', model: 'scenery', x, y: y + 1.5, w: 1, depth: 2,
      cells, cols: [column], anchor: [x, y + 2], feet: [[x, y + 1], [x, y + 2]],
      supports, preserveLane: true, keepBed: true });
  }
}

// Read top-down elevations, then put their original front artwork up
// vertically. Every roof strip belongs to one removable masonry cell.
export function cityFronts(grid, panels, solid) {
  const layer = grid.tileset.tileset_names.indexOf(sheet, 5), tips = new Map();
  if (layer < 5) return tips;
  const base = (layer - 5) * 256, { w, h } = grid;
  const key = (x, y) => x + y * w;
  const at = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return -1;
    const t = grid.tile(x, y, 2);
    return t && t >= base && t < base + 256 ? t - base : -1;
  };
  const star = (x, y) => at(x, y) >= 0 && (grid.flag(base + at(x, y)) & F.STAR);
  const row = (x, y, first, n) => {
    for (let i = 0; i < n; i++) if (at(x + i, y) !== first + i) return false;
    return true;
  };
  function section(x, y, width, depth, courses, kind, pitch, centre = width / 2, rear = false) {
    const cells = [], balcony = kind === 'balcony', roofOnly = !courses.length;
    for (let j = 0; j < depth; j++) for (let i = 0; i < width; i++) {
      const a = x + i, b = y + j, k = key(a, b);
      if (!solid(k) || panels.has(k) || grid.anyPassable(a, b) || roofOnly && !isWallType(grid.tile(a, b, 0))) return;
      cells.push(k);
    }
    const run = { cells, landmark: kind, wallRows: courses.length, cityFront: layer, rear,
      side: base + 156, timber: balcony, paired: roofOnly };
    for (const k of cells) {
      const col = k % w - x, middle = centre - col, radius = kind === 'aisle' ? 3 : Math.max(centre, width - centre);
      const faces = roofOnly ? null : courses.map(t => base + (Array.isArray(t) ? t[col] : t + col));
      panels.set(k, { run, faces, middle, front: key(x + col, rear ? y : y + depth - 1),
        rise: u => 0.13 + (radius - Math.abs(middle - u)) * pitch });
    }
    return true;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    // The ninth column wraps into the other half of the VX sheet.
    // Separate pitched aisles flank a higher nave. The event door
    // occupies the next square, outside all three roof footprints.
    if (k === 32 && y + 7 < h && x + 8 < w &&
        [32, 40, 48, 56, 64, 72, 80, 88].every((t, j) =>
          at(x, y + j) === t && row(x + 1, y + j, (j < 4 ? t : t + 32) + 1, 7) &&
          at(x + 8, y + j) === t + 128)) {
      section(x, y, 3, 8, [88, 80, 72, 64], 'aisle', 0.54, 3);
      section(x + 3, y, 3, 8, [123, 115, 107, 99, 59, 51, 43], 'chapel', 1.97);
      section(x + 6, y, 3, 8, [[126, 127, 216], [118, 119, 208], [110, 111, 200], [102, 103, 192]], 'aisle', 0.54, 0);
    }
    if (k === 35 && y + 1 === h - 1 && row(x, y, 35, 2) && row(x, y + 1, 43, 2)) {
      const n = x + 2 === w ? 2 : 3;
      if (row(x, y, 35, n) && row(x, y + 1, 43, n) &&
          section(x, y, n, 2, [83, 75, 67, 59, 51, 43], 'chapel', 1.94, 1.5, true)) {
        // Only the cap is visible across the hedge at the southern edge.
        for (let j = 1; j <= 4; j++) for (let i = 0; i < n; i++)
          if (at(x + i, y - j) === 35 + i - j * 8 && (star(x + i, y - j) || j === 1))
            tips.set(key(x + i, y - j), 'spire');
        for (const side of [-1, 1]) {
          const a = x + (side < 0 ? -3 : 3), f = side < 0 ? 32 : 38;
          if (!row(a, y, f, 2) || !row(a, y + 1, f + 8, 2)) continue;
          const first = side < 0 ? a : a + 2;
          if (at(first, y) !== (side < 0 ? 32 : 160) || at(first, y + 1) !== (side < 0 ? 40 : 168)) continue;
          for (let i = 0; i < 3; i++) {
            const col = a + i, high = key(col, y), low = high + w;
            const art = side < 0 ? [80 + i, 72 + i, 64 + i] :
              i === 2 ? [208, 200, 192] : [86 + i, 78 + i, 70 + i];
            const ridge = side < 0 ? 3 - i : -i;
            if (!section(col, y, 1, 2, art, 'aisle', 0.54, ridge, true)) {
              tips.set(high, 'chapel rake');
              if (!section(col, y + 1, 1, 1, art, 'aisle', 0.54, ridge, true)) tips.set(low, 'chapel rake');
            }
            if (at(col, y - 1) === f - 8 + i) tips.set(high - w, 'chapel rake');
          }
          for (const col of [a, a + 1, a + 2]) {
            if ([18, 22].includes(at(col, y - 2))) tips.set(key(col, y - 2), 'chapel rake');
          }
        }
      }
    }
    if (k === 27 && !y && x === w - 2 && [27, 35, 43, 51].every((t, j) => row(x, j, t, 2)))
      section(x, y, 2, 4, [83, 75, 67, 59, 51, 43], 'chapel', 1.94, 1.5);
    // Some regional sheets have no City_TileC or D material catalogue.
    if (k === 211 && row(x, y, 211, 3)) {
      const n = at(x + 3, y) === 214 || at(x + 3, y) === 213 ? 4 : 3;
      const lower = Array.from({ length: n }, (_, i) => at(x + i, y + 1));
      if (lower.every((t, i) => t === at(x + i, y) + 8) &&
          (panels.get(key(x, y))?.run.landmark === 'balcony' ||
           section(x, y, n, 2, [lower, lower.map(t => t - 8), 203, 195], 'balcony', 0.69))) {
        // Two drawings repeat the same upper roof course. The right
        // return wraps around the corner on a separate column.
        for (const j of [1, 2, 3]) for (let i = 0; i <= n; i++) {
          const a = x + i, b = y - j;
          if (star(a, b) && [179 + i, 187 + i].includes(at(a, b))) tips.set(key(a, b), 'balcony roof');
        }
        for (let j = 0; j < 3; j++) if (star(x + n, y + j) && at(x + n, y + j) === 199 + j * 8)
          tips.set(key(x + n, y + j), 'balcony return');
      }
    }
    if (k >= 129 && k <= 135 && at(x, y + 1) === k + 8 &&
        (at(x, y + 2) === k + 16 || k === 133 && at(x, y + 2) === 148) &&
        star(x, y) && star(x, y + 1)) {
      const type = star(x, y + 2) ? 'scripted gate crown' : 'battlement crown';
      for (let j = 0; j < (star(x, y + 2) ? 3 : 2); j++) tips.set(key(x, y + j), type);
    }
    if ((k === 177 || k === 178) && at(x, y + 1) === k + 8 && at(x, y + 2) === k + 16 ||
        k === 242 && at(x, y - 1) === 234 && at(x, y + 1) === 159)
      tips.set(key(x, y), 'tower cap');
    if (k === 187 && row(x + 1, y, 187, 5) && y + 1 < h && isWallType(grid.tile(x, y + 1, 0))) {
      let depth = 0;
      while (y + depth + 1 < h && isWallType(grid.tile(x, y + depth + 1, 0))) depth++;
      if (section(x, y + 1, 6, depth, [], 'hall', 0.58))
        for (let j = 0; j <= 5; j++) tips.set(key(x + j, y), 'wall eave');
    }
    if (k === 179 && row(x, y, 179, 5) && row(x, y + 1, 187, 5) && row(x, y + 2, 195, 5) && row(x, y + 3, 203, 5) &&
        section(x, y, 5, 4, [203, 195, 203, 195], 'balcony', 0.65)) {
      if (at(x + 4, y + 4) === 215) tips.set(key(x + 4, y + 4), 'balcony return');
    }
    // A perspective roof can extend over a street or canal. Only fold
    // these rows when they actually lead into a modelled house below.
    if (k >= 179 && k <= 183 && star(x, y) &&
        [1, 2, 3].every(j => at(x, y + j) === k + j * 8 && star(x, y + j))) {
      for (let j = 4; j <= 12 && y + j < h; j++) {
        const panel = panels.get(key(x, y + j));
        if (!panel?.run.city) continue;
        for (let r = 0; r < 4; r++) tips.set(key(x, y + r), 'townhouse roof');
        if (k === 183 && at(x, y + 4) === 215) tips.set(key(x, y + 4), 'balcony return');
        break;
      }
    }
  }
  return tips;
}

// A small copper cap at each exposed corner and one on the ridge.
// Close both ends so a cut through the roof has no open backs.
export function chapelFinial(panel, x, y, size, tile, stone, metal, quad) {
  const ridge = panel.middle === 0.5;
  const u = ridge ? 0.5 : panel.middle > 0 ? 0.251 : 0.749;
  const z = panel.run.rear ? 0.255 : 0.745;
  const h = panel.eave + panel.rise(u);
  const sections = ridge ? [[-0.32, 0.134, stone], [0.04, 0.104, metal],
    [0.12, 0.135, metal], [0.18, 0.05, metal], [0.47, 0.024, metal]] :
    [[-0.54, 0.199, stone], [0.27, 0.196, stone], [0.33, 0.246, stone],
      [0.41, 0.242, tile], [1.36, 0.047, metal], [1.53, 0.021, metal]];
  const shade = [1, 0.73, 0.73, 1];
  const corners = ([v, r]) => [[-r, -r], [-r, r], [r, r], [r, -r]]
    .map(([a, b]) => [(x + u + a) * size, (h + v) * size, (y + z + b) * size]);
  let prev = corners(sections[0]);
  quad(stone, prev.slice().reverse(), shade, [0, -1, 0]);
  for (let j = 1; j < sections.length; j++) {
    const next = corners(sections[j]);
    const dh = sections[j][0] - sections[j - 1][0], dr = sections[j - 1][1] - sections[j][1];
    const len = Math.hypot(dh, dr);
    for (let i = 0; i < 4; i++) {
      const b = (i + 1) % 4;
      const [dx, dz] = [[-1, 0], [0, 1], [1, 0], [0, -1]][i];
      quad(sections[j - 1][2], [next[i], prev[i], prev[b], next[b]], shade, [dx * dh / len, dr / len, dz * dh / len]);
    }
    prev = next;
  }
  quad(metal, prev, shade, [0, 1, 0]);
}

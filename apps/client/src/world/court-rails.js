import { F, isA2, isWallType } from './tiles.js';

const winter = 'ウィンターベル (1)', stone = 'TileD_exterior1';
// The snowy and bare variants use the same layout. End pieces can
// turn either way where the artist joins two stretches of balustrade.
const arms = new Map([
  [203, 'ES'], [204, 'WE'], [205, 'WS'], [206, 'E'], [207, 'W'],
  [211, 'NS'], [213, 'NS'], [214, 'S'], [215, 'S'],
  [219, 'EN'], [220, 'WE'], [221, 'WN'],
]);
const directions = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };

// Atrium and its counterpart use a three-wide paved crossing over
// empty cells. Require the two distinct landings and every full course.
export function stoneCrossings(grid) {
  const { w, h } = grid, layer = grid.tileset.tileset_names.indexOf(stone, 5);
  const spans = new Map();
  if (layer < 5) return spans;
  const start = (layer - 5) * 256 + 227;
  for (let y = 0; y + 3 < h; y++) for (let x = 0; x + 2 < w; x++) {
    if (grid.tile(x, y, 2) !== start) continue;
    const row = (r, offset) => r < h && [x, x + 1, x + 2].every(a =>
      grid.tile(a, r, 2) === start + offset + a - x && grid.anyPassable(a, r) &&
      !grid.tile(a, r, 1) && (offset ? !grid.tile(a, r, 0) : grid.tile(a, r, 0) >= 3248 && grid.tile(a, r, 0) < 3296));
    if (!row(y, 0)) continue;
    let end = y + 1;
    while (row(end, 8)) end++;
    if (end === y + 1 || !row(end, 16) || !row(end + 1, 24)) continue;
    for (let r = y; r <= end + 1; r++) for (let d = 0; d < 3; d++) spans.set(x + d + w * r, d);
  }
  return spans;
}

// Form a low bevel on the painted edge and continue the masonry down
// the open side. Use the deck's buffer so a hit also takes the edge.
export function coping(buf, uv, x, z, size, y, column) {
  if (column === 1) return;
  const west = column === 0, side = west ? -1 : 1;
  const point = (d, h, t) => [x + size * (west ? d : 1 - d), y + size * h, z + size * t];
  const [u, v, right, bottom] = uv;
  function strip(a, b, low, high, brightness) {
    const nx = side * (high - low), ny = b - a, len = Math.hypot(nx, ny);
    const pos = [point(a, low, 0), point(a, low, 1), point(b, high, 1), point(b, high, 0)];
    const span = [Math.max(0, a), Math.min(1, a + len)];
    if (!west) { pos.reverse(); span.reverse(); }
    const tex = span.map(d => u + (right - u) * (west ? d : 1 - d));
    buf.quad(pos, [tex[0], v, tex[1], bottom], [brightness, brightness, brightness, brightness], [nx / len, ny / len, 0]);
  }
  strip(0, 0, -0.28, 0.035, 0.52);
  strip(0, 0.025, 0.035, 0.056, 0.83);
  strip(0.025, 0.14, 0.056, 0.056, 1);
  strip(0.14, 0.17, 0.056, 0, 0.72);
}

export function courtRails(grid) {
  const { w, h, tileset: { tileset_names: names } } = grid, rails = new Map();
  // The pasture fence runs across grass and the central path.
  // Leave the same autotile on walls, and any upper drawings, alone.
  if (names[1] === 'cleaverA2') {
    const fence = (x, y) => {
      if (!grid.valid(x, y)) return false;
      const t = grid.tile(x, y, 1);
      return t >= 3056 && t < 3104 && (grid.flag(t) & (F.ALL | F.STAR)) === F.ALL;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const bed = grid.tile(x, y, 0);
      if ((bed !== 1552 && (bed < 3344 || bed >= 3392)) || grid.tile(x, y, 2) || !fence(x, y)) continue;
      let run = '';
      for (const [d, [u, v]] of Object.entries(directions)) if (fence(x + u, y + v)) run += d;
      if (run) rails.set(x + y * w, { run, pasture: true });
    }
  }
  const royal = 'RoyalTileset-TileE';
  for (const sheet of [winter, stone, royal]) {
    const layer = names.indexOf(sheet, 5);
    if (layer < 5) continue;
    const base = (layer - 5) * 256;
    const frame = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = frame(x, y), exits = arms.get(k);
      if (sheet === royal) {
        // A lone decoration above a doorway is not a railing.
        if (k !== 67 || (grid.flag(base + k) & (F.ALL | F.STAR)) !== F.ALL ||
            grid.tile(x, y, 1) || frame(x - 1, y) !== k && frame(x + 1, y) !== k) continue;
        const bed = grid.tile(x, y, 0), raised = isWallType(bed);
        if (raised || isA2(bed) && !(grid.flag(bed) & (F.ALL | F.STAR)))
          rails.set(x + y * w, { run: 'WE', raised, royal: true });
        continue;
      }
      if (!exits || (grid.flag(base + k) & (F.ALL | F.STAR)) !== F.ALL) continue;
      const lower = grid.tile(x, y, 0), upper = grid.tile(x, y, 1);
      const snow = sheet === winter, raised = isWallType(lower) && !upper;
      if (snow ? !raised && !(lower === 1537 || lower >= 2960 && lower < 3008) :
        lower || upper && (upper < 3904 || upper >= 3968)) continue;
      const adjacent = d => {
        const [dx, dy] = directions[d];
        return arms.has(frame(x + dx, y + dy));
      };
      if (![...exits].some(adjacent)) continue;
      // A turn may face the opposite corner of a second row. Follow
      // the actual adjoining post, without extending across a gap.
      let run = exits;
      if (exits.length === 2 && exits !== 'WE' && exits !== 'NS') {
        run = [...exits].map(d => {
          const other = { E: 'W', W: 'E', N: 'S', S: 'N' }[d];
          return !adjacent(d) && adjacent(other) ? other : d;
        }).join('');
      }
      rails.set(x + y * w, { run, raised, snow });
    }
  }
  return rails;
}

// Solid-ended rails stay usable from either side after a neighbour
// breaks. All faces go into the original cell's wall geometry range.
export function drawCourtRail(quad, x, y, size, base, top, rail, stone, iron, cap) {
  const height = top - base, face = [1, 0.68, 0.68, 1], dark = [0.72, 0.51, 0.51, 0.72];
  const beam = (along, start, end, low, high, thick, depth, material, shift = 0) => {
    const point = (u, v, z) => [
      (x + 0.5 + (along ? z : u)) * size,
      (base + (v + (u === end ? shift : 0)) * height) * size,
      (y + 0.5 + (along ? -u : z)) * size,
    ];
    const normal = (a, b, c) => along ? [c, b, -a] : [a, b, c];
    const a = point(start, high, thick), b = point(start, low, thick);
    const c = point(end, low, thick), d = point(end, high, thick);
    const e = point(start, high, -depth), f = point(start, low, -depth);
    const g = point(end, low, -depth), h = point(end, high, -depth);
    const tilt = height * shift, len = Math.hypot(end - start, tilt);
    quad(material, [a, b, c, d], face, normal(0, 0, 1));
    quad(material, [h, g, f, e], face, normal(0, 0, -1));
    quad(material, [e, f, b, a], dark, normal(-1, 0, 0));
    quad(material, [d, c, g, h], dark, normal(1, 0, 0));
    quad(material, [e, a, d, h], [1.06, 1, 1, 1.06], normal(-tilt / len, (end - start) / len, 0));
    quad(material, [b, f, g, c], dark, normal(tilt / len, (start - end) / len, 0));
  };
  // Extend the base under the tile, including the view from below.
  if (!rail.raised) beam(false, -0.5, 0.5, -0.26, 0, 0.5, 0.5, stone);
  const post = (r, a, b, mat) => beam(false, -r, r, a, b, r, r, mat);
  if (rail.pasture) {
    post(0.081, 0, 1, iron);
    post(0.088, 0.914, 1, cap);
    for (const d of rail.run) {
      const along = d === 'S' || d === 'N', positive = d === 'E' || d === 'N';
      const a = positive ? 0.079 : -0.5, b = positive ? 0.5 : -0.079;
      for (const h of [0.23, 0.69]) beam(along, a, b, h, h + 0.118, 0.047, 0.047, iron);
      const mid = (a + b) / 2;
      beam(along, mid - 0.059, mid + 0.059, 0, 0.917, 0.091, -0.041, cap);
    }
    return;
  }
  if (rail.royal) {
    beam(false, -0.5, 0.5, 0, 0.16, 0.155, 0.155, stone);
    for (const x of [-0.25, 0.25]) {
      beam(false, x - 0.058, x + 0.058, 0.16, 0.83, 0.068, 0.068, cap);
      for (const base of [0.16, 0.71])
        beam(false, x - 0.092, x + 0.092, base, base + 0.12, 0.103, 0.103, stone);
    }
    beam(false, -0.5, 0.5, 0.83, 0.9, 0.119, 0.119, stone);
    beam(false, -0.5, 0.5, 0.9, 1, 0.155, 0.155, cap);
    return;
  }
  post(0.089, 0, 0.92, stone);
  post(0.123, 0, 0.17, stone);
  post(0.116, 0.78, 0.951, stone);
  post(0.121, 0.951, 1, cap);
  for (const d of rail.run) {
    const along = d === 'S' || d === 'N', positive = d === 'E' || d === 'N';
    const a = positive ? 0.085 : -0.499, b = positive ? 0.499 : -0.085;
    beam(along, a, b, 0.044, 0.205, 0.076, 0.076, stone);
    beam(along, a, b, 0.716, 0.844, 0.072, 0.072, stone);
    beam(along, a, b, 0.844, 0.91, 0.078, 0.078, cap);
    beam(along, a, b, 0.167, 0.266, 0.032, 0.018, iron, 0.495);
    beam(along, a, b, 0.662, 0.761, 0.018, 0.032, iron, -0.495);
  }
}

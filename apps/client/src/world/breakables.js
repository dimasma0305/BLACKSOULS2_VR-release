// The map's things that can be broken: crates, barrels, pots, chairs, tables, small statues and trees. mapmesh.js lists
// them as it builds the map (`props`) with the parts of its meshes that draw each one; here are the rules - which of them
// may break, how tough one is, what it is made of - and how a drawn thing is taken out of a mesh and put back.
// The game's own grid is never asked to change: a cell nobody could walk on stays one, with the thing's stump on it.
import { isFoliageTile } from './foliage.js';

export const MAX_COLS = 3, MAX_ROWS = 3, MAX_AREA = 4;       // tiles: anything bigger is tall, or a building, a wood, a wall
export const TALL = { cols: 4, rows: 6 };                    // a tree, a post, a statue: one that turns to the viewer falls over whole
export const TOUGH = { wood: 2, stone: 3, plant: 2, other: 1 };
// These spills belong to the supporting surface, even on tilesets where
// the artist used the same blocking flag as an upright object.
export function groundStain(t, names) {
  if (!t || t >= 1024) return false;
  const sheet = names?.[5 + (t >> 8)], local = t & 255;
  return (sheet === 'Inside_C' && local === 28) || (sheet === 'FW_Horror_Tile-C' && local === 207);
}
// Only the repeated two-row water band forms a horizontal surface.
// Its blocking flags still belong to the original map. A single frame
// elsewhere can be a section of the cliff behind the water.
export function pondSurface(grid, x, y, tile) {
  const frame = tile & 255;
  if (frame !== 81 && frame !== 129) return false;
  const sheet = grid.tileset.tileset_names?.[5 + (tile >> 8)];
  if (frame === 81 ? sheet !== '名無しの森' : sheet !== 'do8') return false;
  const bank = tile + (frame === 81 ? 32 : -8);
  const first = grid.tile(x, y - 1, 2) === tile ? y - 1 : y;
  return first > 0 && first + 1 < grid.h && grid.tile(x, first - 1, 2) === bank &&
    grid.tile(x, first + 1, 2) === tile && grid.tile(x, first, 0) === grid.tile(x, first + 1, 0);
}
const WINDOW = 5;                                            // tiles round a thing looked at for a way past it

// may an upright box of the map view (mapmesh.js boxes) break at all: small ('tall': one that falls over), on the ground,
// nobody's wall or gate. What is none of these - a long fence, a shelf along a wall, an arch, a lamp over the floor -
// breaks too, a piece of it at a time: 'row'
export function uprightBreaks(box, opts) {
  const whole = breaksWhole(box, opts);
  if (whole) return whole;
  const tiles = (box.line || box.cols).flatMap(c => c.tiles).filter(Boolean);
  return tiles.length && !tiles.some(t => groundStain(t, opts.names)) ? 'row' : false;
}
function breaksWhole(box, { long, names, furniture, trees = null }) {
  if (box.tree) return 'tall';                               // (known for a tree by hand - tree-list.js)
  const { cols } = box, rows = Math.max(...cols.map(c => c.tiles.length));
  const single = !box.fixed && !box.slab;
  if (box.line || box.arch || box.flat || cols.length > (single ? TALL.cols : MAX_COLS) || rows > (single ? TALL.rows : MAX_ROWS)) return false;
  const tiles = cols.flatMap(c => c.tiles).filter(Boolean);
  const tree = tiles.some(t => isFoliageTile(t, names) || trees?.has(t)), tall = single && rows > 1 && (tree || rows > MAX_ROWS || cols.length > MAX_COLS || tiles.length > MAX_AREA || rows === 3);
  if (!tiles.length || !tall && (tiles.length > MAX_AREA || rows > MAX_ROWS || cols.length > MAX_COLS) || !cols.some(c => c.tiles[0])) return false;
  if (cols.some(c => c.elev || c.star || c.whole || c.arch)) return false;
  if (!furniture && cols.some(long)) return false;
  if (!furniture && rows > 1 && cols.some(c => c.againstWall)) return false;      // (a barred door, a niche: the wall's)
  if (tree && !tall || tiles.some(t => groundStain(t, names))) return false;
  return tall ? 'tall' : true;
}

// a thing that stops up a way - its cells gone, two places nobody could cross between here would touch - is a barricade
// the original means to be there: it does not break. walkable(x, y): the cells one can be on
export function plugsWay(cells, walkable) {
  const own = new Set(cells.map(([x, y]) => `${x},${y}`));
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
  const x0 = Math.min(...xs) - WINDOW, x1 = Math.max(...xs) + WINDOW, y0 = Math.min(...ys) - WINDOW, y1 = Math.max(...ys) + WINDOW;
  const beside = new Map();
  for (const [x, y] of cells) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const k = `${x + dx},${y + dy}`;
    if (!own.has(k) && walkable(x + dx, y + dy)) beside.set(k, [x + dx, y + dy]);
  }
  if (beside.size < 2) return false;
  const [first] = beside.values(), seen = new Set([first.join()]), queue = [first];
  for (let h = 0; h < queue.length; h++) {
    const [x, y] = queue[h];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (nx < x0 || nx > x1 || ny < y0 || ny > y1 || seen.has(k) || own.has(k) || !walkable(nx, ny)) continue;
      seen.add(k); queue.push([nx, ny]);
    }
  }
  return [...beside.keys()].some(k => !seen.has(k));
}

// what a drawing's pixels (RGBA) say it is made of, and how much of it is drawn
export function materialOf(px) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 100) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
  if (!n) return { material: 'other', drawn: 0 };
  r /= n; g /= n; b /= n;
  const hi = Math.max(r, g, b), sat = hi ? (hi - Math.min(r, g, b)) / hi : 0;
  const material = sat < 0.16 ? 'stone' : g > r * 1.04 && g > b ? 'plant' : r >= g && g >= b * 0.98 && sat > 0.24 ? 'wood' : 'other';
  return { material, drawn: n };
}
// (a tall one stands on a foot no thicker than a small one's)
export const toughness = (material, area, tall = false) => TOUGH[material] + (tall ? 1 : area >= 4 ? 2 : area >= 2 ? 1 : 0);

// ---- a thing's parts of the map's meshes ----------------------------------------------------------
// part: { geometry, start, count } - a run of its index - or { seat: InstancedMesh, i }
export function hidePart(part, copies = () => []) {
  if (part.seat) {
    if (part.saved) return;
    const a = part.seat.instanceMatrix.array;
    part.saved = a.slice(part.i * 16, part.i * 16 + 16);
    for (const mesh of [part.seat, ...copies(part.seat)]) {
      mesh.instanceMatrix.array.fill(0, part.i * 16, part.i * 16 + 16);
      mesh.instanceMatrix.needsUpdate = true;
      // Most tree patches contain just one or two seats. Stop submitting
      // a destroyed patch, including loop copies and shadow/reflection views.
      if (mesh.visible && !mesh.instanceMatrix.array.some(Boolean)) {
        mesh.visible = false;
        mesh.userData.emptySeats = true;
      }
    }
    return;
  }
  if (part.saved) return;
  const index = part.geometry.index;
  part.saved = index.array.slice(part.start, part.start + part.count);
  index.array.fill(part.saved[0], part.start, part.start + part.count);      // (triangles of one point: nothing drawn)
  index.needsUpdate = true;
}
export function showPart(part, copies = () => []) {
  if (!part.saved) return;
  if (part.seat) {
    for (const mesh of [part.seat, ...copies(part.seat)]) {
      mesh.instanceMatrix.array.set(part.saved, part.i * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.userData?.emptySeats) {
        delete mesh.userData.emptySeats;
        mesh.visible = true;
      }
    }
  } else { part.geometry.index.array.set(part.saved, part.start); part.geometry.index.needsUpdate = true; }
  part.saved = null;
}

// the runs of a geometry's index that draw the quads of a buffer in [from, to): order, a chunk's quads by their number in
// the whole buffer (map-geometry.js), or null where the geometry is all of it
export function quadRuns(geometry, from, to, order = geometry.userData.quads || null) {
  const out = [];
  if (!order) return to > from ? [{ geometry, start: from * 6, count: (to - from) * 6 }] : out;
  let lo = 0, hi = order.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (order[m] < from) lo = m + 1; else hi = m; }
  let end = lo;
  while (end < order.length && order[end] < to) end++;
  return end > lo ? [{ geometry, start: lo * 6, count: (end - lo) * 6 }] : out;
}

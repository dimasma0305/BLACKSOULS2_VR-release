// Every tree the game's tile sheets draw, found by hand (as face-list.js does for faces): where each stands on its sheet, as
// [column, row, columns, rows] of the 16 x 16 cells one sees in the picture. The rules alone took a crowded or a very large tree
// for a hedge or a building and left it flat, and one at the map's rim was cut down the middle. With the list each is one tree,
// whole, however much of it another picture hides. What carries more than a tree is left out, so that nothing of it is lost:
// a face in the bark, sweets, a planter, a wood drawn in one piece.
const TREES = {
  '名無しの森': { leaf: [[8, 0, 3, 4], [11, 0, 3, 3], [8, 5, 5, 5], [13, 5, 3, 5], [8, 10, 5, 6]], fir: [[13, 10, 3, 6]] },
  '名無しの森 (2)': { bare: [[8, 0, 5, 5], [8, 5, 5, 5]] },
  '名無しの森 (3)': { leaf: [[0, 1, 5, 5], [6, 2, 2, 2], [0, 8, 2, 3], [2, 8, 2, 3], [0, 11, 2, 3], [2, 11, 2, 3], [4, 11, 2, 3], [0, 14, 2, 2], [2, 14, 2, 2]], bare: [[6, 4, 2, 2], [4, 8, 2, 3], [4, 14, 2, 2]] },
  'do2': { leaf: [[10, 5, 3, 3], [13, 5, 3, 4], [10, 8, 3, 3]] },
  'do8': { leaf: [[8, 9, 5, 5]], bare: [[13, 9, 3, 4]] },
  'do9': { leaf: [[8, 7, 5, 5]], bare: [[13, 7, 3, 4]] },
  '川辺': { leaf: [[0, 0, 8, 11]] },
  '川辺２': { bare: [[0, 0, 8, 11]] },
  '心臓の庭園3': { leaf: [[8, 2, 8, 13]] },
  'treesrestaffmar11_soruve': { leaf: [...[0, 3, 6, 9, 12].flatMap(r => [[0, r, 3, 3], [3, r, 3, 3]]), [6, 2, 3, 3], [9, 2, 3, 3], [6, 5, 3, 3], [9, 5, 3, 3]] },
  'VXTileB': { leaf: [[6, 4, 2, 2]], fir: [[0, 9, 2, 2]], bare: [[0, 7, 2, 2]], palm: [[3, 13, 2, 3]] },
  'Outside_B': { leaf: [[0, 14, 2, 2], [5, 11, 1, 2]], fir: [[8, 0, 2, 2], [13, 3, 1, 2]], bare: [[8, 5, 1, 2]], palm: [[12, 5, 1, 2]] },
  'RoyalTileset-TileD': { fir: [[0, 0, 2, 3], [2, 0, 2, 3], [4, 0, 2, 3], [6, 0, 2, 3], [0, 13, 1, 2]] },
  '地中海Tile_D': { leaf: [[8, 1, 3, 3], [8, 4, 3, 3], [8, 7, 3, 3], [8, 10, 3, 3]], bare: [[8, 13, 3, 3]] },
  'ウィンターベル (6)': { fir: [[0, 0, 3, 5], [3, 0, 3, 5], [6, 0, 2, 3], [6, 3, 2, 3], [0, 5, 2, 2], [2, 5, 2, 2]], leaf: [[3, 6, 5, 5]], bare: [[0, 7, 2, 5], [0, 12, 2, 4], [3, 11, 5, 4]] },
  'ラドウィッジ下層 (3)': { leaf: [[1, 0, 4, 4], [1, 4, 2, 3], [0, 4, 1, 2]], bare: [[1, 7, 2, 4], [4, 9, 1, 3]] },
  '嘆き': { leaf: [[0, 0, 4, 5]] },
  'クイーン・ランド (6)': { leaf: [[4, 10, 4, 5]], palm: [[0, 10, 4, 5]] },
  'InsideChai1': { leaf: [[14, 0, 2, 3]] },
  '雪国 (10)': { fir: [[0, 1, 2, 5], [2, 1, 2, 5], [4, 1, 2, 5], [0, 6, 3, 4], [3, 6, 3, 4]], bare: [[6, 6, 2, 4]] },
  // The two snow-covered firs touch along the crown but stand on
  // separate trunks, at columns 2 and 4. The outer edges are fill.
  '雪国 (2)': { fir: [[0, 1, 4, 7], [4, 1, 3, 7]] },
  '雪国 (4)': { bare: [[13, 0, 3, 6], [13, 6, 3, 5]], fir: [[8, 8, 3, 6], [11, 8, 2, 7]] },
};
// a wood drawn as one piece: the pattern that fills it (its rim is the single tree's own cells), and the tree it is made of
const WOODS = {
  // Interlocking crowns and repeated trunk strips. The hole in the
  // canopy (cell 14) is walkable and must never receive a trunk.
  '名無しの森': [{ kind: 'leaf', fill: [5, 0, 3, 5], like: [8, 0, 3, 4] }],
  'VXTileB': [{ kind: 'leaf', fill: [6, 6, 2, 2], like: [6, 4, 2, 2] }, { kind: 'fir', fill: [2, 8, 2, 2], like: [0, 9, 2, 2] }],
  'Outside_B': [{ kind: 'leaf', fill: [2, 14, 2, 2], like: [0, 14, 2, 2] }, { kind: 'fir', fill: [10, 0, 2, 2], like: [8, 0, 2, 2] }],
  // (a wall of crowns over trunks round a darkness nobody saw but everybody walked against; not its shadows on the ground)
  'do2': [{ kind: 'leaf', fill: [8, 0, 5, 5], more: [[13, 1, 2, 4]], like: [10, 8, 3, 3] }],
};
const fillOf = o => [o.fill, ...(o.more || [])].flatMap(r => rowsOf(r).flat());
const DEEP = 4, APART = 1.9;             // tiles: nobody sees further into one than that; and from trunk to trunk
const cellOf = (c, r) => (c < 8 ? r * 8 + c : 128 + r * 8 + c - 8);

// a sheet's trees: { kind, w, h, tiles: rows from the top, of cell numbers }, the largest first
const read = new Map();
export function treesOf(sheet) {
  if (!read.has(sheet)) {
    const list = Object.entries(TREES[sheet] || {}).flatMap(([kind, rects]) => rects.map(([c, r, w, h]) => ({ kind, w, h, tiles: Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => cellOf(c + x, r + y))) })));
    read.set(sheet, list.sort((a, b) => b.w * b.h - a.w * a.h));
  }
  return read.get(sheet);
}
const rowsOf = ([c, r, w, h]) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => cellOf(c + x, r + y)));
const cells = new Map();
export function isTreeCell(id, names) {
  if (!(id > 0 && id < 1024)) return false;
  const sheet = names?.[5 + (id >> 8)];
  if (!TREES[sheet]) return false;
  if (!cells.has(sheet)) cells.set(sheet, new Set([...treesOf(sheet).flatMap(t => t.tiles.flat()), ...(WOODS[sheet] || []).flatMap(fillOf)]));
  return cells.get(sheet).has(id & 255);
}

// the trees that stand on a map: [{ kind, x0, w, h, cy (row of the foot), rows: tile ids from the foot up, own: cells that are its }].
// tile(x, y): the upper layer; free(x, y): may the foot of one stand there; walked(x, y): can one stand there (a crown one goes
// behind: no tree of a wood has its foot in such a cell). A tree is there when its foot is, and enough of the
// rest: what hides the others is another picture, or the map's rim. (A cell left empty on the map stays so.)
export function findTrees(names, w, h, tile, free, walked = () => false) {
  const found = [], used = new Set();
  for (let s = 0; s < 4; s++) for (const t of treesOf(names?.[5 + s])) {
    if (names[5 + s] === '雪国 (2)') {
      winterFirs(t, s << 8, found, w, h, tile, free, walked);
      continue;
    }
    const base = s << 8, foot = t.tiles[t.h - 1], mids = [...new Set([Math.floor((t.w - 1) / 2), Math.ceil((t.w - 1) / 2)])];
    for (let cy = 0; cy < h; cy++) for (let x0 = 1 - t.w; x0 < w; x0++) {
      const m = mids.find(c => x0 + c >= 0 && x0 + c < w && tile(x0 + c, cy) === base + foot[c] && !used.has(`${x0 + c},${cy}`));
      if (m === undefined || !free(x0 + m, cy)) continue;
      const own = [], rows = [];
      let hidden = 0;
      for (let r = 0; r < t.h; r++) {
        const y = cy - r;
        rows.push(t.tiles[t.h - 1 - r].map((cell, c) => {
          const x = x0 + c, id = base + cell;
          if (x < 0 || x >= w || y < 0) { hidden++; return id; }
          const there = tile(x, y);
          if (there === id) { own.push([x, y]); return id; }
          if (there > 0) { hidden++; return id; }
          return 0;
        }));
      }
      if (own.length < Math.max(2, t.w * t.h * 0.3) && hidden) continue;
      for (const [x, y] of own) used.add(`${x},${y}`);
      found.push({ kind: t.kind, x0, w: t.w, h: t.h, cy, rows, own, trunk: mids.map(c => x0 + c).filter(x => x >= 0 && x < w) });
    }
  }
  for (let s = 0; s < 4; s++) for (const o of WOODS[names?.[5 + s]] || []) fillWood(o, s << 8, found, used, w, h, tile, (x, y) => free(x, y) && !walked(x, y));
  return found;
}

// These pairs repeat down the edge of the snowy woods. Find each drawn
// half by its source coordinates. A cropped pair still has at most two
// trunks. A dark patch high up in a crown is never a new planting site.
function winterFirs(t, base, found, w, h, tile, free, walked) {
  const groups = new Map(), frames = new Set(t.tiles.flat());
  const trunk = t.w === 4 ? 2 : 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const frame = tile(x, y) - base;
    if (!frames.has(frame)) continue;
    const cx = x - frame % 8 + trunk, cy = y - (frame >> 3) + 7;
    const id = cx + ',' + cy;
    if (!groups.has(id)) groups.set(id, { cx, cy, own: [] });
    groups.get(id).own.push([x, y]);
  }
  for (const { cx, cy, own } of groups.values()) {
    if (own.length < 3) continue;
    const points = own.filter(([x, y]) => free(x, y) && !walked(x, y));
    const d = ([x, y]) => Math.abs(cx - x) + (cy - y) * 2;
    const foot = points.sort((a, b) => d(a) - d(b))[0];
    if (!foot) continue;
    const [x, y] = foot;
    const rows = rowsOf([trunk - 1, 1, 3, 7]).reverse().map(row => row.map(v => base + v));
    found.push({ kind: 'fir', x0: x - 1, w: 3, h: rows.length, cy: y, rows, own, trunk: [x] });
  }
}
// a wood's trees: as close as they can stand, those at its rim first; each has the cells nearest to it
function fillWood({ kind, like, ...o }, base, found, used, w, h, tile, free) {
  // (a tree as wide as two tiles stands on both; one of three on the middle one, and its own cells are no rim of the wood)
  const inner = new Set(fillOf(o)), one = rowsOf(like), wide = like[2], rim = new Set(wide > 2 ? [] : one.flat()), rows = one.map(r => r.map(c => base + c)).reverse(), apart = wide > 2 ? 2.2 : APART;
  const wood = new Map(), key = (x, y) => y * w + x;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = tile(x, y) - base;
    if (inner.has(c) || rim.has(c)) wood.set(key(x, y), { x, y, mine: !used.has(`${x},${y}`), deep: 0 });
  }
  if (![...wood.values()].some(c => inner.has(tile(c.x, c.y) - base))) return;
  let edge = [...wood.values()].filter(({ x, y }) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && !wood.has(key(x + a, y + b))));
  for (let d = 1; edge.length && d <= DEEP; d++) {
    const next = [];
    for (const c of edge) { if (c.deep) continue; c.deep = d; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = wood.get(key(c.x + a, c.y + b)); if (o && !o.deep && c.x + a >= 0 && c.x + a < w) next.push(o); } }
    edge = next;
  }
  const near = new Map(), at = (x, y) => near.get(`${x >> 1},${y >> 1}`) || [];
  const stand = t => { const k = `${t.mx >> 1},${t.cy >> 1}`; if (!near.has(k)) near.set(k, []); near.get(k).push(t); };
  const close = (mx, cy, far) => { let best = null, d = far; for (let a = -2; a <= 2; a += 2) for (let b = -2; b <= 2; b += 2) for (const t of at(mx + a, cy + b)) { const l = Math.hypot(t.mx - mx, t.cy - cy); if (l < d) { d = l; best = t; } } return best; };
  for (const t of found) stand({ mx: t.x0 + t.w / 2, cy: t.cy, t });
  // (its foot on two cells of the wood, so that it stands in no one's way)
  for (const c of [...wood.values()].filter(c => c.deep && c.mine).sort((a, b) => a.deep - b.deep || b.y - a.y || a.x - b.x)) {
    if (wide > 2) {
      if (!free(c.x, c.y) || close(c.x + 0.5, c.y, apart)) continue;
      const t = { kind, x0: c.x - 1, w: wide, h: rows.length, cy: c.y, rows, own: [], trunk: [c.x] };
      found.push(t); stand({ mx: c.x + 0.5, cy: c.y, t });
      continue;
    }
    const right = wood.get(key(c.x + 1, c.y));
    if (c.x + 1 >= w || !right || !right.mine || !free(c.x, c.y) || !free(c.x + 1, c.y) || close(c.x + 1, c.y, apart)) continue;
    const t = { kind, x0: c.x, w: 2, h: 2, cy: c.y, rows, own: [], trunk: [c.x, c.x + 1] };
    found.push(t); stand({ mx: c.x + 1, cy: c.y, t });
  }
  for (const c of wood.values()) if (c.mine) (close(c.x + 0.5, c.y, 3)?.t || found[found.length - 1])?.own.push([c.x, c.y]);
}

// The original draws no ground under a wood that covers it. Now that one sees between the trees, the ground beside goes on
// under them - in the view's grid alone: who may walk where is still asked of the map's own
export function woodFloor(grid) {
  const { w, h } = grid, names = grid.tileset.tileset_names, under = new Map();
  const bare = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!grid.tile(x, y, 0) && !grid.tile(x, y, 1) && isTreeCell(grid.tile(x, y, 2), names)) bare.push([x, y]);
  if (!bare.length) return grid;
  const open = new Set(bare.map(([x, y]) => y * w + x));
  const ground = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    if (open.has(y * w + x)) return under.get(y * w + x) || 0;
    const t = grid.tile(x, y, 0);
    // (not water, nor a wall; a piece of a rim as the whole of its kind)
    return t >= 2816 && t < 4352 ? 2816 + Math.floor((t - 2816) / 48) * 48 : t >= 1536 && t < 1664 && grid.anyPassable(x, y) ? t : 0;
  };
  for (let left = bare; left.length;) {
    const next = [], found = [];
    for (const [x, y] of left) {
      const t = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => ground(x + a, y + b)).find(Boolean);
      if (t) found.push([y * w + x, t]); else next.push([x, y]);
    }
    if (!found.length) break;
    for (const [k, t] of found) under.set(k, t);
    left = next;
  }
  if (!under.size) return grid;
  return Object.assign(Object.create(grid), {
    tile: (x, y, z) => (z === 0 && grid.valid(x, y) && under.get(y * w + x)) || grid.tile(x, y, z),
    passage: (x, y, bit, extra) => grid.passage(x, y, bit, extra),
  });
}

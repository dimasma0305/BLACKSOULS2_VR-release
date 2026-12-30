import assert from 'node:assert/strict';
import test from 'node:test';
import { findTrees, isTreeCell, treesOf, woodFloor } from '../src/world/tree-list.js';

const { growTree, stumpOf } = await import('../src/world/trees.js');
const SHEETS = ['名無しの森', '名無しの森 (2)', '名無しの森 (3)', 'do2', 'do8', 'do9', '川辺', '川辺２', '心臓の庭園3', 'treesrestaffmar11_soruve', 'VXTileB', 'Outside_B', 'RoyalTileset-TileD',
  '地中海Tile_D', 'ウィンターベル (6)', 'ラドウィッジ下層 (3)', '嘆き', 'クイーン・ランド (6)', 'InsideChai1', '雪国 (10)', '雪国 (2)', '雪国 (4)'];
const names = b => ['', '', '', '', '', b, '', '', ''];
// a map's upper layer: put(tree, x of its left column, y of its foot)
function field(w, h) {
  const cells = new Map(), tile = (x, y) => (x >= 0 && y >= 0 && x < w && y < h && cells.get(`${x},${y}`)) || 0;
  return { cells, tile, w, h, put(t, x0, cy) { t.tiles.forEach((r, i) => r.forEach((c, k) => cells.set(`${x0 + k},${cy - t.h + 1 + i}`, c))); } };
}
const find = (f, sheet, free = () => true, walked) => findTrees(names(sheet), f.w, f.h, f.tile, free, walked);

test('every listed tree lies on its sheet, and no cell belongs to two of them', () => {
  for (const s of SHEETS) {
    const all = treesOf(s).flatMap(t => t.tiles.flat());
    assert.ok(all.length, s);
    assert.ok(all.every(c => Number.isInteger(c) && c >= 0 && c < 256), s);
    // (the blank corner of Winterbell's snowy tree is drawn with the little fir beside it)
    assert.equal(all.length - new Set(all).size, s === 'ウィンターベル (6)' ? 1 : 0, `${s}: a cell twice`);
    assert.ok(all.every(c => !c || isTreeCell(c, names(s))), s);
  }
  assert.equal(isTreeCell(3000, names('do8')), false);
  assert.equal(isTreeCell(20, names('a sheet of houses')), false);
});

test('a tree is found where it stands, whole at the rim of the map and behind another picture', () => {
  const oak = treesOf('do8').find(t => t.w === 5), f = field(12, 12);
  f.put(oak, 4, 9);
  let [t, ...rest] = find(f, 'do8');
  assert.deepEqual([t.kind, t.x0, t.cy, t.w, t.h, t.own.length, rest.length], ['leaf', 4, 9, 5, 5, 25, 0]);
  assert.equal(t.rows.length, 5); assert.equal(t.rows[0][0], oak.tiles[4][0], 'rows from the foot up');
  // (something stands before its left half)
  for (let y = 6; y < 10; y++) f.cells.set(`4,${y}`, 900);
  [t] = find(f, 'do8');
  assert.equal(t.own.length, 21); assert.equal(t.rows[0][0], oak.tiles[4][0]);
  const g = field(12, 12);
  g.put(oak, -2, 9);
  [t] = find(g, 'do8');
  assert.deepEqual([t.x0, t.own.length], [-2, 15]);
  assert.ok(t.rows.every(r => r.every(c => c > 0)), 'none of it is cut off');
});

test('a painted pair of winter firs stays two trees and neither plants in the walkable border', () => {
  const f = field(10, 10), s = '雪国 (2)';
  for (let y = 1; y <= 7; y++) for (let x = 0; x < 7; x++) f.cells.set(`${x},${y}`, 8 * y + x);
  const pair = find(f, s, () => true, (x, y) => x === 4 && y === 7);
  assert.equal(pair.length, 2);
  assert.equal(new Set(pair.flatMap(t => t.own.map(a => a.join(',')))).size, 49);
  assert.equal(pair.some(t => t.cy === 7 && t.trunk.includes(4)), false);
  assert.equal(find(f, s, () => true, () => true).length, 0);
});

test('two trees side by side stay two, and none stands where none can', () => {
  const [a] = treesOf('地中海Tile_D'), f = field(12, 8);
  f.put(a, 1, 5); f.put(a, 4, 5);
  assert.deepEqual(find(f, '地中海Tile_D').map(t => t.x0).sort(), [1, 4]);
  assert.equal(find(f, '地中海Tile_D', () => false).length, 0);
});

test('a wood drawn in one piece is planted with trees: apart, on ground nobody walks, every cell with one of them', () => {
  const f = field(16, 14), fill = [66, 67, 74, 75];
  for (let y = 3; y < 12; y++) for (let x = 2; x < 14; x++) f.cells.set(`${x},${y}`, fill[(x % 2) + 2 * (y % 2)]);
  const trees = find(f, 'VXTileB', () => true, (x, y) => y === 3);
  assert.ok(trees.length > 10 && trees.length < 60, String(trees.length));
  assert.ok(trees.every(t => t.kind === 'fir' && t.cy > 3 && t.trunk.every(x => f.tile(x, t.cy))));
  for (const a of trees) for (const b of trees) if (a !== b) assert.ok(Math.hypot(a.x0 - b.x0, a.cy - b.cy) >= 1.9);
  const own = trees.flatMap(t => t.own.map(String));
  assert.equal(own.length, 108); assert.equal(new Set(own).size, 108);
  // (a single tree of the same sheet is no wood)
  const g = field(8, 8); g.put(treesOf('VXTileB').find(t => t.kind === 'fir'), 3, 5);
  assert.equal(find(g, 'VXTileB').length, 1);
});

test('a wood round a darkness nobody saw gets trees of three tiles, each on one of its own, and nothing of it is left over', () => {
  const f = field(14, 12), wood = [];
  for (let y = 2; y < 10; y++) for (let x = 1; x < 13; x++) { f.cells.set(`${x},${y}`, y < 7 ? 137 : 145); wood.push(`${x},${y}`); }
  f.cells.set('5,11', 143);
  const trees = find(f, 'do2', () => true, (x, y) => y === 2);
  assert.ok(trees.length > 8 && trees.length < 40, String(trees.length));
  assert.ok(trees.every(t => t.w === 3 && t.rows.length === 3 && t.trunk.length === 1 && t.trunk[0] === t.x0 + 1 && t.cy > 2 && f.tile(t.trunk[0], t.cy)));
  for (const a of trees) for (const b of trees) if (a !== b) assert.ok(Math.hypot(a.x0 - b.x0, a.cy - b.cy) >= 2.2);
  assert.deepEqual(trees.flatMap(t => t.own.map(String)).sort(), wood.sort());
  assert.ok(isTreeCell(137, names('do2'))); assert.equal(isTreeCell(143, names('do2')), false, 'a shadow on the ground is none');
});

test('Nameless Forest trunk strips leave the original path through the canopy open', () => {
  const f = field(16, 9);
  for (let x = 2; x < 14; x++) for (let y = 1; y < 7; y++) f.cells.set(x + ',' + y, y === 2 ? 14 : y === 6 ? 38 : 30);
  const trees = find(f, '名無しの森', () => true, (x, y) => y === 2);
  assert.ok(trees.length > 2);
  assert.ok(trees.every(t => t.cy !== 2 && t.rows.length === 4 && t.kind === 'leaf'));
  assert.deepEqual(trees.flatMap(t => t.own.map(String)).sort(), [...f.cells.keys()].sort());
  assert.equal(isTreeCell(28, names('名無しの森')), false);
});

test('the ground beside goes on under a wood that has none, for the eye alone', () => {
  const w = 6, h = 3, base = { w, h, tileset: { tileset_names: names('VXTileB') }, valid: (x, y) => x >= 0 && y >= 0 && x < w && y < h, anyPassable: () => true, passage: () => 'as the map says',
    tile: (x, y, z) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : x < 2 ? (z ? 0 : 2816 + 48 + 7) : z === 2 ? 66 : 0) };
  const seen = woodFloor(base);
  assert.equal(seen.tile(5, 1, 0), 2816 + 48); assert.equal(seen.tile(0, 0, 0), 2816 + 55); assert.equal(seen.tile(5, 1, 2), 66);
  assert.equal(seen.passage(5, 1, 1), 'as the map says'); assert.equal(base.tile(5, 1, 0), 0);
  const open = { ...base, tile: () => 0 };
  assert.equal(woodFloor(open), open);
});

test('a palm is a bare stem with feathers at its top, near and far', () => {
  const look = { kind: 'palm', high: 6, wide: 2, low: 0.7, out: () => 1, leaf: () => [80, 120, 60], wood: [110, 90, 70], scale: 1 };
  for (const fine of [1, 0.3]) {
    const p = growTree(look, 4, { cards: 200, fine });
    for (const g of [p.wood, p.leaves]) assert.ok([...g.attributes.position.array].every(Number.isFinite));
    p.leaves.computeBoundingBox();
    const box = p.leaves.boundingBox;
    assert.ok(box.min.y > 1.5 && box.max.y > 5.5 && box.max.x > 1.5, JSON.stringify(box));
    assert.ok(stumpOf(p));
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { LIBRARY_ART } from '../src/world/scenery-catalog.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function room() {
  const width = 8, height = 6, area = width * height;
  const data = new Uint16Array(4 * area), flags = new Int16Array(8192);
  flags[0] = 16;
  const names = [...Array(6).fill(''), 'Outside_C', '本棚', LIBRARY_ART];
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: names, flags: { data: flags },
  });
  const put = (x, y, bed, t, flag) => {
    data[x + y * width] = bed;
    flags[bed] = 15;
    data[2 * area + x + y * width] = t;
    flags[t] = flag;
  };
  return { put, grid };
}

function checkInstances(t, models, props) {
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [first, next] = props.map(p => grove.at.get(p.stands));
  const snapshot = obj => obj.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(first), untouched = snapshot(next);
  assert.equal(before.length, 3);
  for (const part of first.parts) hidePart(part);
  assert.ok(snapshot(first).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(next), untouched);
  for (const part of first.parts) showPart(part);
  assert.deepEqual(snapshot(first), before);
  return first.model.wood.boundingBox;
}

test('dungeon angels stand on the local roof or cap and leave the water behind their wings alone', t => {
  const { put, grid } = room();
  put(1, 1, 2364, 337, 16);
  put(1, 2, 4594, 345, 15);
  put(3, 1, 4600, 338, 16);
  put(3, 2, 5908, 346, 15);
  put(5, 2, 4592, 345, 15); // incomplete
  put(6, 1, 4592, 337, 16);
  put(6, 2, 4978, 345, 15); // wall face
  const view = marketView(grid), props = [], models = [];
  assert.deepEqual(view.pieces.map(p => p.style), ['leftAngel', 'rightAngel']);
  assert.equal(view.grid.tile(1, 1, 0), 2364);
  assert.equal(view.grid.tile(1, 1, 2), 0);
  assert.equal(view.grid.tile(5, 2, 2), 345);
  assert.equal(view.grid.tile(6, 2, 2), 345);
  addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => x + y);
  assert.deepEqual(props.map(p => p.base), [3, 5]);
  for (const p of props) {
    assert.ok(p.hung && p.overheadOnly && p.clearBelow);
    assert.deepEqual(p.supports, [[p.x, 2]]);
    assert.deepEqual(p.targets, p.supports);
    assert.equal(view.grid.anyPassable(p.x, 2), false);
  }
  assert.ok(checkInstances(t, models, props).max.y > 2.8);
});

test('archive piles sit on individual wall shelves above the event row without owning its pages', t => {
  const { put, grid } = room();
  for (const x of [1, 2, 3]) {
    put(x, 1, 7136, 819 + x % 2, 16);
    put(x, 2, 7136, 827 + x % 2, 15);
    put(x, 3, 7144, x === 3 ? 513 : 528, 15);
  }
  const view = marketView(grid), props = [], models = [];
  assert.deepEqual(view.pieces.map(p => p.style), ['bookPile', 'bookTower']);
  assert.equal(view.grid.tile(3, 2, 2), 828);
  addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => y === 4 ? 2 : 4);
  for (const p of props) {
    assert.equal(p.base, 2);
    assert.ok(p.hung && p.overheadOnly && p.clearBelow);
    assert.deepEqual(p.cells, [[p.x, 2], [p.x, 1]]);
    assert.deepEqual(p.supports, [[p.x, 3]]);
    assert.deepEqual(p.targets, [[p.x, 4]]);
    assert.equal(p.damageKey, 'raised:' + [p.x, 2]);
    assert.equal(view.grid.tile(p.x, 3, 2), 528);
    assert.equal(view.grid.tile(p.x, 2, 2), 0);
    assert.equal(view.grid.anyPassable(p.x, 4), grid.anyPassable(p.x, 4));
  }
  const box = checkInstances(t, models, props);
  assert.ok(box.min.z <= -T / 2 && box.max.z < T / 2 && Math.abs(box.min.y) < 1e-6);
});

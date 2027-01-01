import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { officePieces, officeRug, officeSheet } from '../src/world/office.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function room(offset = 0) {
  const width = 12, height = 8, area = width * height;
  const data = new Uint16Array(area * 4), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  names[5 + offset / 256] = officeSheet;
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  data.fill(1567, 0, area);
  flags[0] = F.STAR;
  function put(x, y, k, w = 1, h = 1, flag = F.ALL) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const frame = k + 8 * j + i, index = x + i + width * (y + j);
      if (k === 128) {
        data[index] = j ? 7860 : 7862;
        flags[data[index]] = F.ALL;
      }
      data[2 * area + index] = offset + frame;
      flags[offset + frame] = frame === 94 || frame === 95 ? F.STAR : flag;
    }
  }
  return { grid, put };
}

test('only whole furniture drawings on supported cells become stands, with no partial reservations', () => {
  const { grid, put } = room(512);
  put(1, 1, 243, 5, 2);
  put(1, 4, 243, 4, 2); // incomplete
  put(7, 2, 94, 1, 2); // back projects into the lane
  put(8, 2, 95, 1, 2);
  put(9, 2, 50, 1, 2);
  grid.data[9 + 3 * grid.w] = 7862;
  const original = grid.data.slice(), occupied = new Set([5 + 2 * grid.w]), pieces = [];
  officePieces(grid, pieces, occupied);
  assert.deepEqual(pieces.map(p => p.pose), [94, 95]);
  assert.equal(occupied.size, 5);
  const view = marketView(grid), props = [], models = [];
  assert.deepEqual(grid.data, original);
  assert.deepEqual(view.pieces.map(p => p.style), ['officeTable', 'officeChair', 'officeChair']);
  assert.equal(view.grid.tile(4, 4, 2), 512 + 246);
  assert.equal(view.grid.tile(9, 2, 2), 512 + 50);
  addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => y);
  assert.equal(props[0].feet.length, 10);
  assert.ok(props[0].targets.some(([x, y]) => x === 3 && y === 1.5));
  assert.equal(new Set(props.map(p => p.damageKey)).size, 3);
  for (const [i, x] of [[1, 7], [2, 8]]) {
    assert.ok(view.grid.anyPassable(x, 2));
    assert.equal(view.grid.tile(x, 2, 2), 0);
    assert.deepEqual(props[i].cells, [[x, 2], [x, 3]]);
    assert.deepEqual(props[i].feet, [[x, 3]]);
    assert.equal(props[i].base, 3);
    assert.equal(props[i].seatHeight, 0.54);
    assert.equal(props[i].targets.length, 1);
  }
});

test('side cabinet follows the adjacent room floor and leaves wall and walkway intact', () => {
  const { grid, put } = room();
  put(2, 2, 128, 1, 2);
  const view = marketView(grid), props = [], models = [];
  addMarketProps(view.pieces, models, props, () => 0, T, x => x === 3 ? 2 : 6);
  assert.equal(models[0].x, 3 * T);
  assert.equal(models[0].y, 2 * T);
  assert.deepEqual(props[0].supports, [[2, 2], [2, 3]]);
  assert.ok(props[0].overheadOnly && props[0].clearBelow);
  for (const y of [2, 3]) {
    assert.equal(view.grid.tile(2, y, 0), grid.tile(2, y, 0));
    assert.equal(view.grid.anyPassable(2, y), false);
    assert.equal(view.grid.anyPassable(3, y), true);
  }
  grid.data[3 + grid.w * 2] = 7862;
  assert.equal(marketView(grid).pieces.length, 0);
});

test('both rug patterns remain complete walkable floor drawings, including occupied centres', () => {
  const { grid, put } = room(768);
  for (const [x, k, rows] of [[1, 168, 3], [6, 192, 2]]) {
    put(x, 1, k, 3, rows, 0);
    for (let y = 1; y <= rows; y++) for (let i = x; i < x + 3; i++) {
      assert.equal(officeRug(grid, i, y, grid.tile(i, y, 2)), 'library rug');
      assert.ok(grid.anyPassable(i, y));
    }
    grid.flags[768 + k] = F.ALL;
    assert.equal(officeRug(grid, x + 1, 2, grid.tile(x + 1, 2, 2)), false);
  }
  assert.equal(marketView(grid).pieces.length, 0);
});

test('office models are grounded inside the rotated footprint and have finite wreck geometry', () => {
  for (const [k, w, h] of [[40, 2], [42, 2], [50, 1, 2], [51, 1, 2], [53, 1, 2], [62, 2], [64], [65], [67],
    [69, 1, 2], [70], [74, 2], [82, 2], [86], [87], [93, 1, 2], [94, 1, 2], [95, 1, 2], [128, 1, 2],
    [130, 2, 3], [213], [243, 5, 2]]) {
    const { grid, put } = room();
    put(1, 1, k, w, h);
    const { pieces } = marketView(grid), models = [], props = [];
    assert.equal(pieces.length, 1, String(k));
    addMarketProps(pieces, models, props, () => 0, T);
    const { look } = models[0], model = propModel(look);
    if (k === 70) assert.equal(props[0].material, 'metal');
    model.wood.computeBoundingBox();
    const { min, max } = model.wood.boundingBox;
    assert.ok(Math.abs(min.y) < 0.005 && Math.abs(max.y - pieces[0].high) < 0.005, look.style);
    assert.ok(min.x >= -look.wide && max.x <= look.wide && min.z >= -look.deep && max.z <= look.deep, look.style);
    for (const geometry of [model.wood, wreckOf(model, look)]) {
      const points = geometry.attributes.position;
      assert.ok(points.count && points.array.every(Number.isFinite));
      geometry.dispose();
    }
  }
});

test('breaking and restoring one two-seat sofa leaves its identical neighbour alone', t => {
  const { grid, put } = room();
  put(2, 1, 42, 2);
  put(4, 1, 42, 2);
  const models = [], props = [];
  addMarketProps(marketView(grid).pieces, models, props, () => 0, T);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [first, next] = props.map(p => grove.at.get(p.stands));
  const snapshot = obj => obj.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(first), untouched = snapshot(next);
  assert.ok(before.length && untouched.length);
  for (const part of first.parts) hidePart(part);
  assert.ok(snapshot(first).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(next), untouched);
  for (const part of first.parts) showPart(part);
  assert.deepEqual(snapshot(first), before);
});

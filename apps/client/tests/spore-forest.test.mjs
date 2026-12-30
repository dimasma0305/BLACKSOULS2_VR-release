import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { sceneryLook } from '../src/world/scenery-catalog.js';
import { spores } from '../src/world/spore-forest.js';
import { heartModels } from '../src/world/heart-models.js';

function scene(sheet) {
  const width = 10, height = 8, n = width * height;
  const data = new Int16Array(4 * n), flags = new Int16Array(8192);
  flags[0] = 16;
  flags[2048] = 15;
  data.fill(1537, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags },
  });
  function put(x, y, frame, flag, bed = 1537) {
    data[2 * n + x + width * y] = frame + 256;
    flags[frame + 256] = flag;
    data[x + width * y] = bed;
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, () => 0.35);
    const occupied = view.pieces.flatMap(p => p.cells.map(String));
    assert.equal(occupied.length, new Set(occupied).size);
    assert.deepEqual(data, before);
    return { models, props, view };
  }
  return { grid, put, draw };
}

test('a broken outline and a small neighbour retain two independent damage targets', () => {
  const { put, draw, grid } = scene('きのこTile01');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) put(x, y, 202 + x + 8 * y, 16);
  for (const y of [4, 5]) for (const x of [2, 3]) put(x, y, 202 + x + 8 * y, 15);
  put(0, 3, 207, 15);
  put(1, 3, 227, 0, 2048);
  const { models, props, view } = draw();
  assert.equal(props.length, 2);
  assert.notEqual(props[0].stands, props[1].stands);
  assert.equal(props[0].cells.length, 23);
  assert.equal(props[0].base, 0.35);
  assert.equal(models[0].y, 0.35 * T);
  assert.equal(props[0].targets.length, 3);
  assert.ok(props[0].targets[0][4] < props[0].targets[1][4]);
  assert.ok(props[0].targets[1][2] > 2);
  assert.equal(grid.anyPassable(1, 3), true);
  assert.equal(view.grid.anyPassable(1, 3), true);
  assert.equal(view.grid.tile(0, 3, 2), 0);
  assert.deepEqual(props[1].feet, [[0, 3]]);
});

test('unrooted art stays put and tiny shoots over a blocked bed cannot open it', () => {
  const { put, draw } = scene('きのこTile03');
  put(0, 1, 149, 16);
  put(1, 1, 150, 16);
  put(2, 3, 151, 0, 2048);
  put(5, 4, 51, 16);
  put(5, 5, 59, 15);
  const { view, props, models } = draw();
  assert.equal(view.grid.tile(1, 1, 2), 406);
  assert.equal(props.length, 2);
  assert.ok(props[0].overheadOnly);
  assert.equal(models[0].look.pose, 0.48);
  assert.ok(view.grid.anyPassable(2, 3));
  assert.deepEqual(props[1].feet, [[5, 5]]);
  assert.equal(props[1].cells.length, 2);
});

test('wells keep the blocked pool under both halves of the rim', () => {
  const { put, draw } = scene('VXTileB');
  for (const x of [0, 1]) {
    put(x, 1, 88 + x, 16);
    put(x, 2, 96 + x, 15, 2048);
  }
  const { view, props, models } = draw();
  assert.equal(models[0].look.style, 'openWell');
  assert.deepEqual(props[0].feet, [[0, 2], [1, 2]]);
  assert.ok(props[0].overheadOnly);
  for (const x of [0, 1]) assert.equal(view.grid.anyPassable(x, 2), false);
});

test('a garden tree owns its canopy and trunk without paving over a raised hedge', () => {
  const { put, draw, grid } = scene('心臓の庭園2');
  for (let v = 0; v < 4; v++) for (let u = 0; u < 3; u++) {
    const flag = v === 2 || v === 3 && u === 1 ? 15 : 16;
    put(2 + u, v, 93 + u + v * 8, flag, 5888);
    put(6 + u, v, 93 + u + v * 8, flag);
  }
  const { models, props, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['cardTree', 'cardTree']);
  assert.deepEqual(props[0].supports, [[3, 3]]);
  assert.ok(props[0].overheadOnly);
  assert.equal(props[0].targets.length, 3);
  assert.equal(props[0].cells.length, 12);
  assert.equal(props[1].feet.length, 4);
  assert.ok(!props[1].overheadOnly);
  assert.equal(view.grid.anyPassable(7, 3), true);
  assert.equal(grid.anyPassable(7, 3), false);
  assert.equal(view.grid.anyPassable(3, 3), false);
  assert.equal(view.grid.anyPassable(2, 3), true);
});

test('a cropped castle tree needs the complete surviving drawing and card feet need a matching top', () => {
  const { put, draw } = scene('心臓の庭園2');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++)
    put(i + 8, j + 5, 93 + i + j * 8, j === 2 ? 15 : 16, 5916);
  put(2, 1, 150, 15, 5888);
  put(2, 2, 158, 15, 5888);
  put(3, 2, 159, 15, 5888);
  put(4, 0, 137, 15, 5916);
  const { models, props, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['gardenCard', 'gardenCard', 'cardTree']);
  assert.deepEqual(props[2].supports, [[9, 7]]);
  assert.equal(view.grid.tile(3, 2, 2), 415);
  put(8, 6, 12, 16);
  assert.equal(draw().props.length, 2);
});

test('garden ornaments have finite meshes and meet the ground', () => {
  for (const style of [...Object.keys(heartModels), 'mineCyan', 'mineAmber']) {
    const look = sceneryLook(style, 0.75, 0.75, 1);
    const model = propModel(look);
    for (const geo of [model.wood, wreckOf(model, look)]) {
      assert.ok(geo.attributes.position.count && geo.attributes.position.array.every(Number.isFinite), style);
      geo.computeBoundingBox();
      if (geo === model.wood) assert.ok(Math.abs(geo.boundingBox.min.y) < 0.01, style);
      geo.dispose();
    }
  }
});

test('every forest model is grounded with finite intact and wreck geometry', () => {
  for (const [style, shape] of spores) {
    const look = sceneryLook(style, shape.r, 0.75, 1);
    const model = propModel(look);
    for (const geo of [model.wood, wreckOf(model, look)]) {
      assert.ok(geo.attributes.position.count && geo.attributes.position.array.every(Number.isFinite), style);
      geo.computeBoundingBox();
      if (geo === model.wood) assert.ok(Math.abs(geo.boundingBox.min.y) < 0.01, style);
      geo.dispose();
    }
  }
});

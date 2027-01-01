import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { outsideSmallPieces } from '../src/world/outside-smalls.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function scene(sheet = 'Outside_C') {
  const width = 9, height = 5, area = width * height;
  const data = new Uint16Array(4 * area), flags = new Uint16Array(8192);
  flags[0] = 16;
  flags[1634] = 4;
  flags[2240] = 15;
  const grid = new MapGrid({ width, height, data: { data } },
    { tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags } });
  const put = (x, y, k, flag, floor, layer = 0) => {
    const n = x + width * y;
    data[n] = floor;
    data[n + area] = layer;
    if (k) {
      data[n + 2 * area] = 256 + k;
      flags[256 + k] = flag;
    }
  };
  const draw = () => {
    const original = data.slice(), view = marketView(grid), props = [], models = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => x + y / 2);
    assert.deepEqual(data, original);
    return { view: view.grid, models, props };
  };
  return { grid, put, draw };
}

function checkGeometry(models, props) {
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look);
    assert.equal(model.wood.boundingBox.min.y, 0);
    assert.ok(Math.abs(model.high - props[i].targets[0][3]) < 0.05, look.style);
    assert.ok(model.wood.boundingBox.max.x < look.wide && model.wood.boundingBox.min.x > -look.wide);
    const split = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    for (const g of [model.wood, wreckOf(model, look), ...split]) {
      assert.ok(g?.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
}

test('a half haystack needs a bare bank and never takes a neighbouring chest cell', () => {
  const { grid, put, draw } = scene();
  for (const x of [0, 1]) {
    put(x, 0, 116 + x, 16, 1556, 3570);
    put(x, 1, 124 + x, 15, 1556, 3565);
  }
  for (const x of [4, 7]) {
    put(x, 0, 116, 16, 3236, 4346);
    put(x, 1, 124, 15, 3224, 4330);
  }
  for (const y of [0, 1]) put(5, y, 0, 0, 6208);
  const { view, models, props } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['harvestStack', 'harvestStack']);
  assert.deepEqual(props.map(p => p.feet), [[[0, 1], [1, 1]], [[4, 1]]]);
  assert.ok(props.every(p => p.material === 'plant'));
  assert.equal(view.tile(7, 1, 2), 256 + 124);
  assert.equal(view.tile(5, 1, 0), 6208);
  assert.equal(view.tile(4, 1, 1), 4330);
  const fresh = [];
  outsideSmallPieces(grid, fresh, new Set([1]));
  assert.deepEqual(fresh.map(p => p.feet), [[[4, 1]]]);
  checkGeometry(models, props);
});

test('the broken pillar leaves directional passage alone and the snow figure cannot drain or pave a pool', () => {
  const { put, draw } = scene();
  put(1, 1, 19, 15, 1634);
  put(4, 1, 96, 16, 2240);
  put(4, 2, 104, 15, 2240);
  const { view, props, models } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['mossStump', 'poolSentinel']);
  assert.equal(view.passage(1, 1, 4), false);
  assert.equal(view.passage(1, 1, 2), true);
  assert.equal(view.tile(4, 2, 0), 2240);
  assert.equal(view.anyPassable(4, 2), false);
  assert.ok(props[1].overheadOnly && props[1].clearBelow);
  assert.deepEqual(props[1].supports, [[4, 2]]);
  assert.ok(props.every(p => p.material === 'stone'));
  checkGeometry(models, props);
});

test('paired gargoyles keep independent instances when broken and restored', t => {
  const { put, draw } = scene();
  for (const x of [2, 4]) {
    put(x, 1, 83, 16, 7760);
    put(x, 2, 91, 15, 7760);
  }
  const { props, models, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['courtGargoyle', 'courtGargoyle']);
  assert.equal(view.tile(2, 2, 0), 7760);
  assert.equal(view.tile(2, 1, 2), 0);
  assert.deepEqual(props.map(p => p.base), [3, 5]);
  assert.notEqual(props[0].damageKey, props[1].damageKey);
  checkGeometry(models, props);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [first, next] = props.map(p => grove.at.get(p.stands));
  const snapshot = item => item.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(first), neighbour = snapshot(next);
  for (const part of first.parts) hidePart(part);
  assert.ok(before.length && snapshot(first).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(next), neighbour);
  for (const part of first.parts) showPart(part);
  assert.deepEqual(snapshot(first), before);
});

test('rampart pairs have one breakable cap, retain their supporting wall and never own the walkable crest', () => {
  for (const [drawing, half, pose] of [
    [[198, 206, 214], false, 198], [[204, 212, 220, 236], false, 204],
    [[204, 212, 220, 228, 236], false, 228], [[204, 212, 220, 220, 236], true, 220],
  ]) {
    const { grid, put, draw } = scene();
    for (const x of [1, 4]) for (const [y, k] of drawing.entries()) {
      put(x, y, k, k === 204 ? 16 : 15, 7802);
      if (!half || y < 3) put(x + 1, y, half && y === 2 ? 244 : k + 1, k === 204 ? 16 : 15, 7802);
    }
    const { props, models, view } = draw();
    assert.deepEqual(props.map(p => p.w), half ? [1, 1] : [2, 2]);
    assert.notEqual(props[0].damageKey, props[1].damageKey);
    assert.equal(models[0].look.pose, pose);
    for (const p of props) {
      assert.equal(p.base, p.feet[0][0] + (drawing.length - 1) / 2);
      assert.ok(p.clearBelow && p.overheadOnly && p.material === 'stone');
      assert.equal(p.targets.length, half ? 1 : 4);
      for (const [x, y] of p.cells) {
        assert.equal(view.tile(x, y, 2), 0);
        assert.equal(view.tile(x, y, 0), 7802);
        assert.equal(view.anyPassable(x, y), grid.anyPassable(x, y));
      }
      assert.ok(p.targets.every(([, y]) => y > 0));
    }
    checkGeometry(models, props);
  }
});

test('a broken pair cannot consume the opposite shaft, snow-covered hay or a doorway', () => {
  const { grid, put, draw } = scene();
  for (const [y, k] of [204, 212, 220, 236].entries()) {
    put(0, y, k, k === 204 ? 16 : 15, 7802);
    put(1, y, y === 2 ? 229 : k + 1, k === 204 ? 16 : 15, 7802);
  }
  put(3, 1, 123, 15, 4006);
  put(4, 1, 119, 15, 6610);
  put(4, 2, 127, 0, 6616);
  const { props, models, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['harvestStack']);
  assert.equal(view.tile(0, 2, 2), grid.tile(0, 2, 2));
  assert.equal(view.tile(4, 2, 2), grid.tile(4, 2, 2));
  assert.ok(view.anyPassable(4, 2));
  checkGeometry(models, props);
});

test('do not combine an isolated gargoyle foot, mixed pond tiles or an unrelated sheet', () => {
  for (const sheet of ['Outside_C', 'another sheet']) {
    const { put, grid } = scene(sheet);
    if (sheet !== 'Outside_C') put(2, 1, 83, 16, 7760);
    put(2, 2, 91, 15, 7760);
    put(4, 1, 96, 16, 2241);
    put(4, 2, 104, 15, 2240);
    const pieces = [];
    outsideSmallPieces(grid, pieces, new Set());
    assert.deepEqual(pieces, []);
  }
});

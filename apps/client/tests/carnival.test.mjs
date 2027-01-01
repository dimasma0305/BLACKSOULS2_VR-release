import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { carnivalMargin } from '../src/world/carnival.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function scene(offset = 768) {
  const width = 16, height = 12, size = width * height, data = new Uint16Array(4 * size);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = 'クイーン・ランド (5)';
  flags[0] = F.STAR;
  for (const k of [1605, 2652, 4791, 6560, 6568]) flags[k] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag, lower = 2816) {
    const i = x + y * width;
    data[i] = lower;
    data[i + 2 * size] = offset + k;
    flags[offset + k] = flag;
  }
  function draw() {
    const copy = data.slice(), { grid: view, pieces } = marketView(grid), models = [], props = [];
    addMarketProps(pieces, models, props, (x, y) => y, T, () => 2);
    assert.deepEqual(data, copy);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { view, pieces, props, models };
  }
  return { grid, put, draw };
}

function verify({ props, models }) {
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), p = props[i];
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001);
    if (p.targets) assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
}

test('pennants have raised ropes and two low end posts, preserving wall art and passable flowers', () => {
  const { put, draw } = scene(256);
  for (let i = 0; i < 4; i++) put(2 + i, 4, 13 + i % 2, F.STAR);
  put(6, 4, 13, F.STAR, 6560);
  put(3, 5, 31, 0);
  put(4, 5, 7, 0);
  put(5, 5, 234, F.ALL);
  put(7, 0, 247, F.ALL, 1605);
  put(7, 1, 255, F.ALL, 1605);
  const result = draw(), { props, view, models } = result;
  assert.deepEqual(models.map(m => m.look.style),
    ['fairStandard', 'fairPennants', 'fairBlossoms', 'fairBlossoms', 'fairNotice']);
  const span = props[1];
  assert.deepEqual(span.supports, [[2, 4], [5, 4]]);
  assert.ok(span.overheadOnly && span.clearBelow);
  assert.equal(span.targets.filter(t => t[2] === 0).length, 2);
  assert.ok(span.targets.filter(t => t[0] === 3 || t[0] === 4).every(t => t[2] > 2.3));
  for (let x = 2; x <= 5; x++) assert.ok(view.anyPassable(x, 4));
  assert.equal(view.tile(6, 4, 2), 256 + 13);
  assert.ok(!view.anyPassable(7, 1) && view.anyPassable(3, 5));
  assert.equal(props[2].material, 'plant');
  verify(result);
});

test('paired curtains over a thick wall stay on the visible jambs without sealing the gate', () => {
  const { grid, put, draw } = scene();
  for (const [x, k] of [[2, 228], [5, 227]]) {
    put(x, 1, k, F.ALL, 6560);
    put(x, 2, k + 8, F.ALL, 6560);
    grid.data[x + grid.w * 3] = 6560;
    grid.data[x + grid.w * 4] = 6568;
  }
  const result = draw();
  assert.equal(result.props.length, 2);
  for (const p of result.props) {
    assert.equal(p.y, 4.54);
    assert.equal(p.base, 5);
    assert.deepEqual(p.supports, [[p.x, 4]]);
    assert.equal(p.targets[0][1], p.y);
    assert.equal(result.view.tile(p.x, 2, 0), 6560);
  }
  assert.ok(result.view.anyPassable(3, 2) && result.view.anyPassable(4, 2));
  verify(result);
});

test('a truncated spire keeps its centre foot and skips unrelated flowers and transparent corners', () => {
  const { grid, put, draw } = scene();
  put(1, 0, 160, F.STAR);
  put(2, 0, 161, F.STAR);
  put(3, 0, 7, 0);
  for (const [i, row] of [168, 176, 184, 184, 184, 184, 184, 192].entries())
    for (let j = 0; j < 3; j++) put(1 + j, 1 + i, row + j, row === 192 ? j === 1 ? F.ALL : 0 : F.STAR);
  for (const [i, k] of [38, 46, 54, 70].entries()) put(7, 1 + i, k, F.ALL, i < 2 ? 2652 : 4791);
  put(6, 9, 162, F.STAR);
  const result = draw();
  const tower = result.props.find(p => p.w === 3);
  assert.equal(tower.cells.length, 26);
  assert.deepEqual(tower.feet, [[2, 8]]);
  assert.ok(result.view.anyPassable(1, 8) && result.view.anyPassable(3, 8));
  assert.ok(result.view.anyPassable(3, 0));
  assert.ok(carnivalMargin(grid, 6, 9, grid.tile(6, 9, 2)));
  assert.equal(carnivalMargin(grid, 2, 0, grid.tile(2, 0, 2)), null);
  verify(result);
  put(2, 6, 186, F.STAR);
  assert.ok(draw().view.tile(2, 0, 2));
});

test('a wheel across the sheet seam belongs to its cart, and bench damage leaves the shore event alone', t => {
  const { grid, put, draw } = scene();
  for (const [j, k] of [87, 208, 209].entries()) {
    put(2 + j, 5, k, F.STAR);
    put(2 + j, 6, k + 8, F.ALL);
  }
  for (const [j, k] of [119, 240, 241].entries()) {
    put(2 + j, 2, k, F.ALL, 2652);
    put(2 + j, 3, k + 8, 0);
  }
  const result = draw(), { props, models, view } = result;
  const [cart, bench] = props;
  assert.equal(cart.cells.length, 6);
  assert.deepEqual(cart.feet, [[2, 6], [3, 6], [4, 6]]);
  assert.ok(bench.overheadOnly && bench.clearBelow);
  assert.ok(bench.targets.every(a => a[1] === 2));
  assert.equal(view.tile(3, 2, 0), 2652);
  assert.ok(!view.anyPassable(3, 2) && view.anyPassable(3, 3));
  verify(result);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  const chaos = { on: true, occupied: (x, y) => x === 3 && y === 3, clearTile: () => assert.fail('shore altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.equal(world.key(cart), 'stand:3,6');
  assert.equal(world.byCell.has('3,3'), false);
  assert.ok(world.strike(bench, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(bench).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(cart), before[0]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
